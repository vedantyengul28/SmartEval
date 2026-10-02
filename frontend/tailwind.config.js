// Semantic colors read from CSS variables (see index.css) so a dark theme
// can be added later by defining the same variables under `.dark`.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: [
  './index.html',
  './src/**/*.{js,ts,jsx,tsx}'
],
  theme: {
    extend: {
      colors: {
        canvas: token('canvas'),
        surface: token('surface'),
        subtle: token('subtle'),
        line: { DEFAULT: token('line'), strong: token('line-strong') },
        ink: { DEFAULT: token('ink'), soft: token('ink-soft'), muted: token('ink-muted') },
        accent: { DEFAULT: token('accent'), hover: token('accent-hover'), soft: token('accent-soft') },
        ai: { DEFAULT: token('ai'), soft: token('ai-soft') },
        success: { DEFAULT: token('success'), soft: token('success-soft') },
        warning: { DEFAULT: token('warning'), soft: token('warning-soft') },
        danger: { DEFAULT: token('danger'), soft: token('danger-soft') },
        info: { DEFAULT: token('info'), soft: token('info-soft') },
        navy: {
          50: '#F1F4F8',
          100: '#E2E8F0',
          200: '#C9D3E0',
          300: '#A3B1C4',
          400: '#7587A0',
          500: '#53657F',
          600: '#3A4C66',
          700: '#26384F',
          800: '#18283D',
          900: '#0F1B2D',
          950: '#09121F',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(15 27 45 / 0.05)',
        pop: '0 18px 40px -12px rgb(15 27 45 / 0.22), 0 2px 6px -1px rgb(15 27 45 / 0.06)',
      },
      transitionTimingFunction: {
        snappy: 'cubic-bezier(0.23, 1, 0.32, 1)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        shimmer: 'shimmer 1.5s infinite',
      },
    },
  },
};
