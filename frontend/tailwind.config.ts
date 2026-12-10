import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#070D19",
          900: "#0F172A",
          800: "#1E293B",
          700: "#334155",
        },
        brand: {
          blue: "#1D4ED8",
          blueDark: "#1E40AF",
          teal: "#0D9488",
        },
      },
      borderRadius: {
        DEFAULT: "6px",
        md: "6px",
        lg: "6px",
      },
    },
  },
  plugins: [],
};

export default config;
