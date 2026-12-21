/** 색은 src/styles/main.css의 CSS 변수에서 온다. 여기서는 이름만 잇는다. */
import { fileURLToPath } from 'node:url'

const v = (name) => `rgb(var(--${name}) / <alpha-value>)`
const here = (p) => fileURLToPath(new URL(p, import.meta.url)).replace(/\\/g, '/')

export default {
  content: [here('./index.html'), here('./src') + '/**/*.{vue,js}'],
  darkMode: 'class',
  // 올림(hover) 모양은 마우스가 있는 기기에서만 낸다. 터치 화면에서는 누른 뒤에 올림 모양이 남는다.
  future: { hoverOnlyWhenSupported: true },
  // 상태 색 클래스는 `tone-${값}`처럼 조립해서 쓰므로 항상 만들어 둔다.
  safelist: [{ pattern: /^tone-(neutral|brand|ok|warn|bad|live)$/ }],
  theme: {
    // 화면 폭 분기(sm ~ 2xl)는 Tailwind 기본값을 쓴다. 2026-12-19 ~ 12-21 에는 1366px 보다 좁은 창을 통째로 줄이며 분기를 늘 켜 두었다(사용자 지시로 되돌림)
    extend: {
      fontFamily: {
        sans: ['Pretendard Variable', 'Pretendard', 'system-ui', '-apple-system', 'Segoe UI', 'Malgun Gothic', 'sans-serif'],
      },
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        sunken: v('sunken'),
        line: v('line'),
        ink: v('ink'),
        sub: v('sub'),
        faint: v('faint'),
        brand: { DEFAULT: v('brand'), soft: v('brand-soft'), ink: v('brand-ink') },
        ok: { DEFAULT: v('ok'), soft: v('ok-soft') },
        warn: { DEFAULT: v('warn'), soft: v('warn-soft') },
        bad: { DEFAULT: v('bad'), soft: v('bad-soft') },
        live: { DEFAULT: v('live'), soft: v('live-soft') },
        'on-tone': v('on-tone'),
        scrim: v('scrim'),
        pole: { a: v('pole-a'), b: v('pole-b') },
      },
      boxShadow: {
        card: 'none',
        pop: '0 8px 24px -6px rgb(var(--shadow-ink) / 0.16), 0 0 0 1px rgb(var(--shadow-ink) / 0.05)',
      },
      keyframes: {
        rise: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        // 창: 아무것도 없는 데서 나오지 않게 조금 작은 크기에서 시작한다. 가운데에서 커진다
        pop: { from: { opacity: 0, transform: 'scale(0.97)' }, to: { opacity: 1, transform: 'none' } },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        // 알림: 나오는 쪽(아래)에서 제 높이만큼 올라온다
        toast: { from: { opacity: 0, transform: 'translateY(100%)' }, to: { opacity: 1, transform: 'none' } },
        pulseDot: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } },
      },
      animation: {
        rise: 'rise .22s cubic-bezier(0.23, 1, 0.32, 1) both',
        pop: 'pop .2s cubic-bezier(0.23, 1, 0.32, 1) both',
        fade: 'fade .18s ease both',
        toast: 'toast .4s ease both',
        dot: 'pulseDot 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
