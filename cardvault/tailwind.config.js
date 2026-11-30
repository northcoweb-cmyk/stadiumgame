/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#07080a',
          900: '#0c0d10',
          850: '#111216',
          800: '#16181d',
          750: '#1b1e24',
          700: '#22252c',
          600: '#2d3139',
          500: '#3d424c',
          400: '#5a606b',
          300: '#8a909b',
          200: '#b7bcc5',
          100: '#e3e6ea',
        },
        silver: { DEFAULT: '#c9ced6', dim: '#8f96a1' },
        gold: { DEFAULT: '#c8a961', light: '#e6cf8f', dim: '#8d7640', deep: '#5e4c22' },
        gain: '#4fbf8a',
        loss: '#e06a6a',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Oswald"', '"SF Pro Display"', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: { card: '14px', xl2: '20px' },
      boxShadow: {
        card: '0 10px 30px -10px rgba(0,0,0,0.7), 0 2px 6px rgba(0,0,0,0.5)',
        panel: '0 1px 0 rgba(255,255,255,0.04) inset, 0 12px 32px -16px rgba(0,0,0,0.8)',
        gold: '0 0 0 1px rgba(200,169,97,0.35), 0 10px 40px -10px rgba(200,169,97,0.35)',
      },
      letterSpacing: { label: '0.14em' },
    },
  },
  plugins: [],
};
