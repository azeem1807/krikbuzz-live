/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        carbon: "rgb(var(--kb-carbon) / <alpha-value>)",
        "slate-rail": "rgb(var(--kb-slate-rail) / <alpha-value>)",
        hairline: "rgb(var(--kb-hairline) / <alpha-value>)",
        bone: "rgb(var(--kb-bone) / <alpha-value>)",
        "bone-muted": "rgb(var(--kb-bone-muted) / <alpha-value>)",
        ink: "rgb(var(--kb-ink) / <alpha-value>)",
        "ink-muted": "rgb(var(--kb-ink-muted) / <alpha-value>)",
        crimson: "rgb(var(--kb-crimson) / <alpha-value>)",
        "amber-flood": "rgb(var(--kb-amber) / <alpha-value>)",
        turf: "rgb(var(--kb-turf) / <alpha-value>)",
      },
      fontFamily: {
        display: ['"Barlow Condensed"', "system-ui", "sans-serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
