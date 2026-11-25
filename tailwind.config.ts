import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Rojo del logo de ArcoMob. Lo usa el CRM (único acento sobre blancos y grises).
        brand: {
          50: '#fef2f2',
          100: '#fde3e4',
          200: '#fbcbcd',
          300: '#f6a1a5',
          400: '#ee6a71',
          500: '#e3323b',
          600: '#e1141e',
          700: '#bb0f18',
          800: '#9a1118',
          900: '#80141a',
        },
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
      },
      keyframes: {
        typingDot: {
          '0%, 60%, 100%': { transform: 'translateY(0)', opacity: '0.4' },
          '30%': { transform: 'translateY(-3px)', opacity: '1' },
        },
      },
      animation: {
        'typing-dot': 'typingDot 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
export default config
