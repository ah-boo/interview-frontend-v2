<script setup>
// 2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지": 면접위원 이름 옆에 참석 표시(체크)를 붙인다(interviewers[].attended. API 명세 10.2).
// 신입 > 면접 일정(목록 보기): 고른 조의 면접위원과 지원자를 그 자리에서 바로 고친다.
// 2026-11-27 사용자 요청: 면접위원과 지원자를 자유롭게 고칠 수 있어야 한다. 면접 당일에도 급하게 고칠 수 있어야 한다. 면접일이 지난 조는 고칠 수 없다.
// 처음에는 "고치기"를 눌러 들어가 "저장"하는 방식이었는데 불편하다고 해서 바꿨다(2026-11-27 사용자 지시 "바로 수정을 하게"):
//   단추를 누를 때마다 바로 저장한다. 저장 · 취소가 없다.
//  - 면접위원: 빼기, 이름이나 사번으로 찾아 넣기. 위원장 · 위원 구분은 없다(2026-11-27 사용자 지시).
//  - 지원자: 빼기, 순번 올리기 · 내리기, 이름이나 접수번호로 찾아 넣기. 다른 조에 있던 지원자를 넣으면 그 조에서 빠진다(옮겨 오기).
//    조가 없는 지원자는 찾지 않아도 "지원자 넣기" 아래에 바로 보인다.
// 2026-12-03 현업 요청: 한 면접위원이 여러 조에 들어가도 된다. 그래서 "같은 날 다른 조에도 든 면접위원"을 알리지 않는다(경고 · 주황 이름 · 확인 필요에서 모두 뺐다).
// 조는 면접 종류 + 평가위원조로 가린다(2026-12-03): 찾기 · 저장에 그 조의 면접 종류(interviewType)를 함께 보낸다. 지원자는 같은 면접 종류의 조 사이에서만 옮긴다.
// 저장은 조 하나를 통째로 보낸다(newGradApi.saveScheduleGroup). 면접일이 지난 조에는 이 부품을 쓰지 않는다(ScheduleTab 이 보기만 그린다).
// 2026-11-29 사용자 지시: "빼기"는 누르면 바로 저장되므로 잘못 누르면 그대로 빠진다. 면접위원 · 지원자를 빼기 전에 한 번 묻는다. 넣기와 순번 바꾸기는 묻지 않는다(바로 되돌릴 수 있다).
// [디자인 시안 2026-11-29] 이름 옆 머리글자 동그라미를 빼고, 줄마다 되풀이되는 단추를 테두리 없는 단추로 낮췄다. 면접위원 · 지원자가 없는 조는 왼쪽 세로선으로 알린다. 동작과 데이터는 그대로다.
import { computed, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, Check, Plus, TriangleAlert, UserCheck, Users, X } from 'lucide-vue-next'
import SearchBox from '@/components/SearchBox.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { newGradApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'

const props = defineProps({
  interviewType: { type: String, required: true }, // 이 조의 면접 종류(PERSONALITY · JOB)
  group: { type: Object, required: true },
  unassigned: { type: Array, default: () => [] }, // 조가 없는 지원자
  afterSave: { type: Function, required: true }, // (알림 글) → 부모가 조를 다시 읽는다. 다 읽을 때까지 기다린다
  groups: { type: Array, default: () => [] }, // 같은 면접 종류의 조들(부모가 읽은 것). 다른 조에서 지원자를 데려올 때 그 조의 수정일을 함께 보낸다
  refresh: { type: Function, default: null }, // 다른 사람이 먼저 고쳐 저장이 거절됐을 때 부모가 일정을 다시 읽는다
})
const ui = useUi()
const busy = ref(false)

const code = computed(() => props.group.groupCode)
// 알림 글에 적는 조 이름: 면접 종류를 붙인다(면접 종류 "전체"에서는 인성 B1 · 직무 B1 이 함께 보여 어느 조인지 알 수 있게. 2026-12-03)
const label = computed(() => `${props.group.interviewTypeName} ${props.group.groupCode}`)
const memberNos = computed(() => props.group.interviewers.map((m) => m.employeeNo))
const applicantNos = computed(() => props.group.applicants.map((a) => a.applicantNo))

/**
 * 조를 통째로 저장한다. 끝나면 부모가 다시 읽고 알림을 띄운다.
 * 부모가 다시 읽기를 마칠 때까지 단추를 잠근다: 그 전에 또 누르면 옛 조를 통째로 보내 방금 고친 것이 되돌아간다.
 */
async function save(members, applicants, message) {
  if (busy.value) return
  busy.value = true
  try {
    // 동시에 고치기(API 명세 10장): 이 조의 수정일과, 지원자를 데려오는 조마다 그 조의 수정일을 보낸다. 그 사이에 바뀌었으면 서버가 받지 않는다
    const sourceUpdatedAt = Object.fromEntries(props.groups.filter((x) => x.groupCode !== code.value && x.applicants.some((a) => applicants.includes(a.applicantNo))).map((x) => [x.groupCode, x.updatedAt]))
    await newGradApi.saveScheduleGroup(props.interviewType, code.value, { updatedAt: props.group.updatedAt, sourceUpdatedAt, interviewers: members.map((employeeNo) => ({ employeeNo })), applicants })
    await props.afterSave(message)
  } catch (e) {
    ui.fail(e)
    // 다른 사람이 먼저 고쳤다: 지금 내용을 다시 읽어 보여 준다(단추는 다 읽을 때까지 잠겨 있다)
    if (e.code === 'SCHEDULE_CHANGED') await props.refresh?.()
  } finally {
    busy.value = false
  }
}

// ---- 빼기 전에 묻기 ----
const removing = ref(null) // { kind: 'member' | 'applicant', item }
async function confirmRemove() {
  const { kind, item } = removing.value
  removing.value = null
  await (kind === 'member' ? removeMember(item) : removeApplicant(item))
}

// ---- 면접위원 ----
const removeMember = (m) => save(memberNos.value.filter((x) => x !== m.employeeNo), applicantNos.value, `${label.value} 조에서 ${m.name} 면접위원을 뺐습니다.`)
function addMember(p) {
  mq.value = ''
  save([...memberNos.value, p.employeeNo], applicantNos.value, `${label.value} 조에 ${p.name} 면접위원을 넣었습니다.`)
}
const hasMember = (no) => memberNos.value.includes(no)

// ---- 지원자 ----
function move(i, d) {
  const list = [...applicantNos.value]
  const [x] = list.splice(i, 1)
  list.splice(i + d, 0, x)
  save(memberNos.value, list, `${props.group.applicants[i].name} 지원자의 순번을 ${i + d + 1}번으로 바꿨습니다.`)
}
const removeApplicant = (a) => save(memberNos.value, applicantNos.value.filter((x) => x !== a.applicantNo), `${label.value} 조에서 ${a.name} 지원자를 뺐습니다. 조가 없는 지원자가 됩니다.`)
function addApplicant(p) {
  aq.value = ''
  save(memberNos.value, [...applicantNos.value, p.applicantNo], p.groupCode && p.groupCode !== code.value ? `${p.name} 지원자를 ${p.groupCode} 조에서 ${label.value} 조로 옮겼습니다.` : `${label.value} 조에 ${p.name} 지원자를 넣었습니다.`)
}
const hasApplicant = (no) => applicantNos.value.includes(no)

// ---- 찾기: 글자를 치면 서버에 묻는다(2026-12-07: 0.3초 기다리기는 SearchBox 가 한다) ----
const mq = ref('')
const aq = ref('')
const memberHits = ref(null) // null = 찾지 않음
const applicantHits = ref(null)
function search(q, hits, fn) {
  watch(q, async (v) => {
    const k = v.trim()
    if (!k) return (hits.value = null)
    try {
      const r = await fn(k, props.interviewType, code.value)
      if (q.value.trim() === k) hits.value = r.items
    } catch (e) {
      ui.fail(e)
    }
  })
}
search(mq, memberHits, newGradApi.scheduleMembers)
search(aq, applicantHits, newGradApi.scheduleApplicants)
// 다른 조를 고르면 찾던 말을 지운다(면접 종류 "전체"에서는 인성 A1 → 직무 A1 처럼 이름이 같은 조로 바뀔 수 있어 면접 종류도 함께 본다)
watch(() => `${props.interviewType}:${code.value}`, () => {
  mq.value = ''
  aq.value = ''
})
</script>

<template>
  <div :class="busy ? 'opacity-70' : ''">
    <!-- 면접위원 -->
    <div class="border-b border-line px-4 py-3">
      <p class="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold text-sub"><UserCheck :size="15" />면접위원 {{ group.interviewers.length }}명</p>
      <ul v-if="group.interviewers.length">
        <li v-for="m in group.interviewers" :key="m.employeeNo" class="row-line flex items-center gap-3 py-2">
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ m.name }}</span><span v-if="m.attended" class="inline-flex shrink-0 self-center text-ok" role="img" aria-label="참석" title="참석: 면접일에 이 조의 면접 화면에 들어왔습니다"><Check :size="14" /></span><span class="text-[0.84rem] tabular-nums text-faint">{{ m.employeeNo }}</span></span>
            <span class="block truncate text-[0.84rem] text-sub">{{ m.department }}</span>
          </span>
          <button type="button" class="btn btn-ghost btn-sm shrink-0 text-sub" :disabled="busy" :title="`${m.name} 면접위원을 이 조에서 뺍니다`" @click="removing = { kind: 'member', item: m }"><X :size="14" />빼기</button>
        </li>
      </ul>
      <p v-else class="my-2 border-l-2 border-bad pl-3 text-[0.9rem] font-medium text-bad">이 조에 면접위원이 없습니다. 아래에서 찾아 넣어 주세요.</p>

      <div class="mt-2 rounded-md bg-sunken p-3">
        <p class="label mb-1">면접위원 넣기</p>
        <SearchBox v-model="mq" placeholder="이름 또는 Knox ID" style="width: 100%" />
        <ul v-if="memberHits" class="mt-2 divide-y divide-line rounded-md border border-line bg-surface">
          <li v-for="p in memberHits" :key="p.employeeNo" class="flex items-center gap-3 px-3 py-2">
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ p.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ p.employeeNo }}</span><span class="text-[0.84rem] text-sub">{{ p.department }}</span></span>
            </span>
            <span v-if="hasMember(p.employeeNo)" class="shrink-0 text-[0.84rem] text-faint">이 조에 있음</span>
            <button v-else type="button" class="btn btn-sm shrink-0" :disabled="busy" @click="addMember(p)"><Plus :size="14" />넣기</button>
          </li>
          <li v-if="!memberHits.length" class="px-3 py-2.5 text-[0.88rem] text-sub">찾는 사람이 없습니다. 이름이나 Knox ID 를 다시 확인해 주세요.</li>
        </ul>
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">일정 파일에 있는 면접위원과 인사 정보에서 찾습니다. 넣으면 바로 저장되고 맨 아래에 들어갑니다.</p>
      </div>
    </div>

    <!-- 지원자 -->
    <div class="px-4 py-3">
      <p class="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold text-sub"><Users :size="15" />지원자 {{ group.applicants.length }}명 <span class="font-normal text-faint">순번대로</span></p>
      <ol v-if="group.applicants.length">
        <li v-for="(a, i) in group.applicants" :key="a.applicantNo" class="row-line flex items-center gap-3 py-2">
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sunken text-[0.86rem] font-semibold tabular-nums text-sub">{{ i + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ a.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span><span v-if="!a.known" class="badge tone-warn">지원자 목록에 없음</span></span>
            <span class="block truncate text-[0.84rem] text-sub">{{ a.jobCategory }} · {{ a.majorField }} · {{ a.applyDivision }}</span>
          </span>
          <button type="button" class="btn btn-ghost btn-icon btn-sm shrink-0 text-sub" :disabled="busy || i === 0" :aria-label="`${a.name} 순번 올리기`" title="순번 올리기" @click="move(i, -1)"><ArrowUp :size="15" /></button>
          <button type="button" class="btn btn-ghost btn-icon btn-sm -ml-2 shrink-0 text-sub" :disabled="busy || i === group.applicants.length - 1" :aria-label="`${a.name} 순번 내리기`" title="순번 내리기" @click="move(i, 1)"><ArrowDown :size="15" /></button>
          <button type="button" class="btn btn-ghost btn-sm shrink-0 text-sub" :disabled="busy" :title="`${a.name} 지원자를 이 조에서 뺍니다`" @click="removing = { kind: 'applicant', item: a }"><X :size="14" />빼기</button>
        </li>
      </ol>
      <p v-else class="my-2 border-l-2 border-warn pl-3 text-[0.9rem] font-medium text-warn">이 조에 지원자가 없습니다. 아래에서 찾아 넣어 주세요.</p>

      <div class="mt-2 rounded-md bg-sunken p-3">
        <p class="label mb-1">지원자 넣기</p>
        <SearchBox v-model="aq" placeholder="이름 또는 접수번호" style="width: 100%" />
        <ul v-if="applicantHits" class="mt-2 divide-y divide-line rounded-md border border-line bg-surface">
          <li v-for="p in applicantHits" :key="p.applicantNo" class="flex items-center gap-3 px-3 py-2">
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ p.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ p.applicantNo }}</span><span class="text-[0.84rem] text-sub">{{ p.jobCategory }}</span></span>
              <span class="block text-[0.82rem]" :class="p.locked ? 'text-warn' : 'text-faint'">
                <template v-if="p.groupCode === group.groupCode">지금 이 조 {{ p.order }}번</template>
                <template v-else-if="p.locked">면접일이 지난 {{ p.groupCode }} 조에 있어 옮길 수 없습니다</template>
                <template v-else-if="p.groupCode">지금 {{ p.groupCode }} 조 {{ p.order }}번 · 넣으면 그 조에서 빠집니다</template>
                <template v-else>들어 있는 조가 없습니다</template>
              </span>
            </span>
            <span v-if="hasApplicant(p.applicantNo)" class="shrink-0 text-[0.84rem] text-faint">이 조에 있음</span>
            <button v-else type="button" class="btn btn-sm shrink-0" :disabled="busy || p.locked" @click="addApplicant(p)"><Plus :size="14" />{{ p.groupCode ? '옮겨 오기' : '넣기' }}</button>
          </li>
          <li v-if="!applicantHits.length" class="px-3 py-2.5 text-[0.88rem] text-sub">찾는 지원자가 없습니다. 이름이나 접수번호를 다시 확인해 주세요.</li>
        </ul>
        <!-- 조가 없는 지원자는 찾지 않아도 바로 넣을 수 있게 보여 준다 -->
        <div v-else-if="unassigned.length" class="mt-2">
          <p class="mb-1 flex items-center gap-1.5 text-[0.82rem] font-semibold text-warn"><TriangleAlert :size="13" />조가 없는 지원자 {{ unassigned.length }}명</p>
          <ul class="divide-y divide-line rounded-md border border-line bg-surface">
            <li v-for="p in unassigned.slice(0, 5)" :key="p.applicantNo" class="flex items-center gap-3 px-3 py-2">
              <span class="min-w-0 flex-1"><span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ p.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ p.applicantNo }}</span><span class="text-[0.84rem] text-sub">{{ p.jobCategory }}</span></span></span>
              <button type="button" class="btn btn-sm shrink-0" :disabled="busy" @click="addApplicant(p)"><Plus :size="14" />넣기</button>
            </li>
          </ul>
          <p v-if="unassigned.length > 5" class="mt-1 text-[0.82rem] text-faint">그 밖의 {{ unassigned.length - 5 }}명은 날짜 띠의 ‘조 없음’에서 볼 수 있습니다.</p>
        </div>
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">넣으면 바로 저장되고 맨 아래 순번에 들어갑니다. 화살표로 순번을 바꿉니다. 뺀 지원자는 조가 없는 지원자가 됩니다.</p>
      </div>
    </div>

    <ConfirmDialog v-if="removing" :title="removing.kind === 'member' ? '면접위원을 조에서 뺄까요?' : '지원자를 조에서 뺄까요?'" confirm-label="빼기" danger @confirm="confirmRemove" @cancel="removing = null">
      <p v-if="removing.kind === 'member'"><b class="text-ink">{{ code }} 조</b>에서 <b class="text-ink">{{ removing.item.name }}</b> 면접위원을 뺍니다. 바로 저장되고, 이 면접위원에게는 이 조가 보이지 않게 됩니다.</p>
      <p v-else><b class="text-ink">{{ code }} 조</b>에서 <b class="text-ink">{{ removing.item.name }}</b> 지원자를 뺍니다. 바로 저장되고, 조가 없는 지원자가 됩니다. 다시 넣으면 맨 아래 순번으로 들어갑니다.</p>
    </ConfirmDialog>
  </div>
</template>
