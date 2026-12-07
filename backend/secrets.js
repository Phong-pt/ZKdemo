import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dataDir = resolve(process.env.DATA_DIR || 'data')

/**
 * Bí mật cấp ứng dụng khi người vận hành không đặt biến môi trường: sinh một lần, lưu 0600 trong
 * DATA_DIR để sống qua restart. Giá trị không được in ra log.
 */
export function persistedSecret(name, generate) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 })
  const file = join(dataDir, name)
  if (existsSync(file)) return readFileSync(file, 'utf8').trim()
  const value = generate()
  writeFileSync(file, `${value}\n`, { mode: 0o600, flag: 'wx' })
  return value
}

export const secretPath = (name) => join(dataDir, name)
