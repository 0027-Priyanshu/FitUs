import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatWeight(kg: number, unit: 'METRIC' | 'IMPERIAL' = 'METRIC'): string {
  if (unit === 'IMPERIAL') {
    return `${formatNumber(Math.round(kg * 2.20462))} lb`
  }
  const rounded = Number(kg.toFixed(1))
  return `${formatNumber(rounded)} kg`
}

export function convertWeightValue(kg: number, unit: 'METRIC' | 'IMPERIAL' = 'METRIC'): number {
  return unit === 'IMPERIAL' ? Math.round(kg * 2.20462) : kg
}

export function formatHeight(cm: number, unit: 'METRIC' | 'IMPERIAL' = 'METRIC'): string {
  if (unit === 'IMPERIAL') {
    const totalInches = Math.round(cm / 2.54)
    const ft = Math.floor(totalInches / 12)
    const inches = totalInches % 12
    return `${ft}'${inches}"`
  }
  return `${cm} cm`
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  const hrs = Math.floor(mins / 60)
  const remMins = mins % 60
  if (hrs > 0) {
    return `${hrs}:${String(remMins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n)
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
