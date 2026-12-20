import { NavigationFailureType, createRouter, createWebHashHistory, createWebHistory, isNavigationFailure } from 'vue-router'
import { defineAsyncComponent, markRaw } from 'vue'
import { useAuth } from '@/stores/auth.js'

// 화면을 더할 때: features/<기능>/<Page>.vue를 만들고 여기에 한 줄, components/AppShell.vue의 allNav에 한 줄.
// meta.admin: 관리자만, meta.interviewer: 면접위원 화면(면접위원, 그리고 머리줄의 화면 전환으로 들어온 관리자. 2026-12-09). 실제 권한 검사는 백엔드가 한다.
// 주소에 이어져 있지 않던 화면 파일 셋(오늘 · 채용 시즌 목록 · 자리 화면)은 2026-11-27 사용자 지시로 지웠다. 필요하면 git 기록에서 되살린다.

// 경력 면접 하나의 화면 셋과 그 들머리(주소의 면접 종류 코드 + 지원자 번호로 면접 키를 찾는다)
const ExpEntry = () => import('@/features/interviewer/ExpInterviewEntry.vue')
const PrepView = markRaw(defineAsyncComponent(() => import('@/features/interviewer/PrepPage.vue')))
const RoomView = markRaw(defineAsyncComponent(() => import('@/features/room/RoomPage.vue')))
const ReviewView = markRaw(defineAsyncComponent(() => import('@/features/interviewer/ReviewPage.vue')))

const routes = [
  { path: '/login', name: 'login', component: () => import('@/features/auth/LoginPage.vue'), meta: { public: true, bare: true } },

  // 관리자 메뉴(2026-11-26 사용자 요청: 신입, 경력, 에이전트 관리, 질문 스타일, 시스템 관리). 다섯 메뉴 모두 화면이 있다(질문 스타일 · 시스템 관리는 2026-11-27 기존 목업에서 가져옴).
  // 신입: 채용 시즌 목록 → 시즌을 누르면 그 시즌의 지원자 · 질문 / 면접 일정(탭은 ?tab=)
  { path: '/new-grad', name: 'newgrad', component: () => import('@/features/newgrad/SeasonListPage.vue'), meta: { admin: true } },
  { path: '/new-grad/seasons/:id', name: 'newgrad-season', component: () => import('@/features/newgrad/NewGradPage.vue'), props: true, meta: { admin: true } },
  { path: '/experienced', name: 'experienced', component: () => import('@/features/experienced/ExperiencedPage.vue'), meta: { admin: true } },
  // 2026-12-14 에이전트 관리는 한 화면(목록과 상세를 합쳤다. 참고 목업 v4 · v9). 예전 상세 주소는 같은 면접 종류를 고른 채로 돌린다(?tab= → ?sub=)
  { path: '/agent', name: 'agent', component: () => import('@/features/agent/AgentPage.vue'), meta: { admin: true } },
  { path: '/agent/:id', name: 'agent-detail', redirect: (to) => ({ name: 'agent', query: { id: to.params.id, sub: { 'follow-up': 'follow-up', report: 'report' }[to.query.tab] || 'types' } }) },
  { path: '/personas', name: 'personas', component: () => import('@/features/personas/PersonaPage.vue'), meta: { admin: true } },
  // 시스템 관리의 탭(사용자와 권한 · AI 모델 · 시스템 상태)은 ?tab= 으로 나눈다
  { path: '/admin', name: 'admin', component: () => import('@/features/admin/AdminPage.vue'), meta: { admin: true } },

  // 면접위원 메뉴(2026-11-27 사용자 결정: 신입 · 경력 둘로 나눈다). 관리자의 신입 · 경력과 주소가 다르다
  // 면접위원의 첫 화면(2026-12-16): 신입 · 경력 카드 둘로 오늘 · 다가오는 면접을 보고 골라 들어간다
  { path: '/interviewer', name: 'iv-home', component: () => import('@/features/interviewer/HomePage.vue'), meta: { interviewer: true } },
  { path: '/interviewer/new-grad', name: 'iv-newgrad', component: () => import('@/features/interviewer/NewGradPage.vue'), meta: { interviewer: true } },
  { path: '/interviewer/experienced', name: 'iv-experienced', component: () => import('@/features/interviewer/ExperiencedPage.vue'), meta: { interviewer: true } },
  // 신입 조 면접: 조의 지원자를 순번대로 넘기며 사전 리포트와 질문을 본다. 보고 있는 지원자는 ?applicant= 에 남긴다
  // 조는 시즌 · 면접 종류 · 조 코드로 가린다(마감하지 않은 시즌이 여럿일 수 있다)
  // 신입 조: 준비(면접 전)와 면접(면접 중)을 나눴다(목업 2026-12-03 사용자 지시. 2026-12-05 옮김). 둘 다 왼쪽 메뉴가 있는 화면이고 구성이 같다
  // 옛 조 준비 주소: 2026-12-20 조 준비 · 조 면접을 한 화면으로 합쳐 조 화면으로 넘긴다
  { path: '/interviewer/new-grad/groups/:season/:kind/:code', redirect: (to) => ({ name: 'group-room', params: to.params, query: to.query }) },
  { path: '/interviewer/new-grad/groups/:season/:kind/:code/room', name: 'group-room', component: () => import('@/features/interviewer/GroupRoomPage.vue'), props: true, meta: { interviewer: true } },
  // 경력 면접 하나: 사전 리포트(면접 전) → 면접 방(면접 중) → 면접 후. 이름은 개발팀 원본과 같고 주소는 2026-12-18 에 바꿨다(아래).
  // 면접 방은 왼쪽 메뉴 없이 화면 전체를 쓴다(bare. 개발팀 원본과 같다)
  // 주소는 면접 키 대신 면접 종류 코드와 지원자 번호로 만든다(2026-12-18 사용자 결정. 글로벌인재채용이 같은 두 값으로 바로가기를 만든다).
  // 들머리(ExpInterviewEntry)가 면접 키를 찾아 그 화면(view)을 연다. 화면 안의 링크는 lib/expRoute.js 의 expTo 로 만든다
  { path: '/interviews/exp/:kind/:applicant', name: 'prep', component: ExpEntry, props: (r) => ({ page: 'prep', view: PrepView, kind: r.params.kind, applicant: r.params.applicant }), meta: { interviewer: true } },
  { path: '/interviews/exp/:kind/:applicant/room', name: 'room', component: ExpEntry, props: (r) => ({ page: 'room', view: RoomView, kind: r.params.kind, applicant: r.params.applicant }), meta: { interviewer: true, bare: true } },
  { path: '/interviews/exp/:kind/:applicant/review', name: 'review', component: ExpEntry, props: (r) => ({ page: 'review', view: ReviewView, kind: r.params.kind, applicant: r.params.applicant }), meta: { interviewer: true } },
  // 옛 주소(면접 키): 새 주소로 바꿔 준다
  { path: '/interviews/:id', name: 'prep-id', component: ExpEntry, props: (r) => ({ page: 'prep', id: r.params.id }), meta: { interviewer: true } },
  { path: '/interviews/:id/room', name: 'room-id', component: ExpEntry, props: (r) => ({ page: 'room', id: r.params.id }), meta: { interviewer: true, bare: true } },
  { path: '/interviews/:id/review', name: 'review-id', component: ExpEntry, props: (r) => ({ page: 'review', id: r.params.id }), meta: { interviewer: true } },

  // 주소 없이 열면 자기 역할의 처음 화면으로 간다(관리자: 신입, 면접위원: 신입)
  { path: '/', redirect: () => (useAuth().isLoggedIn ? { name: useAuth().home } : { name: 'login' }) },
  // 없는 주소는 처음 화면으로 보낸다. 주소에 붙어 있던 ?값과 #값은 버린다(처음 화면의 것이 아니다)
  { path: '/:rest(.*)*', redirect: () => ({ path: '/', query: {}, hash: '' }) },
]

// 파일로 여는 목업 빌드(VITE_ROUTER=hash)는 서버가 없으므로 주소의 # 뒤로 화면을 구분한다
const history = import.meta.env.VITE_ROUTER === 'hash' ? createWebHashHistory() : createWebHistory()

export const router = createRouter({ history, routes })

router.beforeEach((to) => {
  const auth = useAuth()
  if (!to.meta.public && !auth.isLoggedIn) return { name: 'login', query: to.fullPath !== '/' ? { next: to.fullPath } : {} }
  if (to.name === 'login' && auth.isLoggedIn) return { name: auth.home }
  // 면접위원이 관리자 화면의 주소로 오면 처음 화면으로 보낸다. 관리자는 면접위원 화면도 연다(2026-12-09. 전에는 면접위원 권한이 있는 관리자만 열었다)
  if (to.meta.admin && !auth.isAdmin) return { name: auth.home }
  return true
})

// 없는 주소나 자기 역할이 아닌 주소로 오면 처음 화면으로 보내는데, 그 화면이 이미 열려 있던 화면이면
// 라우터가 "같은 화면"이라며 이동을 멈춰 주소창에 잘못된 주소가 그대로 남는다. 그때 주소를 지금 화면의 주소로 바로잡는다(2026-11-27 사용자 결정).
router.afterEach((to, from, failure) => {
  if (!failure || !isNavigationFailure(failure, NavigationFailureType.duplicated)) return
  const href = router.resolve(router.currentRoute.value.fullPath).href
  if (new URL(href, window.location.href).href !== window.location.href) window.history.replaceState(window.history.state, '', href)
})
