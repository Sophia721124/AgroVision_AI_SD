/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f0f7f3',
          100: '#daece1',
          200: '#b7d9c6',
          300: '#88bfa2',
          400: '#579e7a',
          500: '#35805c',
          600: '#256647',
          700: '#1d5139',
          800: '#18412f',
          900: '#143527',
          950: '#0a1e16',
        },
        earth: {
          50: '#faf8f5',
          100: '#f2ede4',
          200: '#e4d9c7',
          300: '#d2bfa2',
          400: '#be9f79',
          500: '#ae875b',
          600: '#9c724b',
          700: '#815b3e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
