import { useEffect, useState } from 'react'
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
} from 'lucide-react'
import SpotlightSurface from '../SpotlightSurface/SpotlightSurface'
import { describeWeatherCode, getWeatherForecast } from '../../services/weather.js'
import appContent from '../../appContent.json'
import { fillText } from '../../utils/util_constants.js'
import type { DestinationWeatherProps, WeatherForecast } from './DestinationWeather.types'

const WEATHER_ICONS = {
  sun: Sun,
  partlyCloudy: CloudSun,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  thunderstorm: CloudLightning,
}

export default function DestinationWeather({ destination, city }: DestinationWeatherProps) {
  const [weather, setWeather] = useState<{
    key: string
    status: 'ready' | 'error'
    forecast: WeatherForecast | null
  } | null>(null)
  const content = appContent.results.weather
  const latitude = destination?.lat
  const longitude = destination?.lon
  const hasCoordinates = Number.isFinite(latitude) && Number.isFinite(longitude)
  const locationKey = hasCoordinates ? `${latitude},${longitude}` : 'missing'
  const status =
    weather?.key === locationKey ? weather.status : hasCoordinates ? 'loading' : 'error'
  const forecast = weather?.key === locationKey ? weather.forecast : null

  // Load only when an itinerary has resolved the destination coordinates.
  useEffect(() => {
    let current = true
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined

    getWeatherForecast({ lat: latitude, lon: longitude })
      .then((result) => {
        if (!current) return
        setWeather({ key: locationKey, status: 'ready', forecast: result })
      })
      .catch(() => {
        if (current) setWeather({ key: locationKey, status: 'error', forecast: null })
      })
    return () => {
      current = false
    }
  }, [latitude, longitude, locationKey])

  return (
    <SpotlightSurface
      className="weather-card"
      role="region"
      aria-label={fillText(content.ariaLabel, { city })}
    >
      <div className="weather-heading">
        <span className="weather-heading-icon" aria-hidden="true">
          <CloudSun size={18} />
        </span>
        <div>
          <span className="meta-label">{content.kicker}</span>
          <h3>{fillText(content.title, { city })}</h3>
        </div>
      </div>
      {status === 'loading' && (
        <p className="weather-message" role="status">
          {content.loading}
        </p>
      )}
      {status === 'error' && (
        <p className="weather-message" role="status">
          {content.unavailable}
        </p>
      )}
      {status === 'ready' && forecast?.days.length ? (
        <div className="weather-week" aria-label={content.forecastAria}>
          {forecast.days.map((day) => {
            const condition = describeWeatherCode(day.code)
            const WeatherIcon = WEATHER_ICONS[condition.icon] || Cloud
            const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(
              new Date(`${day.date}T12:00:00`),
            )
            const rainChance =
              day.precipitation === null
                ? null
                : fillText(content.rainChance, { percent: day.precipitation })
            return (
              <div
                className="weather-day"
                key={day.date}
                aria-label={`${weekday}: ${content.conditions[condition.label] || content.conditions.conditionsVary}, ${day.high}° high, ${day.low}° low${rainChance ? `, ${rainChance}` : ''}`}
              >
                <span className="weather-weekday">{weekday}</span>
                <WeatherIcon size={18} aria-hidden="true" />
                <span className="weather-temperature">
                  <b>{day.high}°</b> <span>{day.low}°</span>
                </span>
                {rainChance && <small>{rainChance}</small>}
              </div>
            )
          })}
        </div>
      ) : null}
      <a
        className="weather-attribution"
        href="https://open-meteo.com/"
        target="_blank"
        rel="noreferrer"
      >
        {content.attribution}
      </a>
    </SpotlightSurface>
  )
}
