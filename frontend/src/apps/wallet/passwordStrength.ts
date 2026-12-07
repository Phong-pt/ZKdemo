export const STRENGTH_COLORS = ['#dfe5df', '#b3241c', '#93580f', '#2c4f91', '#1c6b4a']
export const STRENGTH_LABELS = ['Nhập mật khẩu', 'Yếu', 'Tạm được', 'Mạnh', 'Rất mạnh']

export function computeStrength(pw: string): number {
  let s = 0
  if (pw.length >= 8) s++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++
  if (/[0-9]/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw) && pw.length >= 12) s++
  return pw ? Math.max(1, s) : 0
}

export function barColor(strength: number, index: number): string {
  return strength >= index ? STRENGTH_COLORS[strength] : STRENGTH_COLORS[0]
}
