#!/usr/bin/env node
/**
 * GSD · Digest de ciclo: coleta dívidas/pendências, prioriza e gera handoff.
 *
 * Inspirado no `/end` do skill `session-management` (conorbronsdon/agent-skills, MIT — vendorizado em
 * `skills/session-management/`): fechar um ciclo não é "terminar", é deixar o próximo começar sabendo
 * o que fazer, em que ordem e por quê.
 *
 * Uso:
 *   node scripts/gsd/cycle-digest.mjs              # relatório no terminal
 *   node scripts/gsd/cycle-digest.mjs --write      # grava .planning/handoff/HANDOFF.md
 *   node scripts/gsd/cycle-digest.mjs --md         # só o markdown (para colar em PR/comentário)
 *   node scripts/gsd/cycle-digest.mjs --json       # máquina
 *   node scripts/gsd/cycle-digest.mjs --issues --dry-run   # mostra as issues que abriria
 *   node scripts/gsd/cycle-digest.mjs --issues     # abre/atualiza issues (dedupe por label+id)
 *
 * Priorização = impacto × dependência:
 *   impacto   P1=100 · P2=40 · P3=10 (CONCERNS, todos, blockers do STATE)
 *   fase      fase atual +10, fases futuras −(2 × distância), fase concluída = fora
 *   bloqueio  item com `depends_on`/`blocked by` não resolvido cai 60% e vai depois do bloqueador
 *   idade     +1 por dia parado (máx 14) — dívida esquecida sobe
 * Sem dependências externas: lê `.planning/` e, se existir, o baseline de tipos.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const argv = process.argv.slice(2)
const has = (f) => argv.includes(f)
const argOf = (f, d = null) => {
  const i = argv.indexOf(f)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}

const WRITE = has('--write')
const MD_ONLY = has('--md')
const JSON_OUT = has('--json')
const ISSUES = has('--issues')
const DRY = has('--dry-run')
const LIMIT = Number(argOf('--limit', '8'))

const P = '.planning'
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '')
const today = new Date().toISOString().slice(0, 10)
const daysSince = (d) => {
  const t = Date.parse(d)
  return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 86400000)) : 0
}

// ───────────────────────────────────────────── coleta
const items = []
const add = (o) => {
  if (o && o.id) items.push(o)
}

// 1) todos pendentes (frontmatter simples: title/area/priority/created)
const dir = join(P, 'todos/pending')
if (existsSync(dir)) {
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    const text = read(join(dir, f))
    const fm = text.startsWith('---') ? text.split('---')[1] : ''
    const field = (k) => (fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) ?? [])[1]?.trim() ?? ''
    add({
      id: `TODO-${f.replace(/\.md$/, '')}`,
      kind: 'todo',
      title: field('title') || f,
      priority: ({ high: 'p1', medium: 'p2', low: 'p3', critica: 'p1', alta: 'p1', media: 'p2', baixa: 'p3' })[(field('priority') || 'medium').toLowerCase()] ?? 'p2',
      area: field('area') || 'geral',
      created: field('created') || today,
      source: `.planning/todos/pending/${f}`,
    })
  }
}

// 2) riscos do CONCERNS.md (| # | P? | texto | evidência | destino/onde fecha |)
const concerns = read(join(P, 'codebase/CONCERNS.md'))
for (const line of concerns.split('\n')) {
  const m = line.match(/^\|\s*(\d+)\s*\|\s*\**P(\d)\**\s*\|\s*(.+?)\s*\|/)
  if (!m) continue
  const [, num, p, title] = m
  add({
    id: `CONCERN-${num}`,
    kind: 'risco',
    title: title.replace(/\*\*/g, '').slice(0, 140),
    priority: `p${p}`,
    area: 'codebase',
    created: today,
    source: '.planning/codebase/CONCERNS.md',
  })
}

// 3) blockers do STATE.md
const state = read(join(P, 'STATE.md'))
const blockSec = state.split(/^## Blockers$/m)[1]?.split(/^## /m)[0] ?? ''
for (const line of blockSec.split('\n')) {
  const m = line.match(/^\s*[-*]\s+(.{10,})/)
  if (!m) continue
  add({
    id: `BLOCKER-${items.filter((i) => i.kind === 'blocker').length + 1}`,
    kind: 'blocker',
    title: m[1].replace(/\*\*/g, '').slice(0, 140),
    priority: 'p1',
    area: 'governança',
    created: today,
    source: '.planning/STATE.md',
  })
}

// 4) fases não concluídas do ROADMAP (com a fase atual detectada no STATE)
const roadmap = read(join(P, 'ROADMAP.md'))
const currentPhase = (state.match(/^Phase:\s*([\d.]+)/m) ?? [])[1] ?? ''
const phaseRows = [...roadmap.matchAll(/^\|\s*([\d.]+)\.\s*([^|]+?)\s*\|\s*[^|]+\|\s*([^|]+?)\s*\|/gm)]
for (const [, num, name, status] of phaseRows) {
  if (/complete|conclu/i.test(status)) continue
  add({
    id: `PHASE-${num}`,
    kind: 'fase',
    title: `${name.trim()} — ${status.trim()}`,
    priority: num === currentPhase ? 'p1' : 'p2',
    area: 'roadmap',
    phase: num,
    created: today,
    source: '.planning/ROADMAP.md',
  })
}

// 5) dívida de tipos (ratchet)
const baselinePath = '.github/gsd/typecheck-baseline.json'
if (existsSync(baselinePath)) {
  const b = JSON.parse(readFileSync(baselinePath, 'utf8'))
  if (b.total > 0) {
    const pior = Object.entries(b.by_file ?? {})[0]
    add({
      id: 'DEBT-TYPECHECK',
      kind: 'dívida',
      title: `${b.total} erros de tipo (maior: ${pior ? `${pior[0]} (${pior[1]})` : 'n/d'})`,
      priority: 'p2',
      area: 'tipos',
      created: b.measured_at ?? today,
      source: baselinePath,
    })
  }
}

// 6) divergência entre trilhas (se as refs existirem)
try {
  const out = execFileSync('node', ['scripts/ci/divergence.mjs', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const d = JSON.parse(out)
  if (!d.healthy) {
    add({
      id: 'DEBT-DIVERGENCE',
      kind: 'dívida',
      title: `trilha Android ${d.behind} commits atrás, ${d.overlap_files} arquivos em conflito`,
      priority: 'p2',
      area: 'trilhas',
      created: today,
      source: '.planning/reports/ANDROID-LANE.md',
    })
  }
} catch {
  /* sem refs locais: ignora */
}

// 7) decisões registradas: revisão vencida ou ainda sem julgamento
try {
  const out = execFileSync('node', ['scripts/gsd/decision.mjs', 'list', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const dec = JSON.parse(out)
  for (const d of dec.items ?? []) {
    if (d.overdue) {
      add({ id: `DEC-OVERDUE-${d.id}`, kind: 'decisão', title: `revisar decisão: ${d.title}`, priority: 'p1', area: 'julgamento', created: d.review_by, source: d.file })
    } else if (d.status === 'open') {
      add({ id: `DEC-OPEN-${d.id}`, kind: 'decisão', title: `decidir (tier ${d.tier}): ${d.title}`, priority: 'p2', area: 'julgamento', created: d.date, source: d.file })
    }
  }
} catch {
  /* sem registros: ignora */
}

// ───────────────────────────────────────────── priorização
const weight = { p1: 100, p2: 40, p3: 10, high: 100, medium: 40, low: 10 }
const blockersOf = (it) => {
  const found = []
  for (const other of items) {
    if (other === it || other.kind !== 'fase') continue
    if (it.phase && Number(other.phase) < Number(it.phase)) found.push(other.id)
    if (/android|trilha/i.test(it.title) && /android/i.test(other.title)) found.push(other.id)
  }
  return found
}

for (const it of items) {
  const base = weight[it.priority] ?? 10
  const dist = it.phase && currentPhase ? Number(it.phase) - Number(currentPhase) : 0
  const phaseBonus = dist === 0 ? 10 : dist > 0 ? -2 * dist : 0
  const age = Math.min(14, daysSince(it.created))
  const deps = blockersOf(it)
  const blocked = deps.length > 0 && it.kind !== 'fase'
  it.depends_on = deps
  it.score = Math.round((base + phaseBonus + age) * (blocked ? 0.4 : 1))
  it.blocked = blocked
}

items.sort((a, b) => (a.blocked === b.blocked ? b.score - a.score : a.blocked ? 1 : -1))
const top = items.slice(0, LIMIT)

// ───────────────────────────────────────────── saída
const snapshot = {
  head: (() => { try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore','pipe','ignore'] }).trim() } catch { return null } })(),
  branch: (() => { try { return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', stdio: ['ignore','pipe','ignore'] }).trim() } catch { return null } })(),
}
const md = []
md.push(`# Handoff do ciclo — ${today}`)
md.push('')
md.push(`> Snapshot: HEAD \`${snapshot.head ?? 'n/d'}\` · branch \`${snapshot.branch ?? 'n/d'}\` · gerado em ${new Date().toISOString()}`)
md.push('> Este handoff descreve o código em \`HEAD\` acima. Commit em \`src/\`, \`src-tauri/\`, \`package.json\` ou workflows o invalida — a abertura de sessão cobra (`npm run gsd:env`).')
md.push('')
md.push(`Fase atual: **${currentPhase || 'n/d'}** · itens coletados: **${items.length}** · bloqueados: **${items.filter((i) => i.blocked).length}**`)
md.push('')
md.push('## Próximas ações (prioridade = impacto × dependência)')
md.push('')
md.push('| # | Ação | Tipo | Prioridade | Score | Depende de | Fonte |')
md.push('|---|------|------|-----------|------:|-----------|-------|')
top.forEach((it, i) => {
  const dep = it.depends_on.length ? it.depends_on.join(', ') : '—'
  md.push(`| ${i + 1} | ${it.title.replace(/\|/g, '\\|')} | ${it.kind} | ${it.priority.toUpperCase()} | ${it.score} | ${dep} | \`${it.source}\` |`)
})
md.push('')
const blocked = items.filter((i) => i.blocked)
if (blocked.length) {
  md.push('## Bloqueados (não começar antes do bloqueador)')
  md.push('')
  for (const it of blocked) md.push(`- **${it.title}** ← depende de ${it.depends_on.join(', ')}`)
  md.push('')
}
md.push('## Fechamento do ciclo')
md.push('')
md.push('- [ ] `npm test` e `npm run build` verdes no commit do ciclo')
md.push('- [ ] `npm run typecheck` sem regressão (ratchet)')
md.push('- [ ] `npm run gsd:verify` verde')
md.push('- [ ] decisões novas registradas em `.planning/STATE.md`')
md.push('- [ ] PR com o resultado do ciclo e a próxima ação priorizada')

const mdText = md.join('\n')

if (JSON_OUT) {
  console.log(JSON.stringify({ date: today, current_phase: currentPhase, total: items.length, top, all: items }, null, 2))
} else if (MD_ONLY) {
  console.log(mdText)
} else {
  console.log(`[digest] ${items.length} itens · ${top.length} priorizados · fase atual ${currentPhase || 'n/d'}`)
  for (const [i, it] of top.entries()) {
    console.log(`  ${i + 1}. [${it.score}] ${it.priority.toUpperCase()} ${it.title.slice(0, 72)}${it.depends_on.length ? ` (depende de ${it.depends_on.join(',')})` : ''}`)
  }
  if (items.some((i) => i.blocked)) console.log(`  bloqueados: ${items.filter((i) => i.blocked).length}`)
}

if (WRITE) {
  const out = join(P, 'handoff/HANDOFF.md')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${mdText}\n`)
  console.log(`[digest] handoff gravado em ${out}`)
}

// ───────────────────────────────────────────── issues
if (ISSUES) {
  const repo = process.env.GITHUB_REPOSITORY || ''
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || ''
  if (!repo) {
    console.error('[digest] GITHUB_REPOSITORY ausente — rode com --dry-run para ver o que faria')
    process.exit(2)
  }
  const gh = (args, input) => {
    try {
      return execFileSync('gh', args, { encoding: 'utf8', input, env: process.env }).trim()
    } catch (err) {
      const msg = String(err.stderr ?? err.message)
      if (msg.includes('label') && msg.includes('not found')) {
        execFileSync('gh', ['label', 'create', 'gsd:debt', '--color', 'FBCA04', '--description', 'Dívida/pendência coletada pelo digest de ciclo'], { encoding: 'utf8' })
        return execFileSync('gh', args, { encoding: 'utf8', input, env: process.env }).trim()
      }
      throw err
    }
  }
  const abertas = JSON.parse(gh(['issue', 'list', '--state', 'open', '--label', 'gsd:debt', '--limit', '100', '--json', 'number,title']) || '[]')
  let criadas = 0
  let atualizadas = 0
  for (const it of top) {
    const marker = `<!-- gsd-digest:${it.id} -->`
    const existente = abertas.find((i) => i.title.includes(it.id))
    const corpo = [
      marker,
      `**Prioridade:** ${it.priority.toUpperCase()} · **score:** ${it.score} · **tipo:** ${it.kind}`,
      it.depends_on.length ? `**Depende de:** ${it.depends_on.join(', ')}` : '',
      `**Fonte:** \`${it.source}\``,
      '',
      '---',
      '_Aberta/atualizada por `scripts/gsd/cycle-digest.mjs --issues` no fechamento do ciclo. Dívida sem issue é dívida esquecida._',
    ].filter(Boolean).join('\n')

    if (DRY) {
      console.log(`[digest][dry-run] ${existente ? `atualizaria #${existente.number}` : 'criaria'} issue: [${it.id}] ${it.title}`)
      continue
    }
    if (existente) {
      gh(['issue', 'comment', String(existente.number), '--body', `Recoletado em ${today} — score ${it.score}.`])
      atualizadas++
    } else {
      gh(['issue', 'create', '--title', `[${it.id}] ${it.title}`, '--body', corpo, '--label', 'gsd:debt'])
      criadas++
    }
  }
  if (!DRY) console.log(`[digest] issues: ${criadas} criada(s), ${atualizadas} atualizada(s)`)
}
