<script setup>
// 면접 방의 면접위원 칩: 누가 접속 중이고 누가 참석했는지(2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지 … 접속중으로 하면 좋을 거 같아").
// 신입 조 면접(GroupRoomPage)과 경력 면접 방(RoomPage)이 같이 쓴다. 값은 lib/presence.js 가 20초마다 받는 interviewers[{ employeeNo, name, attended, online, me }](API 명세 12.1).
// 표시는 API 명세의 세 가지다. 색만으로 가리지 않게 모양(찬 점 · 체크 · 점선 원)과 도움말 · 읽어 주는 글을 함께 둔다:
//   접속 중(online) = 초록 찬 점 / 참석(자리 비움)(attended 이고 online 이 아님) = 체크 / 미접속(둘 다 아님) = 점선 원 + 흐린 글자
// stale: 서버의 답을 한동안 받지 못했다. "접속 중"을 믿을 수 없어 체크로 낮추고 "확인 안 됨"을 적는다.
// mic: 내가 마이크를 맡고 있다(경력 면접 방. 다른 사람이 맡았는지는 화면이 알지 못해 내 칩에만 붙인다). compact: 질문 창처럼 좁은 곳(머리말을 뺀다)
import { computed } from 'vue'
import { Check, CircleDashed, Mic } from 'lucide-vue-next'

const props = defineProps({
  people: { type: Array, default: () => [] },
  stale: { type: Boolean, default: false },
  mic: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
})
const stateOf = (p) => (p.online && !props.stale ? 'online' : p.attended || p.online ? 'attended' : 'none')
const LABEL = { online: '접속 중', attended: '참석(자리 비움)', none: '미접속' }
const rows = computed(() => props.people.map((p) => ({ ...p, state: stateOf(p), label: props.stale && p.online ? '참석(접속 확인 안 됨)' : LABEL[stateOf(p)] })))
const online = computed(() => rows.value.filter((p) => p.state === 'online').length)
</script>

<template>
  <div v-if="people.length" class="flex flex-wrap items-center gap-x-2 gap-y-1" role="group" aria-label="면접위원 접속 상태">
    <span v-if="!compact" class="shrink-0 text-[0.8rem] font-semibold text-sub">면접위원 <span class="tabular-nums" :class="stale ? 'text-faint' : ''">{{ stale ? '접속 확인 안 됨' : `접속 ${online} / ${rows.length}` }}</span></span>
    <ul class="flex min-w-0 flex-wrap items-center gap-1">
      <li
        v-for="p in rows"
        :key="p.employeeNo"
        class="inline-flex h-[22px] max-w-full items-center gap-1 whitespace-nowrap rounded-md border px-1.5 text-[0.8rem]"
        :class="p.state === 'online' ? 'border-line bg-surface font-semibold text-ink' : p.state === 'attended' ? 'border-line bg-surface text-sub' : 'border-dashed border-line text-faint'"
        :title="`${p.name} · ${p.label}${p.me && mic ? ' · 마이크를 맡고 있습니다' : ''}`"
      >
        <span v-if="p.state === 'online'" class="h-2 w-2 shrink-0 rounded-full bg-ok" aria-hidden="true" />
        <Check v-else-if="p.state === 'attended'" :size="12" class="shrink-0" aria-hidden="true" />
        <CircleDashed v-else :size="11" class="shrink-0" aria-hidden="true" />
        <span class="truncate">{{ p.name }}</span>
        <span v-if="p.me" class="shrink-0 font-medium text-faint">나</span>
        <Mic v-if="p.me && mic" :size="11" class="shrink-0 text-sub" aria-hidden="true" />
        <span class="sr-only">{{ p.label }}{{ p.me && mic ? ', 마이크를 맡고 있음' : '' }}</span>
      </li>
    </ul>
  </div>
</template>
