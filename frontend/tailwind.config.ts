import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        recessed: 'var(--bg-recessed)',
        'border-subtle': 'var(--border-subtle)',
        'border-strong': 'var(--border-strong)',
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        lime: {
          DEFAULT: 'var(--accent-lime)',
          hover: 'var(--accent-lime-hover)',
          soft: 'var(--accent-lime-soft)',
          ink: 'var(--accent-lime-ink)',
        },
        purple: {
          DEFAULT: 'var(--accent-purple)',
          bright: 'var(--accent-purple-bright)',
          soft: 'var(--accent-purple-soft)',
        },
        emerald: {
          accent: 'var(--accent-emerald)',
        },
        amber: {
          accent: 'var(--accent-amber)',
        },
        danger: 'var(--status-danger)',
      },
      borderRadius: {
        card: '1.125rem',
        tile: '0.875rem',
      },
      boxShadow: {
        'glow-lime': '0 0 28px -6px var(--accent-lime-glow)',
        'glow-purple': '0 0 28px -6px var(--accent-purple-glow)',
        card: '0 8px 32px -16px rgba(0, 0, 0, 0.65)',
      },
    },
  },
  plugins: [],
}

export default config
