#!/usr/bin/env node
/**
 * GSD · Estado do handoff (fonte única para "o handoff descreve o código atual?").
 *
 * O `cycle-digest --write` grava no topo do `HANDOFF.md` uma linha de snapshot:
 *
 *     Snapshot: HEAD `abc1234` · branch `x` · gerado em 2027-01-01T…Z
 *
 * "Fresco" não é idade do arquivo: é **o código não ter mudado desde a geração**. Assim, commitar o
 * próprio handoff (que muda `.planning/`) não invalida o snapshot, mas qualquer commit em `src/`,
 * `src-tauri/`, `package.json` ou workflows invalida — e aí a abertura de sessão manda regenerar.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'

export const HANDOFF = '.planning/handoff/HANDOFF.md'

/** Caminhos cujo commit invalida o handoff (código de produto, não governança). */
export const CODE_PATHS = ['src/', 'src-tauri/', 'package.json', 'package-lock.json', 'vite.config', '.github/workflows/']

export function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

export function head() {
  try {
    return git(['rev-parse', '--short', 'HEAD'])
  } catch {
    return null
  }
}

export function branch() {
  try {
    return git(['rev-parse', '--abbrev-ref', 'HEAD'])
  } catch {
    return null
  }
}

/** Snapshot declarado no handoff, se houver. */
export function readSnapshot() {
  if (!existsSync(HANDOFF)) return { exists: false, head: null, branch: null, days: null }
  const txt = readFileSync(HANDOFF, 'utf8')
  const m = txt.match(/Snapshot:\s*HEAD\s*`?([0-9a-f]{7,40})`?[^\n]*?branch\s*`?([^`\s·]+)`?/)
  const days = Math.floor((Date.now() - statSync(HANDOFF).mtimeMs) / 86400000)
  return { exists: true, head: m?.[1] ?? null, branch: m?.[2] ?? null, days, text: txt }
}

/**
 * O handoff descreve o código atual?
 * @returns {{ok: boolean, reason: string, head: string|null, handoffHead: string|null, drifted: string[]}}
 */
export function checkFreshness() {
  const snap = readSnapshot()
  const now = head()
  if (!snap.exists) {
    return { ok: false, reason: 'HANDOFF.md ausente — rode: npm run gsd:pr', head: now, handoffHead: null, drifted: [] }
  }
  if (!snap.head) {
    return { ok: false, reason: 'handoff sem linha de snapshot — rode: npm run gsd:pr (regenera)', head: now, handoffHead: null, drifted: [] }
  }
  let drifted = []
  try {
    drifted = git(['diff', '--name-only', `${snap.head}..HEAD`])
      .split('\n')
      .filter(Boolean)
      .filter((f) => CODE_PATHS.some((p) => f.startsWith(p)))
  } catch {
    return { ok: false, reason: `não consegui comparar ${snap.head}..HEAD (histórico raso?) — rode: npm run gsd:pr`, head: now, handoffHead: snap.head, drifted: [] }
  }
  if (drifted.length) {
    return {
      ok: false,
      reason: `código mudou depois do handoff (${drifted.length} arquivo(s)) — rode: npm run gsd:pr`,
      head: now,
      handoffHead: snap.head,
      drifted,
    }
  }
  return { ok: true, reason: `handoff descreve o código atual (HEAD ${snap.head})`, head: now, handoffHead: snap.head, drifted: [] }
}
