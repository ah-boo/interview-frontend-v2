// 경력 면접 화면(면접 전 · 면접 방 · 면접 후)의 주소: 면접 키 대신 면접 종류 코드와 지원자 번호로 만든다(2026-12-18 사용자 결정. API 명세 12.2).
// /interviews/exp/{면접 종류 코드}/{지원자 번호}, 면접 방은 끝에 /room, 면접 후는 끝에 /review. 글로벌인재채용이 같은 두 값으로 바로가기를 만든다.
// name: prep | room | review(라우트 이름). it: 면접 한 줄(interviewType, applicant.applicantId 가 있다)
export const expTo = (name, it) => ({ name, params: { kind: it.interviewType, applicant: it.applicant.applicantId } })
