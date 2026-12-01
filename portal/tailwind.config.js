/** Design tokens for the Shree Digitax portals (partner now, admin later). */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 50: '#F0F3F8', 100: '#DCE3EE', 200: '#B9C6DB', 300: '#8EA2C2', 400: '#5F7AA6', 500: '#3F5C8A', 600: '#2B456F', 700: '#1D3254', 800: '#152745', 900: '#0F1E36', 950: '#0A1527' },
        gold: { 50: '#FBF6EA', 100: '#F6EEDB', 200: '#EBDDB9', 300: '#DEC78E', 400: '#D1B176', 500: '#C6A15B', 600: '#A9853F', 700: '#82651F', 800: '#5F4A17' },
        ivory: { DEFAULT: '#FBF8F1', 100: '#F6F2E8', 200: '#EEE8D8' },
        canvas: '#F5F4F0',
        line: '#E4E1D8',
        ink: { DEFAULT: '#0F1E36', soft: '#44536A', muted: '#5B6678' },
        success: { 50: '#E9F6EF', 600: '#1F7A4D', 700: '#17603C' },
        warning: { 50: '#FFF4DA', 600: '#8A5A00', 700: '#6F4800' },
        danger: { 50: '#FDECEA', 600: '#B42318', 700: '#912018' },
        info: { 50: '#E8F0FB', 600: '#1F4E8C', 700: '#183E70' },
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'Times New Roman', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.75rem', '1.1rem'], sm: ['0.875rem', '1.35rem'], base: ['1rem', '1.6rem'],
        lg: ['1.125rem', '1.75rem'], xl: ['1.25rem', '1.8rem'], '2xl': ['1.5rem', '2rem'],
        '3xl': ['1.875rem', '2.3rem'], '4xl': ['2.25rem', '2.6rem'],
      },
      borderRadius: { lg: '0.75rem', xl: '1rem', '2xl': '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(15,30,54,.04), 0 8px 24px -12px rgba(15,30,54,.12)',
        pop: '0 12px 40px -8px rgba(15,30,54,.28)',
        ring: '0 0 0 3px rgba(198,161,91,.55)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'pop-in': { from: { opacity: '0', transform: 'translateY(6px) scale(.98)' }, to: { opacity: '1', transform: 'none' } },
        'slide-left': { from: { transform: 'translateX(100%)' }, to: { transform: 'none' } },
        'slide-right': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-in': 'fade-in .18s ease-out both',
        'pop-in': 'pop-in .18s ease-out both',
        'slide-left': 'slide-left .22s cubic-bezier(.2,.8,.2,1) both',
        'slide-right': 'slide-right .22s cubic-bezier(.2,.8,.2,1) both',
      },
    },
  },
  plugins: [],
};
