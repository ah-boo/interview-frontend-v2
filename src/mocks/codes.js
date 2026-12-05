// 코드 관리(시스템 관리 > 코드 관리, API 명세 16장)의 견본: 코드 그룹과 그 아래의 코드.
// 백엔드가 처음 넣는 것과 같다: "배지 색"과 "유형" 두 그룹(2026-12-04 사용자 결정. 실제로 코드에서 읽는 것만 넣는다).
// "유형"은 에이전트 관리가 본다(2026-12-05). 추가 내용 1 = 구분.
// extras: 코드마다 더 적어 두는 "추가 내용" 세 칸. 배지 색은 1 = 밝은 화면의 색, 2 = 어두운 화면의 색(RGB).
const BADGE_COLORS = [
  ['NAVY', '남색', '20 40 160', '116 148 255'],
  ['GREEN', '초록', '4 133 96', '52 199 148'],
  ['GRAY', '회색', '139 149 161', '112 117 128'],
  ['TEAL', '청록', '13 128 140', '45 190 200'],
  ['SKY', '하늘', '2 132 199', '56 189 248'],
  ['VIOLET', '보라', '109 40 217', '167 139 250'],
  ['PLUM', '자주', '147 51 160', '214 120 220'],
  ['OLIVE', '올리브', '101 120 20', '170 190 70'],
  ['BROWN', '갈색', '120 80 50', '196 150 110'],
  ['SLATE', '청회색', '71 85 105', '148 163 184'],
]

const APPLICANT_TYPES = [
  ['OPEN', '공채', 'NEW_GRAD'],
  ['INTERN', '인턴', 'NEW_GRAD'],
  ['SCHOLARSHIP', '장학생', 'NEW_GRAD'],
  ['PHD', '신입박사', 'EXPERIENCED'],
  ['CAREER', '기업경력', 'EXPERIENCED'],
  ['CAREER_PHD', '기업경력+박사', 'EXPERIENCED'],
  ['CAREER_MASTER', '기업경력+석사', 'EXPERIENCED'],
]

export const codeGroups = [
  {
    groupCode: 'BADGE_COLOR',
    name: '배지 색',
    description: '페르소나 이름 배지의 색입니다. 페르소나를 추가 · 수정할 때 고릅니다. 추가 내용 1에는 밝은 화면의 색(RGB), 2에는 어두운 화면의 색(RGB)을 적습니다(예: 20 40 160).',
    sortOrder: 1,
    codes: BADGE_COLORS.map(([code, name, light, dark], i) => ({ code, name, description: '', extras: [light, dark, ''], tone: null, sortOrder: i + 1, enabled: true, updatedAt: null, updatedBy: null })),
  },
  {
    groupCode: 'APPLICANT_TYPE',
    name: '유형',
    description: '지원자 유형입니다. 에이전트 관리에서 유형마다 면접 종류를 둡니다. 추가 내용 1에는 구분(NEW_GRAD 신입 · EXPERIENCED 경력)을 적습니다.',
    sortOrder: 2,
    codes: APPLICANT_TYPES.map(([code, name, track], i) => ({ code, name, description: '', extras: [track, '', ''], tone: null, sortOrder: i + 1, enabled: true, updatedAt: null, updatedBy: null })),
  },
]
