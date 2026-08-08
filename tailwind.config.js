/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Brand: deep navy blue — sampled from the real GariDekho logo mark.
        // (Previously a placeholder indigo/violet before the client shared
        // their actual branding — now grounded in the real logo colors.)
        brand: {
          50: '#eef4f9',
          100: '#dbe9f2',
          200: '#b0cbdf',
          300: '#7fa8c8',
          400: '#4d7fa8',
          500: '#2c5c86',
          600: '#123F63', // primary — matches the logo's navy ring/wordmark
          700: '#0e3251',
          800: '#0b2740',
          900: '#081d30',
          950: '#04111c',
        },
        // Accent: the logo's marigold-orange background.
        accent: {
          50: '#fff8ed',
          100: '#fdeecb',
          200: '#fbd992',
          300: '#f8bd58',
          400: '#f4a12f',
          500: '#EB8A1E', // primary — sampled from the logo background
          600: '#cc6f0f',
          700: '#a8570d',
          800: '#874511',
          900: '#6f3a11',
        },
        ink: {
          50: '#f7f7f9',
          100: '#eeeef2',
          200: '#d9d9e2',
          300: '#b6b6c4',
          400: '#8c8ca1',
          500: '#6c6c83',
          600: '#54546a',
          700: '#434356',
          800: '#2c2c3a',
          900: '#1a1a24',
          950: '#101017',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(26 26 36 / 0.04), 0 1px 6px -1px rgb(26 26 36 / 0.06)',
        'card-hover': '0 4px 10px -2px rgb(26 26 36 / 0.08), 0 8px 24px -4px rgb(26 26 36 / 0.10)',
        popover: '0 10px 40px -8px rgb(26 26 36 / 0.22)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      animation: {
        'fade-in': 'fadeIn .35s ease-out',
        'slide-up': 'slideUp .35s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        slideUp: { '0%': { opacity: 0, transform: 'translateY(8px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};
