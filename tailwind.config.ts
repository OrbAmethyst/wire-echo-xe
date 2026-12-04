import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        pink: "#E5006E",
        purple: "#6D28D9",
        ink: "#222222",
        body: "#444444",
        muted: "#666666",
        line: "#E5E7EB",
        cream: "#FFF6E6",
      },
      fontFamily: {
        display: ["var(--font-halyard-display)", "sans-serif"],
        text: ["var(--font-halyard-text)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
