import { readFile, readdir } from 'node:fs/promises'

const directory = new URL('../doc%20%2B%20rag/', import.meta.url)
const words = (value) => value.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('đ', 'd').match(/[a-z0-9]+/g) ?? []
const query = [...new Set(words(process.argv.slice(2).join(' ')))].filter((word) => word.length > 1)
if (!query.length) {
  console.error('Usage: npm run docs:search -- <query>')
  process.exit(1)
}

const names = (await readdir(directory)).filter((name) => name.endsWith('.rag.jsonl')).sort()
const corpora = await Promise.all(names.map(async (name) => {
  const lines = (await readFile(new URL(name, directory), 'utf8')).trim().split('\n')
  return lines.map((line) => JSON.parse(line))
}))
const rows = corpora.flat()
const parsed = rows.map((row) => ({
  row,
  title: new Set(words([row.title, ...row.section].join(' '))),
  text: new Set(words(row.text)),
}))
const weights = new Map(query.map((word) => [
  word, 1 + Math.log((parsed.length + 1) / (1 + parsed.filter(({ title, text }) => title.has(word) || text.has(word)).length)),
]))
const matches = parsed.map(({ row, title, text }) => ({
  row,
  score: query.reduce((sum, word) => sum + weights.get(word) * (3 * Number(title.has(word)) + Number(text.has(word))), 0),
})).filter(({ score }) => score > 0).sort((left, right) => right.score - left.score || left.row.id.localeCompare(right.row.id))

if (!matches.length) {
  console.log('Không tìm thấy đoạn phù hợp trong corpus cục bộ.')
}
for (const { row } of matches.slice(0, 5)) {
  console.log([row.section.at(-1), row.source, row.text.replace(/\s+/g, ' ').slice(0, 360)].join('\n') + '\n')
}
