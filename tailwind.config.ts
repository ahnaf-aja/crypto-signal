import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0B0E11",
        panel: "#11151B",
        card: "#151A21",
        line: "#242B35",
        up: "#16C784",
        down: "#EA3943",
        accent: "#F0B90B",
      },
    },
  },
  plugins: [],
};
export default config;
