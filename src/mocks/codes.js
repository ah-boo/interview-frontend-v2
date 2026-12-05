// 코드 관리(시스템 관리 > 코드 관리)의 견본: 코드 그룹(마스터)과 코드(서브).
// 2026-12-05: DB 설계(db-review-20261204 브랜치 docs/20261204/codes.md 1절 · 2절)의 코드 그룹 28개에 맞췄다. 그룹 순서 · 그룹 코드 · 그룹 이름 · 코드 · 이름은 설계 그대로다.
//   목업에만 있던 그룹(역할 ROLE · 면접 상태 INTERVIEW_STATUS · 권한 상태 GRANT_STATE · 서비스 상태 SYSTEM_STATUS · 질문 은행의 분류 QUESTION_BANK_CATEGORY)은 뺐다.
//   추출 결과(EXTRACT_RESULT)는 첨부파일 상태(ATTACHMENT_STATUS)로, 추출 방법(EXTRACT_METHOD)은 EXTRACTION_METHOD 로 이름을 바꿨다.
// 배지 점의 색은 화면에 박혀 있는 값(lib/labels.js 의 표)에서 같은 코드의 색을 가져온다. 화면 표에 없는 코드는 점이 없다.
// 코드는 그룹 코드(groupCode)로 그룹에 이어진다(2026-12-03 사용자 결정: 번호 대신 그룹 코드로 잇는다).
// 관리자가 화면에서 코드 그룹을 더하고, 어느 그룹에나 코드를 더하고 사용을 끈다(2026-12-03 사용자 결정).
// extras: 코드마다 더 적어 두는 "추가 내용" 세 칸(2026-12-03 사용자 결정: 서브에만 세 칸. 칸마다 무엇을 적는지는 그룹의 설명에 적는다).
import * as L from '@/lib/labels.js'

// 배지 색(목업 lib/labels.js 의 BADGE_COLOR 와 같다. v2 는 화면이 코드 관리에서 색을 읽어 labels.js 에 표가 없다)
const BADGE_COLOR = {
  NAVY: { label: '남색', tone: 'brand', light: '20 40 160', dark: '116 148 255' },
  GREEN: { label: '초록', tone: 'ok', light: '4 133 96', dark: '52 199 148' },
  GRAY: { label: '회색', tone: 'neutral', light: '139 149 161', dark: '112 117 128' },
  TEAL: { label: '청록', tone: 'teal', light: '13 128 140', dark: '45 190 200' },
  SKY: { label: '하늘', tone: 'sky', light: '2 132 199', dark: '56 189 248' },
  VIOLET: { label: '보라', tone: 'violet', light: '109 40 217', dark: '167 139 250' },
  PLUM: { label: '자주', tone: 'plum', light: '147 51 160', dark: '214 120 220' },
  OLIVE: { label: '올리브', tone: 'olive', light: '101 120 20', dark: '170 190 70' },
  BROWN: { label: '갈색', tone: 'brown', light: '120 80 50', dark: '196 150 110' },
  SLATE: { label: '청회색', tone: 'slate', light: '71 85 105', dark: '148 163 184' },
}

// [그룹 코드, 이름, 어디에 쓰는지, [[코드, 이름, 설명]], 색을 가져올 화면 표, 코드별 추가 내용]
const GROUPS = [
  ['RECRUITMENT_HALF', '채용 시즌 반기', '채용 시즌을 만들 때 고르는 반기입니다.', [['H1', '상반기'], ['H2', '하반기']]],
  ['RECRUITMENT_STATUS', '채용 시즌 상태', '신입 채용 시즌의 상태입니다. 만들면 준비 중, 지원자 파일을 처음 올리면 진행 중, 마감하면 마감입니다. 다시 열기는 없습니다.', [['READY', '준비 중', '만들었지만 아직 지원자 파일을 올리지 않은 시즌'], ['OPEN', '진행 중', '지원자 · 일정을 올리고 질문을 만들고 면접을 보는 시즌'], ['CLOSED', '마감', '보기만 되는 시즌']], L.SEASON_STATUS],
  ['APPLICANT_TYPE', '유형', '구분 아래의 지원자 갈래입니다. 신입 · 경력을 한 그룹에 둡니다. 추가 내용 1에는 구분(NEW_GRAD · EXPERIENCED)을 적습니다.', [['OPEN', '공채'], ['INTERN', '인턴'], ['SCHOLARSHIP', '장학생'], ['PHD', '신입박사'], ['CAREER', '기업경력'], ['CAREER_PHD', '기업경력+박사'], ['CAREER_MASTER', '기업경력+석사']], L.APPLICANT_TYPE,
    { OPEN: ['NEW_GRAD'], INTERN: ['NEW_GRAD'], SCHOLARSHIP: ['NEW_GRAD'], PHD: ['EXPERIENCED'], CAREER: ['EXPERIENCED'], CAREER_PHD: ['EXPERIENCED'], CAREER_MASTER: ['EXPERIENCED'] }],
  ['NEW_GRAD_APPLICANT_TYPE_RULE', '신입 유형 판정', '기본사항의 값으로 신입 유형(공채 · 인턴 · 장학생)을 정하는 규칙입니다. 어느 항목인지 아직 정하지 않아 코드는 비워 둡니다.', []],
  ['NEW_GRAD_INTERVIEW_KIND', '신입 면접 종류', '신입 평가위원조 · 일정 · 질문 묶음의 면접 종류입니다.', [['PERSONALITY', '인성 면접'], ['JOB', '직무 면접']]],
  ['REPORT_GENERATION_STATUS', '사전 리포트 상태', '사전 리포트를 만드는 작업의 상태입니다.', [['RUNNING', '만드는 중'], ['RETRY', '다시 시도 기다림'], ['SUCCEEDED', '만들어짐'], ['FAILED', '실패']], L.REPORT_JOB],
  ['QUESTION_RESULT', '질문 생성 결과', '지원자 목록의 질문 칸에 면접 종류마다 보이는 결과입니다.', [['OK', '정상', '정한 개수만큼 만들었다'], ['SHORT', '개수 부족', '정한 개수보다 적게 만들었다'], ['FALLBACK', '대체 질문', 'AI가 만들지 못해 대체 질문을 넣었다'], ['FAILED', '실패', '만들지 못했다'], ['NONE', '만들기 전', '아직 만들지 않았다(화면만)'], ['RUNNING', '만드는 중', '지금 만들고 있다'], ['RETRY', '다시 시도 기다림', '만들지 못해 다시 시도할 차례를 기다린다'], ['SKIPPED', '만들지 않음', '만들지 않는 면접이다(화면만)']], L.QUESTION_RESULT],
  ['GENERATION_CAUSE', '만든 까닭', '사전 리포트 · 질문 묶음을 만든 까닭입니다.', [['FIRST', '처음'], ['APPLICANT_INFO_CHANGED', '지원자 정보가 바뀜'], ['MANUAL', '다시 만들기를 누름'], ['ATTACHMENT_CHANGED', '첨부파일이 바뀜', '다시 추출이 끝나 저절로 다시 만들었다(경력)']]],
  ['JUDGMENT_RESULT', '판단 결과', '질문을 만들 때 질문 유형마다 지원자가 대상 조건에 해당하는지 AI가 판단한 결과입니다.', [['HIT', '해당', '대상 조건에 해당한다'], ['MISS', '해당 없음', '대상 조건에 해당하지 않는다'], ['UNKNOWN', '판단 불가', '지원자 정보가 비어 판단하지 못했다'], ['VALUE_MISMATCH', '값 불일치', 'AI가 근거로 든 값과 원본 값이 다르다']],
    { HIT: { tone: 'ok' }, MISS: { tone: 'idle' }, UNKNOWN: { tone: 'warn' }, VALUE_MISMATCH: { tone: 'bad' } }],
  ['QUESTION_LENGTH', '질문 길이', '페르소나에서 고르는 질문의 길이입니다.', [['SHORT', '짧게 (한 문장)'], ['MEDIUM', '보통'], ['LONG', '자세히 (배경 설명 포함)']], L.QUESTION_LENGTH],
  ['QUESTION_TARGET', '질문 대상', '질문 유형을 어떤 지원자에게 쓸지 정하는 값입니다.', [['RULE', '조건에 해당하는 지원자'], ['ALL', '모든 지원자']], L.QUESTION_TARGET],
  // 배지 색(2026-12-04): 추가 내용 1 = 밝은 화면 RGB, 2 = 어두운 화면 RGB, 3 = 화면 클래스. 서버가 이 그룹을 읽어 페르소나의 배지 색 고르기에 쓴다
  ['BADGE_COLOR', '배지 색', '페르소나 이름 배지의 색입니다. 페르소나를 추가 · 수정할 때 고릅니다. 추가 내용 1에는 밝은 화면의 색(RGB), 2에는 어두운 화면의 색(RGB), 3에는 화면 클래스를 적습니다.',
    Object.entries(BADGE_COLOR).map(([k, v]) => [k, v.label]), BADGE_COLOR,
    Object.fromEntries(Object.entries(BADGE_COLOR).map(([k, v]) => [k, [v.light, v.dark, `tone-${v.tone}`]]))],
  ['TRACK', '구분', '지원자와 에이전트를 나누는 가장 큰 갈래입니다.', [['NEW_GRAD', '신입'], ['EXPERIENCED', '경력']], L.TRACK],
  ['RULE_UNSURE', '애매할 때', '대상 조건에 해당하는지 판단하기 어려울 때 AI가 할 일입니다.', [['SKIP', '질문 만들지 않음'], ['ASK', '질문 만들기']], L.RULE_UNSURE],
  ['ATTACHMENT_STATUS', '첨부파일 상태', '경력 지원자의 첨부파일 상태입니다. 목록은 뷰로 받고 원본 파일은 하나씩 받은 뒤 글자를 뽑습니다.', [['WAITING', '받기 전', '목록은 받았고 파일은 아직'], ['DOWNLOAD_FAILED', '받기 실패', 'API로 파일을 받지 못함'], ['RUNNING', '추출 중', '파일을 받아 글자를 뽑는 중'], ['OK', '정상'], ['LOW', '글자 적음', '뽑힌 글자가 너무 적음'], ['FAILED', '실패', '추출 실패']], L.EXTRACT_RESULT],
  ['EXTRACTION_METHOD', '추출 방법', '첨부파일에서 글자를 뽑은 방법입니다.', [['TEXT', '텍스트 추출', '워드 · PPT · PDF'], ['OCR', 'OCR', '이미지와 스캔한 PDF']]],
  ['FILE_KIND', '원본 형식', '첨부파일의 원본 형식입니다. 추가 내용 1에는 그 형식으로 보는 확장자, 추가 내용 2에는 글자를 뽑는 방법을 적습니다.', [['WORD', '워드'], ['PPT', 'PPT'], ['PDF', 'PDF'], ['IMAGE', '이미지'], ['OTHER', '기타']], null,
    { WORD: ['docx, doc', '텍스트 추출'], PPT: ['pptx, ppt', '텍스트 추출'], PDF: ['pdf', '텍스트 추출. 스캔한 것은 OCR'], IMAGE: ['png, jpg, jpeg', 'OCR'], OTHER: ['', '뽑지 않는다'] }],
  ['ATTACHMENT_USAGE', '첨부파일을 쓴 결과', '사전 리포트를 만들 때 첨부파일마다 썼는지 뺐는지입니다.', [['USED', '썼음'], ['FAILED', '추출 실패라 뺌'], ['LOW', '글자 적음이라 뺌'], ['DOWNLOAD_FAILED', '받지 못해 뺌']]],
  ['IMPORT_STATUS', '불러오기 결과', '경력 지원자 정보 불러오기 한 번의 결과입니다.', [['RUNNING', '불러오는 중'], ['SUCCEEDED', '성공'], ['FAILED', '실패']]],
  ['IMPORT_RESULT', '지원자별 불러오기 결과', '불러오기에서 지원자마다 남기는 결과입니다. 새 지원자만 받습니다.', [['NEW', '새로 받음'], ['EXISTS', '이미 있어 건너뜀']]],
  ['SCHEDULE_MATCH', '일정 맞춤 결과', '경력 면접 일정을 에이전트에 맞춘 결과입니다.', [['MATCHED', '맞춤'], ['DUPLICATE', '같은 일정이 두 번 옴'], ['UNKNOWN_KIND', '모르는 면접 종류'], ['NO_TYPE', '유형을 정하지 못한 지원자'], ['NO_APPLICANT', '기본사항에 없는 지원자']]],
  ['SESSION_STATUS', '면접 방 상태', '경력 면접 방의 상태입니다.', [['CREATED', '시작 전'], ['LIVE', '진행 중'], ['ENDED', '끝남']]],
  ['SPEAKER', '말한 사람', '면접 방에서 받아 적은 말마다 붙는 값입니다.', [['INTERVIEWER', '면접위원'], ['CANDIDATE', '지원자'], ['UNKNOWN', '미확인']], L.SPEAKER],
  ['REPORT_JOB', 'AI 리포트 상태', '경력 면접이 끝난 뒤 AI 리포트를 만드는 작업의 상태입니다.', [['PENDING', '대기'], ['RUNNING', '만드는 중'], ['RETRY', '다시 시도 예정'], ['SUCCEEDED', '만들어짐'], ['FAILED', '실패'], ['SKIPPED', '만들지 않음']], L.REPORT_JOB],
  ['REPORT_SKIP_REASON', '리포트를 만들지 않은 까닭', 'AI 리포트를 만들지 않은 까닭입니다.', [['NO_AGENT', '맞는 에이전트 없음'], ['AGENT_OFF', '에이전트 사용 안 함'], ['LIVE_OFF', '면접 AI 사용 안 함']]],
  ['GRANT_SOURCE', '권한을 받은 곳', '면접위원 권한을 받은 곳입니다. 받은 곳마다 기한이 따로입니다.', [['MANUAL', '관리자가 줌'], ['NEW_GRAD_SCHEDULE', '신입 면접 일정'], ['EXPERIENCED_SCHEDULE', '경력 면접 일정']]],
  ['QUESTION_BANK_FIELD', '질문 은행 분야', '질문 은행에 질문을 넣을 때 고르는 분야입니다.', [['SW', 'SW'], ['AI', 'AI'], ['HW', 'HW']]],
  ['MAIL_JOB', '메일 발송 상태', 'AI 리포트를 면접위원에게 메일로 보내는 작업의 상태입니다.', [['PENDING', '대기'], ['RUNNING', '보내는 중'], ['RETRY', '다시 시도 예정'], ['SUCCEEDED', '발송됨'], ['FAILED', '실패'], ['SKIPPED', '보내지 않음']], L.MAIL_JOB],
]

const three = (a = []) => [0, 1, 2].map((i) => a[i] || '')

export const codeGroups = GROUPS.map(([groupCode, name, description, codes, toneMap, extras = {}], i) => ({
  groupCode,
  name,
  description,
  sortOrder: i + 1,
  codes: codes.map(([code, label, note], j) => ({
    code,
    name: label,
    description: note || '',
    extras: three(extras[code]), // 추가 내용 1 · 2 · 3. 쓰지 않는 칸은 ''
    tone: toneMap?.[code]?.tone || null, // 배지의 점 색. 없으면 글자만 보인다
    sortOrder: j + 1,
    enabled: true,
    updatedAt: null,
    updatedBy: null,
  })),
}))
