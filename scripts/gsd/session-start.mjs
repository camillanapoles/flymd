#!/usr/bin/env node
/**
 * GSD · Hook de início de sessão (runner declarativo).
 *
 * `npm run gsd:env` executa TODOS os checks de abertura, na ordem, e diz o que fazer com o resultado:
 * instalação do ambiente, governança, julgamentos, handoff do ciclo, saúde do repo e divergência das
 * trilhas. A lista vem de `.github/gsd/environment.json` → `session_start.hooks`, então adicionar um
 * hook novo é editar JSON — não editar código.
 *
 * Uso:
 *   node scripts/gsd/session-start.mjs            # relatório completo
 *   node scripts/gsd/session-start.mjs --quiet     # só o essencial (usado pelo hook do runtime)
 *   node scripts/gsd/session-start.mjs --json      # máquina
 *   node scripts/gsd/session-start.mjs --only env,decisions
 *
 * Bloqueante = exit 1 se o hook falhar. Não bloqueante = aviso, com o que fazer.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { checkFreshness } from './handoff-state.mjs'

const argv = new Set(process.argv.slice(2))
const QUIET = argv.has('--quiet')
const JSON_OUT = argv.has('--json')
const onlyArg = [...process.argv.slice(2)].find((a) => a.startsWith('--only='))?.split('=')[1]
const ONLY = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim())) : null

const REG = '.github/gsd/environment.json'
const registry = existsSync(REG) ? JSON.parse(readFileSync(REG, 'utf8')) : {}
const today = new Date().toISOString().slice(0, 10)

const DEFAULTS = [
  { id: 'env', cmd: 'node scripts/gsd/bootstrap-env.mjs --check', blocking: true, why: 'ambiente e skills instalados' },
  { id: 'governance', cmd: 'node scripts/gsd/verify.mjs --no-color', blocking: true, why: 'artefatos e gates do GSD' },
  { id: 'decisions', cmd: 'node scripts/gsd/decision.mjs check', blocking: false, why: 'julgamentos abertos ou revisão vencida' },
  { id: 'handoff', builtin: 'handoff', blocking: false, why: 'handoff do ciclo existir e estar fresco' },
  { id: 'divergence', cmd: 'node scripts/ci/divergence.mjs', blocking: false, why: 'distância entre main e a trilha Android' },
  { id: 'repo', builtin: 'repo', blocking: false, why: 'branch, limpeza do worktree e commits não enviados' },
]

const hooks = (registry.session_start?.hooks ?? DEFAULTS).filter((h) => !ONLY || ONLY.has(h.id))

const tail = (s, n = 6) =>
  String(s ?? '')
    .split('\n')
    .filter((l) => l.trim())
    .slice(-n)
    .join('\n')

const runBuiltin = (kind) => {
  if (kind === 'handoff') {
    const f = '.planning/handoff/HANDOFF.md'
    if (!existsSync(f)) return { ok: false, out: 'ausente — rode: node scripts/gsd/cycle-digest.mjs --write' }
    const days = Math.floor((Date.now() - statSync(f).mtimeMs) / 86400000)
    return { ok: days <= 7, out: `${days} dia(s) desde o último handoff${days > 7 ? ' — atualize antes de agir' : ''}` }
  }
  if (kind === 'memory') {
    const problemas = []
    const linhas = []

    // 1. handoff: existe e descreve o código atual?
    const fresh = checkFreshness()
    linhas.push(`handoff: ${fresh.ok ? '✅' : '❌'} ${fresh.reason}`)
    if (!fresh.ok) problemas.push('handoff')
    if (fresh.drifted.length) linhas.push(`  código desde o snapshot: ${fresh.drifted.slice(0, 5).join(', ')}${fresh.drifted.length > 5 ? '…' : ''}`)

    // 2. relatório do APK: completo e com comando para cada afirmação
    const rel = '.planning/reports/ANDROID-APK.md'
    if (!existsSync(rel)) {
      problemas.push('relatório')
      linhas.push('relatório APK: ❌ ausente (.planning/reports/ANDROID-APK.md)')
    } else {
      try {
        execFileSync('node', ['scripts/gsd/repro-check.mjs'], { stdio: 'ignore' })
        linhas.push('relatório APK: ✅ todas as afirmações com comando de reprodução (R1…Rn)')
      } catch (e) {
        if (e.status === 2) linhas.push('relatório APK: ⚠️  sem marcação `repro: required`')
        else {
          problemas.push('reprodutibilidade')
          linhas.push('relatório APK: ❌ afirmação sem comando de reprodução — rode: node scripts/gsd/repro-check.mjs')
        }
      }
    }

    // 3. codebase: os 7 documentos do mapa
    const docs = ['ARCHITECTURE', 'CONCERNS', 'CONVENTIONS', 'INTEGRATIONS', 'STACK', 'STRUCTURE', 'TESTING']
    const faltando = docs.filter((d) => !existsSync(`.planning/codebase/${d}.md`))
    if (faltando.length) {
      problemas.push('codebase')
      linhas.push(`codebase: ❌ faltam ${faltando.join(', ')}`)
    } else {
      let p1 = 0
      try {
        p1 = (readFileSync('.planning/codebase/CONCERNS.md', 'utf8').match(/\*\*P1\*\*/g) ?? []).length
      } catch {}
      linhas.push(`codebase: ✅ 7/7 documentos · CONCERNS com ${p1} risco(s) P1`)
    }

    // 4. roadmap: fase atual
    try {
      const road = readFileSync('.planning/ROADMAP.md', 'utf8')
      const fases = road.match(/^###\s+Phase\s+([\d.]+):\s*(.+)$/gim) ?? []
      const atual = road.match(/^##\s+Progress[\s\S]{0,400}?Phase\s+([\d.]+)/im)?.[1] ?? null
      const nomes = fases.map((l) => l.replace(/^###\s+Phase\s+/i, '').trim())
      linhas.push(`roadmap: ✅ ${fases.length} fase(s)${atual ? ` · atual: ${atual}` : ''}${nomes.length ? ` · próximas: ${nomes.slice(0, 2).join(' | ')}` : ''}`)
    } catch {
      problemas.push('roadmap')
      linhas.push('roadmap: ❌ .planning/ROADMAP.md ausente')
    }

    // 5. todos pendentes
    const dirTodos = '.planning/todos/pending'
    if (existsSync(dirTodos)) {
      const pend = readdirSync(dirTodos).filter((f) => f.endsWith('.md'))
      linhas.push(`todos: ✅ ${pend.length} pendente(s)${pend.length ? ` · topo: ${pend.slice(0, 3).join(', ')}` : ''}`)
    } else {
      problemas.push('todos')
      linhas.push('todos: ❌ .planning/todos/pending ausente')
    }

    return { ok: problemas.length === 0, out: linhas.join('\n') }
  }
  if (kind === 'repo') {
    const git = (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'])
    const dirty = git(['status', '--porcelain']).split('\n').filter(Boolean).length
    let ahead = 0
    try {
      ahead = Number(git(['rev-list', '--count', '@{u}..HEAD']))
    } catch {
      ahead = 0
    }
    const ok = dirty === 0 && ahead === 0
    return { ok, out: `branch ${branch} · ${dirty} arquivo(s) não commitado(s) · ${ahead} commit(s) não enviado(s)` }
  }
  return { ok: true, out: '' }
}

const results = []
for (const hook of hooks) {
  const started = Date.now()
  if (hook.builtin) {
    const r = runBuiltin(hook.builtin)
    results.push({ ...hook, ok: r.ok, out: r.out, ms: Date.now() - started })
    continue
  }
  try {
    const out = execFileSync('sh', ['-c', hook.cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    results.push({ ...hook, ok: true, out: tail(out), ms: Date.now() - started })
  } catch (err) {
    const out = `${tail(err.stdout, 4)}${err.stderr ? `\n${tail(err.stderr, 4)}` : ''}`.trim()
    // exit 2 = hook indisponível neste ambiente (ex.: refs de outra trilha ausentes) — não é falha
    const skipped = err.status === 2
    results.push({ ...hook, ok: skipped, skipped, out, ms: Date.now() - started })
  }
}

const blockingFailures = results.filter((r) => !r.ok && r.blocking)
const warnings = results.filter((r) => !r.ok && !r.blocking)

if (JSON_OUT) {
  console.log(JSON.stringify({ date: today, hooks: results, blocking_failures: blockingFailures.length, warnings: warnings.length }, null, 2))
  process.exit(blockingFailures.length ? 1 : 0)
}

if (!QUIET) {
  console.log('')
  console.log(`  GSD · abertura de sessão — ${today}`)
  console.log('')
  for (const r of results) {
    const icon = r.skipped ? 'ℹ️ ' : r.ok ? '✅' : r.blocking ? '❌' : '⚠️ '
    console.log(`  ${icon} ${r.id.padEnd(11)} ${r.why ?? ''}${r.ok ? '' : ''}`)
    if (!r.ok || (!QUIET && (r.id === 'repo' || r.always_show))) {
      for (const line of String(r.out).split('\n')) console.log(`      ${line}`)
    }
  }
  console.log('')
  if (blockingFailures.length) console.log(`  ${blockingFailures.length} hook(s) bloqueante(s) falharam · ${warnings.length} aviso(s)`)
  else if (warnings.length) console.log(`  0 falha bloqueante · ${warnings.length} aviso(s)`)
  else console.log('  tudo verde — pode começar')
  if (blockingFailures.some((r) => r.id === 'env')) {
    console.log('  → instale o ambiente: npm run gsd:env:install')
  }
  if (!existsSync('.planning/handoff/HANDOFF.md')) console.log('  → gere o handoff: node scripts/gsd/cycle-digest.mjs --write')
  console.log('')
} else {
  // modo silencioso: uma linha, para o runtime não poluir a sessão
  if (blockingFailures.length) {
    console.log(`[gsd] abertura: ${blockingFailures.length} falha(s) — ${blockingFailures.map((r) => r.id).join(', ')} · rode \`npm run gsd:env\``)
  } else if (warnings.length) {
    console.log(`[gsd] abertura: ok com ${warnings.length} aviso(s) (${warnings.map((r) => r.id).join(', ')})`)
  } else {
    console.log('[gsd] abertura: tudo verde')
  }
}

process.exit(blockingFailures.length ? 1 : 0)
