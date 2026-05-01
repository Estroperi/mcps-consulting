import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // MCPS brand — corporate maroon system
        maroon: {
          50: "#fdf3f4",
          100: "#fbe6e9",
          200: "#f5c2cb",
          300: "#ec96a5",
          400: "#dd6378",
          500: "#c93a55",
          600: "#a82742",
          700: "#8b1e3f",
          800: "#7c1d2e",
          900: "#5a1322",
          950: "#360912",
        },
        // Cream — the new "white" of the site. Warm, not sterile.
        cream: {
          50: "#fbf4ea",
          100: "#f7eada",
          200: "#f0d8b9",
          300: "#e6c393",
          400: "#daa769",
        },
        // Blush — used for cards & input surfaces. Slightly pink-warm
        // off-white that always reads as "lit from a window", not bleached.
        blush: {
          50: "#fff8f4",
          100: "#fdeee5",
          200: "#fbd9c8",
        },
        gold: {
          400: "#dba85b",
          500: "#c08a30",
          600: "#9c6e22",
        },
        ink: {
          50: "#f6f2eb",
          100: "#ece5d8",
          400: "#5b5752",
          700: "#28241f",
          900: "#16130f",
        },
      },
      fontFamily: {
        display: ['"Fraunces"', "ui-serif", "Georgia", "serif"],
        sans: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      fontSize: {
        "display-xl": ["clamp(3rem, 7vw, 6.25rem)", { lineHeight: "1.02", letterSpacing: "-0.03em" }],
        "display-lg": ["clamp(2.25rem, 5vw, 4rem)", { lineHeight: "1.05", letterSpacing: "-0.025em" }],
        "display-md": ["clamp(1.75rem, 3.5vw, 2.75rem)", { lineHeight: "1.1", letterSpacing: "-0.02em" }],
      },
      backgroundImage: {
        "grain": "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.07 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        "gradient-brand": "linear-gradient(135deg, #7c1d2e 0%, #8b1e3f 45%, #c08a30 100%)",
        "gradient-warm":
          "radial-gradient(ellipse at 0% 0%, rgba(192,138,48,0.20) 0%, transparent 55%), radial-gradient(ellipse at 100% 0%, rgba(168,39,66,0.18) 0%, transparent 55%), radial-gradient(ellipse at 50% 100%, rgba(218,167,105,0.18) 0%, transparent 60%)",
        "shimmer": "linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.55) 50%, transparent 70%)",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(22,19,15,0.04), 0 8px 24px -8px rgba(22,19,15,0.10)",
        card: "0 2px 6px rgba(124,29,46,0.04), 0 18px 40px -16px rgba(124,29,46,0.18)",
        glow: "0 0 0 1px rgba(139,30,63,0.20), 0 18px 50px -12px rgba(139,30,63,0.45)",
        "warm-glow":
          "0 1px 2px rgba(124,29,46,0.06), 0 24px 60px -20px rgba(192,138,48,0.30), 0 8px 24px -10px rgba(124,29,46,0.18)",
      },
      animation: {
        "fade-up": "fadeUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fadeIn 0.6s ease-out both",
        "marquee": "marquee 40s linear infinite",
        "shimmer": "shimmer 2.4s linear infinite",
        "blob": "blob 16s ease-in-out infinite",
        "blob-slow": "blob 26s ease-in-out infinite",
        "pulse-ring": "pulseRing 2.4s cubic-bezier(0.4,0,0.6,1) infinite",
        "aurora": "aurora 22s ease infinite",
        "drift": "drift 14s ease-in-out infinite",
        "float": "float 6s ease-in-out infinite",
        "tilt": "tilt 8s ease-in-out infinite",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        blob: {
          "0%, 100%": { transform: "translate(0,0) scale(1)" },
          "33%": { transform: "translate(40px,-30px) scale(1.07)" },
          "66%": { transform: "translate(-25px,25px) scale(0.95)" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.85)", opacity: "0.7" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
        aurora: {
          "0%, 100%": {
            transform: "translate3d(0,0,0) rotate(0deg)",
            backgroundPosition: "0% 50%",
          },
          "50%": {
            transform: "translate3d(0,-2%,0) rotate(0.5deg)",
            backgroundPosition: "100% 50%",
          },
        },
        drift: {
          "0%, 100%": { transform: "translate(0,0)" },
          "50%": { transform: "translate(2%, -2%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        tilt: {
          "0%, 100%": { transform: "rotate(-1deg)" },
          "50%": { transform: "rotate(1deg)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
