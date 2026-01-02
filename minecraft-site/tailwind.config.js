/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'mc-sky': '#87CEEB', // Classic Minecraft sky blue
        'mc-grass': '#567D46',
      },
      fontFamily: {
        // We will add a pixel font later
        'pixel': ['monospace'], 
      }
    },
  },
  plugins: [],
}