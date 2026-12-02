export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        brand: { DEFAULT: '#581c87', dark: '#4c1d95', deep: '#3b0764', ink: '#1e1035', night: '#2e1065' },
        neon: { pink: '#ec4899', magenta: '#d946ef' },
        lilac: { 50: '#faf5ff', 100: '#f3e8ff', 200: '#e9d5ff', 300: '#d8b4fe', 400: '#c084fc' }
      },
      boxShadow: {
        glow: '0 0 35px rgba(236,72,153,0.55)',
        card: '0 10px 30px rgba(88,28,135,0.18)',
        btn: '0 10px 22px rgba(88,28,135,0.35)'
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0) rotate(0deg)' }, '50%': { transform: 'translateY(-14px) rotate(6deg)' } },
        ripple: { '0%': { transform: 'scale(.5)', opacity: '.8' }, '100%': { transform: 'scale(1.7)', opacity: '0' } },
        beat: { '0%,100%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.12)' } },
        pop: { '0%': { transform: 'scale(.85)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        slideIn: { '0%': { transform: 'translateY(16px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } }
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        ripple: 'ripple 3s ease-out infinite',
        beat: 'beat 1.6s ease-in-out infinite',
        pop: 'pop .25s ease-out',
        slideIn: 'slideIn .3s ease-out'
      }
    }
  },
  plugins: []
}
