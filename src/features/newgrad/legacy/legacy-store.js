// 이전에 만든 화면(방 배치 · 일정 달력)을 지금 화면과 견주어 보려고 둔 비교용 데이터.
// 2026-11-28 사용자 요청: 신입 > 면접 일정에서 "현재"와 이전에 만든 것을 골라 볼 수 있게 한다.
//
// 지금의 일정(newGradApi.schedule 의 조)을 이전 화면이 쓰던 모양으로 바꾼다. 서버에는 아무것도 보내지 않는다.
//  - 조 하나 → 방 둘: 임원 면접 방과 직무 면접 방(같은 방 코드를 함께 쓴다. 이전 목업의 mocks/rooms.js 와 같은 생각).
//  - 호실은 지금 데이터에 없어 그날의 조 순서대로 붙인다(임원 301호 …, 직무 401호 …).
//  - 달력의 면접 시각도 지금 데이터에 없어 조 안의 순번으로 만든다(임원 09:00부터, 직무 13:00부터 30분 간격).
//  - 여기서 고친 것은 이 화면이 열려 있는 동안만 남는다(저장하지 않는다).
// 함수의 이름과 돌려주는 모양은 이전 목업의 recruitmentApi.rooms · addRoom · patchRoom · removeRoom · placeInterview 와 같다.

export const PREFIX = { PERSONALITY: '임원', JOB: '직무' }
const BASE = { PERSONALITY: 300, JOB: 400 }
const START_HOUR = { PERSONALITY: 9, JOB: 13 }
const byRoom = (a, b) => a.localeCompare(b, 'ko', { numeric: true })

class StoreError extends Error {
  constructor(message) {
    super(message)
    this.status = 409
  }
}

export function createLegacyStore(schedule, today) {
  let seq = 7000
  let places = [] // { id, date, type, roomName, code, interviewerIds }
  const interviews = [] // { id, type, date, applicant, place: { placeId, orderNo } | null }
  const users = new Map() // 사번 → { id, name, department }

  const days = [...new Set(schedule.items.map((g) => g.date).filter(Boolean))].sort()
  days.forEach((date) => {
    schedule.items.filter((g) => g.date === date).forEach((g, n) => {
      g.interviewers.forEach((m) => users.set(m.employeeNo, { id: m.employeeNo, name: m.name, department: m.department || '' }))
      Object.keys(PREFIX).forEach((type) => {
        const place = { id: ++seq, date, type, roomName: `${BASE[type] + n + 1}호`, code: g.groupCode, interviewerIds: g.interviewers.map((m) => m.employeeNo) }
        places.push(place)
        g.applicants.forEach((a, i) => interviews.push({ id: ++seq, type, date, applicant: a, place: { placeId: place.id, orderNo: i + 1 } }))
      })
    })
  })
  ;(schedule.unassigned || []).forEach((a) => Object.keys(PREFIX).forEach((type) => interviews.push({ id: ++seq, type, date: null, applicant: a, place: null })))

  const place = (id) => {
    const p = places.find((x) => x.id === Number(id))
    if (!p) throw new StoreError('방을 찾을 수 없습니다.')
    return p
  }
  const members = (p) => interviews.filter((i) => i.place?.placeId === p.id).sort((a, b) => a.place.orderNo - b.place.orderNo)
  const renumber = (p) => members(p).forEach((it, i) => (it.place.orderNo = i + 1))
  const statusOf = (date) => (date && date < today ? 'DONE' : 'SCHEDULED')
  const timeOf = (it) => {
    const p = it.place && places.find((x) => x.id === it.place.placeId)
    if (!p) return null
    const min = START_HOUR[it.type] * 60 + (it.place.orderNo - 1) * 30
    return `${p.date}T${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`
  }
  const candidate = (a) => ({ id: a.applicantNo, name: a.name, applicantNo: a.applicantNo, jobTitle: a.jobCategory || a.applyDivision || '' })
  const who = (it) => ({ interviewId: it.id, type: it.type, status: statusOf(it.date), scheduledAt: timeOf(it), candidate: candidate(it.applicant) })
  const userRef = (id) => users.get(id) || { id, name: id, department: '' }
  const view = (p) => ({
    id: p.id, date: p.date, type: p.type, roomName: p.roomName, code: p.code, roomCode: `${PREFIX[p.type]} ${p.code}`,
    interviewers: p.interviewerIds.map(userRef),
    candidates: members(p).map((it) => ({ ...who(it), orderNo: it.place.orderNo })),
  })
  /** 같은 날 같은 종류에서 호실과 방 코드는 하나씩만 */
  function checkFree(p, { roomName = p.roomName, code = p.code }) {
    const others = places.filter((x) => x.id !== p.id && x.date === p.date && x.type === p.type)
    if (others.some((x) => x.roomName === roomName)) throw new StoreError(`그날 ${roomName}에는 이미 다른 방이 있습니다.`)
    if (others.some((x) => x.code === code)) throw new StoreError(`그날 ${PREFIX[p.type]} ${code} 방이 이미 있습니다.`)
  }

  return {
    /** 방 배치 전체: { dates, roomNames, items, unassigned, interviewerPool } */
    async rooms() {
      const items = places.map(view).sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || byRoom(a.roomName, b.roomName))
      const names = (t) => [...new Set([1, 2, 3].map((n) => `${BASE[t] + n}호`).concat(items.filter((r) => r.type === t).map((r) => r.roomName)))].sort(byRoom)
      return {
        dates: [...new Set(items.map((r) => r.date))].sort(),
        roomNames: Object.fromEntries(Object.keys(PREFIX).map((t) => [t, names(t)])),
        items,
        unassigned: interviews.filter((i) => !i.place).map(who),
        interviewerPool: [...users.values()],
      }
    },
    async addRoom(body) {
      const code = String(body.code || '').trim().toUpperCase()
      if (!code) throw new StoreError('방 코드를 적어 주세요.')
      const p = { id: ++seq, date: body.date, type: body.type, roomName: body.roomName, code, interviewerIds: [] }
      checkFree(p, {})
      places.push(p)
      return view(p)
    },
    async patchRoom(id, body) {
      const p = place(id)
      if (body.code !== undefined || body.roomName !== undefined) {
        const next = { roomName: body.roomName ?? p.roomName, code: body.code !== undefined ? String(body.code).trim().toUpperCase() : p.code }
        if (!next.code) throw new StoreError('방 코드를 적어 주세요.')
        checkFree(p, next)
        Object.assign(p, next)
      }
      if (body.interviewerIds) p.interviewerIds = [...new Set(body.interviewerIds)]
      if (body.order) {
        const list = members(p)
        body.order.forEach((interviewId, i) => {
          const it = list.find((x) => x.id === Number(interviewId))
          if (it) it.place.orderNo = i + 1
        })
        renumber(p)
      }
      return view(p)
    },
    async removeRoom(id) {
      const p = place(id)
      if (members(p).length) throw new StoreError('지원자가 있는 방은 지울 수 없습니다. 지원자를 먼저 옮겨 주세요.')
      places = places.filter((x) => x.id !== p.id)
      return null
    },
    /** 면접을 방에 넣거나(맨 뒤 순번) 옮기거나 뺀다. placeId 가 null 이면 방에서 뺀다 */
    async placeInterview(interviewId, placeId) {
      const it = interviews.find((i) => i.id === Number(interviewId))
      if (!it) throw new StoreError('면접을 찾을 수 없습니다.')
      const from = it.place && places.find((x) => x.id === it.place.placeId)
      if (placeId == null) {
        it.place = null
        it.date = null
      } else {
        const to = place(placeId)
        if (to.type !== it.type) throw new StoreError(`${PREFIX[it.type]} 면접은 ${PREFIX[it.type]} 방에만 넣을 수 있습니다.`)
        it.place = { placeId: to.id, orderNo: members(to).length + 1 }
        it.date = to.date
      }
      if (from) renumber(from)
      return null
    },
    /** 일정 달력이 쓰던 면접 목록(GET /interviews 의 한 줄과 같은 칸). orderNo(방 안의 순번) · roomCode · roomName 은 달력이 방 단위로 묶어 순번대로 보여 주려고 보탠 칸이다(2026-11-29) */
    async interviews() {
      return interviews.map((it) => {
        const p = it.place && places.find((x) => x.id === it.place.placeId)
        return { id: it.id, type: it.type, track: 'NEW_GRAD', status: statusOf(it.date), scheduledAt: timeOf(it), mode: 'OFFLINE', candidate: candidate(it.applicant), interviewers: p ? p.interviewerIds.map(userRef) : [], orderNo: it.place?.orderNo ?? null, roomCode: p ? `${PREFIX[p.type]} ${p.code}` : '', roomName: p?.roomName || '' }
      })
    },
  }
}
