// 교회는 시드니에 있으므로 날짜는 관리자 브라우저가 아니라 시드니 기준으로 다룬다.
export const CHURCH_TIME_ZONE = 'Australia/Sydney'

const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: CHURCH_TIME_ZONE })

/** timestamptz → 시드니 기준 'YYYY-MM-DD' */
export function toChurchDate(timestamp: string) {
  return ymd.format(new Date(timestamp))
}

/**
 * 'YYYY-MM-DD' → 그날 시드니 오전 10시 timestamptz.
 * STLC_Web의 scripts/fix-sermon-dates.mjs와 같은 값을 쓴다.
 */
export function churchDateToTimestamp(date: string) {
  return `${date}T10:00:00+10:00`
}

/** 시드니 기준 오늘 'YYYY-MM-DD' */
export function churchToday() {
  return ymd.format(new Date())
}

/** 'YYYY-MM-DD' + n일 */
export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 오늘이 주일이면 오늘, 아니면 다가오는 주일 (시드니 기준) */
export function upcomingSunday() {
  const today = churchToday()
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, (7 - dow) % 7)
}

/** 'YYYY-MM-DD' → 그날 시드니 23:59:59, 시간대 포함 ISO (서머타임이면 +11:00, 아니면 +10:00) */
export function churchEndOfDay(date: string) {
  const noon = new Date(`${date}T02:00:00Z`) // 그날 시드니 낮 무렵
  const name = new Intl.DateTimeFormat('en-US', { timeZone: CHURCH_TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(noon)
    .find((p) => p.type === 'timeZoneName')?.value // 'GMT+11:00'
  const offset = name?.replace('GMT', '') || '+10:00'
  return `${date}T23:59:59${offset}`
}

/**
 * 새 설교·주보의 기본 날짜. 월~수에 올리면 지난 주일, 목~토에 올리면 다가오는
 * 주일로 본다. 입력칸에서 언제든 바꿀 수 있다.
 */
export function nearestSunday() {
  const today = ymd.format(new Date())
  const d = new Date(`${today}T00:00:00Z`)
  const dow = d.getUTCDay()
  d.setUTCDate(d.getUTCDate() + (dow <= 3 ? -dow : 7 - dow))
  return d.toISOString().slice(0, 10)
}
