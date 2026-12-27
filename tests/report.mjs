import { mkdir, writeFile } from 'node:fs/promises'

export async function writeReport(name, data) {
  await mkdir('test-results', { recursive: true })
  await writeFile('test-results/' + name, JSON.stringify(data, null, 2) + '\n')
}
