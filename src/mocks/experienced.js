// 경력 지원자의 견본 데이터(지원자 60명). 채용 시스템에서 받는 정보 9종(지원자 기본 ~ 지원동기, 첨부파일, 면접 일정)을 만든다.
// 그 뒤에 면접 일정(제안 값)과 AI 리포트의 견본 글이 있다.
// 경력은 엑셀을 올리지 않고 채용 시스템에서 API로 가져온다(2026-11-26 사용자 결정). 목업은 실제로 부르지 않고,
// "가져오기"를 누르면 이 견본이 테이블에 들어간다. 칸 이름은 채용 시스템에서 받는 줄의 이름이다(백엔드 견본 FakeExperiencedSource 와 같다).
// 저장되는 표 · 칸은 백엔드 설계 SQL(docs/db-v2/20261204/experienced-db.sql 의 experienced_applicant* 표)에 있다. 성별 · 국적은 받지만 저장하지 않고, 병역은 저장만 한다.
// 유형(applicant_type)은 받지 않고 서버가 학력(졸업한 학위) · 근무경력으로 정한다(API 명세 11.3). 견본도 같은 규칙으로 정한다(2026-12-16).

/** 경력 지원자 정보의 테이블 7개. key = 테이블 이름, name = 화면 이름 */
export const EXP_TABLES = [
  { key: 'exp_applicant', name: '지원자 기본' },
  { key: 'exp_education', name: '학력' },
  { key: 'exp_work_career', name: '근무경력' },
  { key: 'exp_research_career', name: '연구경력' },
  { key: 'exp_language_cert', name: '어학자격' },
  { key: 'exp_activity', name: '면담/지원활동' },
  { key: 'exp_motivation', name: '지원동기' }, // 2026-12-05 더함(API 명세 11.2). 견본은 지원자마다 두 줄(2026-12-16. 백엔드 견본과 같다)
  { key: 'exp_attachment', name: '첨부파일' }, // 테이블 이름은 첨부문서(exp_attachment). 화면에는 첨부파일(용어표)
  // 면접 일정: 받은 DB 구조에는 없다. 지원자 정보를 가져올 때 함께 온다고 보고 만든 제안 값이다(2026-11-27 사용자 말 "지원자 API 호출 시 면접 일정이 함께 전송")
  { key: 'exp_interview', name: '면접 일정' },
]

const SAMPLE_COUNT = 60
const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '전', '홍']
const GIVEN = ['태현', '수진', '동욱', '미경', '성민', '지혜', '재훈', '은정', '상우', '혜진', '준영', '소영', '현철', '유리', '민호', '경아', '승현', '보람', '정훈', '나래', '기현', '선영', '용준', '세라', '진우', '다혜', '형준', '아름', '석진', '윤아']
// 지원부서: [코드, 이름]. 4차 미팅: 경력은 사업부 단위로 관리한다. 이름은 지어낸 것이다(2026-12-16. 백엔드 people/sample-departments.tsv 와 같다)
export const DEPARTMENTS = [
  ['D110', '가상사업부 저장소자개발실'], ['D210', '견본사업부 회로개발실'], ['D310', '예시사업부 공정개발팀'],
  ['D410', '예시연구소 공정개발실'], ['D510', '가상AI센터'], ['D610', '견본총괄 패키지개발팀'],
]
// 유형(경력유형 applicant_type): 열두 명 가운데 기업경력 6 · 신입박사 3 · 기업경력+석사 2 · 기업경력+박사 1
const TYPES = ['CAREER', 'PHD', 'CAREER', 'CAREER_MASTER', 'CAREER', 'PHD', 'CAREER_PHD', 'CAREER', 'CAREER_MASTER', 'CAREER', 'PHD', 'CAREER']
// [전공계열, 전공, 직무, 연구 주제]
const FIELDS = [
  ['전기전자', '전자공학', '회로설계', '저전력 SRAM 셀 구조와 읽기 안정성 개선'],
  ['전산/컴퓨터', '컴퓨터공학', '소프트웨어개발', '대규모 로그 처리 파이프라인의 지연 시간 단축'],
  ['재료/금속', '신소재공학', '반도체공정설계', '원자층 증착 박막의 균일도와 결함 밀도 분석'],
  ['화학/화공', '화학공학', '반도체공정기술', '습식 식각 공정의 선택비 향상'],
  ['전산/컴퓨터', '인공지능학', 'AI 엔지니어', '설비 센서 데이터 기반 이상 탐지 모델'],
  ['기계', '기계공학', '설비기술', '웨이퍼 이송 로봇의 진동 저감 설계'],
  ['물리', '물리학', '소자개발', '차세대 메모리 소자의 전하 포획 특성'],
  ['산업공학', '산업공학', '품질·신뢰성', '공정 불량의 통계적 원인 분석'],
]
const COMPANIES = ['한빛반도체', '대한전자', '새솔시스템즈', '가람테크', '누리소프트', '미래디스플레이', '동해머티리얼즈', '서광정밀']
const SCHOOLS = ['한국대학교', '서울과학대학교', '한빛대학교', '대한공과대학교', '새솔대학교', '가람대학교']
const CHANNELS = ['직접지원', '헤드헌터', '사내추천', '채용설명회']

const pick = (arr, i) => arr[i % arr.length]
const ymd = (y, m, d = 1) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const applicantId = (i) => `EX-2026-${String(i + 1).padStart(4, '0')}`
const hasPhd = (t) => t === 'PHD' || t === 'CAREER_PHD'
const hasMaster = (t) => t === 'CAREER_MASTER' || hasPhd(t)
const hasWork = (t) => t !== 'PHD'

// 사람: { id, name, type, dept[코드, 이름], field[전공계열, 전공, 직무, 연구 주제], works(근무경력 줄 수) }
const PEOPLE = Array.from({ length: SAMPLE_COUNT }, (_, i) => {
  const type = TYPES[i % TYPES.length]
  return {
    i, id: applicantId(i), type,
    name: SURNAMES[(i * 3) % SURNAMES.length] + GIVEN[(i * 7 + Math.floor(i / 20) * 3) % GIVEN.length],
    dept: DEPARTMENTS[(i * 5) % DEPARTMENTS.length], field: FIELDS[(i * 3) % FIELDS.length],
    works: hasWork(type) ? 2 + (i % 3) : 0,
  }
})

function applicantRows() {
  return PEOPLE.map((p) => ({
    applicant_id: p.id, name: p.name, gender: p.i % 3 === 1 ? '여' : '남', nationality: p.i % 19 === 7 ? '미국' : '대한민국',
    military_status: p.i % 3 === 1 ? '비대상' : pick(['군필', '군필', '면제'], p.i),
    military_period: p.i % 3 === 1 || p.i % 3 === 2 ? '' : `${2008 + (p.i % 6)}-03 ~ ${2009 + (p.i % 6)}-12`,
    sourcing_channel: pick(CHANNELS, p.i), apply_dept_code: p.dept[0], apply_dept_name: p.dept[1],
    // 채용담당자 사번: 사람 정보 견본(백엔드 people/sample-people.tsv)에 있는 사번(2026-12-16)
    recruiter_code: pick(['E1001', 'E1009', 'E1010', 'E1011'], p.i), applicant_type: typeOf(p.id), data_base_date: '2026-11-20',
  }))
}
/** 유형 정하기(API 명세 11.3): 박사 졸업(석박사통합 포함) · 석사 졸업 · 근무경력으로. 맞는 유형이 없으면 '' */
let typeCache = null
function typeOf(id) {
  if (!typeCache) {
    const edus = educationRows()
    const works = new Set(workRows().map((w) => w.applicant_id))
    typeCache = new Map(PEOPLE.map((p) => {
      const done = edus.filter((e) => e.applicant_id === p.id && e.graduation_status === '졸업')
      const phd = done.some((e) => e.edu_level === '박사' || e.is_integrated_phd === 'Y')
      const masters = done.some((e) => e.edu_level === '석사')
      const work = works.has(p.id)
      return [p.id, work ? (phd ? 'CAREER_PHD' : masters ? 'CAREER_MASTER' : 'CAREER') : phd ? 'PHD' : '']
    }))
  }
  return typeCache.get(id) || ''
}

function educationRows() {
  return PEOPLE.flatMap((p) => {
    const start = 2004 + (p.i % 8)
    const row = (seq, level, y0, y1, final, extra = {}) => ({
      applicant_id: p.id, seq, edu_level: level, is_final_education: final ? 'Y' : 'N', is_integrated_phd: 'N',
      school_name: pick(SCHOOLS, p.i + seq), school_location: pick(['서울', '경기', '대전', '경북'], p.i + seq),
      major_field: p.field[0], major_name: p.field[1], admission_date: ymd(y0, 3), graduation_date: ymd(y1, 2, 20), graduation_status: '졸업',
      advisor: '', lab_name: '', ...extra,
    })
    const lab = { advisor: pick(['김○○', '이○○', '박○○', '최○○'], p.i), lab_name: `${p.field[2]} 연구실` }
    const rows = [row(1, '학사', start, start + 4, !hasMaster(p.type))]
    // 박사 가운데 넷에 한 명은 석박사통합(석사 줄 없이 박사 줄 하나)
    const integrated = hasPhd(p.type) && p.i % 4 === 1
    if (hasMaster(p.type) && !integrated) rows.push(row(2, '석사', start + 4, start + 6, !hasPhd(p.type), lab))
    if (hasPhd(p.type)) rows.push(row(rows.length + 1, '박사', integrated ? start + 4 : start + 6, integrated ? start + 10 : start + 11, true, { ...lab, is_integrated_phd: integrated ? 'Y' : 'N' }))
    return rows
  })
}

function workRows() {
  return PEOPLE.flatMap((p) => {
    // 달 수로 센다(0 = 0년 1월). 입사한 달에서 재직 기간만큼 지난 달에 퇴사하고, 두 달 뒤에 다음 회사에 들어간다
    let at = (2012 + (p.i % 5)) * 12 + (p.i % 12)
    const day = (n, d) => ymd(Math.floor(n / 12), (n % 12) + 1, d)
    return Array.from({ length: p.works }, (_, k) => {
      const last = k === p.works - 1
      // 셋에 한 명은 앞의 회사들을 짧게 다녔다(잦은 이직)
      const months = p.i % 3 === 0 ? 10 + ((p.i + k) % 9) : 30 + ((p.i + k) % 24)
      const join = day(at, 1)
      const leave = last ? null : day(at + months, 28)
      at += months + 2
      return {
        applicant_id: p.id, seq: k + 1, company_name: pick(COMPANIES, p.i + k * 3), is_employed: last ? 'Y' : 'N', join_date: join, leave_date: leave,
        is_main_career: last ? 'Y' : 'N', job_title: pick(['선임', '책임', '파트장', '수석'], p.i + k), job_duty: p.field[2], work_country: p.i % 19 === 7 && !last ? '미국' : '대한민국',
        responsibilities: `${p.field[2]} 업무에서 ${pick(['양산 이관', '수율 개선', '신규 공정 평가', '성능 최적화', '불량 분석'], p.i + k)}을(를) 맡았습니다.`,
      }
    })
  })
}

function researchRows() {
  return PEOPLE.flatMap((p) => {
    const n = hasPhd(p.type) ? 2 : p.type === 'CAREER_MASTER' ? 1 : 0
    return Array.from({ length: n }, (_, k) => ({
      applicant_id: p.id, seq: k + 1, research_org: k === 0 ? `${pick(SCHOOLS, p.i)} ${p.field[2]} 연구실` : pick(['국가반도체연구원', '산학협력단 공동과제', '해외 방문 연구'], p.i),
      start_date: ymd(2014 + (p.i % 6) + k * 2, 3), end_date: ymd(2016 + (p.i % 6) + k * 2, 2, 20),
      research_title: k === 0 ? p.field[3] : `${p.field[3]}의 양산 적용성 검토`,
      research_detail: `${p.field[3]}을(를) 주제로 실험을 설계하고 결과를 분석했습니다. ${k === 0 ? '학위 논문의 바탕이 된 연구입니다.' : '공동 연구에서 측정과 분석을 맡았습니다.'}`,
    }))
  })
}

function certRows() {
  return PEOPLE.flatMap((p) => {
    const rows = [{ applicant_id: p.id, seq: 1, category: '어학', cert_name: p.i % 2 ? 'OPIc' : 'TOEIC', language: '영어', grade_score: p.i % 2 ? pick(['IH', 'AL', 'IM3'], p.i) : String(780 + ((p.i * 23) % 200)) }]
    if (p.i % 4 === 0) rows.push({ applicant_id: p.id, seq: 2, category: '자격증', cert_name: pick(['정보처리기사', '반도체설계기사', '품질경영기사'], p.i), language: '', grade_score: '' })
    return rows
  })
}

function activityRows() {
  return PEOPLE.flatMap((p) => (p.i % 2
    ? []
    : [{
        applicant_id: p.id, seq: 1, activity_type: p.i % 4 ? '지원활동' : '면담', activity_name: p.i % 4 ? '채용 설명회 참석' : '사전 직무 면담',
        start_date: ymd(2026, 9 + (p.i % 2), 10 + (p.i % 15)), end_date: ymd(2026, 9 + (p.i % 2), 10 + (p.i % 15)),
        activity_detail: p.i % 4 ? '설명회에서 지원 부서의 과제를 듣고 지원을 결정했습니다.' : `${p.dept[1]} 담당자와 직무 내용과 근무 조건을 이야기했습니다.`,
      }]))
}

// 첨부문서: 채용 시스템은 원본 파일(워드 · PPT · 이미지)을 넘겨준다(2026-11-27 사용자 말). 우리 시스템이 글자를 뽑아 content 에 넣는다(워드 · PPT는 텍스트 추출, 이미지는 OCR).
// 견본의 content 는 "제대로 뽑혔을 때의 글"이다. 잘못 뽑힌 견본(글자 적음 · 실패)은 가짜 서버가 지원자 번호로 정한다(mocks/server.js 의 EXTRACT_ISSUES).
// 파일 형식(이미지 · PDF · PPT · 워드는 꼭 되어야 한다. 2026-11-27 사용자 결정): 이력서는 워드 · PDF · 스캔한 이미지, 경력기술서는 워드 · PDF · PPT, 연구실적은 PPT · PDF, 포트폴리오(다섯에 한 명)는 이미지.
function attachmentRows() {
  const works = workRows()
  return PEOPLE.flatMap((p) => {
    const mine = works.filter((w) => w.applicant_id === p.id)
    const doc = (seq, type, ext, text) => ({ applicant_id: p.id, seq, doc_type: type, file_name: `${p.id}_${type}.${ext}`, file_size: 180000 + ((p.i * 7919 + seq * 331) % 900000), content: text })
    const rows = [doc(1, '이력서', p.i % 4 === 3 ? 'jpg' : p.i % 4 === 1 ? 'pdf' : 'docx', [
      `이 력 서`, `성명: ${p.name}`, `지원 부서: ${p.dept[1]} · 지원 직무: ${p.field[2]}`, '',
      '[학력]', `${pick(SCHOOLS, p.i + 1)} ${p.field[1]} 학사 졸업${hasMaster(p.type) ? ` · ${pick(SCHOOLS, p.i + 2)} ${p.field[1]} 석사 졸업` : ''}${hasPhd(p.type) ? ` · ${p.field[1]} 박사 졸업` : ''}`, '',
      '[경력]', ...(mine.length ? mine.map((w) => `${w.company_name} ${w.job_title} (${w.join_date.slice(0, 7)} ~ ${w.leave_date ? w.leave_date.slice(0, 7) : '재직 중'}) ${w.job_duty}`) : ['근무경력 없음. 학위 과정에서 연구 과제를 수행했습니다.']), '',
      '[보유 기술]', `${p.field[2]} 실무, 데이터 분석과 보고서 작성, 유관 부서 협업`,
    ].join('\n'))]
    if (hasWork(p.type)) rows.push(doc(2, '경력기술서', p.i % 3 === 0 ? 'pptx' : p.i % 3 === 1 ? 'pdf' : 'docx', [
      '경 력 기 술 서', `${p.name} · ${p.field[2]}`, '',
      ...mine.flatMap((w, k) => [
        `${k + 1}. ${w.company_name} (${w.join_date.slice(0, 7)} ~ ${w.leave_date ? w.leave_date.slice(0, 7) : '재직 중'})`,
        `- 맡은 일: ${w.responsibilities}`,
        `- 과제: ${p.field[3]} 관련 과제에서 ${pick(['일정과 범위를 직접 정했습니다', '측정과 분석을 맡았습니다', '유관 부서와 기준을 맞췄습니다'], p.i + k)}.`,
        `- 성과: ${pick(['불량률을 낮추고 재작업 시간을 줄였습니다', '양산 이관 일정을 앞당겼습니다', '검증 절차를 자동화했습니다'], p.i + k * 2)}.`, '',
      ]),
    ].join('\n').trim()))
    if (hasPhd(p.type)) rows.push(doc(rows.length + 1, '연구실적', p.i % 2 ? 'pdf' : 'pptx', [
      '연 구 실 적', `${p.name} · ${p.field[1]}`, '',
      `[학위 논문] ${p.field[3]}`, `[학술지] ${p.field[3]}에 관한 실험 결과 (제1저자)`, `[학회 발표] ${p.field[3]}의 양산 적용성 검토`, '',
      '연구에서 맡은 부분: 실험 설계, 측정 장비 구성, 결과 분석과 논문 작성',
    ].join('\n')))
    if (p.i % 5 === 2) rows.push(doc(rows.length + 1, '포트폴리오', 'png', [
      '포 트 폴 리 오', `${p.name}`, '',
      `대표 과제: ${p.field[3]}`, `역할: ${p.field[2]} 담당. 문제 정의부터 검증까지 맡았습니다.`, '결과: 그림과 표로 정리한 측정 결과, 개선 전후 비교',
    ].join('\n')))
    return rows
  })
}

// ---- 면접 일정(제안 값) ----
// 지원자마다 기술면접과 HR면접 한 건씩. 평일 여드레(오늘 기준 3일 전 ~ 4일 뒤)에 하루 7명씩 놓는다. 그래서 언제 열어도 끝난 면접과 남은 면접이 함께 보인다.
// 열다섯 명에 한 명은 채용 시스템에 일정이 아직 없는 지원자다(면접 일정 탭의 "일정이 없는 지원자").
const DAY_OFFSETS = [-3, -2, -1, 0, 1, 2, 3, 4]
const SLOTS = ['09:00', '10:00', '11:00', '13:30', '14:30', '15:30', '16:30']
// 장소는 건물 · 호실로 적는다(2026-11-27 사용자 지시): 기술면접 A동 301 ~ 303호, HR면접 B동 501 · 502호
// 기술면접의 면접위원(지원부서의 실무자), HR면접의 면접위원. 이름에 직급을 붙이지 않는다(2026-11-27 사용자 지시)
const JOB_INTERVIEWERS = ['강민수', '윤서현', '장우석', '임하늘', '한도겸', '오세린', '서준기', '신다은', '권태오', '황보영', '안재석', '송이나', '전우람', '홍세영', '문지환', '배수아', '남궁현', '류소민', '차민규', '표은서', '도현우', '엄지수', '국승호', '진아름']
const EXEC_INTERVIEWERS = [['고영철', '가상사업부'], ['민경숙', '인사팀'], ['변상호', '견본사업부'], ['설은주', '인사팀'], ['탁재윤', '예시사업부'], ['함정민', '예시연구소']]
/** 오늘에서 평일로 n일 떨어진 날(주말은 건너뛴다). n이 0이면 오늘 */
function bizDay(n) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  let left = Math.abs(n)
  while (left) {
    d.setDate(d.getDate() + Math.sign(n))
    if (d.getDay() !== 0 && d.getDay() !== 6) left--
  }
  return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())
}
// 로그인할 수 있는 견본 면접위원 셋(mocks/data.js 의 users). 기술면접에 넣어, 면접위원으로 로그인하면 자기 면접이 보이게 한다.
// 하루 일곱 칸(SLOTS) 가운데 박준호는 2 · 4 · 6번째, 이하린은 1 · 3 · 5번째, 최민재는 2 · 5 · 7번째 칸의 기술면접에 들어간다(오늘도 세 건씩).
// 다음 평일 하루는 뺀다(신입 견본에서 셋이 A1 조에 들어가는 날)
const DEMO_SEATS = [
  { seat: 0, slots: [1, 3, 5], who: ['E1002', '박준호', 'SW개발1팀', 'junho.park'] },
  { seat: 0, slots: [0, 2, 4], who: ['E1003', '이하린', 'HW설계팀', 'harin.lee'] },
  { seat: 1, slots: [1, 4, 6], who: ['E1004', '최민재', 'AI연구소', 'minjae.choi'] },
]
// 견본 관리자(E1001)도 기술면접에 면접위원으로 든다(셋째 자리, 1 · 4번째 칸. 목업 2026-12-09: 관리자가 면접위원 화면으로 바꾸면 자기가 들어가는 면접만 보인다).
// 시연 면접에는 넣지 않는다(시연 면접의 면접위원은 위의 셋 그대로다)
const ADMIN_SEAT = { seat: 2, slots: [0, 3], who: ['E1001', '김서연', 'People팀', 'seoyeon.kim'] }
const HR_ADMIN_SLOTS = [0, 2] // 관리자가 드는 HR면접: 그 지원자의 기술면접이 이 칸(SLOTS 의 번호)인 것
// 목업 전용 "시연 면접": 견본 면접위원 셋이 함께 들어가는 기술면접 한 건을 오늘, 지원자 정보를 가져온 때의 조금 뒤(30 ~ 40분 뒤, 10분 단위)에 둔다.
// 면접은 면접일에만 시작할 수 있으므로, 언제 열어도 면접 방을 시작해 볼 면접이 하나는 있게 하려는 것이다. 지원자는 일정이 없던 지원자 넷 가운데 첫 사람이다.
const DEMO_APPLICANT = 14
const hmOf = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const minOf = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5))
function demoSlot() {
  const d = new Date()
  // 밤 늦게 열어도 끝 시각이 자정을 넘지 않게 22:50 을 넘기지 않는다
  const start = Math.min(22 * 60 + 50, Math.ceil((d.getHours() * 60 + d.getMinutes() + 30) / 10) * 10)
  return { date: ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()), start, end: start + 60 }
}
// 견본 면접위원 셋이 신입 평가위원조에 들어가는 날(오늘에서 평일로 며칠인가): 지난 평일(A1 조)과 나흘 뒤(F9 조). 그날은 경력 면접에 넣지 않는다
const NG_DEMO_OFFSETS = [-1, 4]
const plusHour = (hm) => `${String(Number(hm.slice(0, 2)) + 1).padStart(2, '0')}${hm.slice(2)}`
const interviewer = (name, no, dept) => ({ employee_no: no, name, dept_name: dept, knox_id: `iv${no.slice(1)}` })

/** 면접 키(API 명세 17장): EIV + 날짜 8자리 + 번호 8자리. 견본은 지원자 순번과 면접 종류로 번호를 정한다(직무 짝수, 인성 홀수) */
const expInterviewKey = (i, type) => `EIV20261201${String((i + 1) * 2 + (type === 'JOB' ? 0 : 1)).padStart(8, '0')}`

function interviewRows() {
  const scheduled = PEOPLE.filter((p) => p.i % 15 !== 14)
  const demoAt = demoSlot()
  // 시연 면접과 시간이 겹치는 오늘의 면접에는 견본 면접위원을 넣지 않는다(한 사람이 같은 시간에 두 곳에 들어가지 않게)
  const hitsDemo = (date, slot) => date === demoAt.date && minOf(SLOTS[slot]) < demoAt.end && minOf(SLOTS[slot]) + 60 > demoAt.start
  const dp = PEOPLE[DEMO_APPLICANT]
  const demoRow = {
    interview_id: expInterviewKey(dp.i, 'JOB'), applicant_id: dp.id, interview_type: 'JOB',
    interview_date: demoAt.date, start_time: hmOf(demoAt.start), end_time: hmOf(demoAt.end), room_name: 'A동 304호',
    interviewers: DEMO_SEATS.map((x) => ({ employee_no: x.who[0], name: x.who[1], dept_name: x.who[2], knox_id: x.who[3] })),
  }
  return [demoRow, ...scheduled.flatMap((p, idx) => {
    const di = idx % DAY_OFFSETS.length
    const si = Math.floor(idx / DAY_OFFSETS.length) % SLOTS.length
    const date = bizDay(DAY_OFFSETS[di])
    const deptIdx = DEPARTMENTS.indexOf(p.dept)
    const row = (type, slot, room, interviewers) => ({
      interview_id: expInterviewKey(p.i, type), applicant_id: p.id, interview_type: type,
      interview_date: date, start_time: SLOTS[slot], end_time: plusHour(SLOTS[slot]), room_name: room, interviewers,
    })
    return [
      row('JOB', si, `A동 30${(di % 3) + 1}호`, [0, 1, 2].map((k) => {
        // 다음 평일은 신입 견본에서 이 셋이 A1 조에 들어가는 날이다. 같은 날 두 곳에 들어가지 않게 그날은 넣지 않는다
        const demo = NG_DEMO_OFFSETS.includes(DAY_OFFSETS[di]) || hitsDemo(date, si) ? null : [...DEMO_SEATS, ADMIN_SEAT].find((x) => x.seat === k && x.slots.includes(si))
        if (demo) return { employee_no: demo.who[0], name: demo.who[1], dept_name: demo.who[2], knox_id: demo.who[3] }
        const n = (deptIdx * 3 + k) % JOB_INTERVIEWERS.length
        return interviewer(JOB_INTERVIEWERS[n], `K${2001 + n}`, p.dept[1])
      })),
      row('PERSONALITY', (si + 2) % SLOTS.length, `B동 50${(di % 2) + 1}호`, [0, 1, 2].map((k) => {
        // 견본 관리자(E1001)는 HR면접에도 든다(셋째 자리, 그날의 1 · 3번째 지원자. 2026-12-21: 로그인해서 HR면접의 "기술면접 뒤" 안내와 기술면접 결과 요약을 볼 수 있게).
        // 그 HR면접은 3 · 5번째 칸이라 관리자가 드는 기술면접(1 · 4번째 칸)과 겹치지 않는다
        if (k === 2 && HR_ADMIN_SLOTS.includes(si)) return { employee_no: ADMIN_SEAT.who[0], name: ADMIN_SEAT.who[1], dept_name: ADMIN_SEAT.who[2], knox_id: ADMIN_SEAT.who[3] }
        const n = (di + k * 2) % EXEC_INTERVIEWERS.length
        return interviewer(EXEC_INTERVIEWERS[n][0], `K${1001 + n}`, EXEC_INTERVIEWERS[n][1])
      })),
    ]
  })]
}

/** 면접 방의 시연 대본을 만들 때 쓰는 그 지원자의 견본 값: 직무와 연구 주제 */
export function expSampleField(applicantId) {
  const p = PEOPLE.find((x) => x.id === applicantId)
  return p ? { duty: p.field[2], topic: p.field[3] } : { duty: '', topic: '' }
}

// ---- AI 리포트의 견본 글 ----
// 리포트 항목 이름별 글. 에이전트의 리포트 작성 탭에서 이름을 바꾸거나 더한 항목은 아래 fallback 글을 쓴다.
const REPORT_ITEM_TEXT = {
  // 경력의 견본 리포트 항목(2026-12-09 사용자가 알려 준 이름. mocks/data.js 의 reportDefault 와 같아야 한다)
  // ---- 기술면접 ----
  '보유 역량 및 업무 경험 및 성과': (p) => ({ good: `${p.field[2]} 업무에서 맡은 범위와 쓴 방법을 사례로 설명했고, ${p.field[3]} 과제의 결과를 숫자로 말했습니다.`, weak: '성과에서 본인의 몫과 팀의 몫이 일부 섞여 있었습니다.', quote: '도입 전후 6개월의 정지 기록을 비교해서 줄어든 만큼을 셌습니다.', unknown: '성과를 어떤 기준으로 쟀는지.' }),
  '보유기술/자격증/외국어': () => ({ good: '직무에 쓰는 기술을 어디에 어떻게 썼는지 사례로 설명했고, 원리를 묻는 꼬리 질문에도 근거를 들어 답했습니다.', weak: '자격증과 외국어는 면접에서 다루지 않아 답변으로는 확인하지 못했습니다.', quote: '처음에는 설비 문제로 봤는데, 조건을 나눠 보니 공정 순서에서 차이가 났습니다.', unknown: '외국어로 업무를 해 본 경험.' }),
  '조직적응': (p) => (hasWork(p.type)
    ? { good: '새 조직의 방식을 먼저 따르고, 근거를 모은 뒤 바꿀 점을 제안한 경험을 말했습니다.', weak: '제안이 받아들여지지 않았을 때의 경험은 답이 짧았습니다.', quote: '석 달은 기존 방식대로 하면서 불편한 점을 적어 두었고, 그 기록으로 회의를 열었습니다.', unknown: '기존 구성원과의 관계에서 어려웠던 점.' }
    : { good: '연구실의 방식을 먼저 익히고, 근거를 모은 뒤 실험 절차를 바꾸자고 제안한 경험을 말했습니다.', weak: '연구실 밖의 조직에서 일해 본 경험은 드러나지 않았습니다.', quote: '한 학기는 선배들의 방식대로 실험하면서 시간이 걸리는 단계를 적어 두었습니다.', unknown: '정해진 일정과 역할이 있는 조직에서 일한 경험.' }),
  // ---- HR면접 ----
  '직무 및 경력에 대한 이해': (p) => (hasWork(p.type)
    ? { good: '지원한 직무에서 맡게 될 일을 정확히 알고 있었고, 회사를 옮겨 온 기준과 이번 지원을 이어서 설명했습니다.', weak: '입사 뒤 처음 맡을 일을 어떻게 준비할지는 답이 짧았습니다.', quote: '맡은 범위가 넓어지는 쪽을 기준으로 옮겼고, 이번에도 같은 기준으로 지원했습니다.', unknown: '입사 뒤 3년 안에 하고 싶은 일.' }
    : { good: '지원한 직무에서 맡게 될 일을 연구 주제와 이어서 설명했습니다.', weak: '학교나 연구소가 아니라 기업을 고른 이유는 답이 짧았습니다.', quote: '연구한 내용이 실제 제품에서 어떻게 쓰이는지 확인해 보고 싶어 지원했습니다.', unknown: '입사 뒤 3년 안에 하고 싶은 일.' }),
  '성격/문화적 적합성/열정/소통': () => ({ good: '의견이 다른 상대의 사정을 먼저 정리하고 합의점을 찾은 과정을 설명했습니다. 맡은 일을 끝까지 해내려는 태도가 여러 답변에서 드러났습니다.', weak: '의견이 끝까지 갈렸을 때 어떻게 했는지는 드러나지 않았습니다.', quote: '상대 팀의 일정이 왜 그렇게 잡혔는지부터 물었고, 겹치는 구간만 다시 나눴습니다.', unknown: '일하는 방식이 조직과 맞지 않았을 때의 대처.' }),
  '지식/경험/창의성': (p) => ({ good: `${p.field[3]}에서 얻은 지식을 다른 문제에 옮겨 쓴 사례를 설명했습니다.`, weak: '기존 방법과 다르게 시도한 일은 한 가지 사례에 그쳤습니다.', quote: '가설을 세 가지 세우고, 가장 적은 비용으로 확인할 수 있는 것부터 지워 나갔습니다.', unknown: '새 방법을 스스로 찾아 익힌 경험.' }),
  // ---- HR면접 · 기술면접 공통 ----
  '종합의견': () => ({ good: '실제로 있었던 일을 중심으로 답했고, 질문 대부분에서 본인이 직접 한 일과 결과를 나눠 설명했습니다.', weak: '일부 답변은 팀 단위의 설명에 그쳐 본인의 몫을 더 확인해야 합니다.', quote: '그때 제가 맡은 부분은 일정 조율과 결과 정리였습니다.', unknown: '입사 뒤 처음 맡을 일에 대한 준비.' }),
  // ---- 그 밖에 자주 쓰는 이름(관리자가 항목을 이렇게 고쳤을 때) ----
  '직무 역량': (p) => ({ good: `${p.field[2]} 업무에서 맡은 범위와 쓴 방법을 사례로 설명했습니다.`, weak: '최근에 나온 다른 방법과 견주어 본 경험은 답하지 못했습니다.', quote: '처음에는 설비 문제로 봤는데, 조건을 나눠 보니 공정 순서에서 차이가 났습니다.', unknown: '성과를 어떤 기준으로 쟀는지.' }),
  '문제 해결': () => ({ good: '원인을 가설로 나누고 하나씩 확인한 순서가 분명했습니다.', weak: '고르지 않은 대안을 왜 버렸는지는 설명이 짧았습니다.', quote: '가설을 세 가지 세우고, 가장 적은 비용으로 확인할 수 있는 것부터 지워 나갔습니다.', unknown: '같은 문제가 다시 생기지 않게 한 조치.' }),
  '협업과 소통': () => ({ good: '의견이 다른 상대의 사정을 먼저 정리하고 합의점을 찾은 과정을 설명했습니다.', weak: '합의한 뒤 결과를 어떻게 나눴는지는 드러나지 않았습니다.', quote: '상대 팀의 일정이 왜 그렇게 잡혔는지부터 물었고, 겹치는 구간만 다시 나눴습니다.', unknown: '의견이 끝까지 갈렸을 때의 대처.' }),
}
const reportItemFallback = (name) => ({ good: `‘${name}’과(와) 관련해 본인의 역할과 행동을 사례로 설명했습니다.`, weak: `‘${name}’을(를) 판단할 답변이 일부 질문에서 짧았습니다.`, quote: '그때 제가 맡은 부분은 일정 조율과 결과 정리였습니다.', unknown: '결과를 숫자로 확인한 방법.' })
const HEADLINES = {
  JOB: [
    (p) => `${p.field[2]} 경험을 맡은 범위와 결과까지 구체적으로 설명했습니다. 대안을 비교한 근거는 더 확인이 필요합니다.`,
    () => '문제의 원인을 좁혀 간 과정이 논리적이었습니다. 성과를 어떻게 쟀는지는 답이 짧았습니다.',
    () => '기술을 고른 이유를 분명히 말했습니다. 함께 한 일에서 본인의 역할은 일부만 드러났습니다.',
  ],
  PERSONALITY: [
    () => '이해관계가 다른 부서와 조율한 사례가 구체적이었습니다. 지원한 이유도 일관되게 설명했습니다.',
    () => '지금까지의 선택과 이번 지원의 연결을 분명히 말했습니다. 갈등 상황에서의 행동은 더 확인이 필요합니다.',
    () => '새 조직에 적응한 경험을 단계별로 설명했습니다. 어려웠던 순간의 대처는 답이 짧았습니다.',
  ],
}
/**
 * 그 면접의 AI 리포트 견본. items: 에이전트의 리포트 항목 [{ name, description }], include: 리포트에 넣을 것 { good, bad, quote, unknown }
 * 점수나 등급은 없다(4차 미팅: 평가 기능 제외).
 */
export function expReportSample(applicantId, interviewType, items, include, questionCount = 5) {
  const p = PEOPLE.find((x) => x.id === applicantId)
  // 전체 의견에 적는 질문 수는 그 면접에 준비된 질문 수와 같게 한다(가짜 서버가 넘겨준다)
  const n = Math.max(2, questionCount)
  return {
    // 관리자가 더한 면접 종류(PERSONALITY · JOB이 아닌 코드)는 기술면접의 글을 쓴다(견본)
    headline: (HEADLINES[interviewType] || HEADLINES.JOB)[p.i % 3](p),
    overall: interviewType === 'JOB'
      ? `지원자는 ‘${p.field[3]}’와 관련한 경험을 중심으로 답했습니다. 질문 ${n}개 가운데 ${Math.max(1, n - 1 - (p.i % 2))}개에서 본인이 직접 한 일과 결과를 나눠 설명했고, 나머지는 팀 단위의 설명에 머물렀습니다.`
      : `지원자는 실제로 있었던 일을 중심으로 답했습니다. 질문 ${n}개에서 상황과 본인의 행동은 분명했고, 결과를 어떻게 확인했는지는 일부 질문에서 빠졌습니다.`,
    items: items.map((it) => {
      const t = (REPORT_ITEM_TEXT[it.name] || (() => reportItemFallback(it.name)))(p)
      return { name: it.name, description: it.description || '', good: include.good ? t.good : null, weak: include.bad ? t.weak : null, quote: include.quote ? t.quote : null, unknown: include.unknown ? t.unknown : null }
    }),
  }
}

/** 지원동기: 문항마다 한 줄(순번은 오지 않는다. 백엔드 견본과 같은 두 문항) */
function motivationRows() {
  return PEOPLE.flatMap((p) => [
    { applicant_id: p.id, item_name: '지원 동기', content: `${p.dept[1]}의 과제가 지금까지 해 온 ${p.field[1]} 분야의 일과 맞닿아 있어 지원했습니다.` },
    { applicant_id: p.id, item_name: '입사 후 하고 싶은 일', content: `${p.field[3]}에서 얻은 경험을 양산 과제에 적용해 보고 싶습니다.` },
  ])
}
const BUILDERS = {
  exp_applicant: applicantRows, exp_motivation: motivationRows, exp_education: educationRows, exp_work_career: workRows, exp_research_career: researchRows,
  exp_language_cert: certRows, exp_activity: activityRows, exp_attachment: attachmentRows, exp_interview: interviewRows,
}
/** 그 테이블의 견본 행 */
export const expSampleRows = (table) => (BUILDERS[table] ? BUILDERS[table]() : [])
