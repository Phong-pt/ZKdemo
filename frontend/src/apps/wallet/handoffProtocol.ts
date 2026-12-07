import type { IdentityForm } from './types'

export type HandoffEvent =
  | { type: 'connected' }
  | { type: 'front-captured'; fields: Partial<IdentityForm> }
  | { type: 'back-captured' }
  | { type: 'face-captured' }
  | { type: 'done' }

export function mobileCaptureUrl(sessionId: string): string {
  return `${window.location.protocol}//${window.location.host}/mobile-capture?session=${sessionId}`
}
