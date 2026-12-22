/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        app: 'var(--bg)',
        elevated: 'var(--bg-elevated)',
        surface: 'var(--surface)',
        surface2: 'var(--surface-2)',
        line: 'var(--border)',
        ink: 'var(--text)',
        inkDim: 'var(--text-dim)',
        accent: 'var(--accent)',
        accentSoft: 'var(--accent-soft)',
        accentText: 'var(--accent-text)',
        ok: 'var(--success)',
        warn: 'var(--warning)',
        bad: 'var(--error)',
      },
    },
  },
  plugins: [],
};
