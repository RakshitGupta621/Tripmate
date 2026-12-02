const CACHE_KEY = 'tripmate-weather-v1'
const CACHE_TTL = 15 * 60 * 1000
const memoryCache = new Map()
const pendingRequests = new Map()

function readSessionCache(key) {
  try {
    const entries = JSON.parse(sessionStorage.getItem(CACHE_KEY) || '{}')
    const entry = entries[key]
    if (entry?.expiresAt > Date.now()) return entry.data
    if (entry) delete entries[key]
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entries))
  } catch {
    // Session storage can be unavailable in private browsing.
  }
  return null
}

function writeCache(key, data) {
  const entry = { data, expiresAt: Date.now() + CACHE_TTL }
  memoryCache.set(key, entry)
  if (memoryCache.size > 30) memoryCache.delete(memoryCache.keys().next().value)
  try {
    const entries = JSON.parse(sessionStorage.getItem(CACHE_KEY) || '{}')
    entries[key] = entry
    for (const [cachedKey, cached] of Object.entries(entries)) {
      if (cached.expiresAt <= Date.now()) delete entries[cachedKey]
    }
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entries))
  } catch {
    // A storage quota or privacy setting should not block the forecast.
  }
}

function normalizeForecast(payload) {
  const daily = payload?.daily
  if (
    !Array.isArray(daily?.time) ||
    !Array.isArray(daily.temperature_2m_max) ||
    !Array.isArray(daily.temperature_2m_min) ||
    !Array.isArray(daily.weather_code)
  ) {
    throw new Error('Weather forecast data is incomplete.')
  }

  return {
    timezone: payload.timezone || 'auto',
    days: daily.time.flatMap((date, index) => {
      const high = Number(daily.temperature_2m_max[index])
      const low = Number(daily.temperature_2m_min[index])
      const code = Number(daily.weather_code[index])
      if (!date || !Number.isFinite(high) || !Number.isFinite(low) || !Number.isFinite(code))
        return []
      const precipitation = daily.precipitation_probability_max?.[index]
      return [
        {
          date,
          high: Math.round(high),
          low: Math.round(low),
          code,
          precipitation:
            precipitation !== null &&
            precipitation !== undefined &&
            Number.isFinite(Number(precipitation))
              ? Number(precipitation)
              : null,
        },
      ]
    }),
  }
}

async function requestForecast(destination) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(destination.lat),
    longitude: String(destination.lon),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    forecast_days: '7',
    timezone: 'auto',
  })
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) })
  if (!response.ok) throw new Error(`Weather service returned ${response.status}.`)
  const forecast = normalizeForecast(await response.json())
  if (!forecast.days.length) throw new Error('Weather forecast data is incomplete.')
  return forecast
}

export function getWeatherForecast(destination) {
  if (!Number.isFinite(destination?.lat) || !Number.isFinite(destination?.lon)) {
    return Promise.reject(new Error('A destination location is required for weather.'))
  }
  const key = `${destination.lat.toFixed(2)},${destination.lon.toFixed(2)}`
  const memoryEntry = memoryCache.get(key)
  if (memoryEntry?.expiresAt > Date.now()) return Promise.resolve(memoryEntry.data)
  memoryCache.delete(key)
  const sessionEntry = readSessionCache(key)
  if (sessionEntry) return Promise.resolve(sessionEntry)
  if (pendingRequests.has(key)) return pendingRequests.get(key)

  const request = requestForecast(destination)
    .then((forecast) => {
      writeCache(key, forecast)
      return forecast
    })
    .finally(() => pendingRequests.delete(key))
  pendingRequests.set(key, request)
  return request
}

export function describeWeatherCode(code) {
  if (code === 0) return { label: 'clear', icon: 'sun' }
  if (code === 1) return { label: 'mostlyClear', icon: 'partlyCloudy' }
  if (code === 2) return { label: 'partlyCloudy', icon: 'partlyCloudy' }
  if (code === 3) return { label: 'overcast', icon: 'cloud' }
  if (code === 45 || code === 48) return { label: 'fog', icon: 'fog' }
  if ([51, 53, 55, 56, 57].includes(code)) return { label: 'drizzle', icon: 'drizzle' }
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: 'rain', icon: 'rain' }
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: 'snow', icon: 'snow' }
  if (code >= 95) return { label: 'thunderstorm', icon: 'thunderstorm' }
  return { label: 'conditionsVary', icon: 'cloud' }
}
