// 면접위원의 "다음 면접"을 고르고 남은 시간을 글로 만든다. 첫 화면(HomePage)과 경력 화면(ExperiencedPage)이 같이 쓴다.
// 네트워크 · DOM · 타이머를 쓰지 않는다(지금 시각은 받아서 쓴다).
import { hm, isToday, todayYmd, ymd } from '@/lib/format.js'

// 날짜가 지났는데 시작하지 않은 경력 면접(2026-11-28): "다음 면접"에 넣지 않는다
export const missed = (it) => it.status === 'SCHEDULED' && !isToday(it.scheduledAt) && new Date(it.scheduledAt) < new Date()
export const live = (it) => it.status === 'IN_PROGRESS'

// 경력의 다음 면접: 진행 중인 면접, 없으면 오늘 가장 이른 예정 면접, 그것도 없으면 가장 가까운 앞날의 면접
export const pickNext = (items) =>
  items.find(live) || items.find((it) => it.status === 'SCHEDULED' && !missed(it) && it.matchStatus !== 'DUPLICATE') || null

// 오늘부터 며칠 뒤인가(날짜만 본다). 날짜 글('2026-12-21')이나 시각 글을 받는다
const day = (when) => (typeof when === 'string' && when.length === 10 ? when : ymd(when))
export const daysAway = (when) => Math.round((new Date(`${day(when)}T00:00:00`) - new Date(`${todayYmd()}T00:00:00`)) / 86400000)
export const awayText = (when) => (daysAway(when) === 1 ? '내일' : `${daysAway(when)}일 뒤`)

// 경력 면접까지: '진행 중 · 12분째', '다음 면접 · 32분 뒤', '다음 면접 · 2시간 10분 뒤', '다음 면접 · 4일 뒤 · 14:00'
export function untilText(it, now) {
  const diff = Math.round((new Date(it.scheduledAt) - now) / 60000)
  if (live(it)) return diff < 0 ? `진행 중 · ${-diff}분째` : '진행 중'
  if (!isToday(it.scheduledAt)) return `다음 면접 · ${awayText(it.scheduledAt)} · ${hm(it.scheduledAt)}`
  if (diff <= 0) return '다음 면접 · 시작할 시각입니다'
  return `다음 면접 · ${diff < 60 ? `${diff}분` : `${Math.floor(diff / 60)}시간${diff % 60 ? ` ${diff % 60}분` : ''}`} 뒤`
}
