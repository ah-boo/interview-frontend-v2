<script setup>
// 로그인 뒤의 공통 틀: 왼쪽 좁은 메뉴 + 위쪽 줄. 로그인 화면은 이 틀을 쓰지 않는다(meta.bare).
// 개발팀 interview-frontend 의 AppShell.vue 에서 가져왔다. 바꾼 것: 메뉴 목록, 역할 이름(면접위원), 위쪽 줄의 신입/경력 탭은 아직 가져오지 않음.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GraduationCap, Briefcase, Bot, Drama, LayoutGrid, Moon, Sun, LogOut, FlaskConical } from 'lucide-vue-next'
import SystemStatusChip from './SystemStatusChip.vue'
import QuickNavButtons from './QuickNavButtons.vue'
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
// admin: true 는 관리자에게만, interviewer: true 는 면접위원 화면을 쓸 수 있는 사람(auth.canInterview)에게 보인다.
// 관리자이면서 면접위원 권한도 있으면 두 메뉴가 함께 보이므로, 면접위원 메뉴는 adminLabel(내 신입 · 내 경력)로 이름을 가른다(2026-12-06).
// 2026-11-26 사용자 요청으로 모든 메뉴를 지운 뒤 관리자 메뉴 다섯 개를 넣었다. 2026-11-27 면접위원 메뉴 둘(신입 · 경력)을 넣었다.
// 면접위원의 신입 · 경력은 관리자의 것과 이름 · 아이콘이 같고 화면이 다르다(내가 들어가는 면접만 보인다).
const allNav = [
  { to: { name: 'newgrad' }, label: '신입', icon: GraduationCap, match: ['newgrad', 'newgrad-season'], admin: true },
  { to: { name: 'experienced' }, label: '경력', icon: Briefcase, match: ['experienced'], admin: true },
  { to: { name: 'agent' }, label: '에이전트 관리', icon: Bot, match: ['agent', 'agent-detail'], admin: true },
  { to: { name: 'personas' }, label: '페르소나', icon: Drama, match: ['personas'], admin: true },
  { to: { name: 'admin' }, label: '시스템 관리', icon: LayoutGrid, match: ['admin'], admin: true },
  { to: { name: 'iv-newgrad' }, label: '신입', adminLabel: '내 신입', icon: GraduationCap, match: ['iv-newgrad', 'group-prep', 'group-room'], interviewer: true },
  { to: { name: 'iv-experienced' }, label: '경력', adminLabel: '내 경력', icon: Briefcase, match: ['iv-experienced', 'prep', 'room', 'review'], interviewer: true },
]
// 면접위원의 권한 만료일(로그인할 때 받은 값). 관리자는 없다
const grantUntil = computed(() => mdOf(auth.user?.grant?.expiresOn))
const grantTip = computed(() => (grantUntil.value ? `면접위원 권한은 맡은 마지막 면접일 3일 뒤인 ${grantUntil.value}까지입니다. 그다음 날 0시에 회수됩니다.` : ''))
const nav = computed(() =>
  allNav
    .filter((item) => (!item.admin || auth.isAdmin) && (!item.interviewer || auth.canInterview))
    .map((item) => ({ ...item, label: auth.isAdmin && item.adminLabel ? item.adminLabel : item.label })),
)
const active = (item) => item.match.includes(route.name)

async function logout() {
  await auth.logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <div class="flex h-screen overflow-hidden">
    <aside class="flex w-[76px] shrink-0 flex-col items-center border-r border-line bg-sunken/50 py-3">
      <RouterLink :to="{ name: auth.home }" class="mb-4 flex h-9 w-9 items-center justify-center rounded-md bg-brand text-[0.84rem] font-extrabold tracking-tight text-white dark:text-[#0d0f16]" aria-label="DSInterview 홈">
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
        </div>
      </header>
      <main class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto max-w-[1280px] px-5 py-5"><slot /></div>
      </main>
    </div>
  </div>
</template>
