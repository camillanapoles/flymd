#!/usr/bin/env node
/**
 * Ratchet de typecheck: trava o número de erros de `tsc` no valor medido, em vez de fingir zero.
 *
 * Uso:
 *   node scripts/ci/typecheck-guard.mjs            # falha se o nº de erros AUMENTAR em relação ao baseline
 *   node scripts/ci/typecheck-guard.mjs --update   # regrava o baseline (use após reduzir de propósito)
 *   node scripts/ci/typecheck-guard.mjs --json     # saída legível por máquina
 *
 * Por que existe: o repositório tem erros de tipo pré-existentes (ver `.planning/reports/BASELINE.md`).
 * Sem baseline, "typecheck bloqueante" seria desligado na prática; com ratchet, nenhuma regressão passa
 * e a dívida só pode descer. Sem dependências externas além do próprio `typescript` do projeto.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const args = new Set(process.argv.slice(2))
const UPDATE = args.has('--update')
const JSON_OUT = args.has('--json')
const BASELINE_PATH = '.github/gsd/typecheck-baseline.json'

const runTsc = () => {
  const candidates = [
    ['node_modules/.bin/tsc', ['--noEmit']],
    ['npx', ['--no-install', 'tsc', '--noEmit']],
  ]
  for (const [cmd, cmdArgs] of candidates) {
    try {
      const out = execFileSync(cmd, cmdArgs, {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      return out
    } catch (err) {
      // tsc sai com código != 0 quando há erros: a saída é o que importa
      if (err.stdout) return err.stdout
      if (cmd === 'node_modules/.bin/tsc') continue
      throw err
    }
  }
  throw new Error('não encontrei o compilador: rode a instalação de dependências primeiro')
}

const parseErrors = (text) =>
  text
    .split('\n')
    .map((line) => {
      const m = line.match(/^(?<file>[^(]+)\((?<line>\d+),(?<col>\d+)\): error (?<code>TS\d+): (?<msg>.*)$/)
      return m ? { file: m.groups.file, line: Number(m.groups.line), code: m.groups.code, msg: m.groups.msg } : null
    })
    .filter(Boolean)

const tscVersion = (() => {
  try {
    return execFileSync('node_modules/.bin/tsc', ['--version'], { encoding: 'utf8' }).trim()
  } catch {
    return 'desconhecida'
  }
})()

const errors = parseErrors(runTsc())
const byCode = {}
const byFile = {}
for (const e of errors) {
  byCode[e.code] = (byCode[e.code] ?? 0) + 1
  byFile[e.file] = (byFile[e.file] ?? 0) + 1
}

const snapshot = {
  _doc: 'Baseline de erros de `tsc --noEmit`. Regravado com `node scripts/ci/typecheck-guard.mjs --update`. A dívida só pode descer.',
  measured_at: new Date().toISOString().slice(0, 10),
  tsc: tscVersion,
  total: errors.length,
  by_code: Object.fromEntries(Object.entries(byCode).sort((a, b) => b[1] - a[1])),
  by_file: Object.fromEntries(Object.entries(byFile).sort((a, b) => b[1] - a[1])),
}

if (UPDATE) {
  writeFileSync(BASELINE_PATH, `${JSON.stringify(snapshot, null, 2)}\n`)
  console.log(`[typecheck] baseline gravado: ${errors.length} erros em ${Object.keys(byFile).length} arquivos → ${BASELINE_PATH}`)
  process.exit(0)
}

const baseline = existsSync(BASELINE_PATH) ? JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) : null

if (JSON_OUT) {
  console.log(JSON.stringify({ baseline: baseline?.total ?? null, atual: errors.length, by_code: byCode }, null, 2))
}

if (!baseline) {
  console.log(`[typecheck] sem baseline em ${BASELINE_PATH} — ${errors.length} erros (não bloqueante)`)
  console.log('[typecheck] grave um: node scripts/ci/typecheck-guard.mjs --update')
  process.exit(0)
}

const delta = errors.length - baseline.total

if (delta > 0) {
  console.error(`[typecheck] REGRESSÃO: ${errors.length} erros (baseline ${baseline.total}, +${delta})`)
  // mostra os erros que passaram do limite por arquivo, para achar a origem rápido
  const novos = Object.entries(byFile)
    .map(([file, n]) => ({ file, n, antes: baseline.by_file?.[file] ?? 0 }))
    .filter((f) => f.n > f.antes)
    .sort((a, b) => b.n - b.antes - (a.n - a.antes))
    .slice(0, 10)
  if (novos.length) {
    console.error('[typecheck] arquivos que pioraram:')
    for (const f of novos) console.error(`  ${f.file}: ${f.antes} → ${f.n}`)
  }
  console.error('[typecheck] conserte os erros novos; o baseline não deve subir.')
  process.exit(1)
}

if (delta < 0) {
  console.log(`[typecheck] ${errors.length} erros (baseline ${baseline.total}) — dívida reduzida em ${-delta}.`)
  console.log('[typecheck] regrave o baseline: node scripts/ci/typecheck-guard.mjs --update')
  process.exit(0)
}

console.log(`[typecheck] ${errors.length} erros = baseline (${baseline.measured_at}). Sem regressão.`)
