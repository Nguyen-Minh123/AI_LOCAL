/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/renderer/**/*.{ts,tsx,css}'],
  theme: {
    extend: {
      colors: {
        ide: {
          bg: 'var(--ide-bg)',
          sidebar: 'var(--ide-sidebar)',
          editor: 'var(--ide-editor)',
          panel: 'var(--ide-panel)',
          hover: 'var(--ide-hover)',
          active: 'var(--ide-active)',
          border: 'var(--ide-border)',
          text: 'var(--ide-text)',
          muted: 'var(--ide-muted)',
          accent: 'var(--ide-accent)',
          accentHover: 'var(--ide-accent-hover)',
          accentText: 'var(--ide-accent-text)',
          codeBg: 'var(--ide-code-bg)',
          danger: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"Cascadia Code"', '"JetBrains Mono"', '"Fira Code"', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
