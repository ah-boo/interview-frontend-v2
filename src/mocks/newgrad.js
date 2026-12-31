// 신입 지원자의 견본 데이터(지원자 450명). 지원자 엑셀 파일 8개와
// 면접 일정의 엑셀 파일 2개(지원자 · 면접위원)를 같은 모양으로 만든다.
// 목업은 올린 엑셀의 내용을 읽지 않는다. 파일을 올리면 이 견본이 그 테이블에 들어간다.
// 칸 이름은 올리는 파일의 열 키다(백엔드 newgrad-columns.yml 의 key). 그 파일의 column 이 저장하는 칸(설계 SQL docs/db-v2/20261204/new-grad-db.sql 의 new_grad_applicant* 표)을 정한다.
// 블라인드 칸(생년월일 · 국적 · 학교지역)은 저장하지 않아 견본에도 넣지 않는다. 병역은 2026-12-15 부터 저장만 하고 화면 · AI 에는 주지 않는다.
// 표의 열쇠는 (채용 시즌, 접수번호, 순번)이라 여러 줄인 정보는 지원자마다 순번(seq)을 1부터 매긴다(2026-12-16).

/** 지원자 정보의 테이블 8개. key = 테이블 이름, name = 화면 이름 */
export const APPLICANT_TABLES = [
  { key: 'applicant', name: '기본사항' },
  { key: 'applicant_education', name: '학력사항' },
  { key: 'applicant_course', name: '입력과목' },
  { key: 'applicant_certificate', name: '어학및자격사항' },
  { key: 'applicant_award', name: '수상경력' },
  { key: 'applicant_activity', name: '대내외활동' },
  { key: 'applicant_career', name: '경력사항' },
  { key: 'applicant_essay', name: '에세이' },
]

/**
 * 면접 일정의 면접 종류: 임원면접 · 기술면접 둘로 고정한다(2026-12-03 사용자 결정 "1번으로 수정하자").
 * 임원면접과 기술면접은 조를 따로 짠다. 면접 종류마다 파일 2개(지원자 일정 · 면접위원)라서 일정 파일은 모두 4개다.
 * 면접 종류는 파일 안의 열이 아니라 파일을 넣은 칸이 정한다(같은 날 사용자 확인). 같은 조 이름(A1)이라도 인성 A1과 직무 A1은 다른 조다.
 * code 는 에이전트의 면접 종류 코드(interviewType)와 같다. 순서는 직무 → 인성이다(2026-12-18 사용자 지시).
 */
export const SCHEDULE_KINDS = [
  { code: 'JOB', name: '기술면접' },
  { code: 'PERSONALITY', name: '임원면접' },
]

/** 면접 종류 하나의 파일 2개 */
export const SCHEDULE_FILES = [
  { key: 'APPLICANT', name: '지원자 일정' },
  { key: 'INTERVIEWER', name: '면접위원' },
]

// 지원자 450명(2026-11-26 사용자 결정 "450명 그냥 만들자". 면접일 10일 × 하루 9조 × 조마다 5명). 칸: [접수번호, 이름, 유형, 지원부문, 그룹직군, 지원직군, 전공계열, 최종학력, 전공명, 학교]
// 앞의 12명은 기존 목업의 신입 견본에서 가져온 사람이고, 나머지는 아래 목록을 섞어 만든다(언제 열어도 같은 사람이 나온다).
const SAMPLE_COUNT = 450
const FIRST = [
  ['한도윤', 'OPEN', '가상사업부', '연구개발직', '소프트웨어개발', '전기전자', '학사', '컴퓨터공학', '한국대학교'],
  ['서지안', 'OPEN', '견본사업부', '연구개발직', '회로설계', '전기전자', '석사', '전자공학', '서울과학대학교'],
  ['문하준', 'INTERN', '가상사업부', '연구개발직', '소프트웨어개발', '전기전자', '학사', '소프트웨어학', '한빛대학교'],
  ['오세아', 'SCHOLARSHIP', '예시사업부', '연구개발직', '반도체공정설계', '재료/금속', '석사', '신소재공학', '한국대학교'],
  ['강다온', 'OPEN', '견본사업부', '연구개발직', '신호및시스템설계', '전기전자', '학사', '전기전자공학', '대한공과대학교'],
  ['윤가람', 'OPEN', '가상사업부', '연구개발직', '평가및분석', '화학/화공', '학사', '화학공학', '서울과학대학교'],
  ['정유나', 'OPEN', '견본사업부', '연구개발직', '회로설계', '전기전자', '학사', '전자공학', '한빛대학교'],
  ['배선우', 'INTERN', '가상사업부', '연구개발직', 'AI 엔지니어', '전산/컴퓨터', '학사', '인공지능학', '대한공과대학교'],
  ['임소율', 'OPEN', '예시사업부', '설비/제조직', '반도체공정기술', '화학/화공', '학사', '화학공학', '한국대학교'],
  ['권세린', 'SCHOLARSHIP', '가상사업부', '연구개발직', '소프트웨어개발', '전산/컴퓨터', '석사', '컴퓨터공학', '서울과학대학교'],
  ['노하린', 'OPEN', '예시사업부', '설비/제조직', '품질·신뢰성', '산업공학', '학사', '산업공학', '한빛대학교'],
  ['류건우', 'OPEN', '가상사업부', '설비/제조직', '설비기술', '기계', '학사', '기계공학', '대한공과대학교'],
]
const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '전', '홍']
const GIVEN = ['민준', '서연', '도현', '지우', '하은', '시우', '수아', '예준', '지호', '채원', '주원', '다은', '건우', '유진', '현우', '소윤', '준서', '예린', '우진', '나은', '선호', '가은', '태윤', '수빈', '은우', '지민', '승현', '아린', '재윤', '하린']
// [그룹직군, 지원직군, 전공계열, 전공명]
const JOBS = [
  ['연구개발직', '회로설계', '전기전자', '전자공학'], ['연구개발직', '소프트웨어개발', '전산/컴퓨터', '컴퓨터공학'], ['연구개발직', '반도체공정설계', '재료/금속', '신소재공학'],
  ['연구개발직', '평가및분석', '화학/화공', '화학공학'], ['연구개발직', '신호및시스템설계', '전기전자', '전기전자공학'], ['연구개발직', 'AI 엔지니어', '전산/컴퓨터', '인공지능학'],
  ['설비/제조직', '반도체공정기술', '화학/화공', '화학공학'], ['설비/제조직', '설비기술', '기계', '기계공학'], ['설비/제조직', '품질·신뢰성', '산업공학', '산업공학'],
  ['연구개발직', '패키지개발', '재료/금속', '재료공학'],
]
const DIVISIONS = ['가상사업부', '견본사업부', '예시사업부', '예시연구소', '견본총괄']
const SCHOOLS = ['한국대학교', '서울과학대학교', '한빛대학교', '대한공과대학교', '새솔대학교', '가람대학교']
// 유형: 열 명 가운데 공채 7 · 인턴 2 · 장학생 1. 2026-12-21 부터 줄에는 유형이 아니라 채용차수(recruitment_round)를 적고, 유형은 모의 서버가 차수로 정한다
// (백엔드 newgrad-columns.yml 의 round-types 예시 값과 같다: 1 ~ 3 공채, 4 ~ 6 인턴, 7 ~ 9 장학생). 공채 가운데 스무 명에 한 명은 채용차수가 비어 있다(공채로 본다)
const ROUND_OF = { OPEN: '1', INTERN: '4', SCHOLARSHIP: '7' }
const TYPES = ['OPEN', 'OPEN', 'INTERN', 'OPEN', 'OPEN', 'SCHOLARSHIP', 'OPEN', 'INTERN', 'OPEN', 'OPEN']
const applicantNo = (i) => `NG-2026-${String(i + 1).padStart(4, '0')}`
const PEOPLE = Array.from({ length: SAMPLE_COUNT }, (_, i) => {
  if (i < FIRST.length) return [applicantNo(i), ...FIRST[i]]
  const type = TYPES[i % TYPES.length]
  const job = JOBS[(i * 7) % JOBS.length]
  // 장학생은 모두, 그 밖에는 다섯에 한 명이 석사
  const edu = type === 'SCHOLARSHIP' || i % 5 === 3 ? '석사' : '학사'
  const name = SURNAMES[i % SURNAMES.length] + GIVEN[(i * 3 + Math.floor(i / SURNAMES.length)) % GIVEN.length]
  return [applicantNo(i), name, type, DIVISIONS[(i * 3) % DIVISIONS.length], job[0], job[1], job[2], edu, job[3], SCHOOLS[(i * 5) % SCHOOLS.length]]
})

const pick = (arr, i) => arr[i % arr.length]
const master = (p) => p[7] === '석사'
/** 학점(4.5 만점): 3.20 ~ 4.49 사이에서 사람마다 다르게 */
const gpa = (i) => Number((3.2 + ((i * 37) % 130) / 100).toFixed(2))

function applicantRows() {
  return PEOPLE.map((p, i) => ({
    applicant_no: p[0], name: p[1], recruitment_round: p[2] === 'OPEN' && i % 20 === 19 ? '' : ROUND_OF[p[2]] || '',
    apply_division: p[3], job_group: p[4], job_category: p[5], major_field: p[6],
    hobby_skill: pick(['등산, 사진', '러닝, 독서', '코딩 대회 참가', '기타 연주', '요리, 수영'], i),
    respected_person: pick(['지도교수', '아버지', '고등학교 은사', '동아리 선배'], i),
    respected_reason: pick(['끝까지 원인을 찾는 태도를 배웠습니다.', '약속을 지키는 모습을 보며 자랐습니다.', '모르는 것을 모른다고 말하는 용기를 배웠습니다.', '후배를 먼저 챙기는 모습을 닮고 싶습니다.'], i),
    test_type: 'GSAT', final_education: p[7], apply_education: p[7], graduation_status: '졸업예정',
    // 국적 · 학교지역은 블라인드 칸이라 견본에서도 뺐다(2026-12-04 DB 대조 점검 C-2. DB는 저장하지 않는다). 병역은 2026-12-15 부터 저장만 하고 화면에 나오지 않아 견본에 두지 않는다
    main_activities: pick(['캡스톤 디자인 팀장', '학부 연구생', '교내 프로그래밍 동아리 운영', '공모전 2회 참가'], i),
  }))
}

function educationRows() {
  return PEOPLE.flatMap((p, i) => {
    const bachelor = {
      applicant_no: p[0], seq: 1, edu_level: '학사', admission_ym: `${2018 + (i % 3)}-03`, graduation_ym: master(p) ? `${2022 + (i % 3)}-02` : `${2027}-02`,
      graduation_status: master(p) ? '졸업' : '졸업예정', school_name: p[9], is_apply_education: master(p) ? 'N' : 'Y', major_field: p[6], major_name: p[8],
      college_name: '공과대학', gpa_max: 4.5, gpa_earned: gpa(i), gpa_converted: gpa(i),
      academic_note: i % 17 === 6 ? '2학년 2학기 휴학 뒤 복학' : '', grad_detail_major: '', grad_thesis_title: '', advisor: '',
    }
    if (!master(p)) return [bachelor]
    return [bachelor, {
      applicant_no: p[0], seq: 2, edu_level: '석사', admission_ym: `${2022 + (i % 3)}-03`, graduation_ym: '2027-02', graduation_status: '졸업예정', school_name: p[9],
      is_apply_education: 'Y', major_field: p[6], major_name: p[8], college_name: '공과대학',
      gpa_max: 4.5, gpa_earned: 4.3, gpa_converted: 4.3, academic_note: '',
      grad_detail_major: pick(['아날로그 회로 설계', '박막 증착 공정', '분산 시스템'], i), grad_thesis_title: pick(['저전력 SAR ADC의 비교기 오프셋 보정 기법', '원자층 증착 공정의 균일도 개선 연구', '대규모 로그 처리를 위한 스트림 집계 구조'], i),
      advisor: pick(['김○○', '이○○', '박○○'], i),
    }]
  })
}

const COURSES = {
  전기전자: ['회로이론', '전자회로', '디지털논리설계', '신호및시스템'],
  '전산/컴퓨터': ['자료구조', '운영체제', '알고리즘', '캡스톤디자인'],
  '재료/금속': ['재료열역학', '반도체재료', '박막공정', '재료분석실험'],
  '화학/화공': ['화공열역학', '반응공학', '공정제어', '화학공학실험'],
  산업공학: ['품질경영', '통계적공정관리', '실험계획법', '생산관리'],
  기계: ['열역학', '동역학', '기계설계', '기계공학실험'],
}
function courseRows() {
  return PEOPLE.flatMap((p, i) =>
    (COURSES[p[6]] || COURSES.전기전자).map((name, n) => ({
      applicant_no: p[0], seq: n + 1, grade_year: 2 + (n % 3), course_year: 2020 + (n % 3) + (i % 2), semester: n % 2 ? '2학기' : '1학기',
      course_type: n === 3 ? '전공선택' : '전공필수', course_name: name, credit: 3, grade: pick(['A+', 'A0', 'B+', 'A0', 'B0', 'A+', 'C+'], i + n),
      remark: '', school_name: p[9], major_field: p[6], major_name: p[8],
    })),
  )
}

function certificateRows() {
  return PEOPLE.flatMap((p, i) => {
    const rows = [{ applicant_no: p[0], seq: 1, category: '어학', cert_name: pick(['OPIc', 'TOEIC Speaking', 'TOEIC'], i), cert_grade: pick(['IH', 'AL', ''], i), score: pick([0, 0, 905], i), max_score: pick([0, 0, 990], i), acquired_date: '2026-05-10', cert_number: `L-${1000 + i}`, test_location: '서울' }]
    if (i % 2 === 0) rows.push({ applicant_no: p[0], seq: 2, category: '자격증', cert_name: pick(['정보처리기사', '반도체설계산업기사', '품질경영기사'], i), cert_grade: '', score: 0, max_score: 0, acquired_date: '2025-11-20', cert_number: `C-${2000 + i}`, test_location: '서울' })
    return rows
  })
}

function awardRows() {
  return PEOPLE.flatMap((p, i) => {
    if (i % 3 === 2) return []
    const rows = [{ applicant_no: p[0], seq: 1, award_type: '교내', award_ym: '2025-12', award_name: pick(['캡스톤디자인 경진대회 우수상', '성적 우수 장학', '학부 연구 발표회 장려상'], i), award_org: p[9], award_detail: '팀 프로젝트 결과물로 수상했습니다.' }]
    if (i % 4 === 0) rows.push({ applicant_no: p[0], seq: 2, award_type: '교외', award_ym: '2026-06', award_name: pick(['대학생 반도체 설계 공모전 은상', '전국 대학생 프로그래밍 경진대회 동상'], i), award_org: pick(['한국반도체산업협회', '한국정보과학회'], i), award_detail: '4인 팀으로 참가해 설계와 검증을 맡았습니다.' })
    return rows
  })
}

function activityRows() {
  return PEOPLE.flatMap((p, i) => {
    const rows = [{ applicant_no: p[0], seq: 1, category: '교내', activity_type: pick(['동아리', '프로젝트', '연구'], i), start_ym: '2024-03', end_ym: '2025-12', activity_name: pick(['프로그래밍 동아리', '캡스톤 디자인 프로젝트', '학부 연구생'], i), activity_detail: pick(['동아리 회장을 맡아 주간 스터디를 운영했습니다.', '4인 팀의 팀장으로 설계와 일정 관리를 맡았습니다.', '연구실 과제에서 측정 자동화 스크립트를 만들었습니다.'], i) }]
    if (i % 2 === 1) rows.push({ applicant_no: p[0], seq: 2, category: '교외', activity_type: pick(['봉사', '공모전'], i), start_ym: '2025-07', end_ym: '2025-08', activity_name: pick(['지역 아동센터 교육 봉사', '대학생 설계 공모전'], i), activity_detail: pick(['주 1회 중학생 수학 수업을 맡았습니다.', '3인 팀으로 참가해 본선에 올랐습니다.'], i) })
    return rows
  })
}

function careerRows() {
  return PEOPLE.flatMap((p, i) => (i % 3 === 0 || p[2] === 'INTERN'
    ? [{ applicant_no: p[0], seq: 1, company_name: pick(['○○전자', '△△반도체', '□□소프트'], i), department: pick(['공정개발팀', '회로설계팀', '플랫폼개발팀'], i), position: '인턴', job_duty: p[5], location: pick(['수원', '화성', '판교'], i), is_intern: 'Y', is_employed: 'N', join_year_month: '2025-07', leave_year_month: '2025-08', career_detail: '8주 동안 측정 데이터 정리와 자동화 도구 개선을 맡았습니다.' },
      // 인턴과 일반 경력이 같이 있는 지원자(총 경력 "n년 m개월 (인턴 m개월)")
      ...(i % 9 === 3 ? [{ applicant_no: p[0], seq: 2, company_name: '◇◇테크', department: '품질팀', position: '사원', job_duty: p[5], location: '천안', is_intern: 'N', is_employed: 'N', join_year_month: '2024-03', leave_year_month: '2025-04', career_detail: '검사 장비의 측정 기준을 정리하고 불량 보고서를 썼습니다.' }] : [])]
    : []))
}

function essayRows() {
  return PEOPLE.map((p) => ({
    applicant_no: p[0],
    essay_topic1: '지원 동기와 입사 후 포부', essay1: `${p[5]} 직무에서 전공에서 배운 것을 실제 제품에 적용해 보고 싶어 지원했습니다.`,
    essay_topic2: '성장 과정에서 가장 큰 영향을 준 경험', essay2: '팀 프로젝트에서 일정이 크게 밀렸을 때 범위를 줄이고 역할을 다시 나눠 마무리한 경험이 있습니다.',
    essay_topic3: '최근 사회 이슈에 대한 견해', essay3: '기술 발전이 일하는 방식을 바꾸는 과정에서 배움의 속도가 가장 중요하다고 생각합니다.',
    essay_topic4: '직무 관련 역량과 앞으로의 계획', essay4: '입사 뒤 3년 안에 맡은 분야에서 스스로 문제를 정의하고 풀 수 있는 사람이 되는 것이 목표입니다.',
  }))
}

const BUILDERS = {
  applicant: applicantRows, applicant_education: educationRows, applicant_course: courseRows, applicant_certificate: certificateRows,
  applicant_award: awardRows, applicant_activity: activityRows, applicant_career: careerRows, applicant_essay: essayRows,
}
/** 그 테이블의 견본 행. applicantType 을 주면 견본에서 그 유형인 지원자의 행만(유형 하나만 담은 파일을 올린 것을 흉내 낸다) */
export function sampleRows(table, applicantType = '') {
  const rows = BUILDERS[table] ? BUILDERS[table]() : []
  if (!applicantType) return rows
  const nos = new Set(PEOPLE.filter((p) => p[2] === applicantType).map((p) => p[0]))
  return rows.filter((r) => nos.has(r.applicant_no))
}

// ---- 면접 일정 ----
/** 오늘에서 평일로 n일 떨어진 날의 날짜 "YYYY-MM-DD"(1 = 다음 평일, 0 = 오늘, -1 = 지난 평일) */
function bizDay(n) {
  const d = new Date()
  let left = Math.abs(n)
  while (left > 0) {
    d.setDate(d.getDate() + Math.sign(n))
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 평가위원조: 면접일마다 글자가 다르다(첫날 A1~A9, 다음 날 B1~B9 … 열흘째 J1~J9). 면접일 10일, 하루 9조(2026-11-26 사용자 결정).
// 첫날(A)은 지난 평일, 둘째 날(B)은 오늘, 나머지는 앞으로 여드레다. 면접 일정 탭에서 "지난 조는 고칠 수 없고 오늘의 조는 고칠 수 있다"를 볼 수 있게
// 2026-11-27에 옮겼다(그 전에는 열흘이 모두 다음 평일부터였다).
const FIRST_DAY_OFFSET = -1
// 지원자 450명을 하루 45명씩 나눈다. 조마다 5명이다(사람 수가 딱 나누어지지 않으면 앞쪽 조가 한 명씩 더 받는다).
// 시간(오전 · 오후)은 조가 아니라 지원자마다의 값이다(2026-11-27 사용자 설명): 한 조 안에서 순번 1~3은 오전, 4번부터는 오후로 둔다. 화면에는 내지 않고 엑셀에만 나온다
const DAYS = 10
const GROUPS_PER_DAY = 9
const LETTERS = 'ABCDEFGHIJ'
const PER_DAY = Math.ceil(PEOPLE.length / DAYS)
const BASE = Math.floor(PER_DAY / GROUPS_PER_DAY) // 조마다 기본 인원
const EXTRA = PER_DAY % GROUPS_PER_DAY // 한 명씩 더 받는 앞쪽 조의 수
/** i번째 지원자의 [평가위원조, 순번, 며칠째, 시간] */
function slotOf(i) {
  const day = Math.floor(i / PER_DAY)
  const r = i % PER_DAY
  const big = EXTRA * (BASE + 1) // 한 명 더 받는 조들에 들어가는 인원
  const g = r < big ? Math.floor(r / (BASE + 1)) : EXTRA + Math.floor((r - big) / BASE)
  const order = r < big ? (r % (BASE + 1)) + 1 : ((r - big) % BASE) + 1
  return [`${LETTERS[day]}${g + 1}`, order, day + 1, order <= 3 ? '오전' : '오후']
}

/**
 * 지원자 일정 파일의 행: 번호, 이름, 접수번호, 부문, 직군, 전공계열, 평가위원조, 평가조(순번), 면접일자, 시간.
 * interviewType: 임원면접(PERSONALITY) · 기술면접(JOB). 견본은 지원자가 같은 날 두 면접을 보고, 기술면접은 그날의 지원자를 섞어 조를 따로 짠다
 * (조 이름은 같아도 든 사람이 다르다). interview_type 은 파일의 열이 아니라 올린 칸에서 정해진 값이다
 */
export function scheduleApplicantRows(interviewType = 'PERSONALITY') {
  // 기술면접: 하루 45명 안에서 자리를 섞는다(7을 곱해 45로 나눈 나머지. 겹치지 않고 모두 한 번씩 나온다)
  const at = (i) => (interviewType === 'JOB' ? Math.floor(i / PER_DAY) * PER_DAY + ((i % PER_DAY) * 7 + 3) % PER_DAY : i)
  return PEOPLE.map((p, i) => {
    const [group, order, day, half] = slotOf(at(i))
    return { interview_type: interviewType, name: p[1], applicant_no: p[0], division: p[3], job_category: p[5], major_field: p[6], group_code: group, order_no: order, interview_date: bizDay(day - 1 + FIRST_DAY_OFFSET), half, pos: at(i) }
  }).sort((x, y) => x.pos - y.pos).map(({ pos: _pos, ...r }, i) => ({ no: i + 1, ...r }))
}

// 면접위원 60명: [사번, 이름, 부서, 녹스아이디]. 앞의 7명은 로그인할 수 있는 견본 사용자다
// 직급은 넣지 않는다(2026-11-27 사용자 지시: 면접위원의 직급을 지운다). 고객 파일에 직급명 칸이 있어도 읽지 않는다
const KNOWN_MEMBERS = [
  ['E1002', '박준호', 'SW개발1팀', 'junho.park'], ['E1003', '이하린', 'HW설계팀', 'harin.lee'], ['E1004', '최민재', 'AI연구소', 'minjae.choi'],
  ['E1005', '정유진', '경영지원팀', 'yujin.jung'], ['E1006', '한지후', '플랫폼개발팀', 'jihoo.han'], ['E1007', '유채은', 'HW설계팀', 'chaeeun.yoo'],
  ['E1008', '권지호', 'SW개발1그룹', 'jiho.kwon'],
]
const DEPARTMENTS = ['공정개발팀', '회로설계팀', '설비기술팀', '품질보증팀', '패키지개발팀', 'SW개발1그룹', 'AI연구소', 'HW설계팀']
const MEMBER_COUNT = 60
const MEMBERS = Array.from({ length: MEMBER_COUNT }, (_, i) => {
  if (i < KNOWN_MEMBERS.length) return KNOWN_MEMBERS[i]
  const no = 2000 + i
  return [`E${no}`, SURNAMES[(i * 3) % SURNAMES.length] + GIVEN[(i * 11 + 5) % GIVEN.length], DEPARTMENTS[i % DEPARTMENTS.length], `member${no}`]
})
const MEMBERS_PER_GROUP = 3

// 엑셀 파일의 열(올리는 양식과 내려받는 양식이 같다). [열 이름, 값의 키]. 면접위원 파일의 직급명 칸은 양식에만 있고 값은 비워 둔다.
// 면접위원 파일에서 저장하는 것은 조 · 평가위원번호 · 녹스아이디뿐이다(사번 열은 읽지 않고 내려받을 때도 빈칸이다. 사람 ID 가 녹스아이디다. 2026-12-19)(설계 new_grad_interviewer_schedule. 이름 · 부서는 사람 정보에서 찾는다).
// 평가위원아이디 · 구분 · 생년월일 · 직급명 · 최종로그아웃 · 마감여부는 저장하지 않아 견본도 빈칸이고 내려받을 때도 빈칸이다(API 명세 10.2. 2026-12-16)
export const SCHEDULE_COLUMNS = {
  APPLICANT: [['번호', 'no'], ['이름', 'name'], ['접수번호', 'applicant_no'], ['부문', 'division'], ['직군', 'job_category'], ['전공계열', 'major_field'], ['평가위원조', 'group_code'], ['평가조', 'order_no'], ['면접일자', 'interview_date'], ['시간', 'half']],
  INTERVIEWER: [['번호', 'no'], ['평가위원조', 'group_code'], ['평가위원번호', 'member_no'], ['평가위원아이디', 'member_id'], ['구분', 'category'], ['사번', ''], ['이름', 'name'], ['생년월일', 'birth_date'], ['회사명', 'company'], ['부서명', 'department'], ['직급명', ''], ['최종로그아웃', 'last_logout'], ['마감여부', 'closed'], ['녹스아이디', 'employee_no']],
}

/** 면접위원 파일의 행: 번호, 평가위원조, 평가위원번호, 평가위원아이디, 구분, 사번, 이름, 생년월일, 회사명, 부서명, 최종로그아웃, 마감여부, 녹스아이디(파일의 직급명 칸은 읽지 않는다).
 * 기술면접은 면접위원을 30명 밀어서 짠다(인성 조와 다른 사람이 든다) */
// 견본: 로그인하는 면접위원 박준호(E1002)는 오늘(둘째 면접일) 인성 B2 · 인성 B5 조에도 든다(셋째 자리). 원래 든 직무 B8 조와 함께 오늘 조가 셋이다.
// 한 면접위원이 같은 날 여러 조에 들어가도 된다(2026-12-03 현업 요청). 면접위원 화면에서 하루에 조가 여럿인 모양을 보이려고 넣었다
const KNOWN_TODAY = { PERSONALITY: [1, 4] } // 면접 종류 → 박준호를 넣는 오늘의 조 번호 - 1
// 견본: 관리자(E1001)도 면접위원으로 든다(목업 2026-12-09 "관리자가 면접위원 화면으로 바꾸면 자기가 들어가는 면접만 보인다").
// 오늘(둘째 면접일) 인성 B3 조와 넷째 면접일 직무 D1 조의 둘째 자리
const ADMIN_MEMBER = ['E1001', '김서연', 'People팀', 'seoyeon.kim']
const ADMIN_GROUPS = { PERSONALITY: [[1, 2]], JOB: [[3, 0]] } // 면접 종류 → [면접일 번호 - 1, 조 번호 - 1]
export function scheduleInterviewerRows(interviewType = 'PERSONALITY') {
  const shift = interviewType === 'JOB' ? 30 : 0
  let no = 0
  const rows = []
  for (let day = 0; day < DAYS; day += 1) {
    for (let g = 0; g < GROUPS_PER_DAY; g += 1) {
      const group = `${LETTERS[day]}${g + 1}`
      for (let k = 0; k < MEMBERS_PER_GROUP; k += 1) {
        // 하루에 한 사람은 한 조에만 든다. 날이 바뀌면 조가 달라진다
        const admin = k === 1 && (ADMIN_GROUPS[interviewType] || []).some(([d, n]) => d === day && n === g)
        const x = admin ? ADMIN_MEMBER : day === 1 && k === 2 && (KNOWN_TODAY[interviewType] || []).includes(g) ? MEMBERS[0] : MEMBERS[(g * MEMBERS_PER_GROUP + k + day * 7 + shift) % MEMBER_COUNT]
        rows.push({ no: ++no, interview_type: interviewType, group_code: group, member_no: k + 1, member_id: '', category: '', employee_no: x[0], name: x[1], birth_date: '', company: '', department: x[2], last_logout: '', closed: '', knox_id: x[3] })
      }
    }
  }
  return rows
}
