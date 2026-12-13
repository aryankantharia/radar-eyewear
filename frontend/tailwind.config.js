export default {content: [
  './index.html',
  './src/**/*.{js,ts,jsx,tsx}'
],
  theme: {
    extend: {
      colors: {
        paper: '#FBF7F1',
        surface: {
          DEFAULT: '#FFFFFF',
          50: '#FBF7F1',
          100: '#F4EFE6',
          200: '#E7DFD1'
        },
        ink: {
          DEFAULT: '#211C17',
          950: '#16120E',
          900: '#211C17',
          800: '#2D2720',
          700: '#3A332B',
          600: '#534A40',
          500: '#6F6559',
          400: '#8F8476',
          300: '#B3A899',
          200: '#DCD3C4',
          100: '#EFE9DE'
        },
        line: '#E7DFD1',
        primary: {
          DEFAULT: '#4D7C0F',
          50: '#F5F8EE',
          100: '#E9F2D8',
          200: '#D4E5B2',
          300: '#B5D37E',
          400: '#7BA834',
          500: '#4D7C0F',
          600: '#4D7C0F',
          700: '#3F660C',
          800: '#32520A',
          900: '#263E07',
          950: '#182804'
        },
        accent: {
          DEFAULT: '#4D7C0F',
          50: '#F5F8EE',
          100: '#E9F2D8',
          200: '#D4E5B2',
          300: '#B5D37E',
          400: '#7BA834',
          500: '#4D7C0F',
          600: '#4D7C0F',
          700: '#3F660C',
          800: '#32520A',
          900: '#263E07',
          950: '#182804'
        },
        scan: {
          DEFAULT: '#4D7C0F',
          50: '#F5F8EE',
          100: '#E9F2D8',
          200: '#D4E5B2',
          300: '#B5D37E',
          400: '#7BA834',
          500: '#4D7C0F',
          600: '#4D7C0F',
          700: '#3F660C',
          800: '#32520A',
          900: '#263E07',
          950: '#182804'
        },
        success: { DEFAULT: '#3F7D53', 100: '#E4F1E7' },
        error: { DEFAULT: '#C0392B', 100: '#FBE7E4' },
        warning: { DEFAULT: '#B8860B', 100: '#FBF1D8' }
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        primary: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        secondary: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        soft: '0 1px 2px rgba(33,28,23,0.06), 0 8px 24px -12px rgba(33,28,23,0.12)',
        lift: '0 4px 10px rgba(33,28,23,0.08), 0 16px 40px -16px rgba(33,28,23,0.18)'
      }
    }
  }
}
