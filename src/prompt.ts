import {createInterface} from 'node:readline/promises'

export async function prompt(question: string): Promise<string> {
  const readline = createInterface({input: process.stdin, output: process.stdout})
  const answer = await readline.question(`${question}: `)
  readline.close()
  return answer.trim()
}
