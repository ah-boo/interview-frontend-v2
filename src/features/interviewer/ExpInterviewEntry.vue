<script setup>
// 면접위원 > 경력 면접 화면(면접 전 · 면접 방 · 면접 후)의 들머리: 주소의 면접 종류 코드와 지원자 번호로 면접 키를 찾아 그 화면을 연다.
// 주소: /interviews/exp/{면접 종류 코드}/{지원자 번호}(면접 전), 끝에 /room(면접 방) · /review(면접 후). 2026-12-18 사용자 결정(API 명세 12.2 면접 키 찾기).
//   글로벌인재채용이 같은 두 값으로 바로가기 단추를 만든다. 화면 안의 링크도 이 주소를 쓴다(lib/expRoute.js).
// 옛 주소(/interviews/{면접 키}, …/review)로 오면 그 면접을 읽어 새 주소로 바꿔 준다(즐겨찾기 · 면접 방에서 나올 때).
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarClock } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import { myApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { expTo } from '@/lib/expRoute.js'

const props = defineProps({
  page: { type: String, required: true }, // prep | room | review(라우트 이름)
  view: { type: Object, default: null }, // 면접 키를 찾은 뒤에 열 화면(라우터가 준다. 옛 주소에는 없다)
  kind: { type: String, default: '' }, // 면접 종류 코드
  applicant: { type: String, default: '' }, // 지원자 번호
  id: { type: String, default: '' }, // 옛 주소의 면접 키
})
const router = useRouter()
const ui = useUi()
const interviewId = ref('')
const notice = ref(null) // { title, hint }: 열 수 없는 까닭(아직 가져오지 않은 면접 등)

let turn = 0 // 주소가 바뀌어 다시 찾기 시작하면 앞의 답은 버린다(늦게 온 답이 다른 면접을 띄우지 않게)
onUnmounted(() => turn++)
async function find() {
  const mine = ++turn
  interviewId.value = ''
  notice.value = null
  try {
    if (props.id) {
      // 옛 주소: 그 면접의 종류 코드와 지원자 번호로 새 주소를 만든다
      const it = await myApi.experiencedInterview(props.id)
      if (mine === turn) router.replace(expTo(props.page, it))
      return
    }
    const key = (await myApi.experiencedInterviewKey(props.kind, props.applicant)).interviewId
    if (mine === turn) interviewId.value = key
  } catch (e) {
    // 다른 주소로 넘어갔거나, 로그인 시간이 지나 로그인 화면으로 가는 중이면(stores/auth.js 가 돌아올 주소를 남긴다) 아무것도 하지 않는다
    if (mine !== turn || e?.status === 401) return
    if (e?.code === 'EXP_INTERVIEW_NOT_READY') {
      notice.value = { title: '아직 준비되지 않은 면접입니다', hint: '면접 일정을 가져온 뒤에 열 수 있습니다. 잠시 뒤에 다시 열어 주세요.' }
    } else if (e?.code === 'EXP_INTERVIEW_AMBIGUOUS') {
      notice.value = { title: '면접을 하나로 정할 수 없습니다', hint: '이 지원자의 같은 종류 면접 일정이 둘 이상입니다. 관리자에게 알려 주세요.' }
    } else {
      // 내가 면접위원인 면접이 아니면 목록으로 돌아간다
      ui.fail(e)
      router.replace({ name: 'iv-experienced' })
    }
  }
}
onMounted(find)
watch(() => [props.kind, props.applicant, props.id], find)
</script>

<template>
  <component :is="view" v-if="interviewId && view" :id="interviewId" />
  <EmptyState v-else-if="notice" :class="{ 'min-h-[calc(100*var(--vh))]': page === 'room' }" :title="notice.title" :hint="notice.hint">
    <template #icon><CalendarClock :size="22" /></template>
    <button type="button" class="btn" @click="router.push({ name: 'iv-experienced' })">경력 면접 목록으로</button>
  </EmptyState>
  <div v-else class="space-y-2" :class="{ 'p-6': page === 'room' }"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
</template>
