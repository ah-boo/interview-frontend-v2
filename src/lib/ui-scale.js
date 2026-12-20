// 창이 기준 폭(15인치 노트북, 1366px)보다 좁으면 화면 전체를 같은 비율로 줄인다(2026-12-19 사용자 지시).
// 기준 폭 이상에서는 아무것도 하지 않는다. 배율은 <html> 의 --ui-scale 에 적고, styles/main.css 가 body 에 zoom 으로 쓴다.
// 그래서 기준 폭보다 좁은 화면용 배치는 따로 없다(tailwind.config.js 의 screens: sm ~ xl 은 늘 켜져 있다).
// 높이를 화면에 맞출 때는 100vh 대신 --vh 를 쓴다(zoom 이 vh 도 같이 줄이기 때문. 예: h-[calc(100*var(--vh))]).
export const BASE_WIDTH = 1366

export function startUiScale() {
  const root = document.documentElement
  const apply = () => root.style.setProperty('--ui-scale', String(Math.min(1, root.clientWidth / BASE_WIDTH)))
  apply()
  window.addEventListener('resize', apply)
}
