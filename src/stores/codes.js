// 화면이 읽는 코드(2026-12-06 사용자 결정 "권장대로 하자". DB 설계 codes.md 0.1절).
// 코드 값은 프로그램에 고정하고, 화면에 보이는 이름 · 순서 · 배지 색은 코드 관리의 코드 표에서 읽는다.
//   - 읽는 때: 로그인한 뒤 한 번 GET /codes 로 사용 중 · 사용 끔을 모두 받아 기억한다(App.vue). 코드 관리에서 저장하면 그 화면이 다시 받는다(CodesTab.vue).
//     다른 사람이 고친 것은 다음 로그인(또는 새로 고침) 때 보인다.
//   - 읽지 못하면 lib/labels.js 에 적어 둔 이름 · 색으로 보이고, 그것도 없으면 코드 값 글자를 그대로 보인다. 읽기 실패를 따로 알리지 않는다.
//   - 배지 색: 코드의 tone 은 상태 배지 색(STATUS_COLOR) 그룹의 코드다(예 RED). 그 코드의 추가 내용 3(화면 클래스, 예 tone-bad)이 있으면 그 클래스를,
//     없으면 추가 내용 1 · 2의 RGB 로 만든 클래스(tone-c-<코드>)를 쓴다. tone 이 없으면 점 없이 글자만 보인다.
// 화면은 이 파일을 직접 부르지 않고 lib/labels.js 의 labelOf · toneOf · codeOptions · codeOrder 를 쓴다.
import { reactive } from 'vue'
import { codeApi } from '@/api/index.js'

/** groups[그룹 코드][코드 값] = { name, tone, sortOrder, enabled, extras? } */
export const codeState = reactive({ loaded: false, groups: {} })

let pending = null
/** 코드 전체를 다시 받는다. 실패해도 오류를 내지 않는다(화면은 lib/labels.js 의 이름으로 보인다) */
export function loadCodes() {
  if (pending) return pending
  pending = codeApi
    .all()
    .then((res) => {
      const groups = {}
      for (const g of res.items || []) groups[g.groupCode] = Object.fromEntries(g.codes.map((c) => [c.code, c]))
      codeState.groups = groups
      codeState.loaded = true
      paintColors(groups.STATUS_COLOR || {})
    })
    .catch(() => {
      /* 읽지 못하면 화면에 적어 둔 이름 · 색으로 보인다(알리지 않는다) */
    })
    .finally(() => (pending = null))
  return pending
}
/** 로그아웃하면 지운다(다음 사람이 앞 사람의 코드를 보지 않게) */
export function clearCodes() {
  codeState.groups = {}
  codeState.loaded = false
}

const RGB_RE = /^\d{1,3} \d{1,3} \d{1,3}$/
/** 화면 클래스가 없는 상태 배지 색을 RGB 로 칠하는 클래스(tone-c-<코드>)를 만든다. 밝은 화면은 추가 내용 1, 어두운 화면은 2 */
function paintColors(colors) {
  if (typeof document === 'undefined') return
  const css = Object.entries(colors)
    .filter(([code, c]) => /^[A-Z0-9_]+$/.test(code) && RGB_RE.test(c.extras?.[0] || ''))
    .map(([code, c]) => `.tone-c-${code}{--tone:${c.extras[0]}}` + (RGB_RE.test(c.extras[1] || '') ? `.dark .tone-c-${code}{--tone:${c.extras[1]}}` : ''))
    .join('')
  let el = document.getElementById('status-colors')
  if (!el) {
    el = document.createElement('style')
    el.id = 'status-colors'
    document.head.appendChild(el)
  }
  el.textContent = css
}

/** 코드 하나. 받지 못했거나 없으면 null */
export const codeOf = (group, code) => (group && code != null ? codeState.groups[group]?.[code] || null : null)

/** 배지 색 코드(STATUS_COLOR) → .tone-* 뒤에 붙일 이름. 없으면 'neutral'(점 없음) */
export function toneName(tone) {
  if (!tone) return 'neutral'
  const cls = codeState.groups.STATUS_COLOR?.[tone]?.extras?.[2] || ''
  return cls.startsWith('tone-') ? cls.slice(5) : `c-${tone}`
}
