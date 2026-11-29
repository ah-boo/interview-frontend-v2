<script setup>
// 개발용 로그인(사번 선택). 사내에서는 AD SSO로 바뀐다.
// 개발팀 interview-frontend 의 LoginPage.vue 그대로다. 바꾼 것: 계정 설명 "면접위원", 로그인 뒤 역할의 처음 화면으로,
// 면접위원 권한이 회수된 견본 계정(2026-11-27. 로그인하면 서버가 403 GRANT_EXPIRED 로 막고 그 글을 아래에 보여 준다).
// [디자인 시안 2026-11-29] 가운데의 작은 상자 하나를 두 칸으로 폈다: 왼쪽에 서비스가 무엇인지 한 문장(가장 크게)과 면접 전 · 중 · 후 세 줄, 오른쪽에 카드 없이 세로선으로 나눈 로그인. 개발용 계정은 줄 목록(고른 계정은 왼쪽 세로선)이다. 동작과 데이터는 그대로다.
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, ShieldCheck } from 'lucide-vue-next'
import { useAuth } from '@/stores/auth.js'

const auth = useAuth()
const route = useRoute()
const router = useRouter()

const presets = [
  { employeeNo: 'E1001', name: '김서연', hint: '관리자 · People팀' },
  { employeeNo: 'E1002', name: '박준호', hint: '면접위원 · SW개발1그룹' },
  { employeeNo: 'E1003', name: '이하린', hint: '면접위원 · HW설계팀' },
  { employeeNo: 'E1009', name: '배성훈', hint: '면접위원 · 권한이 회수된 견본' },
]
// 서비스가 하는 일을 면접의 순서대로 한 줄씩(에이전트 관리의 세 단계와 같은 말이다)
const steps = [
  { when: '면접 전', what: '지원자 정보로 질문을 미리 준비합니다' },
  { when: '면접 중', what: '답변을 듣고 꼬리 질문을 추천합니다' },
  { when: '면접 후', what: 'AI 리포트로 면접 내용을 정리합니다' },
]
const employeeNo = ref('E1001')
const busy = ref(false)
const error = ref('')

async function submit() {
  if (!employeeNo.value.trim() || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await auth.devLogin(employeeNo.value.trim())
    router.replace(route.query.next ? String(route.query.next) : { name: auth.home })
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-bg px-6 py-8">
    <!-- 왼쪽: 무엇을 하는 서비스인지 한 문장. 오른쪽: 로그인. 좁은 화면에서는 위아래로 쌓인다 -->
    <div class="grid w-full max-w-[940px] animate-rise items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div>
        <div class="flex items-center gap-3">
          <span class="flex h-11 w-11 items-center justify-center rounded-md bg-brand text-[1rem] font-extrabold tracking-tight text-white dark:text-[#0d0f16]">
            DS
          </span>
          <h1 class="text-xl font-extrabold tracking-[-0.02em]">DS<span class="text-brand">Interview</span></h1>
        </div>
        <p class="mt-6 text-[2rem] font-bold leading-[1.25] tracking-[-0.03em]">면접 전 준비부터<br />리포트까지 한곳에서</p>
        <dl class="mt-6 max-w-[420px] border-t border-line text-[0.93rem]">
          <div v-for="s in steps" :key="s.when" class="flex gap-4 border-b border-line py-2.5">
            <dt class="w-[52px] shrink-0 font-semibold text-faint">{{ s.when }}</dt>
            <dd class="text-sub">{{ s.what }}</dd>
          </div>
        </dl>
      </div>

      <form class="space-y-4 lg:border-l lg:border-line lg:pl-14" @submit.prevent="submit">
        <h2 class="h-sec">로그인</h2>
        <p v-if="route.query.expired" class="border-l-2 border-warn pl-3 text-[0.9rem] font-medium text-warn" role="status">로그인 시간이 지났습니다. 다시 로그인해 주세요.</p>
        <div>
          <p class="label mb-1">개발용 계정</p>
          <div class="border-t border-line">
            <button
              v-for="p in presets"
              :key="p.employeeNo"
              type="button"
              class="flex w-full items-center justify-between gap-3 border-b border-l-2 border-b-line py-2 pl-3 pr-2 text-left transition-colors"
              :class="employeeNo === p.employeeNo ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent hover:bg-sunken/70'"
              :aria-pressed="employeeNo === p.employeeNo"
              @click="employeeNo = p.employeeNo"
            >
              <span class="min-w-0">
                <span class="block font-semibold">{{ p.name }}</span>
                <span class="block truncate text-[0.84rem] text-sub">{{ p.hint }}</span>
              </span>
              <span class="shrink-0 text-[0.84rem] font-semibold tabular-nums text-faint">{{ p.employeeNo }}</span>
            </button>
          </div>
        </div>
        <div>
          <label class="label mb-1.5 block" for="emp">사번</label>
          <input id="emp" v-model="employeeNo" class="input h-10" autocomplete="off" />
        </div>
        <p v-if="error" class="border-l-2 border-bad pl-3 text-[0.9rem] font-medium leading-snug text-bad" role="alert">{{ error }}</p>
        <button class="btn btn-primary btn-lg w-full" :disabled="busy">
          {{ busy ? '로그인하는 중…' : '로그인' }} <ArrowRight v-if="!busy" :size="18" />
        </button>
        <p class="flex items-center gap-1.5 text-[0.84rem] text-faint">
          <ShieldCheck :size="15" class="shrink-0" /> 사내에서는 AD 계정(SSO)으로 로그인합니다
        </p>
      </form>
    </div>
  </div>
</template>
