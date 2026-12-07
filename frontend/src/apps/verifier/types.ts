import type { ActiveSchemaResponse, ProofFormat, VerifyResponse } from '@/services/apiClient'
export type View = 'dashboard' | 'create' | 'templates' | 'activity' | 'settings' | 'live' | 'result'
export type PhoneState = 'idle' | 'scan' | 'request' | 'disclosure' | 'generating' | 'sent'

export interface Claim {
  key: string
  label: string
  desc: string
}

export interface Condition {
  key: string
  label: string
  desc: string
}

export const CLAIM_META: Record<string, { label: string; desc: string }> = {
  cccd: { label: 'Số định danh', desc: 'Số căn cước 12 chữ số. Đủ để nhận ra một người duy nhất.' },
  name: { label: 'Họ và tên', desc: 'Tên đầy đủ in trên thẻ.' },
  dob: { label: 'Ngày sinh', desc: 'Ngày tháng năm sinh chính xác.' },
  sex: { label: 'Giới tính', desc: 'Giới tính ghi trên thẻ.' },
  nationality: { label: 'Quốc tịch', desc: 'Quốc tịch ghi trên thẻ.' },
  origin: { label: 'Quê quán', desc: 'Quê quán ghi trên thẻ.' },
  residence: { label: 'Nơi thường trú', desc: 'Địa chỉ thường trú đầy đủ.' },
  expiry: { label: 'Có giá trị đến', desc: 'Ngày hết hạn của thẻ.' },
}

export function claimsFor(attributes: string[]): Claim[] {
  return attributes.map((key) => {
    const meta = CLAIM_META[key]
    return meta ? { key, ...meta } : { key, label: key, desc: 'Thuộc tính trong schema của Issuer.' }
  })
}

export const CONDS: Condition[] = [
  { key: 'nationalityVN', label: 'Quốc tịch Việt Nam', desc: 'Chứng minh quốc tịch mà không gửi giá trị.' },
  { key: 'residencyVN', label: 'Cư trú tại Việt Nam', desc: 'Chứng minh nơi cư trú mà không gửi địa chỉ.' },
  { key: 'credValid', label: 'Chữ ký Issuer hợp lệ', desc: 'Kiểm tra chữ ký và schema của credential.' },
  { key: 'unexpired', label: 'Thẻ còn hạn', desc: 'Ngày hết hạn đã ký không sớm hơn hôm nay.' },
  { key: 'notRevoked', label: 'Thẻ chưa bị thu hồi', desc: 'Đối chiếu với danh sách thu hồi của Issuer.' },
]

export function conditionLabel(key: string, minimumAge?: number): string {
  if (key === 'age') return `Từ ${minimumAge ?? 18} tuổi trở lên`
  return CONDS.find((condition) => condition.key === key)?.label ?? key
}

export interface Template {
  name: string
  desc: string
  purpose: string
  reveal: Record<string, boolean>
  ageOn: boolean
  age: number
  conds: Record<string, boolean>
  format?: ProofFormat
  proves: string
  reveals: string
}

export const TEMPLATES: Template[] = [
  {
    name: 'Kiểm tra đủ tuổi',
    desc: 'Người dùng chứng minh đủ 18 tuổi. Không trường nào được gửi.',
    purpose: 'Dịch vụ chỉ dành cho người từ 18 tuổi.',
    reveal: {},
    ageOn: true,
    age: 18,
    conds: { credValid: true },
    proves: 'Từ 18 tuổi',
    reveals: 'Không gửi trường nào',
  },
  {
    name: 'Xác minh danh tính',
    desc: 'Nhận họ tên và kiểm tra chữ ký của Issuer.',
    purpose: 'Cần để mở tài khoản.',
    reveal: { name: true },
    ageOn: false,
    age: 18,
    conds: { credValid: true },
    proves: 'Chữ ký hợp lệ',
    reveals: 'Họ và tên',
  },
  {
    name: 'Kiểm tra hiệu lực thẻ',
    desc: 'Thẻ còn hạn và chưa bị thu hồi, không gửi dữ liệu.',
    purpose: 'Xác nhận thẻ còn dùng được.',
    reveal: {},
    ageOn: false,
    age: 18,
    conds: { credValid: true, unexpired: true, notRevoked: true },
    proves: 'Còn hạn, chưa thu hồi',
    reveals: 'Không gửi trường nào',
  },
  {
    name: 'Họ tên qua W3C VC',
    desc: 'Kiểm tra VC 2.0 có chữ ký và presentation gắn challenge của Holder.',
    purpose: 'Xác nhận họ tên của người giữ thẻ.',
    reveal: { name: true },
    ageOn: false,
    age: 18,
    conds: { credValid: true },
    format: 'w3c-vc',
    proves: 'Data Integrity',
    reveals: 'Họ tên, DID Holder',
  },
]

export type LogResult = 'Verified' | 'Declined' | 'Pending' | 'Expired' | 'Rejected'

export const RESULT_LABEL: Record<LogResult, string> = {
  Verified: 'Đã xác minh',
  Declined: 'Bị từ chối',
  Pending: 'Đang chờ',
  Expired: 'Hết hạn',
  Rejected: 'Không hợp lệ',
}

export const RESULT_CLASS: Record<LogResult, string> = {
  Verified: 'text-green',
  Declined: 'text-amber',
  Pending: 'text-blue',
  Expired: 'text-ink-4',
  Rejected: 'text-seal',
}

export interface LogEntry {
  id: string
  date: string
  purpose: string
  result: LogResult
  disclosed: string
  request: string
  revealed: string
  proven: string
  withheld: string
}

export interface VerifierState {
  authed: boolean
  orgName: string
  orgEmail: string
  orgUser: string
  loginBusy: boolean
  loginError: string | null
  schema: ActiveSchemaResponse
  schemaError: string | null
  view: View
  wizard: number
  format: ProofFormat
  name: string
  desc: string
  purpose: string
  reveal: Record<string, boolean>
  ageOn: boolean
  age: number
  conds: Record<string, boolean>
  expiry: number
  detail: LogEntry | null
  log: LogEntry[]
  requestPending: boolean
  result: VerifyResponse | null
  sessionId: string
}

export const EXPIRY_START_SECONDS = 300

export const EMPTY_SCHEMA: ActiveSchemaResponse = {
  attributes: [],
  source: 'local',
  name: 'nationalIdentity',
  version: '1.0',
  schema_id: null,
  issuer: null,
}

export function createInitialVerifierState(): VerifierState {
  return {
    authed: false,
    orgName: '',
    orgEmail: '',
    orgUser: '',
    loginBusy: false,
    loginError: null,
    schema: EMPTY_SCHEMA,
    schemaError: null,
    view: 'dashboard',
    wizard: 1,
    format: 'anoncreds',
    name: 'Xác minh danh tính',
    desc: 'Kiểm tra credential căn cước có chữ ký.',
    purpose: 'Cần để sử dụng dịch vụ.',
    reveal: { name: true },
    ageOn: false,
    age: 18,
    conds: { credValid: true },
    expiry: EXPIRY_START_SECONDS,
    detail: null,
    log: [],
    requestPending: false,
    result: null,
    sessionId: crypto.randomUUID(),
  }
}
