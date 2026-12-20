<script setup>
// 로그인 뒤의 공통 틀: 왼쪽 좁은 메뉴 + 위쪽 줄. 로그인 화면은 이 틀을 쓰지 않는다(meta.bare).
// 개발팀 interview-frontend 의 AppShell.vue 에서 가져왔다. 바꾼 것: 메뉴 목록, 역할 이름(면접위원), 위쪽 줄의 신입/경력 탭은 아직 가져오지 않음.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GraduationCap, Briefcase, Bot, CalendarDays, Drama, LayoutGrid, Moon, Sun, LogOut, FlaskConical } from 'lucide-vue-next'
import SystemStatusChip from './SystemStatusChip.vue'
import QuickNavButtons from './QuickNavButtons.vue'
import SegmentedButtons from './SegmentedButtons.vue'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { isMock } from '@/api/index.js'
import { ROLE, labelOf } from '@/lib/labels.js'
import { initials, mdOf } from '@/lib/format.js'

const auth = useAuth()
const ui = useUi()
const route = useRoute()
const router = useRouter()

// 메뉴를 더할 때 여기에 한 줄. match는 이 메뉴가 켜져 보일 라우트 이름들.
// admin: true 는 관리자 화면에서, interviewer: true 는 면접위원 화면에서 보인다.
// 2026-11-26 사용자 요청으로 모든 메뉴를 지운 뒤 관리자 메뉴 다섯 개를 넣었다. 2026-11-27 면접위원 메뉴 둘(신입 · 경력)을 넣었다.
// 면접위원의 신입 · 경력은 관리자의 것과 이름 · 아이콘이 같고 화면이 다르다(내가 들어가는 면접만 보인다).
const allNav = [
  { to: { name: 'newgrad' }, label: '신입', icon: GraduationCap, match: ['newgrad', 'newgrad-season'], admin: true },
  { to: { name: 'experienced' }, label: '경력', icon: Briefcase, match: ['experienced'], admin: true },
  { to: { name: 'agent' }, label: '에이전트 관리', icon: Bot, match: ['agent', 'agent-detail'], admin: true },
  { to: { name: 'personas' }, label: '질문 스타일', icon: Drama, match: ['personas'], admin: true },
  { to: { name: 'admin' }, label: '시스템 관리', icon: LayoutGrid, match: ['admin'], admin: true },
  // 면접위원의 첫 화면 "면접 일정"(2026-12-16). 신입 · 경력 메뉴는 그대로 둔다
  { to: { name: 'iv-home' }, label: '면접 일정', icon: CalendarDays, match: ['iv-home'], interviewer: true },
  { to: { name: 'iv-newgrad' }, label: '신입', icon: GraduationCap, match: ['iv-newgrad', 'group-room'], interviewer: true },
  { to: { name: 'iv-experienced' }, label: '경력', icon: Briefcase, match: ['iv-experienced', 'prep', 'room', 'review', 'prep-id', 'room-id', 'review-id'], interviewer: true },
]
// 면접위원의 권한 만료일(로그인할 때 받은 값). 관리자는 없다
const grantUntil = computed(() => mdOf(auth.user?.grant?.expiresOn))
const grantTip = computed(() => (grantUntil.value ? `면접위원 권한은 맡은 마지막 면접일 3일 뒤인 ${grantUntil.value}까지입니다. 그다음 날 0시에 회수됩니다.` : ''))
// 화면 전환(목업 2026-12-09 사용자 결정. 2026-12-09 옮김): 관리자는 이름 오른쪽의 두 칸 버튼으로 관리자 화면과 면접위원 화면을 오간다. 면접위원에게는 버튼이 없다.
// 전에는 면접위원 권한도 있는 관리자에게 '내 신입' · '내 경력' 메뉴를 함께 보였다(2026-12-06). 그 방식은 걷어냈다.
// 지금 어느 화면인지는 주소가 정한다(면접위원 화면의 주소면 면접위원 화면). 따로 저장하지 않으므로 새로 고쳐도 보던 화면 그대로다.
// 면접위원 화면에서는 관리자도 자기가 면접위원으로 들어가는 면접만 본다(서버가 로그인한 사람의 사번으로 거른다. API 명세 12장). 맡은 면접이 없으면 빈 목록이다.
const VIEWS = [
  { value: 'ADMIN', label: '관리자', title: '관리자 화면을 봅니다', home: 'newgrad' },
  { value: 'INTERVIEWER', label: '면접위원', title: '내가 면접위원으로 들어가는 면접을 봅니다', home: 'iv-home' },
]
const view = computed(() => (auth.isAdmin && !route.meta.interviewer ? 'ADMIN' : 'INTERVIEWER'))
const viewHome = computed(() => VIEWS.find((v) => v.value === view.value).home)
// 바꾸면 그 화면의 처음(관리자는 신입, 면접위원은 면접 일정)으로 간다. 저장하지 않은 변경이 있으면 그 화면의 나가기 확인이 먼저 뜬다(주소 이동이라 같은 길을 탄다)
const switchView = (value) => router.push({ name: VIEWS.find((v) => v.value === value).home })
const nav = computed(() => allNav.filter((item) => (view.value === 'ADMIN' ? item.admin : item.interviewer)))
const active = (item) => item.match.includes(route.name)

async function logout() {
  await auth.logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <div class="flex h-[calc(100*var(--vh))] overflow-hidden">
    <aside class="flex w-[76px] shrink-0 flex-col items-center border-r border-line bg-sunken/50 py-3">
      <RouterLink :to="{ name: viewHome }" class="mb-4 flex h-9 w-9 items-center justify-center rounded-md bg-brand text-[0.84rem] font-extrabold tracking-tight text-on-tone" aria-label="DSInterview 홈">
        DS
      </RouterLink>
      <nav class="flex flex-1 flex-col gap-1" aria-label="주 메뉴">
        <RouterLink
          v-for="item in nav"
          :key="item.label"
          :to="item.to"
          class="flex w-[64px] flex-col items-center gap-1 rounded-md py-2 text-[0.76rem] font-semibold transition-colors"
          :class="active(item) ? 'bg-surface text-brand shadow-[0_0_0_1px_rgb(var(--line))]' : 'text-sub hover:bg-sunken hover:text-ink'"
          :aria-current="active(item) ? 'page' : undefined"
        >
          <component :is="item.icon" :size="20" :stroke-width="active(item) ? 2.4 : 2" />
          {{ item.label }}
        </RouterLink>
      </nav>
      <button class="btn btn-ghost btn-icon mb-1" :aria-label="ui.theme === 'dark' ? '밝은 화면으로' : '어두운 화면으로'" @click="ui.toggleTheme()">
        <Sun v-if="ui.theme === 'dark'" :size="18" /><Moon v-else :size="18" />
      </button>
      <button class="btn btn-ghost btn-icon" aria-label="로그아웃" title="로그아웃" @click="logout"><LogOut :size="18" /></button>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-5">
        <span class="text-[1rem] font-extrabold tracking-[-0.02em]">DS<span class="text-brand">Interview</span></span>
        <QuickNavButtons />
        <span class="h-4 w-px bg-line" />
        <slot name="title" />
        <div class="ml-auto flex items-center gap-3">
          <SystemStatusChip />
          <span v-if="isMock" class="badge tone-warn" title="백엔드 없이 모의 데이터로 동작 중"><FlaskConical :size="13" />모의 데이터</span>
          <div class="flex items-center gap-2">
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-bold text-sub">{{ initials(auth.user?.name) }}</span>
            <div class="leading-tight">
              <p class="text-[0.9rem] font-semibold">{{ auth.user?.name }}</p>
              <p class="text-[0.76rem] text-faint" :title="grantTip">{{ auth.user?.department }} · {{ labelOf(ROLE, auth.user?.role) }}<template v-if="grantUntil"> · {{ grantUntil }}까지</template></p>
            </div>
          </div>
          <SegmentedButtons v-if="auth.isAdmin" :model-value="view" :options="VIEWS" label="화면 전환" @update:model-value="switchView" />
        </div>
      </header>
      <main class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto max-w-[1280px] px-5 py-5"><slot /></div>
      </main>
    </div>
  </div>
</template>
