/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        // One family for everything (DESIGN.md).
        sans: ['"Schibsted Grotesk"', '"Schibsted Fallback"', 'system-ui', 'sans-serif'],
      },
      // The type scale (DESIGN.md). Use these, not text-[Npx].
      fontSize: {
        caption: ['12px', { lineHeight: '16px' }],
        small: ['14px', { lineHeight: '20px' }],
        body: ['16px', { lineHeight: '26px' }],
        title: ['20px', { lineHeight: '28px', letterSpacing: '-0.01em' }],
        heading: ['28px', { lineHeight: '34px', letterSpacing: '-0.015em' }],
        display: ['44px', { lineHeight: '48px', letterSpacing: '-0.025em' }],
        // Landing headline only.
        hero: ['68px', { lineHeight: '68px', letterSpacing: '-0.04em' }],
      },
      colors: {
        // Theme tokens: CSS variables that switch with light and dark.
        bg: 'rgb(var(--color-bg) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-hover': 'rgb(var(--color-surface-hover) / <alpha-value>)',
        txt: 'rgb(var(--color-text) / <alpha-value>)',
        bdr: 'rgb(var(--color-border) / <alpha-value>)',
        'bdr-strong': 'rgb(var(--color-border-strong) / <alpha-value>)',
        overlay: 'rgb(var(--color-overlay) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        redline: 'rgb(var(--color-redline) / <alpha-value>)',
        live: 'rgb(var(--color-live) / <alpha-value>)',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'overlay-in': 'fadeIn 0.18s ease-out',
        'modal-in': 'modalIn 0.18s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        modalIn: {
          '0%': { transform: 'translateY(12px) scale(0.97)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
