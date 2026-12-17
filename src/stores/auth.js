import { defineStore } from 'pinia'
import { authApi } from '@/api/index.js'
import { tokens, setUnauthorizedHandler } from '@/api/http.js'

const USER_KEY = 'iv.user'
const readUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null')
  } catch {
    return null
  }
}

export const useAuth = defineStore('auth', {
  state: () => ({ user: readUser() }),
  getters: {
    isLoggedIn: (s) => !!s.user,
    isAdmin: (s) => s.user?.role === 'ADMIN',
    /** 로그인한 뒤 처음 보는 화면(라우트 이름). 관리자는 신입, 면접위원은 면접 일정(2026-12-16. 신입 · 경력 카드에서 골라 들어간다). 관리자가 면접위원 화면으로 바꿔 보는 것은 AppShell.vue 가 주소로 정한다 */
    home: (s) => (s.user?.role === 'ADMIN' ? 'newgrad' : 'iv-home'),
  },
  actions: {
    async devLogin(employeeNo) {
      const res = await authApi.devLogin(employeeNo)
      tokens.set({ accessToken: res.accessToken, refreshToken: res.refreshToken })
      this.setUser(res.user)
    },
    setUser(user) {
      this.user = user
      try {
        if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user))
        else sessionStorage.removeItem(USER_KEY)
      } catch {
        /* 무시 */
      }
    },
    async logout() {
      try {
        await authApi.logout()
      } catch {
        /* 서버가 없어도 로그아웃은 된다 */
      }
      tokens.set(null)
      this.setUser(null)
    },
    /** 토큰이 만료돼 401이 오면 로그인 화면으로 보낸다 */
    bindRouter(router) {
      // 가려던 화면: 처음 열 때는 라우터가 주소를 읽기 전에 401 이 올 수 있어(로그인 정보 확인) 주소창에서 읽는다
      const wantedNow = () => {
        const at = import.meta.env.VITE_ROUTER === 'hash' ? window.location.hash.slice(1) : window.location.pathname + window.location.search
        return at && at !== '/' && !at.startsWith('/login') ? at : ''
      }
      setUnauthorizedHandler(() => {
        // 이미 로그인 화면으로 간 뒤에 늦은 요청의 401 이 또 오면 그대로 둔다(다시 보내면 돌아올 주소가 지워진다)
        const atLogin = router.currentRoute.value.name === 'login'
        const wanted = wantedNow()
        tokens.set(null)
        this.setUser(null)
        if (atLogin) return
        // 가려던 주소를 남긴다: 다시 로그인하면 그 화면으로 돌아간다(2026-12-18. 바로가기 주소로 왔는데 로그인 시간이 지난 경우)
        router.replace({ name: 'login', query: { expired: '1', ...(wanted ? { next: wanted } : {}) } })
      })
    },
  },
})
