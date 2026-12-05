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
        // ─── Brand maroon (kept as accent) ──────────────────────────────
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

        // ─── New base palette: SAND (warm beige, replaces cream as bg) ──
        sand: {
          50: "#f9f0dd",   // page bg — warm cream (between the old honey and plain ivory)
          100: "#f3e4c4",  // beige panels
          200: "#e7cf9c",  // active beige
          300: "#d3ad62",  // mid beige
          400: "#b78c43",  // dark beige
          500: "#8e6a30",  // bronze
          600: "#6f521f",  // deep bronze
        },

        // ─── BONE: lighter beige tier for cards / panels / inputs ──────
        bone: {
          50: "#fffaf0",   // cards: warm white, a clear step lighter than the page
          100: "#f7ebd3",  // input bg / chips
          200: "#ecd9b4",  // borders / dividers
        },

        // ─── COCOA: warm brown for text & dark sections ─────────────────
        cocoa: {
          400: "#8a6c4a",
          600: "#5b4326",
          700: "#3f2e19",
          800: "#2b1f10",
          900: "#1a1108",
        },

        // ─── Cream — kept as alias for legacy class names ───────────────
        cream: {
          50: "#f9f0dd",
          100: "#f3e4c4",
          200: "#e7cf9c",
          300: "#d3ad62",
          400: "#b78c43",
        },

        // ─── Blush — kept as alias mapped to new bone tier ──────────────
        blush: {
          50: "#fffaf0",
          100: "#f7ebd3",
          200: "#ecd9b4",
        },

        gold: {
          400: "#e2b56a",
          500: "#c69337",
          600: "#9c7322",
          700: "#7a5a18",
        },

        // Ember — the actual logo terracotta, deeper than maroon-700
        ember: {
          400: "#b8472a",
          500: "#a73b22",
          600: "#8c2a2a",
          700: "#6c1f1f",
        },

        // Night — cinematic dark cocoa-blue for variety surfaces
        // (avoids the page reading as monochromatic warm beige)
        night: {
          700: "#1f1a14",
          800: "#15110c",
          900: "#0c0907",
        },

        ink: {
          50: "#f4eede",
          100: "#e9dfc6",
          400: "#4a3e31",
          700: "#2d2317",
          900: "#16100a",
        },
      },

      fontFamily: {
        // Backed by next/font variables set on <html> in app/layout.tsx.
        display: ["var(--font-fraunces)", "ui-serif", "Georgia", "serif"],
        sans: ["var(--font-jakarta)", "ui-sans-serif", "system-ui", "sans-serif"],
        script: ["var(--font-fraunces)", "ui-serif", "Georgia", "serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },

      // The standard sizes (Sya, December 2026: the bumped scale looked
      // zoomed in). Display headlines about 15% smaller than before.
      fontSize: {
        "xs": ["0.75rem", { lineHeight: "1.5" }],
        "sm": ["0.875rem", { lineHeight: "1.55" }],
        "base": ["1rem", { lineHeight: "1.65" }],
        "lg": ["1.125rem", { lineHeight: "1.6" }],
        "xl": ["1.25rem", { lineHeight: "1.5" }],
        "2xl": ["1.5rem", { lineHeight: "1.35" }],
        "3xl": ["1.875rem", { lineHeight: "1.25" }],
        "4xl": ["2.25rem", { lineHeight: "1.18" }],
        "display-xl": ["clamp(3rem, 6.8vw, 6rem)", { lineHeight: "1", letterSpacing: "-0.035em" }],
        "display-lg": ["clamp(2.25rem, 4.8vw, 4rem)", { lineHeight: "1.04", letterSpacing: "-0.028em" }],
        "display-md": ["clamp(1.75rem, 3.2vw, 2.6rem)", { lineHeight: "1.08", letterSpacing: "-0.022em" }],
        "display-sm": ["clamp(1.5rem, 2.4vw, 2rem)", { lineHeight: "1.12", letterSpacing: "-0.018em" }],
      },

      backgroundImage: {
        "grain":
          "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.07 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        "gradient-brand":
          "linear-gradient(135deg, #7c1d2e 0%, #a82742 45%, #c69337 100%)",
        "gradient-ember":
          "linear-gradient(135deg, #6c1f1f 0%, #8c2a2a 45%, #b8472a 100%)",
        "gradient-night-gold":
          "linear-gradient(135deg, #0c0907 0%, #15110c 45%, #7a5a18 100%)",
        "gradient-warm":
          "radial-gradient(ellipse at 0% 0%, rgba(198,147,55,0.30) 0%, transparent 55%), radial-gradient(ellipse at 100% 0%, rgba(168,39,66,0.22) 0%, transparent 55%), radial-gradient(ellipse at 50% 100%, rgba(226,181,106,0.30) 0%, transparent 60%)",
        "shimmer":
          "linear-gradient(110deg, transparent 30%, rgba(255,250,240,0.55) 50%, transparent 70%)",
      },

      boxShadow: {
        soft: "0 1px 2px rgba(45,35,23,0.05), 0 8px 24px -8px rgba(45,35,23,0.10)",
        card: "0 1px 2px rgba(45,35,23,0.05), 0 12px 32px -16px rgba(45,35,23,0.16)",
        glow: "0 0 0 1px rgba(139,30,63,0.20), 0 18px 50px -12px rgba(139,30,63,0.45)",
        "warm-glow":
          "0 1px 2px rgba(124,29,46,0.06), 0 24px 60px -20px rgba(198,147,55,0.32), 0 8px 24px -10px rgba(124,29,46,0.18)",
        "deep": "inset 0 1px 0 rgba(255,255,255,0.05), 0 30px 70px -30px rgba(0,0,0,0.45)",
      },

      animation: {
        "fade-up": "fadeUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fadeIn 0.45s ease-out both",
        "marquee": "marquee 40s linear infinite",
        "marquee-slow": "marquee 70s linear infinite",
        "shimmer": "shimmer 2.4s linear infinite",
        "blob": "blob 16s ease-in-out infinite",
        "blob-slow": "blob 26s ease-in-out infinite",
        "pulse-ring": "pulseRing 2.4s cubic-bezier(0.4,0,0.6,1) infinite",
        "aurora": "aurora 22s ease infinite",
        "drift": "drift 14s ease-in-out infinite",
        "float": "float 6s ease-in-out infinite",
        "tilt": "tilt 8s ease-in-out infinite",
        "orbit": "orbit 30s linear infinite",
        "spin-slow": "spin 14s linear infinite",
        "wobble": "wobble 8s ease-in-out infinite",
      },

      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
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
          "50%": { transform: "translateY(-12px)" },
        },
        tilt: {
          "0%, 100%": { transform: "rotate(-1deg)" },
          "50%": { transform: "rotate(1deg)" },
        },
        orbit: {
          "0%": { transform: "rotate(0deg) translateX(40px) rotate(0deg)" },
          "100%": { transform: "rotate(360deg) translateX(40px) rotate(-360deg)" },
        },
        wobble: {
          "0%, 100%": { transform: "translate(0,0) rotate(0deg)" },
          "25%": { transform: "translate(2px,-3px) rotate(-1deg)" },
          "50%": { transform: "translate(-2px,2px) rotate(1deg)" },
          "75%": { transform: "translate(3px,-1px) rotate(-0.5deg)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
