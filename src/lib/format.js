const pad = (n) => String(n).padStart(2, '0')

/** "14:30" */
export function hm(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "11.13 (금)" */
export function md(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${'일월화수목금토'[d.getDay()]})`
}

/** 오늘 "2026-11-27"(보는 사람의 시간대) */
export function todayYmd() {
  return ymd(new Date())
}
/** 시각 → "2026-11-27"(보는 사람의 시간대. ISO 글자를 자르면 자정~오전 9시에 하루 어긋난다) */
export function ymd(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
/** 날짜 글자 "2026-11-27" → "11.27 (금)" */
export function mdOf(date) {
  return date ? md(`${date}T00:00:00`) : ''
}
/** 낱말 뒤에 "로" / "으로"를 붙인다(받침에 따라) */
export function withRo(word) {
  const code = String(word).charCodeAt(String(word).length - 1) - 0xac00
  const final = code >= 0 && code <= 11171 ? code % 28 : 0
  return `${word}${final === 0 || final === 8 ? '로' : '으로'}`
}

export function mdhm(iso) {
  return iso ? `${md(iso)} ${hm(iso)}` : '-'
}

/** 밀리초 또는 초 → "03:07" / "1:03:07" */
export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

export function isToday(iso) {
  if (!iso) return false
  const d = new Date(iso)
  const n = new Date()
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()
}

export function initials(name) {
  return (name || '?').slice(0, 1)
}
