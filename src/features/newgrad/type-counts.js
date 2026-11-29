import { newGradApi } from '@/api/index.js'
import { APPLICANT_TYPE, labelOf } from '@/lib/labels.js'

// 신입의 유형(올릴 범위와 같은 순서)
const TYPES = ['OPEN', 'INTERN', 'SCHOLARSHIP']

/**
 * 지원자 목록에 유형마다 지원자가 몇 명 있는지 센다 → [{ value, name, count }].
 * 파일을 "전체"로 올리기 전에 "어느 유형의 줄이 바뀌는지"를 묻는 데 쓴다(2026-11-29 사용자 지시. ExcelUploadDialog.vue).
 * 새 API를 만들지 않고 지원자 목록 API를 유형마다 한 번씩 부른다(줄은 한 줄만 받고 total 만 쓴다).
 * 세지 못하면 빈 배열을 돌려준다(묻는 창만 뜨지 않고, 올리기는 그대로 된다).
 */
export async function applicantTypeCounts() {
  try {
    const totals = await Promise.all(TYPES.map((applicantType) => newGradApi.applicants({ applicantType, page: 0, size: 1 }).then((r) => r.total || 0)))
    return TYPES.map((value, i) => ({ value, name: labelOf(APPLICANT_TYPE, value), count: totals[i] }))
  } catch {
    return []
  }
}
