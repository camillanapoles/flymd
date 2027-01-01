#!/usr/bin/env node
/**
 * GSD · Hook de pré-submissão de PR.
 *
 * Fecha o ciclo ANTES de existir PR — e é o que alimenta o hook de abertura de sessão:
 *
 *     trabalho → `npm run gsd:pr` → handoff + digest + gates → push → PR → hook `memory` da próxima sessão
 *
 * Modos:
 *   (padrão)      regenera handoff/digest, commita só artefatos de governança, roda os gates
 *   --pre-push    modo do git hook: NÃO escreve nada; barra o push se o handoff está desatualizado
 *   --check       roda os gates sem escrever e sem commitar
 *   --json        saída para máquina
 *
 * Exit: 0 pronto para submeter · 1 bloqueado (com o comando que resolve)
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { branch, checkFreshness, git } from './handoff-state.mjs'

const argv = process.argv.slice(2)
const PRE_PUSH = argv.includes('--pre-push')
const CHECK_ONLY = argv.includes('--check') || PRE_PUSH
const JSON_OUT = argv.includes('--json')

const passos = []
const add = (id, ok, msg, fix = null) => passos.push({ id, ok, msg, fix })

const sh = (cmd, args = [], opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts })
  return { ok: r.status === 0, status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

// ───────────────────────────────────────────── 1. pré-condições de git
const br = branch()
add('branch', Boolean(br) && br !== 'main', br ? `branch ${br}` : 'branch indeterminada', 'git switch -c <branch>')
if (br === 'main') passos[passos.length - 1].fix = 'trabalhe em branch própria (a sessão já usa arena/…)'

const sujo = git(['status', '--porcelain']).split('\n').filter(Boolean)
const GOV = /^..\s+(\.planning\/|\.github\/gsd\/|docs\/gsd\/|scripts\/gsd\/|tests\/)/
const CODIGO = /^..\s+(src\/|src-tauri\/|package\.json|vite\.config|\.github\/workflows\/)/
const sujoCodigo = sujo.filter((l) => CODIGO.test(l))
const sujoGov = sujo.filter((l) => GOV.test(l) && !CODIGO.test(l))
const sujoOutro = sujo.filter((l) => !CODIGO.test(l) && !GOV.test(l))
if (sujoCodigo.length && CHECK_ONLY) {
  add('worktree', false, `${sujoCodigo.length} arquivo(s) de código não commitado(s) — o push não os levaria`, 'git add -A && git commit (ou git stash)')
} else if (sujoCodigo.length) {
  add('worktree', false, `${sujoCodigo.length} arquivo(s) de código não commitado(s)`, 'git add -A && git commit')
} else if (sujoGov.length || sujoOutro.length) {
  const n = sujoGov.length + sujoOutro.length
  add('worktree', true, `${n} arquivo(s) de governança não commitado(s)${CHECK_ONLY ? ' — rode: npm run gsd:pr' : ' (serão commitados aqui)'}`)
} else {
  add('worktree', true, 'worktree limpo')
}

try {
  git(['fetch', '--no-tags', 'origin'])
} catch {}
// referência de comparação: upstream configurado > origin/<branch> > origin/main
const upstream = (() => {
  try {
    return git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
  } catch {
    return null
  }
})()
const temRef = (ref) => {
  try {
    git(['rev-parse', '--verify', '--quiet', ref])
    return true
  } catch {
    return false
  }
}
const base = upstream ?? (br && temRef(`origin/${br}`) ? `origin/${br}` : 'origin/main')
let ahead = 0
if (temRef(base)) {
  try {
    ahead = Number(git(['rev-list', '--count', `${base}..HEAD`]))
  } catch {
    ahead = 0
  }
} else {
  ahead = Number(git(['rev-list', '--count', 'HEAD']))
}
add('commits', CHECK_ONLY ? true : ahead > 0, ahead > 0 ? `${ahead} commit(s) à frente do remoto` : 'nada para submeter ainda', 'git add -A && git commit')

// ───────────────────────────────────────────── 2. handoff: gerar (ou cobrar)
if (!CHECK_ONLY) {
  const digest = sh('node', ['scripts/gsd/cycle-digest.mjs', '--write'])
  add('handoff-gerado', digest.ok, digest.ok ? 'handoff e digest regenerados' : `falha ao gerar handoff: ${digest.out.slice(-200)}`)
  sh('node', ['scripts/ci/blocks.mjs', '--lock'])
}
const fresh = checkFreshness()
add('handoff-fresco', fresh.ok, fresh.reason, 'npm run gsd:pr')

// ───────────────────────────────────────────── 3. gates (o que o PR vai encarar)
const gates = [
  { id: 'verify', args: ['scripts/gsd/verify.mjs', '--no-color'] },
  { id: 'decisions', args: ['scripts/gsd/decision.mjs', 'check'] },
  { id: 'repro', args: ['scripts/gsd/repro-check.mjs'], aceita2: true },
]
for (const g of gates) {
  const r = sh('node', g.args)
  const ok = r.ok || (g.aceita2 && r.status === 2)
  add(g.id, ok, ok ? `${g.id} ok` : `${g.id} falhou: ${r.out.split('\n').filter((l) => /falha|erro|❌/i.test(l)).slice(0, 3).join(' · ') || r.out.slice(-160)}`)
}

// ───────────────────────────────────────────── 4. commit dos artefatos de governança
let commitado = null
if (!CHECK_ONLY) {
  const alterados = git(['status', '--porcelain'])
    .split('\n')
    .filter(Boolean)
    .filter((l) => /^..\s+(\.planning\/|\.github\/gsd\/)/.test(l))
  if (alterados.length) {
    git(['add', '--', '.planning', '.github/gsd'])
    const c = sh('git', ['-c', 'user.name=arena-agent', '-c', 'user.email=agent@arena.ai', 'commit', '-q', '-m', 'chore(gsd): fechamento de ciclo (handoff + digest + lock)'])
    commitado = c.ok ? git(['rev-parse', '--short', 'HEAD']) : null
    add('commit-governanca', c.ok, c.ok ? `artefatos commitados em ${commitado}` : `commit falhou: ${c.out.slice(-160)}`)
    // o snapshot foi gerado antes do commit de governança: recongela sobre o novo HEAD e dobra no
    // mesmo commit (amend), para o handoff não nascer já inválido
    if (c.ok) {
      sh('node', ['scripts/gsd/cycle-digest.mjs', '--write'])
      git(['add', '--', '.planning/handoff/HANDOFF.md'])
      sh('git', ['-c', 'user.name=arena-agent', '-c', 'user.email=agent@arena.ai', 'commit', '-q', '--amend', '--no-edit'])
      commitado = git(['rev-parse', '--short', 'HEAD'])
      const recheck = checkFreshness()
      add('handoff-fresco', recheck.ok, recheck.reason, 'npm run gsd:pr')
    }
  }
}

// ───────────────────────────────────────────── saída
const bloqueios = passos.filter((p) => !p.ok)

if (JSON_OUT) {
  console.log(JSON.stringify({ mode: PRE_PUSH ? 'pre-push' : CHECK_ONLY ? 'check' : 'write', branch: br, commit: commitado, steps: passos, blocked: bloqueios.length }, null, 2))
  process.exit(bloqueios.length ? 1 : 0)
}

if (!PRE_PUSH) {
  console.log('')
  console.log(`  GSD · pré-submissão de PR — branch ${br ?? 'n/d'}`)
  console.log('')
  for (const p of passos) console.log(`  ${p.ok ? '✅' : '❌'} ${p.id.padEnd(16)} ${p.msg}`)
  console.log('')
  if (bloqueios.length) {
    console.log(`  ${bloqueios.length} bloqueio(s):`)
    for (const b of bloqueios) if (b.fix) console.log(`    → ${b.fix}`)
    console.log('')
  } else {
    console.log('  pronto para submeter:')
    console.log(`    git push origin ${br}`)
    console.log(`    gh pr create --base main --head ${br} --title "…" --body-file /tmp/pr.md`)
    console.log('    (label gsd:automerge no PR para o merge automático)')
    console.log('')
  }
} else if (bloqueios.length) {
  console.log(`[gsd] push barrado — ${bloqueios.map((b) => b.id).join(', ')} · rode: npm run gsd:pr`)
  for (const b of bloqueios) console.log(`      ${b.msg}`)
}

process.exit(bloqueios.length ? 1 : 0)
