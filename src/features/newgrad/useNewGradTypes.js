// 신입 지원자의 유형(2026-12-05). 고정 값 공채 · 인턴 · 장학생이고, 이름 · 순서는 lib/labels.js 의 APPLICANT_TYPE 을 따른다
// (2026-12-15 코드 관리를 없애 고정했다. 백엔드 enum ApplicantType 의 신입 셋과 같다).
import { APPLICANT_TYPE, labelOf } from '@/lib/labels.js'

const NEW_GRAD_TYPES = ['OPEN', 'INTERN', 'SCHOLARSHIP']

export function useNewGradTypes() {
  /** 고르는 칸 · 탭에 쓰는 신입 유형, 순서대로 */
  const types = NEW_GRAD_TYPES.map((code) => ({ code, name: labelOf(APPLICANT_TYPE, code) }))
  /** 유형 코드 → 화면 이름. 모르면 코드 그대로 */
  const typeName = (code) => labelOf(APPLICANT_TYPE, code)
  return { types, typeName }
}
