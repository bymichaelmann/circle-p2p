import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#0f0f1a",
          light: "#1a1a2e",
          lighter: "#252540",
        },
        accent: {
          DEFAULT: "#6c5ce7",
          hover: "#5a4bd6",
          glow: "#8b7cf7",
        },
        positive: "#00d68f",
        warning: "#ffaa00",
        danger: "#ff4757",
      },
    },
  },
  plugins: [],
};

export default config;
