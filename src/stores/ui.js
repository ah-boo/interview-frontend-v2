import { defineStore } from 'pinia'

const read = (k, d) => {
  try {
    return localStorage.getItem(k) ?? d
  } catch {
    return d
  }
}
const write = (k, v) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* 무시 */
  }
}

// 개발팀 interview-frontend 의 stores/ui.js 에서 테마와 알림만 가져왔다.
// 위쪽 줄의 신입/경력 탭과 채용 선택(track, recruitment…)은 그것을 쓰는 화면을 가져올 때 함께 가져온다.
export const useUi = defineStore('ui', {
  state: () => ({
    theme: read('iv.theme', 'light'),
    toasts: [],
    // 설명 보기(2026-12-07): 화면의 긴 안내문(.help-note)을 펴 두었는지. 처음에는 접혀 있다
    help: read('iv.help', '') === '1',
    // 빠른 이동 창이 열렸는지(components/QuickNav.vue)
    quickNav: false,
  }),
  actions: {
    applyTheme() {
      document.documentElement.classList.toggle('dark', this.theme === 'dark')
    },
    toggleTheme() {
      this.theme = this.theme === 'dark' ? 'light' : 'dark'
      write('iv.theme', this.theme)
      this.applyTheme()
    },
    applyHelp() {
      document.documentElement.classList.toggle('help-on', this.help)
    },
    toggleHelp() {
      this.help = !this.help
      write('iv.help', this.help ? '1' : '')
      this.applyHelp()
    },
    toast(message, tone = 'neutral') {
      const id = Date.now() + Math.random()
      this.toasts.push({ id, message, tone })
      setTimeout(() => {
        this.toasts = this.toasts.filter((t) => t.id !== id)
      }, 3800)
    },
    /** API 오류를 사용자에게 보여 준다 */
    fail(error, fallback = '요청을 처리하지 못했습니다.') {
      this.toast(error?.message || fallback, 'bad')
    },
  },
})
