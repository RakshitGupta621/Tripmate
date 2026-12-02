import { beforeEach, describe, expect, it, vi } from 'vitest'
import { describeWeatherCode, getWeatherForecast } from './weather.js'

function forecastResponse() {
  return {
    timezone: 'Asia/Kolkata',
    daily: {
      time: ['2026-12-02', '2026-12-03'],
      temperature_2m_max: [28.4, 27.6],
      temperature_2m_min: [16.2, 15.8],
      weather_code: [1, 61],
      precipitation_probability_max: [0, 35],
    },
  }
}

describe('destination weather service', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('fetches and normalizes a daily forecast', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => forecastResponse() })
    vi.stubGlobal('fetch', fetchMock)
    const result = await getWeatherForecast({ lat: 26.91, lon: 75.79 })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toContain('api.open-meteo.com/v1/forecast')
    expect(result.days[0]).toEqual({
      date: '2026-12-02',
      high: 28,
      low: 16,
      code: 1,
      precipitation: 0,
    })
  })

  it('reuses the browser-session cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => forecastResponse() })
    vi.stubGlobal('fetch', fetchMock)
    const destination = { lat: 27.11, lon: 75.91 }
    await getWeatherForecast(destination)
    await getWeatherForecast(destination)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('surfaces service and malformed-response failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }))
    await expect(getWeatherForecast({ lat: 28.21, lon: 76.32 })).rejects.toThrow(
      'Weather service returned 503.',
    )
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }))
    await expect(getWeatherForecast({ lat: 28.22, lon: 76.33 })).rejects.toThrow(
      'Weather forecast data is incomplete.',
    )
  })

  it('maps forecast codes to display conditions', () => {
    expect(describeWeatherCode(0)).toEqual({ label: 'clear', icon: 'sun' })
    expect(describeWeatherCode(61)).toEqual({ label: 'rain', icon: 'rain' })
    expect(describeWeatherCode(95)).toEqual({ label: 'thunderstorm', icon: 'thunderstorm' })
  })
})
