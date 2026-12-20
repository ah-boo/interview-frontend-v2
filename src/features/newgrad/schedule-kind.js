// 신입 > 면접 일정에서 조를 가리키는 도우미(2026-12-03).
// 조는 "면접 종류 + 평가위원조"로 가린다(인성 A1과 직무 A1은 다른 조). 그래서 조를 고르고 견줄 때는 평가위원조만이 아니라 이 열쇠를 쓴다.
// 면접 종류의 "전체" 보기(같은 날 사용자 요청)에서는 두 면접 종류의 조가 함께 나오므로 조 이름 앞에 면접 종류를 짧게 붙인다(인성 A1).

/** 조의 열쇠: "PERSONALITY:A1" */
export const groupKey = (g) => `${g.interviewType}:${g.groupCode}`

/** 면접 종류의 짧은 이름: 기술 · 임원(이름 끝의 "면접"을 뗀다. 2026-12-18 에 신입의 이름이 직무 면접 → 기술면접, 인성 면접 → 임원면접으로 바뀌었다) */
export const kindShort = (g) => String(g.interviewTypeName || '').replace(/\s*면접$/, '')

/** 화면에 적는 조 이름. showKind 면 "임원 A1", 아니면 "A1" */
export const groupLabel = (g, showKind) => (showKind ? `${kindShort(g)} ${g.groupCode}` : g.groupCode)

/** 조들에 든 지원자 수. 전체 보기에서는 한 지원자가 인성 조와 직무 조에 함께 들 수 있어 접수번호로 한 번만 센다 */
export const applicantCount = (groups) => new Set(groups.flatMap((g) => g.applicants.map((a) => a.applicantNo))).size

