import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    // We extend, not replace, so default utilities still work
    extend: {
      colors: {
        // ── Base greys ─────────────────────────────────────────────────
        base: {
          900: "#0D0D0F",
          800: "#141418",
          700: "#1C1C23",
          600: "#2A2A35",
          500: "#3A3A48",
          400: "#52525F",
        },
        // ── Accent palette ─────────────────────────────────────────────
        // Each accent has a DEFAULT (vivid), hover, dim (dark border), muted (bg tint)
        indigo: {
          DEFAULT: "#5B5FEF",
          hover:   "#4B4FDF",
          dim:     "#3D4175",
          muted:   "#1E2052",
        },
        amber: {
          DEFAULT: "#F5A623",
          dim:     "#7A5212",
          muted:   "#2D1E06",
        },
        emerald: {
          DEFAULT: "#34D399",
          dim:     "#065F46",
          muted:   "#052E1C",
        },
        rose: {
          DEFAULT: "#F87171",
          dim:     "#7F1D1D",
          muted:   "#2D0D0D",
        },
        // ── Slate overrides ────────────────────────────────────────────
        slate: {
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["DM Mono", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["0.625rem", { lineHeight: "1rem" }],
      },
    },
  },
  plugins: [],
};

export default config;
