import type { CityLocation } from '../../types/trip.types'

export interface WeatherDay {
  date: string
  high: number
  low: number
  code: number
  precipitation: number | null
}

export interface WeatherForecast {
  timezone: string
  days: WeatherDay[]
}

export interface DestinationWeatherProps {
  destination: CityLocation | null
  city: string
}
