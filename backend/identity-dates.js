const identityClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function dateNumber(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  if (!match) throw new Error('Invalid identity date')
  const [, day, month, year] = match
  const utc = new Date(`${year}-${month}-${day}T00:00:00Z`)
  if (utc.getUTCDate() !== Number(day)) throw new Error('Invalid identity date')
  return Number(year + month + day)
}

export function todayNumber(time = new Date()) {
  const parts = Object.fromEntries(identityClock.formatToParts(time).map(({ type, value }) => [type, value]))
  return Number(parts.year + parts.month + parts.day)
}

export function birthDateCutoff(age, today) {
  const year = Math.floor(today / 10000) - age
  const month = Math.floor(today / 100) % 100
  const day = Math.min(today % 100, new Date(Date.UTC(year, month, 0)).getUTCDate())
  return year * 10000 + month * 100 + day
}
