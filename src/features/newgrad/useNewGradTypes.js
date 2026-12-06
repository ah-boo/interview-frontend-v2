// 신입 지원자의 유형(2026-12-05). 유형은 코드 그룹 APPLICANT_TYPE 에서 추가 내용 1 이 NEW_GRAD 인 코드다.
// DB 표에 정해진 값(CHECK)을 두지 않고 코드로만 관리하므로, 코드 관리에서 유형을 더하면 화면의 유형 고르기와 이름에도 나와야 한다.
// 코드를 읽기 전이나 읽지 못했을 때는 lib/labels.js 의 처음 값(공채 · 인턴 · 장학생)을 쓴다.
import { computed, onMounted, ref } from 'vue'
import { codeApi } from '@/api/index.js'
import { APPLICANT_TYPE, labelOf } from '@/lib/labels.js'

// 이름은 쓸 때마다 읽는다(코드 표가 늦게 와도 그 이름으로 바뀐다)
const first = () => ['OPEN', 'INTERN', 'SCHOLARSHIP'].map((code) => ({ code, name: labelOf(APPLICANT_TYPE, code) }))

export function useNewGradTypes() {
  const codes = ref(null) // 코드 그룹에서 읽은 신입 유형 [{ code, name }]. 아직이면 null
  onMounted(async () => {
    try {
      const { items } = await codeApi.codes('APPLICANT_TYPE')
      codes.value = items.filter((c) => c.extras?.[0] === 'NEW_GRAD').map((c) => ({ code: c.code, name: c.name || c.code, enabled: c.enabled !== false }))
    } catch {
      codes.value = null // 유형 이름을 못 읽어도 화면은 처음 값으로 그린다
    }
  })
  const all = computed(() => (codes.value?.length ? codes.value : first()))
  /** 고르는 칸 · 탭에 쓰는 신입 유형, 코드 그룹의 순서대로. 사용을 끈 유형은 뺀다(API 명세 16장) */
  const types = computed(() => all.value.filter((t) => t.enabled !== false))
  /** 유형 코드 → 화면 이름(사용을 끈 유형도 이미 저장된 줄에서는 이름이 보인다). 코드 그룹에 없으면 처음 값의 이름, 그것도 없으면 코드 그대로 */
  const typeName = (code) => all.value.find((t) => t.code === code)?.name || labelOf(APPLICANT_TYPE, code)
  return { types, typeName }
}
