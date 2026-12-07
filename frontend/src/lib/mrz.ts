export interface MrzSource {
  name: string
  cccd?: string
  dob?: string
  sex?: string
  expiry?: string
}

export function ascii(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
}

function yymmdd(date?: string): string {
  const match = date?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  return match ? `${match[3].slice(2)}${match[2]}${match[1]}` : '<<<<<<'
}

function pad(line: string): string {
  return line.padEnd(30, '<').slice(0, 30)
}

export function mrzLines(identity: MrzSource): string[] {
  const id = (identity.cccd ?? '').replace(/\D/g, '')
  const sex = ascii(identity.sex ?? '').startsWith('NU') ? 'F' : identity.sex ? 'M' : '<'
  const [surname = '', ...given] = ascii(identity.name).split(/\s+/)
  return [
    pad(`IDVNM${id.slice(-9).padEnd(9, '<')}<${id}`),
    pad(`${yymmdd(identity.dob)}<${sex}${yymmdd(identity.expiry)}VNM`),
    pad(`${surname}<<${given.join('<')}`),
  ]
}
