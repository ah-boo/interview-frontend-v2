// 질문 유형의 대상 조건에서 고르는 "지원자 정보"와 그 항목.
// 2026-11-26 사용자가 준 지원자 DB 구조를 그대로 옮겼다. 구분마다 구조가 다르다:
//  - 신입: docs/schema-newgrad-applicant.sql (테이블 8개, 접수번호 applicant_no 로 연결)
//  - 경력: docs/schema-experienced-applicant.sql (테이블 7개, 지원자ID applicant_id 로 연결, 테이블 이름이 exp_ 로 시작)
//  - 지원자 정보 = 테이블. key 는 테이블 이름, name 은 테이블의 한글 이름.
//  - 항목 = 칸. key 는 칸 이름, name 은 칸의 한글 이름(COMMENT 에서 괄호 설명을 뺀 것).
//  - 저장과 연결은 key 로 하고 화면에는 name 을 보여 준다.
//  - rows: 지원자 한 명에 한 줄(one)인지 여러 줄(many)인지.
// 고를 수 없게 뺀 칸
//  - 신입: 접수번호 · 순서 · ID(연결용 키), 이름 · 생년월일(사람을 가리는 값), 유형 applicant_type(에이전트가 이미 유형마다 따로 있다)
//  - 경력: 지원자ID · 순번 · ID(연결용 키), 이름 · 성별(사람을 가리는 값), 경력유형 career_type(유형이다. 2026-11-26 사용자 확인),
//          지원부서코드 · 채용담당자코드 · 데이터기준일(관리용 값), 파일명 · 파일크기(파일 관리 값)
// 에이전트의 구분에 따라 sourcesFor(track) 로 목록을 고른다. 실제로는 서버가 준다.
const f = (key, name) => ({ key, name })

const NEW_GRAD_SOURCES = [
  {
    key: 'applicant', name: '기본사항', rows: 'one',
    fields: [
      f('apply_division', '지원부문'), f('job_group', '그룹직군'), f('job_category', '지원직군'), f('major_field', '전공계열'),
      f('nationality', '국적'), f('hobby_skill', '취미및특기'), f('respected_person', '존경인물'), f('respected_reason', '존경이유'),
      f('test_type', '검사유형'), f('final_education', '최종학력'), f('apply_education', '지원학력'),
      f('military_status', '병역사항'), f('exemption_type', '비대상면제구분'), f('exemption_reason', '면제세부사유'),
      f('military_branch', '군별'), f('discharge_type', '전역구분'), f('discharge_rank', '전역계급'),
      f('enlist_date', '입대일'), f('discharge_date', '전역일'), f('main_activities', '주요활동사항'),
    ],
  },
  {
    key: 'applicant_education', name: '학력사항', rows: 'many',
    fields: [
      f('edu_level', '학력'), f('admission_ym', '입학년월'), f('graduation_ym', '졸업년월'), f('graduation_status', '졸업여부'),
      f('school_name', '학교명'), f('is_apply_education', '지원학력여부'), f('major_field', '전공계열'), f('major_name', '전공명'),
      f('college_name', '단과대학'), f('school_region', '학교지역'), f('gpa_max', '만점학점'), f('gpa_earned', '취득학점'),
      f('gpa_converted', '환산학점'), f('academic_note', '학업과정중특이사항'), f('grad_detail_major', '석사이상세부전공'),
      f('grad_thesis_title', '석사이상논문명'), f('advisor', '지도교수'),
    ],
  },
  {
    key: 'applicant_course', name: '입력과목', rows: 'many',
    fields: [
      f('grade_year', '학년'), f('course_year', '수강년도'), f('semester', '학기'), f('course_type', '구분'),
      f('course_name', '전공과목명'),
      // 원본 칸 이름은 둘 다 "취득학점"(취득학점, 취득학점_1)이다. 헷갈리지 않게 뜻으로 적었다
      f('credit', '이수학점'), f('grade', '성적'),
      f('remark', '비고'), f('school_name', '학교'), f('major_field', '전공계열'), f('major_name', '전공'),
    ],
  },
  {
    key: 'applicant_certificate', name: '어학및자격사항', rows: 'many',
    fields: [
      f('category', '구분값'), f('cert_name', '자격종류'), f('cert_grade', '자격등급'), f('score', '자격취득점수'),
      f('max_score', '자격만점'), f('acquired_date', '취득일자'), f('cert_number', '취득번호'), f('test_location', '응시장소'),
    ],
  },
  {
    key: 'applicant_award', name: '수상경력', rows: 'many',
    fields: [f('award_type', '구분'), f('award_ym', '수상년월'), f('award_name', '수상명'), f('award_org', '수상단체'), f('award_detail', '수상상세설명')],
  },
  {
    key: 'applicant_activity', name: '대내외활동', rows: 'many',
    fields: [
      f('category', '구분'), f('activity_type', '활동구분'), f('start_ym', '시작년월'), f('end_ym', '종료년월'),
      f('activity_name', '활동명'), f('activity_detail', '활동상세설명'),
    ],
  },
  {
    key: 'applicant_career', name: '경력사항', rows: 'many',
    fields: [
      f('company_name', '근무처'), f('department', '부서명'), f('position', '직위'), f('job_duty', '직무'),
      f('location', '소재지'), f('is_intern', '인턴여부'), f('career_detail', '경력상세설명'),
    ],
  },
  {
    key: 'applicant_essay', name: '에세이', rows: 'one',
    fields: [
      f('essay_topic1', '에세이주제1'), f('essay1', '에세이1'), f('essay_topic2', '에세이주제2'), f('essay2', '에세이2'),
      f('essay_topic3', '에세이주제3'), f('essay3', '에세이3'), f('essay_topic4', '에세이주제4'), f('essay4', '에세이4'),
    ],
  },
]

const EXPERIENCED_SOURCES = [
  {
    key: 'exp_applicant', name: '지원자 기본', rows: 'one',
    fields: [
      f('nationality', '국적'), f('military_status', '병역구분'), f('military_period', '병역기간'),
      f('sourcing_channel', '발굴경로'), f('apply_dept_name', '지원부서명'),
    ],
  },
  {
    key: 'exp_education', name: '학력', rows: 'many',
    fields: [
      f('edu_level', '구분'), f('is_final_education', '최종학력'), f('is_integrated_phd', '석박사통합'), f('school_name', '학교명'),
      f('school_location', '소재지'), f('major_field', '전공계열'), f('major_name', '전공'), f('admission_date', '입학일'),
      f('graduation_date', '졸업일'), f('graduation_status', '졸업여부'), f('advisor', '지도교수'), f('lab_name', '연구실'),
    ],
  },
  {
    key: 'exp_work_career', name: '근무경력', rows: 'many',
    fields: [
      f('company_name', '기업명'), f('is_employed', '재직여부'), f('join_date', '입사일'), f('leave_date', '퇴사일'),
      f('is_main_career', '대표경력'), f('job_title', '직책'), f('job_duty', '직무'), f('work_country', '근무국가'),
      f('responsibilities', '담당업무'),
    ],
  },
  {
    key: 'exp_research_career', name: '연구경력', rows: 'many',
    fields: [f('research_org', '연구기관'), f('start_date', '시작일'), f('end_date', '종료일'), f('research_title', '연구제목'), f('research_detail', '연구내용')],
  },
  {
    key: 'exp_language_cert', name: '어학자격', rows: 'many',
    fields: [f('category', '구분'), f('cert_name', '종류'), f('language', '언어'), f('grade_score', '등급점수')],
  },
  {
    key: 'exp_activity', name: '면담/지원활동', rows: 'many',
    fields: [f('activity_type', '활동구분'), f('activity_name', '활동명'), f('start_date', '활동기간_시작'), f('end_date', '활동기간_종료'), f('activity_detail', '활동내용')],
  },
  {
    key: 'exp_attachment', name: '첨부파일', rows: 'many',
    fields: [f('doc_type', '문서유형'), f('content', '내용')],
  },
]

const BY_TRACK = { NEW_GRAD: NEW_GRAD_SOURCES, EXPERIENCED: EXPERIENCED_SOURCES }
/** 그 구분(track)의 에이전트가 대상 조건에서 고를 수 있는 지원자 정보 */
export const sourcesFor = (track) => BY_TRACK[track] || []

// 테이블 이름이 구분마다 달라(경력은 exp_) 키만으로 찾을 수 있다
const sourceOf = (key) => [...NEW_GRAD_SOURCES, ...EXPERIENCED_SOURCES].find((s) => s.key === key)
export const sourceName = (key) => sourceOf(key)?.name || key
export const sourceFields = (key) => sourceOf(key)?.fields || []
/** 항목 키 → 화면 이름 */
export const fieldName = (sourceKey, fieldKey) => sourceFields(sourceKey).find((x) => x.key === fieldKey)?.name || fieldKey
