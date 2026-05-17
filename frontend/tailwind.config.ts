import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        bg1: 'var(--bg-1)',
        bg2: 'var(--bg-2)',
        bg3: 'var(--bg-3)',
        bg4: 'var(--bg-4)',
        border: 'var(--border)',
        'border-strong': 'var(--border-strong)',
        t1: 'var(--t1)',
        t2: 'var(--t2)',
        t3: 'var(--t3)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        'accent-dim': 'var(--accent-dim)',
        success: 'var(--success)',
        'success-dim': 'var(--success-dim)',
        warn: 'var(--warn)',
        'warn-dim': 'var(--warn-dim)',
        err: 'var(--err)',
        'err-dim': 'var(--err-dim)',
      },
    },
  },
  plugins: [],
} satisfies Config;
