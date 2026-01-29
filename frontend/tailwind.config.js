/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        ding: {
          green: '#57cc99',
          purple: '#7c3aed',
          blue: '#2563eb',
          ink: '#0f172a',
          mist: '#f8fafc',
        },
      },
      backgroundImage: {
        'ding-gradient': 'linear-gradient(120deg, #57cc99, #7c3aed 45%, #2563eb 85%)',
      },
      boxShadow: {
        card: '0 10px 35px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [require('@tailwindcss/forms')],
};
