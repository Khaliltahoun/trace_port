import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // OCP brand
        ocp: {
          50: '#EAF6EE',
          100: '#CDE9D6',
          200: '#9BD3AC',
          300: '#6ABD83',
          400: '#3CA75D',
          500: '#00A651', // primary
          600: '#008944',
          700: '#006837', // forest
          800: '#054C2A',
          900: '#08321F',
        },
        gold: {
          DEFAULT: '#B89B47',
          dark: '#8E7531',
          light: '#D9BD6A',
        },
        // Editorial paper neutrals
        bone: {
          50: '#FAFAF6',
          100: '#F4F1E8',
          200: '#E8E3D2',
          300: '#D6CFB8',
          400: '#A8A18A',
          500: '#6F6A57',
          600: '#4D493B',
          700: '#2E2C24',
        },
        ink: '#0B0F0C',
        signal: {
          red: '#B91C1C',
          amber: '#C2820B',
          green: '#15803D',
          blue: '#1E5A8A',
        },
      },
      fontFamily: {
        sans: ['Calibri', 'var(--font-calibri)', 'Carlito', 'Segoe UI', 'Arial', 'sans-serif'],
        display: ['Calibri', 'var(--font-calibri)', 'Carlito', 'Segoe UI', 'Arial', 'sans-serif'],
        mono: ['Calibri', 'var(--font-calibri)', 'Carlito', 'Segoe UI', 'Arial', 'sans-serif'],
      },
      letterSpacing: {
        'micro': '0.18em',
        'macro': '0.04em',
      },
      boxShadow: {
        'rule': 'inset 0 -1px 0 rgba(11,15,12,0.10)',
      },
    },
  },
  plugins: [],
};

export default config;
