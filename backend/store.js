import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dataDir = resolve(process.env.DATA_DIR || 'data')
const stateFile = join(dataDir, 'state.json')
const tempFile = join(dataDir, 'state.tmp')

const initialState = {
  version: 1,
  issuer: null,
  publication: { log: [] },
  wallets: {},
  issuance: {},
  presentations: {},
  issued: {},
}

mkdirSync(dataDir, { recursive: true, mode: 0o700 })
let data = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : structuredClone(initialState)
if (data.version !== initialState.version) throw new Error('Unsupported Hust Identify state version')
// Bản ghi công bố của phiên bản Sepolia cũ dùng `transactions`; registry mới ghi nhật ký `log`.
data.publication = { log: [], ...data.publication }
delete data.publication.transactions
rmSync(tempFile, { force: true })

export const store = {
  get data() { return data },
  update(mutate) {
    const draft = structuredClone(data)
    const result = mutate(draft)
    const fd = openSync(tempFile, 'wx', 0o600)
    try {
      writeFileSync(fd, JSON.stringify(draft))
      fsyncSync(fd)
    } catch (error) {
      rmSync(tempFile, { force: true })
      throw error
    } finally {
      closeSync(fd)
    }
    try {
      renameSync(tempFile, stateFile)
    } catch (error) {
      rmSync(tempFile, { force: true })
      throw error
    }
    data = draft
    return result
  },
}
