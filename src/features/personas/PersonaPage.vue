<script setup>
// 질문 스타일(관리자 전용): 사용 중인 질문 스타일마다 질문을 그 묻는 방식으로 미리 바꿔 두는(질문 스타일 묶음) 질문 스타일을 만들고, 켜고 끄고, 고치고, 삭제한다.
// 2026-12-15: 면접위원이 질문을 다시 만드는 기능을 없앴다(면접위원은 질문 스타일을 골라 본다). 사용 중인 질문 스타일은 다섯 개까지다(API 명세 2.12):
//   스위치로 켜면 서버가 409 PERSONA_LIMIT 으로 막고 알림을 띄운다. 더하기 · 수정 창에서 켜는 것은 PersonaDialog.vue.
// 2026-12-02 사용자 지시 "참고 목업의 기능을 그대로 가져오고 디자인만 우리 쪽"으로 다시 짰다.
// 가져온 곳(기능): 참고 목업(dsinterview_mockup.html 12/2판)의 질문 스타일 메뉴(pagePs)
//   - 쓰이는 규칙 안내(다섯 줄) · 질문 스타일 목록(이름 · 설명 · 사용 중/사용 안 함 · 편집) · 질문 스타일 추가 · 견본 다섯(전통형 · 행동 탐색형 · 상황 가정형 · 기술 심층형 · 컬처핏형)
//   - 편집 칸과 미리보기 · 삭제 → PersonaDialog.vue,  "같은 질문을 질문 스타일별로 바꾸면" 비교 → PersonaCompare.vue(제목 줄 "테스트" 단추로 여는 팝업),  견본 · 예시 글 → persona-examples.js
// 모양(우리 것): 개발팀 interview-frontend 의 features/admin/PersonaPage.vue 를 고쳐 온 지금 화면의 틀 — 제목 줄 + 오른쪽 위 주요 단추, 왼쪽 목록 표 · 오른쪽 좁은 카드,
//   편집은 목록 안에서 펼치지 않고 넓은 팝업. 사용은 목록의 스위치로 바로 켜고 끈다(팝업 안에도 있다). 이름은 색 배지(색은 추가 · 수정 팝업에서 고른다. 2026-12-04 사용자 지시. 그 전에는 서버가 순서대로 붙였다).
// 바꾼 낱말: "면접관 유형별" → 뺌, "평가 항목" → "리포트 항목", "면접 준비 화면에서 질문마다 고르면" → "질문을 다시 만들 때 고르면"(우리 면접위원 화면의 흐름. 2026-11-27 결정).
// 빠진 것(지금 화면에 있던 것): 질문 방식 · 꼬리 질문 방식 · 어울리는 때 · 표시 색 칸, "질문 스타일마다 지키는 것" 카드, 기본 질문 스타일은 지울 수 없다는 규칙(참고 목업에는 없다).
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "질문 스타일이 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
// API 명세 2.12(api/index.js 의 personaApi). 새 값은 명세에 없는 제안 값(새 문서 8절).
import { computed, onMounted, ref } from 'vue'
import { Drama, FlaskConical, Pencil, Plus } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { QUESTION_LENGTH, labelOf } from '@/lib/labels.js'
import { badgeStyle } from '@/lib/badge-colors.js'
import PersonaDialog from './PersonaDialog.vue'
import PersonaCompare from './PersonaCompare.vue'

const ui = useUi()
const personas = ref([])
const loaded = ref(false)
const failed = ref(false) // 목록을 읽지 못했다
const busy = ref(null) // 바꾸는 중인 질문 스타일 id
const dialog = ref(null) // { persona } 열려 있는 팝업. persona 가 없으면 새로 만들기
const testing = ref(false) // 질문 스타일 테스트 팝업(2026-12-02 사용자 지시: 화면 아래 비교 카드를 단추로 여는 팝업으로)

const enabled = computed(() => personas.value.filter((p) => p.enabled))
// 질문 길이: lib/labels.js 의 이름 그대로(전에는 목록용 짧은 이름을 따로 두었다)
const lengthOf = (v) => labelOf(QUESTION_LENGTH, v)

// 쓰이는 규칙(참고 목업의 다섯 줄. 둘째 줄만 우리 면접위원 화면의 흐름으로 바꿨다)
const RULES = [
  '질문은 먼저 질문 유형 기준(대상 조건, 질문 생성 기준)으로 모든 지원자에게 질문 스타일 없이 만듭니다. 질문 스타일은 이 기준에 영향을 주지 않습니다.',
  '사용 중인 질문 스타일마다 질문을 묻는 방식(질문 형식, 꼬리 질문)만 그 질문 스타일대로 바꾼 질문을 미리 만들고, 면접위원은 화면에서 질문 스타일을 골라 봅니다. 고르지 않으면 원래 질문을 봅니다. 사용 중인 질문 스타일은 다섯 개까지입니다.',
  '말투는 모든 질문 스타일에서 정중한 존댓말로 같습니다.',
  '원래 질문은 그대로 남아 되돌릴 수 있습니다. 바꾸면 질문 유형의 의도가 달라지는 질문은 바꾸지 않습니다.',
  '리포트 항목은 모든 질문 스타일에서 같고, 바꾼 질문도 금지 질문 검사를 다시 거칩니다.',
]

async function load() {
  personas.value = (await personaApi.list()).items
  failed.value = false
}
// 처음 읽기와 "다시 읽기"
const first = () =>
  load()
    .catch((e) => {
      failed.value = true
      ui.fail(e)
    })
    .finally(() => (loaded.value = true))
onMounted(first)

async function setEnabled(p, v) {
  busy.value = p.id
  try {
    await personaApi.update(p.id, { enabled: v })
    await load()
    ui.toast(v ? `‘${p.name}’ 사용을 켰습니다.` : `‘${p.name}’ 사용을 껐습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = null
  }
}
async function onSaved() {
  dialog.value = null
  await load().catch(ui.fail)
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="h-page">질문 스타일</h1>
        <p class="text-[0.9rem] text-sub">사용 중인 질문 스타일마다 질문을 미리 바꿔 둡니다(다섯 개까지). 꺼 둔 질문 스타일은 면접위원 화면의 목록에 보이지 않습니다</p>
      </div>
      <div class="flex items-center gap-2">
        <button class="btn" :disabled="!enabled.length" :title="enabled.length ? '같은 질문을 사용 중인 질문 스타일별로 바꿔 봅니다' : '사용 중인 질문 스타일이 없습니다'" @click="testing = true"><FlaskConical :size="16" />테스트</button>
        <button class="btn btn-primary" :disabled="failed" @click="dialog = { persona: null }"><Plus :size="16" />질문 스타일 추가</button>
      </div>
    </div>

    <div class="grid items-start gap-x-8 gap-y-7 min-[1400px]:grid-cols-[minmax(0,1fr)_360px]">
      <section class="card min-w-0">
        <header class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 class="h-sec">질문 스타일 목록</h2>
          <span v-if="!failed" class="text-[0.86rem] tabular-nums text-faint">사용 {{ enabled.length }} / 5개 · 전체 {{ personas.length }}개</span>
        </header>
        <table v-if="personas.length" class="w-full table-fixed">
          <thead>
            <tr class="border-b border-line">
              <th class="th whitespace-nowrap pl-4">질문 스타일</th>
              <th class="th w-[190px] whitespace-nowrap">질문 길이</th>
              <th class="th w-[64px] whitespace-nowrap">사용</th>
              <th class="th w-[56px]" />
            </tr>
          </thead>
          <tbody>
            <!-- 꺼 둔 질문 스타일은 글만 흐리게 한다(스위치와 단추는 그대로 또렷하게: 다시 켜는 곳이므로) -->
            <!-- 줄 안의 칸은 모두 위에 맞춘다(2026-12-03 디자인 점검: 질문 길이는 위, 스위치 · 연필은 가운데라 어긋나 보였다) -->
            <tr v-for="p in personas" :key="p.id" class="row-line">
              <td class="td py-3 pl-4 align-top" :class="p.enabled ? '' : 'opacity-60'">
                <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span class="badge tone-code h-6 text-[0.93rem] font-semibold text-ink" :style="badgeStyle(p.tone)">{{ p.name }}</span>
                  <span v-if="!p.enabled" class="text-[0.78rem] font-semibold text-faint">사용 안 함</span>
                </span>
                <p class="mt-1.5 text-[0.88rem] leading-snug text-sub">{{ p.description }}</p>
                <p class="mt-0.5 truncate text-[0.82rem] leading-snug text-faint" :title="p.interviewStyle">면접 스타일: {{ p.interviewStyle }}</p>
              </td>
              <td class="td whitespace-nowrap py-3 align-top text-[0.9rem]" :class="p.enabled ? '' : 'opacity-60'">{{ lengthOf(p.questionLength) }}</td>
              <td class="td py-3 align-top"><ToggleSwitch :model-value="p.enabled" :label="`${p.name} 사용`" :disabled="busy === p.id" @update:model-value="(v) => setEnabled(p, v)" /></td>
              <td class="td whitespace-nowrap py-3 align-top text-right">
                <button class="btn btn-ghost btn-icon btn-sm" :aria-label="`${p.name} 고치기`" title="고치기" @click="dialog = { persona: p }"><Pencil :size="15" /></button>
              </td>
            </tr>
          </tbody>
        </table>
        <LoadFailed v-else-if="failed" title="질문 스타일 목록을 불러오지 못했습니다" @retry="first" />
        <EmptyState v-else-if="loaded" title="질문 스타일이 없습니다" hint="첫 질문 스타일을 만들어 보세요. 질문 스타일 추가에서 견본을 골라 시작할 수 있습니다.">
          <template #icon><Drama :size="22" /></template>
        </EmptyState>
        <p v-if="personas.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">고치기(연필)를 누르면 칸을 고치고 미리보기로 바뀐 질문을 확인할 수 있습니다. 지우기는 그 창에서 합니다.</p>
      </section>

      <section>
        <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
          <h2 class="h-sec">질문 스타일은 이렇게 쓰입니다</h2>
        </header>
        <div class="space-y-3 pt-3">
          <p class="help-note max-w-[70ch] text-[0.86rem] leading-relaxed text-sub">질문 스타일은 면접 전에 만든 질문을 바꿀 때 쓰는 규칙입니다.</p>
          <ul class="max-w-[70ch] divide-y divide-line text-[0.88rem]">
            <li v-for="(r, i) in RULES" :key="i" class="flex gap-2 py-2 leading-snug">
              <span class="w-4 shrink-0 tabular-nums text-faint">{{ i + 1 }}</span><span>{{ r }}</span>
            </li>
          </ul>
        </div>
      </section>
    </div>

    <PersonaCompare v-if="testing" :personas="enabled" @close="testing = false" />

    <PersonaDialog v-if="dialog" :persona="dialog.persona" @close="dialog = null" @saved="onSaved" />
  </div>
</template>
