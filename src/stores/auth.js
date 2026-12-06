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
    /**
     * 면접위원 화면을 쓸 수 있는가: 면접위원이거나, 관리자이면서 쓸 수 있는 면접위원 권한 줄이 있다(hasGrant. API 명세 8.2).
     * 한 사람이 두 권한을 함께 가질 수 있다(설계 system-db.md 2절 7번). 역할(role)은 관리자로 보이지만 면접위원 화면도 쓴다(2026-12-06 사용자 결정).
     * 면접위원 API(/me/...)는 역할을 보지 않고 사번으로 거른다(API 명세 12장).
     */
    canInterview: (s) => s.user?.role === 'INTERVIEWER' || (s.user?.role === 'ADMIN' && !!s.user?.hasGrant),
    /** 로그인한 뒤 처음 보는 화면(라우트 이름). 관리자도 면접위원도 자기 메뉴의 첫 번째인 신입이다(주소는 서로 다르다) */
    home: (s) => (s.user?.role === 'ADMIN' ? 'newgrad' : 'iv-newgrad'),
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
      setUnauthorizedHandler(() => {
        tokens.set(null)
        this.setUser(null)
        router.replace({ name: 'login', query: { expired: '1' } })
      })
    },
  },
})
