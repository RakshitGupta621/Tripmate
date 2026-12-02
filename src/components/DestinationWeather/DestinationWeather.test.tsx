import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DestinationWeather from './DestinationWeather'

vi.mock('../../services/weather.js', () => ({
  describeWeatherCode: vi.fn(() => ({ label: 'clear', icon: 'sun' })),
  getWeatherForecast: vi.fn(async () => ({
    timezone: 'Asia/Kolkata',
    days: [
      { date: '2026-12-02', high: 28, low: 16, code: 0, precipitation: 0 },
      { date: '2026-12-03', high: 27, low: 15, code: 1, precipitation: 10 },
    ],
  })),
}))

describe('DestinationWeather', () => {
  it('shows destination forecast and credits its data source', async () => {
    render(
      <DestinationWeather
        city="Jaipur"
        destination={{ name: 'Jaipur', label: 'Jaipur, India', lat: 26.9, lon: 75.8 }}
      />,
    )

    expect(await screen.findByText('28°')).toBeInTheDocument()
    expect(screen.getByText('16°')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Weather data by Open-Meteo' })).toHaveAttribute(
      'href',
      'https://open-meteo.com/',
    )
  })

  it('shows a friendly fallback when destination coordinates are missing', async () => {
    render(<DestinationWeather city="Jaipur" destination={null} />)
    expect(await screen.findByText('Weather is unavailable right now.')).toBeInTheDocument()
  })
})
