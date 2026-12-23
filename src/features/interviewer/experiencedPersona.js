// 경력 사전 리포트 · 면접 방의 질문 스타일 선택 상자(2026-12-15 E4. API 명세 12.2 · 17.1): 고른 질문 스타일은 DB 에 두지 않고 이 브라우저(localStorage)에 기억한다.
// 두 화면 · 모든 면접에 같이 쓴다. 신입(useNewGradGroup.js)과 키를 나눠 둔다(트랙마다 따로 고른다).
const KEY = 'iv-experienced-persona'

export function readExperiencedPersona() {
  try {
    return window.localStorage.getItem(KEY) || null
  } catch {
    return null
  }
}

export function saveExperiencedPersona(id) {
  try {
    if (id) window.localStorage.setItem(KEY, id)
    else window.localStorage.removeItem(KEY)
  } catch {
    // 저장소를 쓸 수 없으면 이 화면에서만 기억한다
  }
}
