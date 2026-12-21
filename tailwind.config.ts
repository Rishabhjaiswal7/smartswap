import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        swiggy: {
          orange: '#FC8019',
          'orange-hover': '#E86F0C',
          'orange-light': '#FFF2E7',
          green: '#1BA672',
          'green-dark': '#158258',
          'green-light': '#E9F7F1',
          rating: '#219653',
          veg: '#0F8A65',
          nonveg: '#E43B4F',
          ink: '#02060C',
          body: '#3D4152',
          muted: '#686B78',
          subtle: '#93959F',
          border: '#E9E9EB',
          canvas: '#F1F2F6',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        nav: '0 15px 40px -20px rgba(40,44,63,0.15)',
        card: '0 4px 16px rgba(40,44,63,0.06)',
        'card-hover': '0 10px 28px rgba(40,44,63,0.12)',
        swap: '0 6px 24px rgba(27,166,114,0.12)',
      },
    },
  },
  plugins: [],
};

export default config;
