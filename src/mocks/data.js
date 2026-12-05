// 가상 데이터. 가져온 화면이 쓰는 것만 둔다(예외: recruitments · candidates · interviews 는 지금 부르는 화면이 없는 명세 경로의 견본이다). 모양은 개발팀 interview-frontend 의 mocks/data.js 와 맞춘다.
// 날짜는 오늘을 기준으로 만들어, 언제 열어도 "오늘 면접"이 보인다.

/** 오늘에서 dayOffset 일 떨어진 날의 hour 시 */
const at = (dayOffset, hour) => {
  const d = new Date()
  d.setDate(d.getDate() + dayOffset)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

export const users = [
  { id: 1, employeeNo: 'E1001', name: '김서연', department: 'People팀', role: 'ADMIN', jobCodes: ['SW', 'AI'] },
  { id: 2, employeeNo: 'E1002', name: '박준호', department: 'SW개발1그룹', role: 'INTERVIEWER', jobCodes: ['SW'] },
  { id: 3, employeeNo: 'E1003', name: '이하린', department: 'HW설계팀', role: 'INTERVIEWER', jobCodes: ['HW', 'AI'] },
  { id: 4, employeeNo: 'E1004', name: '최민재', department: 'AI연구소', role: 'INTERVIEWER', jobCodes: ['AI', 'SW', 'HW'] },
  { id: 5, employeeNo: 'E1005', name: '정다인', department: 'SW개발2그룹', role: 'INTERVIEWER', jobCodes: ['SW', 'HW'] },
  { id: 6, employeeNo: 'E1006', name: '송우진', department: 'AI연구소', role: 'INTERVIEWER', jobCodes: ['AI'] },
  { id: 7, employeeNo: 'E1007', name: '유채은', department: 'HW설계팀', role: 'INTERVIEWER', jobCodes: ['HW'] },
  { id: 8, employeeNo: 'E1008', name: '권지호', department: 'SW개발1그룹', role: 'INTERVIEWER', jobCodes: ['SW', 'AI'] },
]

// 채용 시즌 = 채용(Recruitment). summary 는 목록에 붙는 요약으로, API 명세에 아직 없는 제안 값이다.
// 지금은 고정 값이다. 채용 시즌 상세를 가져오면 지원자 · 면접 · 질문 데이터에서 계산하도록 바꾼다.
export const recruitments = [
  {
    id: 1, title: '2026 하반기 신입 공채', track: 'NEW_GRAD', startDate: '2026-11-16', endDate: '2026-12-04',
    createdAt: '2026-11-05', createdBy: '김서연',
    summary: {
      interviews: [{ name: '신입 직무 면접', agentName: '신입 직무 면접' }, { name: '신입 인성 면접', agentName: '신입 인성 면접' }],
      candidateCount: 12, questionState: 'NEEDS_CHECK', questionCount: 3,
    },
  },
  {
    id: 2, title: '2026 경력 상시 채용', track: 'EXPERIENCED', startDate: '2026-01-01', endDate: '2026-12-31',
    createdAt: '2026-11-06', createdBy: '김서연',
    summary: {
      interviews: [{ name: '경력 직무 면접', agentName: '경력 직무 면접' }, { name: '경력 인성 면접', agentName: '경력 인성 면접' }],
      candidateCount: 10, questionState: 'NEEDS_CHECK', questionCount: 3,
    },
  },
]

export const candidates = [
  { id: 101, recruitmentId: 1, track: 'NEW_GRAD', applicantNo: 'N26-0101', name: '윤가람', jobTitle: '평가및분석' },
  { id: 102, recruitmentId: 2, track: 'EXPERIENCED', applicantNo: 'E26-0102', name: '장서진', jobTitle: 'SSD 펌웨어 개발' },
  { id: 103, recruitmentId: 1, track: 'NEW_GRAD', applicantNo: 'N26-0103', name: '배선우', jobTitle: 'AI 엔지니어' },
  { id: 104, recruitmentId: 1, track: 'NEW_GRAD', applicantNo: 'N26-0104', name: '채원영', jobTitle: '회로설계' },
  { id: 105, recruitmentId: 2, track: 'EXPERIENCED', applicantNo: 'E26-0105', name: '권세린', jobTitle: '공정기술' },
  { id: 106, recruitmentId: 1, track: 'NEW_GRAD', applicantNo: 'N26-0106', name: '길다은', jobTitle: 'SW개발' },
  { id: 107, recruitmentId: 2, track: 'EXPERIENCED', applicantNo: 'E26-0107', name: '백승민', jobTitle: '설비기술' },
  { id: 108, recruitmentId: 1, track: 'NEW_GRAD', applicantNo: 'N26-0108', name: '오세아', jobTitle: '공정설계' },
  { id: 109, recruitmentId: 1, track: 'NEW_GRAD', applicantNo: 'N26-0109', name: '임현우', jobTitle: 'SW개발' },
  { id: 110, recruitmentId: 2, track: 'EXPERIENCED', applicantNo: 'E26-0110', name: '문하준', jobTitle: '패키지개발' },
  { id: 111, recruitmentId: 2, track: 'EXPERIENCED', applicantNo: 'E26-0111', name: '서유나', jobTitle: 'AI 엔지니어' },
]

// 면접. interviewerIds 는 users 의 id. 박준호(2)가 모든 면접에, 다른 면접위원이 한 명씩 함께 들어간다.
const iv = (id, candidateId, type, mode, dayOffset, hour, status, other, extra = {}) => ({
  id, candidateId, type, seq: 1, mode, status, scheduledAt: at(dayOffset, hour), durationMinutes: 60,
  interviewerIds: [other, 2], briefingStatus: 'SUCCEEDED', reportStatus: null, reportBasis: null, ...extra,
})
export const interviews = [
  // 오늘
  iv(651, 101, 'PERSONALITY', 'OFFLINE', 0, 11, 'SCHEDULED', 6),
  iv(652, 102, 'PERSONALITY', 'ONLINE', 0, 14, 'SCHEDULED', 3),
  iv(653, 103, 'JOB', 'OFFLINE', 0, 16, 'SCHEDULED', 4),
  // 다가오는 면접
  iv(654, 104, 'PERSONALITY', 'OFFLINE', 1, 11, 'SCHEDULED', 7),
  iv(655, 105, 'JOB', 'ONLINE', 1, 15, 'SCHEDULED', 5),
  iv(656, 106, 'JOB', 'OFFLINE', 1, 16, 'SCHEDULED', 8),
  // 지난 면접. EVALUATING 은 예전 "평가 대기"다. 화면에서는 DONE 과 똑같이 "완료"로 보인다
  iv(641, 107, 'JOB', 'ONLINE', -1, 16, 'DONE', 5, { reportStatus: 'SUCCEEDED', reportBasis: 'REFINED' }),
  iv(642, 108, 'PERSONALITY', 'OFFLINE', -1, 14, 'EVALUATING', 6),
  iv(643, 109, 'JOB', 'OFFLINE', -1, 10, 'DONE', 4),
  iv(644, 110, 'JOB', 'ONLINE', -2, 16, 'EVALUATING', 3, { reportStatus: 'SUCCEEDED', reportBasis: 'LIVE' }),
  iv(645, 111, 'JOB', 'ONLINE', -2, 14, 'DONE', 8, { reportStatus: 'SUCCEEDED', reportBasis: 'REFINED' }),
]

// ---- 에이전트 (API 명세에 아직 없는 제안) ----
// 에이전트 = 면접 종류 하나. 유형(구분 · 유형) 하나에 면접 종류 여러 개가 매달린다(1대N. 2026-11-27 사용자 결정: 관리자가 추가 · 삭제 · 이름 고치기).
// 견본은 유형마다 인성 · 직무 둘로 시작한다. interviewType: 면접 종류 코드(경력은 채용 시스템이 면접 일정에 주는 값과 같다), name: 화면에 보이는 이름(고칠 수 있다), order: 유형 안의 순서.
// liveEnabled: 면접 AI 사용 여부. enabled: 사용 여부. everUsed: 사용 여부를 켠 적이 있는가(끄더라도 이미 만든 질문은 보인다). 붙은 질문 유형은 mocks/server.js 가 응답에 붙인다.
const AGENT_TYPES = [
  ['NEW_GRAD', 'OPEN'], ['NEW_GRAD', 'INTERN'], ['NEW_GRAD', 'SCHOLARSHIP'],
  ['EXPERIENCED', 'PHD'], ['EXPERIENCED', 'CAREER'], ['EXPERIENCED', 'CAREER_PHD'], ['EXPERIENCED', 'CAREER_MASTER'],
]
// 에이전트 ID: AGT + 날짜 8자리 + 번호 8자리(API 명세 7절. 2026-12-05 새 DB 구상)
export const agentId = (n) => `AGT20261204${String(n).padStart(8, '0')}`
export const agents = AGENT_TYPES.flatMap(([track, applicantType], i) =>
  ['PERSONALITY', 'JOB'].map((interviewType, j) => ({
    id: agentId(i * 2 + j + 1), track, applicantType, interviewType, name: interviewType === 'PERSONALITY' ? '인성 면접' : '직무 면접', order: j + 1,
    // 2026-11-26 사용자 결정: 면접 AI 사용 여부는 신입 N · 경력 Y, 사용 여부는 모두 Y
    liveEnabled: track === 'EXPERIENCED', enabled: true, everUsed: true,
  })),
)

/** 꼬리 질문 추천의 기본값. 경력은 금지 질문(면접 중)의 예시가 들어 있다 */
export const followUpDefault = (agent) => ({
  prompt: '답변에서 구체적이지 않은 부분을 찾아 사실과 본인의 역할을 확인하는 질문을 만든다.',
  count: 2,
  usePersonaTone: true,
  ban: agent.track === 'EXPERIENCED' ? '전 직장의 영업 비밀에 해당하는 내용은 묻지 않는다.' : '',
})

/**
 * 리포트 작성의 기본값. 리포트 항목은 면접 종류와 구분에 따라 다르다.
 * 2026-12-03 사용자 결정: 리포트 항목에 글로벌인재포털의 평가 항목을 넣는다. 경력 면접위원은 면접 후 화면에서 이 항목마다 평가를 적는다.
 * 견본은 경력 직무 면접만 사용자가 알려 준 항목(Job Description · 보유역량 FIT)이다. 경력 인성 면접의 글로벌인재포털 항목은 아직 받지 못해 예전 견본 그대로다.
 */
export function reportDefault(agent) {
  const exp = agent.track === 'EXPERIENCED'
  const items = agent.interviewType === 'JOB' && exp
    ? [
        { name: 'Job Description', description: '공고의 직무 내용과 지원자의 경력 · 경험이 맞는가' },
        { name: '보유역량 FIT', description: '업무 경험/성과, 전문지식' },
      ]
    : agent.interviewType === 'JOB'
    ? [
        { name: '직무 역량', description: '직무 지식과 경험을 구체적 사례로 설명하는가' },
        { name: '문제 해결', description: '문제의 원인을 파악하고 해결한 과정이 논리적인가' },
        { name: '협업과 소통', description: '함께 일하는 상황에서 본인의 역할과 행동이 드러나는가' },
      ]
    : exp
      ? [
          { name: '협업과 소통', description: '이해관계가 다른 상대와 일할 때 본인의 역할과 행동이 드러나는가' },
          { name: '이직 동기', description: '회사를 옮긴 기준이 일관되고 이번 지원과 이어지는가' },
          { name: '조직 적응', description: '새 조직의 방식에 맞추고 필요한 변화를 제안한 경험이 있는가' },
        ]
      : [
          { name: '협업과 소통', description: '갈등 상황에서 본인의 역할과 행동이 드러나는가' },
          { name: '태도와 책임감', description: '맡은 일을 끝까지 해내고 결과에 책임지는 모습이 보이는가' },
          { name: '가치관', description: '중요하게 여기는 원칙이 실제 선택과 행동으로 이어졌는가' },
        ]
  return {
    items,
    include: { good: true, bad: true, quote: true, unknown: false },
    prompt: '점수나 등급은 매기지 않는다. 리포트 항목마다 잘 드러난 부분과 미흡했던 부분을 서술하고 근거가 된 답변을 인용한다. 합격 여부 판단은 쓰지 않는다.',
  }
}

// 꼬리 질문 테스트가 돌려주는 글(정해 둔 글이다. 실제로는 AI가 답변을 읽고 만든다)
export const followUpSamples = [
  '그 일에서 본인이 직접 맡은 부분은 무엇이었나요?',
  '결과를 숫자로 말한다면 어느 정도였나요?',
  '그 방법을 고른 이유와, 함께 검토한 다른 방법은 무엇이었나요?',
]

// ---- 시스템 상태 (API 명세 2.13) ----
// 값은 화면 모양을 보기 위한 가짜 값이다. 실제로는 백엔드가 각 서비스와 AI 작업 기록에서 모은다.
// 개발팀 원본에서 뺀 것: AI 참고 평가(4차 미팅: 시스템 안의 평가 기능 제외). "보고서"는 우리 용어 "리포트"로 적는다.
export function systemStatus() {
  return {
    checkedAt: new Date().toISOString(),
    services: [
      { key: 'BACKEND', name: '백엔드', detail: '면접 기록 저장', status: 'OK', note: '' },
      { key: 'DB', name: 'DB', detail: 'Oracle', status: 'OK', note: '' },
      { key: 'AGENT', name: 'Agent', detail: '면접 방 실시간 처리', status: 'OK', note: '' },
      { key: 'STT', name: '음성 인식', detail: 'Whisper', status: 'OK', note: '' },
      { key: 'LLM', name: 'LLM', detail: '질문 · 꼬리 질문 · 리포트', status: 'DEGRADED', note: '응답이 평소보다 느립니다. 꼬리 질문과 리포트가 늦게 나올 수 있습니다.' },
    ],
    // 지금 요청하면 얼마나 기다리는지(초). usual 은 평소 값
    waits: [
      { key: 'BRIEFING', label: '사전 리포트와 질문 만들기', seconds: 45, usual: 30 },
      { key: 'REPORT', label: 'AI 리포트 초안', seconds: 110, usual: 80 },
    ],
    // 분석 작업 대기열: AI 작업 종류마다 기다리는 것과 돌고 있는 것
    queue: [
      { key: 'BRIEFING', label: '사전 리포트와 질문', waiting: 3, running: 2 },
      { key: 'REPORT', label: 'AI 리포트', waiting: 1, running: 1 },
    ],
    // 일별 면접 세션: 최근 7일(오늘 포함)에 시작한 면접 방의 수
    dailySessions: [6, 9, 7, 11, 8, 2, 5].map((count, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (6 - i))
      return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, count }
    }),
  }
}

// ---- 인사 정보 (시스템 관리 > 사용자와 권한의 "사번으로 찾기"가 보는 견본. 명세에 없는 제안) ----
// users 에 없는 사람이다. 실제로는 인사 시스템을 사번으로 조회한다.
export const hrDirectory = [
  { employeeNo: 'E1010', name: '한지우', department: 'People팀' },
  { employeeNo: 'E1011', name: '오민석', department: 'SW개발2그룹' },
  { employeeNo: 'E1012', name: '서예린', department: 'AI연구소' },
  { employeeNo: 'E1013', name: '문태호', department: 'HW설계팀' },
]

// 부서(시스템 관리 > 사용자와 권한의 "관리자 추가 > 부서"가 찾는 견본. API 명세 8장. 2026-12-06). 실제는 사내 부서 표(DEPARTMENT). 코드는 임의로 붙였다(백엔드 견본과 같다)
export const departments = [
  { code: 'D1001', name: 'People팀' },
  { code: 'D2001', name: 'SW개발1그룹' },
  { code: 'D2002', name: 'SW개발2그룹' },
  { code: 'D3001', name: 'HW설계팀' },
  { code: 'D4001', name: 'AI연구소' },
  { code: 'D5001', name: '공정개발팀' },
]

// ---- 페르소나 (API 명세 2.12) ----
// 개발팀 원본의 견본 다섯 그대로다. 뺀 값: recommended(추천). 새 목업에는 추천을 정하는 곳이 아직 없다.
// tone 은 이름 배지의 색(main.css 의 .tone-*). custom: 관리자가 직접 만든 것(지울 수 있다).
// id 는 글자다(API 명세 2.12. 2026-12-05): PSN + 만든 날짜 8자리 + 번호 8자리.
export const personas = [
  { id: 'PSN2026120400000001', name: '전통형', tone: 'NAVY', description: '이력서 순서대로 학력, 경력, 자격을 차례로 확인합니다.', interviewStyle: '질문 유형이 정한 질문을 표준 문장 그대로 묻고, 답변에서 기간 · 수치 · 역할 중 빠진 사실만 짧게 다시 묻는다.', questionLength: 'MEDIUM', followUpGuide: '답변이 모호하면 기간, 수치, 역할 중 빠진 것을 하나만 묻는다.\n성과가 과해 보이면 이력서 내용과 다르면 그 차이만 짧게 확인한다.\n답변이 충분하면 다음 이력 항목으로 넘어간다.', guard: '모든 지원자에게 같은 표현으로 묻는다.', enabled: true },
  { id: 'PSN2026120400000002', name: '행동 탐색형', tone: 'GREEN', description: '"~했던 경험을 말해 주세요"로 실제 사례를 끝까지 파고듭니다.', interviewStyle: '질문 주제를 실제로 있었던 사례로 바꿔 묻고, 상황 · 과제 · 행동 · 결과 중 빠진 단계를 다시 묻는다.', questionLength: 'LONG', followUpGuide: '답변이 모호하면 "우리"나 "열심히"가 나오면 본인이 한 행동을 다시 묻는다.\n성과가 과해 보이면 성과 숫자가 크면 본인 기여분이 얼마인지 나눠서 묻는다.\n답변이 충분하면 결과에서 배운 점이나 다음에 바꿀 점을 묻는다.', guard: '가정이 아니라 실제로 있었던 일만 묻는다.', enabled: true },
  { id: 'PSN2026120400000003', name: '상황 가정형', tone: 'GRAY', description: '질문 주제를 입사 후 겪을 만한 상황으로 바꿔 어떻게 할지 묻습니다.', interviewStyle: '질문 주제를 입사 후 생길 법한 가정 상황으로 바꿔 묻고, 조건을 바꿔도 판단 기준이 유지되는지 확인한다.', questionLength: 'MEDIUM', followUpGuide: '답변이 모호하면 같은 상황에서 가장 먼저 할 행동을 묻는다.\n성과가 과해 보이면 시간, 자원, 사람 중 하나를 줄여 다시 묻는다.\n답변이 충분하면 다른 사람이 반대하면 어떻게 할지 묻는다.', guard: '정답이 정해진 상황은 만들지 않는다.', enabled: true },
  { id: 'PSN2026120400000004', name: '기술 심층형', tone: 'NAVY', description: '질문 주제는 그대로 두고, 답변의 근거와 판단 기준을 한 단계씩 더 파고듭니다.', interviewStyle: '답변의 근거를 구체적인 사례, 수치, 판단 기준으로 한 단계씩 더 파고들고, 다른 선택지와 비교한 이유를 묻는다.', questionLength: 'MEDIUM', followUpGuide: '답변이 모호하면 무엇을 근거로 그렇게 판단했는지 구체적인 사례를 묻는다.\n성과가 과해 보이면 수치가 나오면 어떻게 측정했는지 묻는다.\n답변이 충분하면 다른 선택지와 비교해 그 선택을 한 이유를 묻는다.', guard: '질문 유형의 주제를 벗어나 기술 지식 시험으로 바꾸지 않는다.', enabled: true },
  { id: 'PSN2026120400000005', name: '컬처핏형', tone: 'GREEN', description: '일하는 방식과 가치관이 조직과 맞는지 대화하듯 확인합니다.', interviewStyle: '질문 주제에서 지원자가 중요하게 본 가치와 동기를 묻고, 그 가치가 일하는 방식으로 어떻게 이어지는지 다시 묻는다.', questionLength: 'MEDIUM', followUpGuide: '답변이 모호하면 왜 그 선택을 했는지 이유를 묻는다.\n성과가 과해 보이면 성과보다 과정에서 중요했던 점을 묻는다.\n답변이 충분하면 우리 조직에서 같은 상황이면 어떨지 묻는다.', guard: '종교, 가족 관계, 사생활은 묻지 않는다. 특정 성향을 정답으로 보지 않는다.', enabled: true },
]

// ---- AI 모델 (화면 시안, API 명세에 아직 없다) ----
// 모델을 더하려면 이 목록에 한 줄을 더한다(id, kind: 'LLM' | 'STT', name, note, status). 화면은 목록을 그대로 읽는다.
// 어느 작업이 어느 모델을 쓰는지와 상태는 화면을 보기 위한 가짜 값이다. 실제로는 Agent 의 설정(config/providers.yaml)이 정한다.
export const aiModels = [
  { id: 'gemma4', kind: 'LLM', name: 'Gemma 4', note: 'LLM', status: 'OK' },
  { id: 'gauss', kind: 'LLM', name: '가우스', note: 'LLM', status: 'OK' },
  { id: 'ds-assistant', kind: 'LLM', name: 'DS Assistant', note: 'LLM', status: 'DEGRADED' },
  { id: 'stt-whisper', kind: 'STT', name: 'Whisper large-v3', note: '음성을 글로 옮긴다', status: 'OK' },
]
// AI 작업마다 지금 쓰는 모델. group: REALTIME(면접 중) | QUALITY(면접 전·후) | STT
// 개발팀 원본에서 뺀 것: EVALUATION(AI 참고 평가. 4차 미팅: 평가 기능 제외). REPORT 의 이름은 "면접 보고서" → "AI 리포트".
export const aiModelTasks = [
  { key: 'REFINE', group: 'REALTIME', kind: 'LLM', label: '문장 다듬기 · 화자 구분', description: '받아 적은 말을 읽기 좋게 고치고 누가 한 말인지 가린다', modelId: 'gemma4', usualSeconds: 2 },
  { key: 'FOLLOW_UP', group: 'REALTIME', kind: 'LLM', label: '꼬리 질문 추천', description: '지원자의 답이 끝나면 이어서 물을 질문을 만든다', modelId: 'gemma4', usualSeconds: 4 },
  { key: 'BRIEFING', group: 'QUALITY', kind: 'LLM', label: '사전 리포트와 질문', description: '지원자 정보를 읽고 요약과 준비된 질문을 만든다', modelId: 'ds-assistant', usualSeconds: 30 },
  { key: 'REPORT', group: 'QUALITY', kind: 'LLM', label: 'AI 리포트', description: '면접이 끝나면 대화 내용으로 리포트를 만든다', modelId: 'ds-assistant', usualSeconds: 80 },
  { key: 'STT', group: 'STT', kind: 'STT', label: '음성 인식', description: '면접 중의 말과 면접 뒤 전체 음성을 글로 옮긴다', modelId: 'stt-whisper', usualSeconds: 2 },
]
// 시스템 관리 > AI 모델(보기 전용)에 보이는 역할별 모델. 이름은 위 aiModels 의 견본과 같다
export const aiModelRoles = [
  { role: 'llm.fast', kind: 'LLM', model: 'Gemma 4', impl: 'openai_compatible', fake: false, status: 'OK' },
  { role: 'llm.quality', kind: 'LLM', model: 'DS Assistant', impl: 'openai_compatible', fake: false, status: 'DEGRADED' },
  { role: 'stt.live', kind: 'STT', model: 'Whisper large-v3', impl: 'whisper_http', fake: false, status: 'OK' },
  { role: 'stt.post', kind: 'STT', model: 'Whisper large-v3', impl: 'whisper_http', fake: false, status: 'OK' },
]

// ---- 질문 은행 ----
// 개발팀 원본의 견본 여덟 개다. 질문마다 에이전트를 하나 가진다(agentId. 명세에 없는 제안 값).
// 원본의 interviewType 과 경력 표시(_exp)는 에이전트가 대신한다: 1 신입 · 공채 · 인성, 2 신입 · 공채 · 직무, 10 경력 · 기업경력 · 직무.
// 면접 중에 AI가 알아보는 질문이라 면접 AI 사용 여부가 Y인 경력 에이전트에만 둔다(2026-11-27 전체 점검: 신입 에이전트에 있던 견본을 옮김)
export const questionBank = [
  { id: 31, jobCode: 'SW', agentId: agentId(10), category: 'CS기초', text: '프로세스와 스레드의 차이를 설명해 주세요.' },
  { id: 32, jobCode: 'SW', agentId: agentId(10), category: 'CS기초', text: '교착 상태가 생기는 조건과 해결 방법은 무엇인가요?' },
  { id: 33, jobCode: 'SW', agentId: agentId(10), category: '설계', text: '메모리가 제한된 환경에서 자료구조를 어떻게 고르나요?' },
  { id: 34, jobCode: 'AI', agentId: agentId(8), category: 'ML기초', text: '과적합을 줄이는 방법을 세 가지 이상 말해 주세요.' },
  { id: 35, jobCode: 'AI', agentId: agentId(8), category: 'ML기초', text: '편향과 분산의 관계를 설명해 주세요.' },
  { id: 36, jobCode: 'HW', agentId: agentId(10), category: '회로', text: '셋업 타임과 홀드 타임 위반은 각각 어떻게 해결하나요?' },
  { id: 37, jobCode: 'SW', agentId: agentId(9), category: '협업', text: '팀원과 의견이 달랐을 때 어떻게 조율했나요?' },
  { id: 38, jobCode: 'SW', agentId: agentId(10), category: '설계', text: '트래픽이 열 배가 되면 지금 구조에서 무엇이 먼저 무너지나요?' },
]
