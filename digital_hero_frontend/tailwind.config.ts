import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#111318',
        stonebase: '#F4F1EA',
        cream: '#FAF8F5',
        forest: {
          DEFAULT: '#1B4332',
          light: '#2D6A4F',
        },
        copper: {
          DEFAULT: '#C87D32',
          bright: '#D95D24',
        },
        rule: '#DEDAD0',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Space Grotesk', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
