/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Tight Variable"', "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        serif: ['"Instrument Serif"', "ui-serif", "Georgia", "serif"],
        mono: ['"JetBrains Mono Variable"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        ink: { DEFAULT: "#0a0a0a", 2: "#161616", 3: "#222222" },
        paper: { DEFAULT: "#fafaf7", 2: "#f1f0eb" },
      },
      letterSpacing: { tightest: "-0.045em" },
      opacity: { 12: "0.12", 92: "0.92", 7: "0.07" },
      screens: { xs: "390px" },
    },
  },
  plugins: [],
};
