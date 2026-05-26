/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: '#0a0f1a',
        surface: '#111827',
        card: '#1a2235',
        border: '#1e2d45',
        accent: '#38bdf8',
        success: '#34d399',
        warning: '#fbbf24',
        danger: '#f87171',
      }
    }
  },
  plugins: []
}
