import type { VerificationSession } from '@/services/apiClient'
import { CONDS, claimsFor, conditionLabel, type Claim, type LogEntry, type VerifierState } from './types'

export function claimsOf(state: VerifierState): Claim[] {
  return claimsFor(state.format === 'w3c-vc' ? ['name'] : state.schema.attributes)
}

export function revealedClaims(state: VerifierState): Claim[] {
  return claimsOf(state).filter((c) => state.reveal[c.key])
}

export function withheldClaims(state: VerifierState): Claim[] {
  return claimsOf(state).filter((c) => !isSharedNow(state, c.key))
}

export function activeConds(state: VerifierState) {
  return CONDS.filter((c) => state.conds[c.key])
}

export function disclosurePercent(state: VerifierState): number {
  const total = claimsOf(state).length
  if (!total) return 0
  return Math.round((sharedNowClaims(state).length / total) * 100)
}

export function minimalLabel(pct: number): string {
  if (pct <= 30) return 'Tiết lộ tối thiểu'
  if (pct <= 60) return 'Tiết lộ vừa phải'
  return 'Hỏi nhiều trường, nên xem lại'
}

export function isSharedNow(state: VerifierState, key: string): boolean {
  return state.result ? Object.hasOwn(state.result.revealed, key) : Boolean(state.reveal[key])
}

export function sharedNowClaims(state: VerifierState): Claim[] {
  return claimsOf(state).filter((c) => isSharedNow(state, c.key))
}

export function buildResultRows(state: VerifierState): Array<{ label: string; value: string | null }> {
  return claimsOf(state).map((c) => ({ label: c.label, value: state.result?.revealed[c.key] ?? null }))
}

export function buildReceivedList(state: VerifierState): string[] {
  if (!state.result?.verified) return []
  const conditions = activeConds(state)
    .filter(({ key }) => key !== 'credValid')
    .map(({ label }) => label)
  if (state.ageOn) conditions.push(conditionLabel('age', state.age))
  return [...sharedNowClaims(state).map((c) => c.label), 'Chữ ký Issuer hợp lệ', ...conditions]
}

export function buildWithheldList(state: VerifierState): string[] {
  return withheldClaims(state).map((c) => c.label)
}

export function buildLogRecord(session: VerificationSession): LogEntry {
  const labels = (keys: string[]) =>
    claimsFor(keys)
      .map((c) => c.label)
      .join(', ') || 'Không có'
  const verified = session.status === 'verified'
  const statuses = {
    pending: 'Pending',
    verified: 'Verified',
    declined: 'Declined',
    expired: 'Expired',
    rejected: 'Rejected',
  } as const
  return {
    id: session.id,
    date: new Date(session.created_at * 1000).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }),
    purpose: session.name,
    result: statuses[session.status],
    disclosed: verified ? `${session.disclosed_attrs.length} trường` : '',
    request: `${session.purpose} Hỏi: ${labels(session.revealed_attrs)}.`,
    revealed: labels(session.disclosed_attrs),
    proven: verified
      ? [
          'Chữ ký Issuer hợp lệ',
          ...session.conditions.filter((key) => key !== 'credValid').map((key) => conditionLabel(key, session.minimum_age)),
        ].join(', ')
      : 'Không có',
    withheld: labels(session.revealed_attrs.filter((key) => !session.disclosed_attrs.includes(key))),
  }
}
