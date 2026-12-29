#!/usr/bin/env node
/**
 * GSD · comentário fixo (sticky) no PR.
 *
 * Atualiza sempre o MESMO comentário (marcador `<!-- gsd-automation -->`) em vez de criar um novo
 * a cada execução — o PR não vira uma pilha de comentários de bot.
 *
 * Uso: node scripts/ci/comment.mjs --file .gsd/comment.md [--pr 123]
 * Env: GITHUB_REPOSITORY, GH_TOKEN (fornecido pelo runner).
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'

const MARKER = '<!-- gsd-automation -->'
const argv = process.argv.slice(2)
const argOf = (flag, def = null) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def
}

const file = argOf('--file', '.gsd/comment.md')
const pr = argOf('--pr', process.env.GSD_PR_NUMBER || null)
const repo = process.env.GITHUB_REPOSITORY

if (!repo) {
  console.error('[comment] GITHUB_REPOSITORY ausente')
  process.exit(1)
}
if (!pr) {
  console.log('[comment] sem número de PR — nada a fazer (execução manual)')
  process.exit(0)
}
if (!existsSync(file)) {
  console.error(`[comment] arquivo não encontrado: ${file}`)
  process.exit(1)
}

let body = readFileSync(file, 'utf8')
if (!body.includes(MARKER)) body = `${MARKER}\n${body}`

const gh = (args, allowFail = false) => {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (err) {
    if (allowFail) return null
    console.error(`[comment] gh ${args.join(' ')}: ${(err.stderr || err.message || '').toString().trim()}`)
    process.exit(1)
  }
}

const listRaw = gh(['api', `repos/${repo}/issues/${pr}/comments`, '--paginate'], true)
const comments = listRaw ? JSON.parse(listRaw) : []
const mine = comments.find((c) => (c.body ?? '').includes(MARKER))

if (mine) {
  gh(['api', '-X', 'PATCH', `repos/${repo}/issues/comments/${mine.id}`, '-f', `body=${body}`])
  console.log(`[comment] #${pr}: comentário atualizado (id ${mine.id})`)
} else {
  gh(['api', '-X', 'POST', `repos/${repo}/issues/${pr}/comments`, '-f', `body=${body}`])
  console.log(`[comment] #${pr}: comentário criado`)
}
