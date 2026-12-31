#!/usr/bin/env node
/**
 * GSD · avaliação do PR (veredito + comentário fixo no PR).
 *
 * Lê os resultados publicados por cada task (`.gsd/results/*.json`) e decide:
 *   - FAIL  → alguma task BLOQUEANTE falhou (ou não publicou resultado).
 *   - PASS  → todas as tasks bloqueantes passaram ou foram reaproveitadas por SHA256.
 *
 * Uso:
 *   node scripts/ci/evaluate.mjs --results .gsd/results [--plan .gsd/plan.json]
 *                                [--cycle cycle.txt] [--comment comment.md]
 *   exit 0 = liberado · exit 1 = bloqueado
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const argv = process.argv.slice(2)
const argOf = (flag, def = null) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def
}

const RESULTS_DIR = argOf('--results', '.gsd/results')
const PLAN_PATH = argOf('--plan', '.gsd/plan.json')
const CYCLE_PATH = argOf('--cycle', null)
const COMMENT_OUT = argOf('--comment', null)
const POLICY_PATH = '.github/gsd/policy.json'

const readJSON = (p, fallback = null) => {
  try {
    return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback
  } catch {
    return fallback
  }
}

const policy = readJSON(POLICY_PATH, { tasks: {} })
const plan = readJSON(PLAN_PATH, null)

const results = []
if (existsSync(RESULTS_DIR)) {
  for (const file of readdirSync(RESULTS_DIR).filter((f) => f.endsWith('.json'))) {
    const r = readJSON(join(RESULTS_DIR, file))
    if (r?.task) results.push(r)
  }
}

const blockingOf = (task) => {
  if (typeof r_blocking(task) === 'boolean') return r_blocking(task)
  return policy?.tasks?.[task]?.blocking !== false
}
function r_blocking(task) {
  const hit = results.find((r) => r.task === task)
  return hit ? hit.blocking : undefined
}

const rows = results.map((r) => {
  const reused = r.reused === 'true' || r.reused === true || r.conclusion === 'reused'
  const ok = reused || r.conclusion === 'success'
  return { ...r, reused, ok, blocking: blockingOf(r.task) }
})

const blocked = rows.filter((r) => !r.ok && r.blocking)
const warnings = rows.filter((r) => !r.ok && !r.blocking)
const reusedCount = rows.filter((r) => r.reused).length
const executed = rows.length - reusedCount

// Tasks que a política exige e que não publicaram resultado (falha de infra, job cancelado…)
const expected = Object.keys(policy?.tasks ?? {}).filter((t) => policy.tasks[t].blocking)
const missing = expected.filter((t) => !rows.some((r) => r.task === t))
const missingNotable = plan?.matrix?.length
  ? missing.filter((t) => plan.matrix.some((m) => m.task === t))
  : []

const verdict = blocked.length || missingNotable.length ? 'BLOCKED' : 'PASS'
const icon = (ok, blocking) => (ok ? '✅' : blocking ? '❌' : '⚠️')

const lines = []
lines.push('<!-- gsd-automation -->')
lines.push(`## GSD · automação do PR — **${verdict === 'PASS' ? 'liberado' : 'bloqueado'}**`)
lines.push('')
lines.push(
  `Executadas: **${executed}** · reaproveitadas por SHA256: **${reusedCount}** · ` +
    `bloqueantes falhando: **${blocked.length}** · avisos: **${warnings.length}**`,
)
lines.push('')

if (rows.length) {
  lines.push('| | task | blocos | resultado | insumo (sha256) |')
  lines.push('|---|------|--------|-----------|------------------|')
  for (const r of rows.sort((a, b) => a.task.localeCompare(b.task))) {
    const state = r.ok ? (r.reused ? 'reuso verificado' : 'passou agora') : r.blocking ? 'falhou (bloqueia)' : 'falhou (aviso)'
    lines.push(
      `| ${icon(r.ok, r.blocking)} | \`${r.task}\` | ${r.blocks ? '`' + r.blocks + '`' : '—'} | ${state} | \`${(r.cache_key ?? '').slice(0, 12)}\` |`,
    )
  }
} else {
  lines.push('_Nenhuma task executada: todos os blocos afetados já estão verificados (reuso total)._')
}
lines.push('')

if (plan) {
  const changed = plan.changed_blocks ?? []
  lines.push(`**Blocos alterados:** ${changed.length ? changed.map((b) => '`' + b + '`').join(', ') : 'nenhum'}`)
  if (plan.affected_blocks?.length > changed.length) {
    const extra = plan.affected_blocks.filter((b) => !changed.includes(b))
    lines.push(`**Afetados por dependência:** ${extra.map((b) => '`' + b + '`').join(', ')}`)
  }
  if (plan.unmapped_files?.length) {
    lines.push(`> ⚠️ ${plan.unmapped_files.length} arquivo(s) fora de qualquer bloco em \`.github/gsd/blocks.json\`.`)
  }
  lines.push('')
}

if (blocked.length || warnings.length || missingNotable.length) {
  lines.push('<details><summary>Como destravar</summary>')
  lines.push('')
  for (const r of blocked) {
    lines.push(`- \`${r.task}\` falhou — rode \`${policy?.tasks?.[r.task]?.command ?? r.task}\` localmente (log no artefato \`gsd-result-${r.task}\`).`)
  }
  for (const r of warnings) {
    lines.push(`- \`${r.task}\` falhou, mas é **não bloqueante** por \`.github/gsd/policy.json\` (${policy?.tasks?.[r.task]?.why ?? 'sem justificativa registrada'}).`)
  }
  for (const t of missingNotable) {
    lines.push(`- \`${t}\` estava no plano mas não publicou resultado (job cancelado ou erro de infra) — reexecute o workflow.`)
  }
  lines.push('')
  lines.push('</details>')
  lines.push('')
}

const withErrors = rows.filter((r) => !r.ok && (r.errors?.length || r.errors_count))
if (withErrors.length) {
  lines.push('<details><summary>Saída das falhas</summary>')
  lines.push('')
  for (const r of withErrors) {
    lines.push(`**\`${r.task}\`** — ${r.errors_count ?? r.errors.length} linha(s) de erro${r.blocking ? '' : ' (não bloqueante)'}`)
    lines.push('')
    lines.push('```text')
    for (const e of r.errors ?? []) lines.push(e)
    lines.push('```')
    lines.push('')
  }
  lines.push('</details>')
  lines.push('')
}

if (CYCLE_PATH && existsSync(CYCLE_PATH)) {
  const cycle = readFileSync(CYCLE_PATH, 'utf8').trim()
  if (cycle) {
    lines.push('<details><summary>Ciclo GSD neste branch</summary>')
    lines.push('')
    lines.push('```text')
    lines.push(cycle)
    lines.push('```')
    lines.push('')
    lines.push('</details>')
    lines.push('')
  }
}

// ── injeção do ciclo: resultado + próxima ação priorizada (impacto × dependência)
try {
  const digest = execFileSync('node', ['scripts/gsd/cycle-digest.mjs', '--md', '--limit', '4'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const bloco = digest
    .split('\n')
    .filter((l) => !/^# Handoff/.test(l))
    .join('\n')
    .trim()
  if (bloco) {
    lines.push('<details><summary>Próximas ações (prioridade = impacto × dependência)</summary>')
    lines.push('')
    lines.push(bloco.split('\n').map((l) => (l.startsWith('#') ? `**${l.replace(/^#+\s*/, '')}**` : l)).join('\n'))
    lines.push('')
    lines.push('</details>')
    lines.push('')
  }
} catch {
  /* digest é enriquecimento: nunca derruba o gate */
}

lines.push('---')
lines.push(
  '_Automação GSD — blocos por SHA256, cache de resultados verificados, política em `.github/gsd/policy.json`. Ver `docs/gsd/AUTOMACAO.md`._',
)

const body = lines.join('\n')

if (COMMENT_OUT) {
  mkdirSync(dirname(COMMENT_OUT), { recursive: true })
  writeFileSync(COMMENT_OUT, body + '\n')
}

console.log(body)
console.log('')
console.log(`[evaluate] veredito: ${verdict}`)
if (process.env.GITHUB_STEP_SUMMARY) {
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, body + '\n', { flag: 'a' })
}

process.exit(verdict === 'PASS' ? 0 : 1)
