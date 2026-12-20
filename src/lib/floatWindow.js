// 다른 화면 위에 늘 떠 있는 작은 창을 띄운다(면접 중에 Knox 화면을 보면서도 질문이 가려지지 않게).
// 크롬 · 엣지는 "항상 위 창"(Document Picture-in-Picture)을 쓰고, 그 기능이 없는 브라우저는 일반 팝업 창으로 띄운다.
// 기존 목업(interview-mockup-2026-w53.html)의 "질문 창" 방식과 같다. 화면은 돌려받은 root 안에 <Teleport :to="root"> 로 그린다.
// 반드시 사용자가 단추를 누른 그 자리에서 불러야 한다(브라우저가 스스로 뜨는 창을 막는다).

import { ref } from 'vue'
import { isMock } from '@/api/http.js'

/** 지금 화면의 스타일(색 토큰, 공용 클래스, Tailwind 클래스)을 새 창에 옮긴다 */
function copyStyles(doc) {
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      const style = doc.createElement('style')
      style.textContent = [...sheet.cssRules].map((r) => r.cssText).join('\n')
      doc.head.appendChild(style)
    } catch {
      // 다른 출처의 스타일은 규칙을 읽을 수 없다. 링크만 옮긴다
      if (sheet.href) {
        const link = doc.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        doc.head.appendChild(link)
      }
    }
  })
}

/**
 * 창의 가장 큰 세로 길이. 브라우저는 항상 위 창이 화면을 다 가리지 못하게 화면의 80%쯤까지만 늘릴 수 있게 막는다(웹 페이지가 풀 수 없다).
 * 그래서 처음부터 그 높이로 띄운다(2026-11-27 사용자 결정). 더 크게 요청해도 브라우저가 줄인다.
 * 기준은 작업 표시줄을 뺀 높이(availHeight)가 아니라 화면 전체 높이(height)다. 엣지에서 재 보니 상한이 화면 전체 높이의 80%였다
 * (1536 × 864 화면에서 창 바깥 691, 제목 줄을 뺀 안쪽 658). 요청이 상한보다 조금 커도 브라우저가 상한으로 맞춘다.
 */
export const maxFloatHeight = () => {
  const screenHeight = window.screen?.height || window.screen?.availHeight || 900
  return Math.max(480, Math.floor(screenHeight * 0.8))
}

/**
 * 창을 띄운다. 돌려주는 값: { win(창), root(그릴 자리), alwaysOnTop(항상 위 창인가) }. 띄우지 못하면(팝업 차단) null.
 * 창을 닫는 것은 부르는 쪽이 한다(win.close()). 사용자가 창을 직접 닫으면 win 의 pagehide 가 온다.
 * height 를 주지 않으면 띄울 수 있는 가장 큰 세로 길이(maxFloatHeight)로 띄운다.
 * 크롬 · 엣지는 사용자가 창의 크기나 자리를 바꾸면 그것을 기억했다가 다음에 그대로 띄운다. 그때는 여기서 준 크기보다 그 크기가 먼저다.
 */
export async function openFloatWindow({ width = 440, height = maxFloatHeight(), title = '' } = {}) {
  let win = null
  let alwaysOnTop = false
  // [시안] 일반 창을 골랐으면 항상 위 창을 쓰지 않고 화면 오른쪽에 세로를 꽉 채워 띄운다
  const plain = floatMode.value === 'plain'
  if (plain) {
    win = openTallPopup(width)
    if (!win) return null
    win.document.head.innerHTML = ''
    win.document.body.innerHTML = ''
  } else if ('documentPictureInPicture' in window) {
    try {
      win = await window.documentPictureInPicture.requestWindow({ width, height })
      alwaysOnTop = true
    } catch {
      win = null // 막혔거나 쓸 수 없으면 일반 팝업으로 넘어간다
    }
  }
  if (!win) {
    win = window.open('', 'dsinterview-float', `popup=yes,width=${width},height=${height}`)
    if (!win) return null
    // 같은 이름의 창이 남아 있었으면 그 안을 비우고 다시 쓴다
    win.document.head.innerHTML = ''
    win.document.body.innerHTML = ''
  }
  const doc = win.document
  doc.title = title
  // 어두운 화면 여부 등 맨 위 요소의 표시를 그대로 옮긴다
  doc.documentElement.className = document.documentElement.className
  doc.documentElement.lang = document.documentElement.lang || 'ko'
  doc.body.className = document.body.className
  copyStyles(doc)
  const root = doc.createElement('div')
  root.className = 'space-y-3 p-3'
  doc.body.appendChild(root)
  return { win, root, alwaysOnTop, plain }
}

// ---- [시안] 질문 창을 일반 창으로 띄우기(2026-11-29 사용자 지시 "일반 창으로 바꾸는 시안도 목업에 우선") ----
// 항상 위 창은 브라우저가 세로를 화면의 80%쯤으로 막는다. 일반 창은 세로를 꽉 채울 수 있지만 다른 화면을 누르면 그 뒤로 가려진다.
// 둘을 견주어 보려고 가짜 데이터로 도는 화면(목업)에서만 고르게 한다(components/FloatModePick.vue). 고른 값은 이 브라우저에 남긴다.
const MODE_KEY = 'dsinterview.floatMode'
function savedMode() {
  try {
    return isMock && window.localStorage.getItem(MODE_KEY) === 'plain' ? 'plain' : 'top'
  } catch {
    return 'top'
  }
}
/** 'top'(항상 위 창. 기본) | 'plain'(세로를 꽉 채우는 일반 창) */
export const floatMode = ref(savedMode())
export function setFloatMode(mode) {
  floatMode.value = mode === 'plain' ? 'plain' : 'top'
  try {
    window.localStorage.setItem(MODE_KEY, floatMode.value)
  } catch {
    // 저장하지 못해도 이번에 고른 것은 쓴다
  }
}

/** 화면 오른쪽 끝에 세로를 꽉 채운 일반 창을 띄운다(작업 표시줄을 뺀 높이) */
function openTallPopup(width) {
  const s = window.screen || {}
  const availWidth = s.availWidth || 1366
  const availHeight = s.availHeight || 728
  const left = (s.availLeft || 0) + availWidth - width
  const top = s.availTop || 0
  const win = window.open('', 'dsinterview-float-plain', `popup=yes,width=${width},height=${availHeight},left=${left},top=${top}`)
  if (!win) return null
  try {
    // height 는 창 안쪽 높이라 제목 줄만큼 넘칠 수 있다. 바깥 크기를 화면에 맞춘다(같은 이름의 창이 남아 있었을 때도 다시 맞춘다)
    win.resizeTo(win.outerWidth || width, availHeight)
    win.moveTo(left - Math.max(0, (win.outerWidth || width) - width), top)
  } catch {
    // 크기를 바꾸지 못하는 브라우저는 처음 준 크기로 둔다
  }
  return win
}

// ---- 다른 화면에서 띄운 창을 넘겨받기(2026-12-03 사용자 지시: "조 면접 입장"을 누르면 고른 방식으로 질문 창을 띄운다. 2026-12-20 부터 그 단추는 신입 목록 · 첫 화면에 있다) ----
// 브라우저는 사용자가 누른 그 자리에서 띄운 창만 허락한다. 그래서 단추가 있는 화면이 누른 자리에서 창을 띄워 여기에 맡기고,
// 조 면접 화면이 열리면서 받아 간다(handFloat → takeFloat). 받아 가지 않으면 창은 비어 있으니 맡긴 쪽이 닫는다.
let handed = null
export function handFloat(f) {
  handed?.win.close()
  handed = f
}
export function takeFloat() {
  const f = handed
  handed = null
  return f
}

// ---- 경력 면접 방: 입장 단추를 누른 자리에서 창을 먼저 띄워 맡긴다(2026-12-18 사용자 지시 "면접 전 안내사항부터 팝업이 뜨게끔") ----
// 면접 방은 이 창 안에서 시작 전 단계(안내 · 체크 · 면접 시작)를 그리고, 시작하면 같은 창을 질문 창으로 쓴다(features/room/RoomPage.vue).
/**
 * 창을 띄워 다음 화면에 맡긴다. 그 화면이 받아 가기 전까지 창에는 note 한 줄만 보인다.
 * 띄우지 못하면(팝업 차단) false 다. 그때는 다음 화면이 단추로 다시 띄우게 한다(여기서 되풀이하지 않는다).
 */
export async function openAndHandFloat({ note = '', ...opts } = {}) {
  const f = await openFloatWindow(opts)
  if (!f) return false
  f.root.textContent = note
  handFloat(f)
  return true
}
/** 맡겨 둔 창을 아무도 받아 가지 않았으면 닫는다(맡긴 화면이 닫힐 때 부른다) */
export const dropHandedFloat = (ms = 3000) => setTimeout(() => takeFloat()?.win.close(), ms)
