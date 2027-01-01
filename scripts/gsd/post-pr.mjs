#!/usr/bin/env node
/**
 * GSD · Hook pós-retorno de PR (o ciclo não termina no merge — termina na abertura seguinte).
 *
 *     merge do PR → `npm run gsd:post-pr` → sincroniza main → refaz o handoff → roda a abertura
 *
 * Por que existe: ao mesclar, `origin/main` avança e o handoff nasce obsoleto. Sem este hook, a
 * próxima sessão abriria cobrando (`hook memory`) uma memória que ninguém regenerou — e o primeiro
 * ato da sessão seria trabalho braçal em vez de trabalho útil.
 *
 * Modos:
 *   (padrão)        fetch + merge de `origin/main` + push + handoff + abertura (`session-start`)
 *   --after-merge   modo do git hook `post-merge`: só realinha o handoff e reporta a abertura (1 linha)
 *   --no-push       não empurra a sincronização
 *   --json / --quiet
 *
 * Exit: 0 ciclo fechado · 1 algo bloqueou (mensagem com o comando que resolve)
 */
import { spawnSync } from 'node:child_process'
import { branch, checkFreshness, git } from './handoff-state.mjs'

const argv = process.argv.slice(2)
const AFTER_MERGE = argv.includes('--after-merge')
const NO_PUSH = argv.includes('--no-push') || AFTER_MERGE
const QUIET = argv.includes('--quiet') || AFTER_MERGE
const JSON_OUT = argv.includes('--json')

const passos = []
const add = (id, ok, msg, fix = null) => passos.push({ id, ok, msg, fix })
const sh = (cmd, args = []) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  return { ok: r.status === 0, status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

const br = branch()
add('branch', Boolean(br) && br !== 'main', br ? `branch ${br}` : 'branch indeterminada', 'git switch <branch>')

// ───────────────────────────────────────────── 1. sincronizar com o main mesclado
if (!AFTER_MERGE) {
  sh('git', ['fetch', '--no-tags', 'origin'])
  const antes = (() => {
    try {
      return git(['rev-parse', '--short', 'HEAD'])
    } catch {
      return null
    }
  })()
  const m = sh('git', ['merge', '--no-edit', 'origin/main'])
  const depois = (() => {
    try {
      return git(['rev-parse', '--short', 'HEAD'])
    } catch {
      return null
    }
  })()
  if (m.ok) {
    add('sync-main', true, antes === depois ? `já estava em origin/main (${depois})` : `origin/main integrado (${antes} → ${depois})`)
  } else {
    add('sync-main', false, `merge de origin/main conflitou: ${m.out.split('\n').filter((l) => /CONFLICT/.test(l)).slice(0, 3).join(' · ') || 'veja git status'}`, 'resolva os conflitos e rode npm run gsd:post-pr de novo')
  }
} else {
  add('sync-main', true, 'modo pós-merge: sem fetch/merge')
}

// ───────────────────────────────────────────── 2. refazer o handoff (o merge invalidou o snapshot)
const digest = sh('node', ['scripts/gsd/cycle-digest.mjs', '--write'])
add('handoff', digest.ok, digest.ok ? 'handoff regenerado a partir do código mesclado' : `falha: ${digest.out.slice(-160)}`)
sh('node', ['scripts/ci/blocks.mjs', '--lock'])

const gov = git(['status', '--porcelain'])
  .split('\n')
  .filter(Boolean)
  .filter((l) => /^..\s+(\.planning\/|\.github\/gsd\/)/.test(l))
if (gov.length) {
  git(['add', '--', '.planning', '.github/gsd'])
  const c = sh('git', ['-c', 'user.name=arena-agent', '-c', 'user.email=agent@arena.ai', 'commit', '-q', '-m', 'chore(gsd): ciclo pós-merge (handoff + digest + lock)'])
  add('commit-governanca', c.ok, c.ok ? `${gov.length} artefato(s) de governança commitado(s)` : `commit falhou: ${c.out.slice(-160)}`)
} else {
  add('commit-governanca', true, 'governança já estava em dia')
}

const fresh = checkFreshness()
add('handoff-fresco', fresh.ok, fresh.reason, 'npm run gsd:post-pr')

// ───────────────────────────────────────────── 3. publicar a sincronização
if (!NO_PUSH) {
  let pendentes = 0
  try {
    pendentes = Number(git(['rev-list', '--count', `origin/${br}..HEAD`]))
  } catch {
    pendentes = 0
  }
  if (pendentes > 0) {
    const p = sh('git', ['push', '-q', 'origin', 'HEAD'])
    add('push', p.ok, p.ok ? `${pendentes} commit(s) empurrado(s)` : `push falhou: ${p.out.slice(-160)}`, 'git push origin HEAD')
  } else {
    add('push', true, 'nada a empurrar')
  }
} else {
  add('push', true, 'pulado (--no-push)')
}

// ───────────────────────────────────────────── 4. abertura de sessão sobre o estado novo
const abrir = sh('node', ['scripts/gsd/session-start.mjs', ...(QUIET ? ['--quiet'] : [])])
add('session-start', abrir.ok, abrir.ok ? 'abertura de sessão executada sobre o estado pós-merge' : 'abertura acusou falha bloqueante')
const abertura = abrir.out.split('\n').filter(Boolean)

const bloqueios = passos.filter((p) => !p.ok)

if (JSON_OUT) {
  console.log(JSON.stringify({ mode: AFTER_MERGE ? 'after-merge' : 'post-pr', branch: br, steps: passos, opening: abertura, blocked: bloqueios.length }, null, 2))
  process.exit(bloqueios.length ? 1 : 0)
}

if (QUIET) {
  const falhas = bloqueios.map((b) => b.id)
  console.log(
    falhas.length
      ? `[gsd] pós-merge: ${falhas.length} pendência(s) — ${falhas.join(', ')} · rode \`npm run gsd:post-pr\``
      : '[gsd] pós-merge: handoff realinhado · abertura verde',
  )
  for (const l of abertura) if (l.startsWith('[gsd]')) console.log(l)
  process.exit(bloqueios.length ? 1 : 0)
}

console.log('')
console.log(`  GSD · pós-retorno de PR — branch ${br ?? 'n/d'}`)
console.log('')
for (const p of passos) console.log(`  ${p.ok ? '✅' : '❌'} ${p.id.padEnd(17)} ${p.msg}`)
console.log('')
console.log('  abertura de sessão sobre o estado pós-merge:')
for (const l of abertura) console.log(`    ${l}`)
if (bloqueios.length) {
  console.log('')
  for (const b of bloqueios) if (b.fix) console.log(`  → ${b.fix}`)
}
console.log('')
process.exit(bloqueios.length ? 1 : 0)
