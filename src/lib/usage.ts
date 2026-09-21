/**
 * Supabase 플랜 포함량. 사용량 대비 남은 용량을 계산하는 데만 쓴다.
 * 플랜을 올리면 이 값을 바꾼다 — Free: DB 500MB / Storage 1GB,
 * Pro: DB 8GB / Storage 100GB.
 */
export const PLAN_NAME = 'Free'
export const PLAN_LIMITS = {
  database: 500 * 1024 ** 2,
  storage: 1024 ** 3,
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** i
  return `${value.toFixed(value >= 100 || i === 0 ? 0 : 1)} ${units[i]}`
}

export function formatCount(value: number) {
  return value.toLocaleString('ko-KR')
}

/** 'YYYY-MM-DD'(그 주 주일) → '9/14 – 9/20' */
export function weekRangeLabel(weekStart: string) {
  const [y, m, d] = weekStart.split('-').map(Number)
  const end = new Date(Date.UTC(y, m - 1, d + 6))
  return `${m}/${d} – ${end.getUTCMonth() + 1}/${end.getUTCDate()}`
}
