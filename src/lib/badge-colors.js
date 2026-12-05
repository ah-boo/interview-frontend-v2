// 이름 배지(페르소나)의 색. 코드 관리의 "배지 색"(BADGE_COLOR) 그룹에서 읽는다(API 명세 16장. 2026-12-04).
// 코드의 추가 내용 1 = 밝은 화면의 색, 2 = 어두운 화면의 색(RGB "20 40 160").
// 쓰는 법: <span class="badge tone-code" :style="badgeStyle(code)">. 색을 아직 읽지 못했거나 없는 코드 · 색을 적지 않은 코드는 회색 점으로 그린다.
// 처음 쓰일 때 한 번 읽어 둔다. 코드 관리에서 "배지 색" 그룹을 고치면 loadBadgeColors(true) 로 다시 읽는다.
import { reactive } from 'vue'
import { codeApi } from '@/api/index.js'

export const BADGE_COLOR_GROUP = 'BADGE_COLOR'

const state = reactive({ byCode: {} })
let loading = null

/** "배지 색" 코드를 읽어 둔다. force 가 아니면 한 번만 읽는다. 실패하면 회색 점으로 남고, 다음에 다시 읽는다. */
export function loadBadgeColors(force = false) {
  if (loading && !force) return loading
  const job = codeApi
    .codes(BADGE_COLOR_GROUP)
    .then((r) => {
      state.byCode = Object.fromEntries(r.items.map((c) => [c.code, { name: c.name, light: c.extras[0], dark: c.extras[1] }]))
    })
    .catch(() => {
      if (loading === job) loading = null
    })
  loading = job
  return job
}

/** 밝은 화면 · 어두운 화면의 색을 배지에 넘기는 모양(.tone-code 가 읽는다). 색이 없으면 null(회색 점) */
export const toneVars = (light, dark) => (light ? { '--tone-light': light, '--tone-dark': dark || light } : null)

/** 배지 색 코드의 모양. 읽어 둔 것이 없으면 읽기 시작하고, 읽히면 화면이 다시 그려진다 */
export function badgeStyle(code) {
  if (!loading) loadBadgeColors()
  const c = state.byCode[code]
  return c ? toneVars(c.light, c.dark) : null
}

/** 배지 색 코드의 이름(예: 남색). 모르면 코드 값 그대로 */
export const badgeColorName = (code) => state.byCode[code]?.name || code || ''
