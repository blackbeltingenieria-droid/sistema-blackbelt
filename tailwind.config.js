/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Blackbelt design system palette ──────────────────────────────
        ink:        '#15130F',
        canvas:     '#F6F3EC',
        paper:      '#FFFFFF',
        gold:       '#C79A3A',
        rust:       '#B0532A',
        'ink-soft': '#6B6659',
        'ink-muted':'#55504A',
        line:       '#E4DFD3',
        // Estados con contraste AA
        ok:         '#3F6B2A',
        'ok-bg':    '#EEF3E8',
        alerta:     '#A85A1F',
        'alerta-bg':'#FBF1E6',
        peligro:    '#9A4522',
        'peligro-bg':'#FBF1EC',
        // ── Belt-stripe status colors ─────────────────────────────────────
        belt: {
          backlog:    '#E4DFD3',
          por_hacer:  '#D8B13A',
          en_curso:   '#C9742E',
          en_revision:'#6E8B55',
          hecho:      '#15130F',
          // map project statuses to belt colors
          activo:     '#6E8B55',
          finalizado: '#15130F',
          cancelado:  '#B0532A',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        // Cuerpo: la letra nativa de cada dispositivo (Roboto en Android, Segoe UI en Windows,
        // San Francisco en iPhone/Mac): la más nítida y legible en cada pantalla, sin descargas.
        body:    ['system-ui', '-apple-system', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        mono:    ['"IBM Plex Mono"', 'monospace'],
      },
      // Escala de letra legible: 16 px el texto normal en celular (como Gmail en Android) y 15 px en PC.
      // Los valores cambian por tamaño de pantalla en src/tipografia.css (--fs-*).
      fontSize: {
        xs:    ['var(--fs-xs)',   { lineHeight: '1.45' }],
        sm:    ['var(--fs-sm)',   { lineHeight: '1.55' }],
        base:  ['var(--fs-base)', { lineHeight: '1.6' }],
        lg:    ['var(--fs-lg)',   { lineHeight: '1.5' }],
        xl:    ['var(--fs-xl)',   { lineHeight: '1.4' }],
        '2xl': ['var(--fs-2xl)',  { lineHeight: '1.3' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(21,19,15,.05), 0 1px 3px rgba(21,19,15,.04)',
        flota: '0 8px 24px rgba(21,19,15,.14), 0 2px 6px rgba(21,19,15,.08)',
      },
      borderRadius: {
        card: '10px',
      },
      keyframes: {
        'bb-slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to:   { transform: 'translateX(0)' },
        },
        'bb-slide-in-up': {
          from: { transform: 'translateY(24px)', opacity: '0' },
          to:   { transform: 'translateY(0)',    opacity: '1' },
        },
      },
      animation: {
        'bb-slide-in-right': 'bb-slide-in-right 220ms ease-out',
        'bb-slide-in-up':    'bb-slide-in-up 200ms ease-out',
      },
    },
  },
  plugins: [],
};
