// 이름 배지(질문 스타일)의 색. 고정 목록이다(2026-12-15. 코드 관리를 없앴다. 백엔드 enum BadgeColor 와 같게 둔다. API 명세 2.12).
// light = 밝은 화면의 색, dark = 어두운 화면의 색(RGB "20 40 160").
// 쓰는 법: <span class="badge tone-code" :style="badgeStyle(code)">. 목록에 없는 코드는 회색 점으로 그린다.

/** 고를 수 있는 배지 색, 순서대로 */
export const BADGE_COLORS = [
  { code: 'NAVY', name: '남색', light: '20 40 160', dark: '116 148 255' },
  // 초록은 상태 색(--ok. '사용 중' · '생성')과 같은 값이었고 청록과도 거의 같아 보였다. 2026-12-18 에 잎사귀 쪽 초록으로 옮겼다(백엔드 BadgeColor 와 함께)
  { code: 'GREEN', name: '초록', light: '34 136 51', dark: '96 205 110' },
  { code: 'GRAY', name: '회색', light: '139 149 161', dark: '112 117 128' },
  { code: 'TEAL', name: '청록', light: '13 128 140', dark: '45 190 200' },
  { code: 'SKY', name: '하늘', light: '2 132 199', dark: '56 189 248' },
  { code: 'VIOLET', name: '보라', light: '109 40 217', dark: '167 139 250' },
  { code: 'PLUM', name: '자주', light: '147 51 160', dark: '214 120 220' },
  { code: 'OLIVE', name: '올리브', light: '101 120 20', dark: '170 190 70' },
  { code: 'BROWN', name: '갈색', light: '120 80 50', dark: '196 150 110' },
  { code: 'SLATE', name: '청회색', light: '71 85 105', dark: '148 163 184' },
]
const byCode = Object.fromEntries(BADGE_COLORS.map((c) => [c.code, c]))

/** 밝은 화면 · 어두운 화면의 색을 배지에 넘기는 모양(.tone-code 가 읽는다). 색이 없으면 null(회색 점) */
export const toneVars = (light, dark) => (light ? { '--tone-light': light, '--tone-dark': dark || light } : null)

/** 배지 색 코드의 모양. 목록에 없으면 null(회색 점) */
export function badgeStyle(code) {
  const c = byCode[code]
  return c ? toneVars(c.light, c.dark) : null
}

/** 배지 색 코드의 이름(예: 남색). 모르면 코드 값 그대로 */
export const badgeColorName = (code) => byCode[code]?.name || code || ''
