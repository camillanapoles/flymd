#!/usr/bin/env node
/**
 * GSD · monitor de PRs.
 *
 * Roda por agendamento (ou manualmente) e mantém o ciclo vivo do lado do GitHub:
 *   1. lista os PRs abertos e classifica o estado dos checks;
 *   2. atualiza UM comentário fixo por PR (dashboard, sempre o mesmo — sem poluir);
 *   3. reexecuta checks falhos de PRs marcados com o label de recuperação (limite por política);
 *   4. dispara o PR Gate quando um PR não tem nenhum check;
 *   5. escreve um relatório em JSON/Markdown (job summary + artefato).
 *
 * Depende apenas de `gh` (pré-instalado nos runners) e Node 22.
 * Política: .github/gsd/policy.json → bloco "monitor".
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const env = process.env
const REPO = env.GITHUB_REPOSITORY
const MARKER = '<!-- gsd-monitor -->'

const policy = (() => {
  try {
    return JSON.parse(readFileSync('.github/gsd/policy.json', 'utf8'))
  } catch {
    return {}
  }
})()

const cfg = {
  stale_days: Number(env.GSD_STALE_DAYS ?? policy?.monitor?.stale_days ?? 5),
  recover_label: env.GSD_RECOVER_LABEL ?? policy?.monitor?.recover_label ?? 'gsd:auto-recover',
  max_recoveries: Number(env.GSD_MAX_RECOVERIES ?? policy?.monitor?.max_recoveries ?? 1),
  automerge_label: policy?.automerge?.label ?? 'gsd:automerge',
  dry_run: env.GSD_DRY_RUN === '1',
}

if (!REPO) {
  console.error('[monitor] GITHUB_REPOSITORY não definido')
  process.exit(1)
}

const gh = (args, { json = true, allowFail = false } = {}) => {
  try {
    const out = execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return json && out.trim().startsWith('{') || json && out.trim().startsWith('[') ? JSON.parse(out) : out
  } catch (err) {
    if (allowFail) return null
    console.error(`[monitor] gh ${args.join(' ')} falhou: ${(err.stderr || err.message || '').toString().trim()}`)
    return null
  }
}

const labelNames = (pr) => (pr.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name))

function classify(pr) {
  const checks = pr.statusCheckRollup ?? []
  const failed = checks.filter((c) => ['FAILURE', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED'].includes(c.conclusion))
  const pending = checks.filter((c) => !c.conclusion || ['PENDING', 'IN_PROGRESS', 'QUEUED'].includes(c.status))
  const passed = checks.filter((c) => ['SUCCESS', 'SKIPPED', 'NEUTRAL'].includes(c.conclusion))

  const ageDays = (Date.now() - new Date(pr.updatedAt).getTime()) / 86_400_000

  let state = 'green'
  if (pr.isDraft) state = 'draft'
  else if (!checks.length) state = 'no-checks'
  else if (failed.length) state = 'failing'
  else if (pending.length) state = 'running'
  else if (passed.length) state = 'green'

  return {
    number: pr.number,
    title: pr.title,
    head: pr.headRefName,
    base: pr.baseRefName,
    draft: pr.isDraft,
    url: pr.url,
    age_days: Number(ageDays.toFixed(1)),
    stale: ageDays > cfg.stale_days,
    state,
    checks: { total: checks.length, failed: failed.length, pending: pending.length, passed: passed.length },
    failed_names: failed.map((c) => c.name).slice(0, 8),
    labels: labelNames(pr),
    mergeable: pr.mergeable,
    review: pr.reviewDecision,
  }
}

function dashboard(entries) {
  const counts = entries.reduce((acc, e) => ({ ...acc, [e.state]: (acc[e.state] ?? 0) + 1 }), {})
  const lines = [MARKER, '## GSD · monitor de PRs', '']
  const fmt = (k, label) => (counts[k] ? `**${counts[k]}** ${label}` : null)
  const parts = [
    fmt('green', 'liberados'),
    fmt('running', 'em execução'),
    fmt('failing', 'com falha'),
    fmt('no-checks', 'sem checks'),
    fmt('draft', 'em rascunho'),
  ].filter(Boolean)
  lines.push(parts.length ? parts.join(' · ') : 'Nenhum PR aberto.')
  lines.push('')
  if (entries.length) {
    lines.push('| PR | estado | checks | atividade | etiquetas |')
    lines.push('|----|--------|--------|-----------|-----------|')
    const badge = {
      green: '✅ liberado',
      running: '⏳ rodando',
      failing: '❌ falha',
      'no-checks': '⚪ sem checks',
      draft: '📝 rascunho',
    }
    for (const e of entries.sort((a, b) => a.number - b.number)) {
      const checks = e.checks.total ? `${e.checks.passed}/${e.checks.total}` : '—'
      const act = `${e.age_days}d${e.stale ? ' ⚠️ parado' : ''}`
      const labels = e.labels.length ? e.labels.map((l) => '`' + l + '`').join(' ') : '—'
      lines.push(`| [#${e.number}](${e.url}) ${e.title.slice(0, 48)} | ${badge[e.state]} | ${checks} | ${act} | ${labels} |`)
    }
    lines.push('')
    const failing = entries.filter((e) => e.state === 'failing')
    if (failing.length) {
      lines.push('**Falhando:**')
      for (const e of failing) lines.push(`- #${e.number} — ${e.failed_names.join(', ') || 'checks falharam'}`)
      lines.push('')
    }
  }
  lines.push(
    `_atualizado ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC · política: \`.github/gsd/policy.json\`_`,
  )
  return lines.join('\n')
}

function upsertComment(prNumber, body) {
  if (cfg.dry_run) {
    console.log(`[monitor] (dry-run) comentário em #${prNumber}`)
    return
  }
  const existing = gh(['api', `repos/${REPO}/issues/${prNumber}/comments`, '--paginate'], { allowFail: true })
  const mine = Array.isArray(existing) ? existing.find((c) => c.body?.includes(MARKER)) : null
  if (mine) {
    gh(['api', '-X', 'PATCH', `repos/${REPO}/issues/comments/${mine.id}`, '-f', `body=${body}`], { allowFail: true })
    console.log(`[monitor] #${prNumber}: comentário atualizado`)
  } else {
    gh(['api', '-X', 'POST', `repos/${REPO}/issues/${prNumber}/comments`, '-f', `body=${body}`], { allowFail: true })
    console.log(`[monitor] #${prNumber}: comentário criado`)
  }
}

function recover(pr) {
  if (!pr.labels.includes(cfg.recover_label)) return null
  if (pr.state !== 'failing') return null
  if (cfg.dry_run) return `(dry-run) reexecutaria checks de #${pr.number}`

  const runs = gh(
    ['run', 'list', '--repo', REPO, '--branch', pr.head, '--limit', '10', '--json', 'databaseId,conclusion,workflowName,headSha,url'],
    { allowFail: true },
  )
  const failing = (runs ?? []).filter((r) => r.conclusion === 'failure')
  const attempted = []
  for (const run of failing.slice(0, cfg.max_recoveries)) {
    const res = gh(['run', 'rerun', String(run.databaseId), '--repo', REPO, '--failed'], { allowFail: true })
    attempted.push(`${run.workflowName}#${run.databaseId}`)
  }
  return attempted.length ? `reexecutado: ${attempted.join(', ')}` : null
}

function triggerGate(pr) {
  if (pr.state !== 'no-checks' || pr.draft) return null
  if (cfg.dry_run) return `(dry-run) dispararia o PR Gate em #${pr.number}`
  const res = gh(['workflow', 'run', 'pr-gate.yml', '--repo', REPO, '--ref', pr.head], { allowFail: true })
  return res === null ? null : `PR Gate disparado em #${pr.number}`
}

// ───────────────────────────────────────────────────────────── execução

const prs = gh(
  [
    'pr',
    'list',
    '--repo',
    REPO,
    '--state',
    'open',
    '--limit',
    '50',
    '--json',
    'number,title,isDraft,updatedAt,labels,headRefName,baseRefName,mergeable,reviewDecision,statusCheckRollup,url',
  ],
  { allowFail: true },
)

if (!Array.isArray(prs)) {
  console.error('[monitor] não foi possível listar PRs')
  process.exit(1)
}

const entries = prs.map(classify)
const actions = []

for (const entry of entries) {
  upsertComment(entry.number, dashboard([entry]))
  const rec = recover(entry)
  if (rec) actions.push(`#${entry.number} · ${rec}`)
  const gate = triggerGate(entry)
  if (gate) actions.push(`#${entry.number} · ${gate}`)
}

const globalBody = dashboard(entries)
if (process.env.GITHUB_STEP_SUMMARY) {
  const note = actions.length ? `\n\n**Ações tomadas nesta rodada:**\n${actions.map((a) => `- ${a}`).join('\n')}` : ''
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, globalBody + note + '\n', { flag: 'a' })
}

mkdirSync('.gsd', { recursive: true })
writeFileSync(
  '.gsd/monitor.json',
  JSON.stringify({ generated_at: new Date().toISOString(), policy: cfg, entries, actions }, null, 2),
)
console.log(globalBody)
if (actions.length) console.log('\nAções:\n' + actions.map((a) => ' - ' + a).join('\n'))
