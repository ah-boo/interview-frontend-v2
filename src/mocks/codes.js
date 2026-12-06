// 코드 관리(시스템 관리 > 코드 관리)의 견본: 코드 그룹(마스터)과 코드(서브).
// 2026-12-06: DB 설계(db-review-20261204 브랜치 docs/20261204/codes.md 1절 · 2절)의 코드 그룹 31개 · 코드 120개에 맞췄다. 그룹 순서 · 그룹 코드 · 그룹 이름 · 코드 · 이름 · 배지 색 · 추가 내용은 설계 그대로다.
//   2026-12-06 더한 그룹: 상태 배지 색(STATUS_COLOR) · 꼬리 질문 추천 출처(FOLLOW_UP_ORIGIN) · 말한 사람을 알아낸 방법(SPEAKER_METHOD).
// 화면은 로그인한 뒤 GET /codes 로 이 표를 받아 이름 · 순서 · 배지 색을 읽는다(stores/codes.js. 2026-12-06 사용자 결정 "권장대로 하자", codes.md 0.1절).
// tone: 배지 색 = 상태 배지 색(STATUS_COLOR) 그룹의 코드(예 RED). null 이면 점 없이 글자만 보인다. 배지 색(BADGE_COLOR, 페르소나 이름 배지)의 코드는 tone 을 비운다(색은 추가 내용에 있다).
// programUsed: 프로그램이 값을 보고 동작하는 그룹(Y). 코드 그룹 표의 칸이 아니라 서버가 안다(codes.md 0.1절 9번). 관리자가 화면에서 더한 그룹은 N.
// 코드는 그룹 코드(groupCode)로 그룹에 이어진다(2026-12-03 사용자 결정). 관리자가 코드 그룹을 더하고, 어느 그룹에나 코드를 더하고 사용을 끈다(2026-12-03 사용자 결정).
// extras: 코드마다 더 적어 두는 "추가 내용" 세 칸(2026-12-03 사용자 결정. 칸마다 무엇을 적는지는 그룹의 설명에 적는다).

// [그룹 코드, 이름, 프로그램이 봄(Y·N), 어디에 쓰는지, [[코드, 이름, 설명, 배지 색, 추가 내용[3]]]]
const GROUPS = [
  ['RECRUITMENT_HALF', '채용 시즌 반기', 'N', '채용 시즌을 만들 때 고르는 반기입니다.', [['H1', '상반기'], ['H2', '하반기']]],
  ['RECRUITMENT_STATUS', '채용 시즌 상태', 'Y', '신입 채용 시즌의 상태입니다. 만들면 준비 중, 지원자 파일을 처음 올리면 진행 중, 마감하면 마감입니다. 다시 열기는 없습니다.',
    [['READY', '준비 중', '만들었지만 아직 지원자 파일을 올리지 않은 시즌', 'GRAY'], ['OPEN', '진행 중', '지원자 · 일정을 올리고 질문을 만들고 면접을 보는 시즌', 'BLUE'], ['CLOSED', '마감', '보기만 되는 시즌']]],
  ['APPLICANT_TYPE', '유형', 'Y', '구분 아래의 지원자 갈래입니다. 신입 · 경력을 한 그룹에 둡니다. 추가 내용 1에는 구분(NEW_GRAD · EXPERIENCED)을 적습니다.',
    [['OPEN', '공채', '', null, ['NEW_GRAD']], ['INTERN', '인턴', '', null, ['NEW_GRAD']], ['SCHOLARSHIP', '장학생', '', null, ['NEW_GRAD']], ['PHD', '신입박사', '', null, ['EXPERIENCED']], ['CAREER', '기업경력', '', null, ['EXPERIENCED']], ['CAREER_PHD', '기업경력+박사', '', null, ['EXPERIENCED']], ['CAREER_MASTER', '기업경력+석사', '', null, ['EXPERIENCED']]]],
  ['NEW_GRAD_APPLICANT_TYPE_RULE', '신입 유형 판정', 'Y', '기본사항의 값으로 신입 유형(공채 · 인턴 · 장학생)을 정하는 규칙입니다. 어느 항목인지 아직 정하지 않아 코드는 비워 둡니다.', []],
  ['NEW_GRAD_INTERVIEW_KIND', '신입 면접 종류', 'Y', '신입 평가위원조 · 일정 · 질문 묶음의 면접 종류입니다.', [['PERSONALITY', '인성 면접'], ['JOB', '직무 면접']]],
  ['REPORT_GENERATION_STATUS', '사전 리포트 상태', 'Y', '사전 리포트를 만드는 작업의 상태입니다.', [['RUNNING', '만드는 중', '', 'BLUE'], ['RETRY', '다시 시도 기다림', '', 'ORANGE'], ['SUCCEEDED', '만들어짐', '', 'GREEN'], ['FAILED', '실패', '', 'RED']]],
  ['QUESTION_RESULT', '질문 생성 결과', 'Y', '지원자 목록의 질문 칸에 면접 종류마다 보이는 결과입니다.',
    [['OK', '정상', '정한 개수만큼 만들었다', 'GREEN'], ['SHORT', '개수 부족', '정한 개수보다 적게 만들었다', 'ORANGE'], ['FALLBACK', '대체 질문', 'AI가 만들지 못해 대체 질문을 넣었다', 'ORANGE'], ['FAILED', '실패', '만들지 못했다', 'RED'], ['NONE', '만들기 전', '아직 만들지 않았다(화면만)', 'GRAY'], ['RUNNING', '만드는 중', '지금 만들고 있다', 'BLUE'], ['RETRY', '다시 시도 기다림', '만들지 못해 다시 시도할 차례를 기다린다', 'ORANGE'], ['SKIPPED', '만들지 않음', '만들지 않는 면접이다(화면만)', 'GRAY']]],
  ['GENERATION_CAUSE', '만든 까닭', 'Y', '사전 리포트 · 질문 묶음을 만든 까닭입니다.', [['FIRST', '처음'], ['APPLICANT_INFO_CHANGED', '지원자 정보가 바뀜'], ['MANUAL', '다시 만들기를 누름'], ['ATTACHMENT_CHANGED', '첨부파일이 바뀜', '다시 추출이 끝나 저절로 다시 만들었다(경력)']]],
  ['JUDGMENT_RESULT', '판단 결과', 'Y', '질문을 만들 때 질문 유형마다 지원자가 대상 조건에 해당하는지 AI가 판단한 결과입니다.',
    [['HIT', '해당', '대상 조건에 해당한다', 'GREEN'], ['MISS', '해당 없음', '대상 조건에 해당하지 않는다', 'GRAY'], ['UNKNOWN', '판단 불가', '지원자 정보가 비어 판단하지 못했다', 'ORANGE'], ['VALUE_MISMATCH', '값 불일치', 'AI가 근거로 든 값과 원본 값이 다르다', 'RED']]],
  ['QUESTION_LENGTH', '질문 길이', 'Y', '페르소나에서 고르는 질문의 길이입니다.', [['SHORT', '짧게 (한 문장)'], ['MEDIUM', '보통'], ['LONG', '자세히 (배경 설명 포함)']]],
  ['QUESTION_TARGET', '질문 대상', 'Y', '질문 유형을 어떤 지원자에게 쓸지 정하는 값입니다.', [['RULE', '조건에 해당하는 지원자'], ['ALL', '모든 지원자']]],
  // 배지 색(2026-12-04): 추가 내용 1 = 밝은 화면 RGB, 2 = 어두운 화면 RGB, 3 = 화면 클래스. 서버가 이 그룹을 읽어 페르소나의 배지 색 고르기에 쓴다. 배지 색(tone) 칸은 비운다
  ['BADGE_COLOR', '배지 색', 'N', '페르소나 이름 배지의 색입니다. 페르소나를 추가 · 수정할 때 고릅니다. 추가 내용 1에는 밝은 화면의 색(RGB), 2에는 어두운 화면의 색(RGB), 3에는 화면 클래스를 적습니다.',
    [['NAVY', '남색', '', null, ['20 40 160', '116 148 255', 'tone-brand']], ['GREEN', '초록', '', null, ['4 133 96', '52 199 148', 'tone-ok']], ['GRAY', '회색', '', null, ['139 149 161', '112 117 128', 'tone-neutral']],
      ['TEAL', '청록', '', null, ['13 128 140', '45 190 200', 'tone-teal']], ['SKY', '하늘', '', null, ['2 132 199', '56 189 248', 'tone-sky']], ['VIOLET', '보라', '', null, ['109 40 217', '167 139 250', 'tone-violet']],
      ['PLUM', '자주', '', null, ['147 51 160', '214 120 220', 'tone-plum']], ['OLIVE', '올리브', '', null, ['101 120 20', '170 190 70', 'tone-olive']], ['BROWN', '갈색', '', null, ['120 80 50', '196 150 110', 'tone-brown']],
      ['SLATE', '청회색', '', null, ['71 85 105', '148 163 184', 'tone-slate']]]],
  ['TRACK', '구분', 'Y', '지원자와 에이전트를 나누는 가장 큰 갈래입니다.', [['NEW_GRAD', '신입', '', 'BLUE'], ['EXPERIENCED', '경력', '', 'GREEN']]],
  ['RULE_UNSURE', '애매할 때', 'Y', '대상 조건에 해당하는지 판단하기 어려울 때 AI가 할 일입니다.', [['SKIP', '질문 만들지 않음'], ['ASK', '질문 만들기']]],
  ['ATTACHMENT_STATUS', '첨부파일 상태', 'Y', '경력 지원자의 첨부파일 상태입니다. 목록은 뷰로 받고 원본 파일은 하나씩 받은 뒤 글자를 뽑습니다.',
    [['WAITING', '받기 전', '목록은 받았고 파일은 아직', 'GRAY'], ['DOWNLOAD_FAILED', '받기 실패', 'API로 파일을 받지 못함', 'RED'], ['RUNNING', '추출 중', '파일을 받아 글자를 뽑는 중', 'BLUE'], ['OK', '정상', '', 'GREEN'], ['LOW', '글자 적음', '뽑힌 글자가 너무 적음', 'ORANGE'], ['FAILED', '실패', '추출 실패', 'RED']]],
  ['EXTRACTION_METHOD', '추출 방법', 'Y', '첨부파일에서 글자를 뽑은 방법입니다.', [['TEXT', '텍스트 추출', '워드 · PPT · PDF'], ['OCR', 'OCR', '이미지와 스캔한 PDF']]],
  ['FILE_KIND', '원본 형식', 'Y', '첨부파일의 원본 형식입니다. 추가 내용 1에는 그 형식으로 보는 확장자, 추가 내용 2에는 글자를 뽑는 방법을 적습니다.',
    [['WORD', '워드', '', null, ['docx, doc', '텍스트 추출']], ['PPT', 'PPT', '', null, ['pptx, ppt', '텍스트 추출']], ['PDF', 'PDF', '', null, ['pdf', '텍스트 추출. 스캔한 것은 OCR']], ['IMAGE', '이미지', '', null, ['png, jpg, jpeg', 'OCR']], ['OTHER', '기타', '', null, ['', '뽑지 않는다']]]],
  ['ATTACHMENT_USAGE', '첨부파일을 쓴 결과', 'Y', '사전 리포트를 만들 때 첨부파일마다 썼는지 뺐는지입니다.', [['USED', '썼음'], ['FAILED', '추출 실패라 뺌'], ['LOW', '글자 적음이라 뺌'], ['DOWNLOAD_FAILED', '받지 못해 뺌']]],
  ['IMPORT_STATUS', '불러오기 결과', 'Y', '경력 지원자 정보 불러오기 한 번의 결과입니다.', [['RUNNING', '불러오는 중'], ['SUCCEEDED', '성공'], ['FAILED', '실패']]],
  ['IMPORT_RESULT', '지원자별 불러오기 결과', 'Y', '불러오기에서 지원자마다 남기는 결과입니다. 새 지원자만 받습니다.', [['NEW', '새로 받음'], ['EXISTS', '이미 있어 건너뜀']]],
  ['SCHEDULE_MATCH', '일정 맞춤 결과', 'Y', '경력 면접 일정을 에이전트에 맞춘 결과입니다.', [['MATCHED', '맞춤'], ['DUPLICATE', '같은 일정이 두 번 옴'], ['UNKNOWN_KIND', '모르는 면접 종류'], ['NO_TYPE', '유형을 정하지 못한 지원자'], ['NO_APPLICANT', '기본사항에 없는 지원자']]],
  ['SESSION_STATUS', '면접 방 상태', 'Y', '경력 면접 방의 상태입니다.', [['CREATED', '시작 전'], ['LIVE', '진행 중'], ['ENDED', '끝남']]],
  ['SPEAKER', '말한 사람', 'Y', '면접 방에서 받아 적은 말마다 붙는 값입니다.', [['INTERVIEWER', '면접위원'], ['CANDIDATE', '지원자', '', 'BLUE'], ['UNKNOWN', '미확인', '', 'ORANGE']]],
  ['REPORT_JOB', 'AI 리포트 상태', 'Y', '경력 면접이 끝난 뒤 AI 리포트를 만드는 작업의 상태입니다.', [['PENDING', '대기', '', 'GRAY'], ['RUNNING', '만드는 중', '', 'BLUE'], ['RETRY', '다시 시도 예정', '', 'ORANGE'], ['SUCCEEDED', '만들어짐', '', 'GREEN'], ['FAILED', '실패', '', 'RED'], ['SKIPPED', '만들지 않음', '', 'GRAY']]],
  ['REPORT_SKIP_REASON', '리포트를 만들지 않은 까닭', 'Y', 'AI 리포트를 만들지 않은 까닭입니다.', [['NO_AGENT', '맞는 에이전트 없음'], ['AGENT_OFF', '에이전트 사용 안 함'], ['LIVE_OFF', '면접 AI 사용 안 함']]],
  ['GRANT_SOURCE', '권한을 받은 곳', 'Y', '면접위원 권한을 받은 곳입니다. 받은 곳마다 기한이 따로입니다.', [['MANUAL', '관리자가 줌'], ['NEW_GRAD_SCHEDULE', '신입 면접 일정'], ['EXPERIENCED_SCHEDULE', '경력 면접 일정']]],
  ['QUESTION_BANK_FIELD', '질문 은행 분야', 'N', '질문 은행에 질문을 넣을 때 고르는 분야입니다.', [['SW', 'SW'], ['AI', 'AI'], ['HW', 'HW']]],
  ['MAIL_JOB', '메일 발송 상태', 'Y', 'AI 리포트를 면접위원에게 메일로 보내는 작업의 상태입니다.', [['PENDING', '대기', '', 'GRAY'], ['RUNNING', '보내는 중', '', 'BLUE'], ['RETRY', '다시 시도 예정', '', 'ORANGE'], ['SUCCEEDED', '발송됨', '', 'GREEN'], ['FAILED', '실패', '', 'RED'], ['SKIPPED', '보내지 않음', '', 'GRAY']]],
  // 상태 배지 색(2026-12-06 사용자 "권장쪽으로 수정하자"): 다른 코드의 배지 색 칸에 이 그룹의 코드를 적는다. RGB 는 styles/main.css 의 --brand · --ok · --warn · --bad · --live · --faint 그대로. 화면 클래스가 없으면 RGB 로 점만 칠한다
  ['STATUS_COLOR', '상태 배지 색', 'N', '상태 배지(작은 색 점 + 글자)의 점 색입니다. 다른 코드의 배지 색으로 이 그룹의 코드를 고릅니다. 추가 내용 1에는 밝은 화면의 색(RGB), 2에는 어두운 화면의 색(RGB), 3에는 화면 클래스(깜빡임 · 글자색처럼 RGB만으로 안 되는 모양)를 적습니다.',
    [['BLUE', '파랑', '진행 중 · 기본', null, ['20 40 160', '116 148 255', 'tone-brand']], ['GREEN', '초록', '정상 · 끝남', null, ['4 133 96', '52 199 148', 'tone-ok']], ['ORANGE', '주황', '주의', null, ['180 100 0', '240 178 50', 'tone-warn']],
      ['RED', '빨강', '실패. 글자도 빨갛게 보인다', null, ['214 40 40', '246 110 110', 'tone-bad']], ['PINK', '분홍(깜빡임)', '지금 진행 중. 점이 깜빡이고 글자도 분홍이다', null, ['224 36 74', '250 108 130', 'tone-live']], ['GRAY', '흐린 회색', '아직 · 하지 않음', null, ['139 149 161', '112 117 128', '']]]],
  ['FOLLOW_UP_ORIGIN', '꼬리 질문 추천 출처', 'Y', '면접 방의 질문 목록에서 추천한 꼬리 질문 옆에 보이는 출처입니다.', [['PREPARED', '미리 만든 질문', '예상 꼬리 질문을 골라 추천', 'GRAY'], ['ANSWER', '답변에서 만듦', '지원자의 답변을 듣고 새로 만들어 추천', 'BLUE']]],
  ['SPEAKER_METHOD', '말한 사람을 알아낸 방법', 'Y', '면접 방에서 받아 적은 말의 말한 사람을 어떻게 알아냈는지입니다. 말에 마우스를 올리면 보입니다.', [['MANUAL', '사람이 지정'], ['QUESTION_MATCH', '질문과 일치'], ['RULE', '말투 규칙'], ['LLM', 'AI 문맥 판정'], ['CHANNEL', '마이크 분리']]],
]

const three = (a = []) => [0, 1, 2].map((i) => a[i] || '')

export const codeGroups = GROUPS.map(([groupCode, name, programUsed, description, codes], i) => ({
  groupCode,
  name,
  description,
  programUsed,
  sortOrder: i + 1,
  codes: codes.map(([code, label, note, tone, extras], j) => ({
    code,
    name: label,
    description: note || '',
    extras: three(extras), // 추가 내용 1 · 2 · 3. 쓰지 않는 칸은 ''
    tone: tone || null, // 배지 색: 상태 배지 색(STATUS_COLOR)의 코드. 없으면 점 없이 글자만 보인다
    sortOrder: j + 1,
    enabled: true,
    updatedAt: null,
    updatedBy: null,
  })),
}))
