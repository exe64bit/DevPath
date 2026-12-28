/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './views/**/*.ejs',
    './public/js/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        bg: '#0B0F0D',
        sidebar: '#101713',
        card: '#141C17',
        'card-hover': '#19231D',
        accent: '#22C55E',
        'accent-hover': '#16A34A',
        'text-main': '#F3F4F6',
        'text-muted': '#9CA3AF',
        border: '#25342A'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      },
      boxShadow: {
        soft: '0 10px 30px -15px rgba(0, 0, 0, 0.7)'
      }
    }
  },
  plugins: []
};
