#!/usr/bin/env node
/**
 * Verificador de governança GSD do flymd.
 *
 * Uso:
 *   node scripts/gsd/verify.mjs            # checagem completa (exit 1 se houver FAIL)
 *   node scripts/gsd/verify.mjs --status   # resumo curto + próximo passo
 *   node scripts/gsd/verify.mjs --json     # saída JSON (para CI / tooling)
 *   node scripts/gsd/verify.mjs --strict   # WARN também reprova
 *
 * Regras implementadas: AGENTS.md §1 (artefatos obrigatórios), §3 (gates), §7 (Definition of Done).
 * Sem dependências externas — Node puro, para rodar em qualquer máquina e no CI.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'

const args = new Set(process.argv.slice(2))
const FLAG_STATUS = args.has('--status')
const FLAG_JSON = args.has('--json')
const FLAG_STRICT = args.has('--strict')

const results = []
const add = (level, id, title, detail = '', hint = '') =>
  results.push({ level, id, title, detail, hint })

const fail = (...a) => add('FAIL', ...a)
const warn = (...a) => add('WARN', ...a)
const pass = (...a) => add('PASS', ...a)
const info = (...a) => add('INFO', ...a)

/** Raiz do repositório (funciona em worktree: --show-toplevel resolve o worktree atual). */
function projectRoot() {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
  } catch {
    return process.cwd()
  }
}

const ROOT = projectRoot()
const PLANNING = join(ROOT, '.planning')
const read = (relPath) => readFileSync(join(ROOT, relPath), 'utf8')

/** Normaliza número de fase para o prefixo do diretório: 1 → "01", 1.1 → "01.1", 02 → "02". */
const padPhase = (n) => {
  const [int, dec] = String(n).split('.')
  return int.padStart(2, '0') + (dec ? `.${dec}` : '')
}
const has = (relPath) => existsSync(join(ROOT, relPath))
const dirs = (relPath) => {
  const abs = join(ROOT, relPath)
  if (!existsSync(abs)) return []
  return readdirSync(abs).filter((n) => statSync(join(abs, n)).isDirectory())
}

// ---------------------------------------------------------------- artefatos base
const REQUIRED_PLANNING = [
  'PROJECT.md',
  'REQUIREMENTS.md',
  'ROADMAP.md',
  'STATE.md',
  'config.json',
]

const CODEBASE_FILES = [
  'STACK.md',
  'ARCHITECTURE.md',
  'STRUCTURE.md',
  'CONVENTIONS.md',
  'TESTING.md',
  'INTEGRATIONS.md',
  'CONCERNS.md',
]

const AGENTS_SECTIONS = [
  'Regras que não se negociam',
  'Automação',
  'O laço obrigatório',
  'Gates',
  'Via rápida',
  'Definition of Done',
]

const AUTOMATION_FILES = [
  '.github/gsd/blocks.json',
  '.github/gsd/policy.json',
  '.github/workflows/_plan.yml',
  '.github/workflows/_task.yml',
  '.github/workflows/pr-gate.yml',
  '.github/workflows/pr-monitor.yml',
]

const GOVERNANCE_DOCS = [
  'docs/gsd/README.md',
  'docs/gsd/AUTOMACAO.md',
  'docs/gsd/GOVERNANCA.md',
  'docs/gsd/FLUXO.md',
  'docs/gsd/INSTALACAO.md',
  'docs/gsd/COMANDOS.md',
]

function checkArtifacts() {
  if (!existsSync(PLANNING)) {
    fail('A1', '.planning/ não existe', 'sem diretório de planejamento, nenhuma regra é verificável',
      'rode: npx @opengsd/gsd-core@latest --claude --local')
    return
  }
  const missing = REQUIRED_PLANNING.filter((f) => !has(join('.planning', f)))
  if (missing.length) {
    fail('A2', 'Artefatos de planejamento ausentes', missing.join(', '),
      'restaure os arquivos (git checkout) ou gere com gsd-tools')
  } else {
    pass('A2', 'Artefatos de planejamento presentes')
  }

  const missingMap = CODEBASE_FILES.filter((f) => !has(join('.planning/codebase', f)))
  if (missingMap.length) {
    fail('A3', 'Mapa de código incompleto', missingMap.join(', '),
      'o agente recomeça a explorar o repo sem isso (gate do onboard)')
  } else {
    pass('A3', 'Mapa de código completo (7 arquivos)')
  }
}

// ---------------------------------------------------------------- STATE.md
function checkState() {
  if (!has('.planning/STATE.md')) return
  const state = read('.planning/STATE.md')
  if (!/^---[\s\S]*?gsd_state_version\s*:/m.test(state)) {
    fail('S1', 'STATE.md sem frontmatter `gsd_state_version`',
      'a CLI do GSD usa esse campo para sincronizar progresso',
      'adicione o bloco YAML do template: .claude/gsd-core/templates/state.md')
  } else {
    pass('S1', 'STATE.md com frontmatter válido')
  }

  for (const section of ['Current Position', 'Session Continuity']) {
    if (!new RegExp(`^##\\s+${section}`, 'm').test(state)) {
      fail('S2', 'STATE.md sem seção obrigatória', section,
        'sem ela a próxima sessão não sabe onde parou')
    }
  }
  if (/^##\s+Current Position/m.test(state) && /^##\s+Session Continuity/m.test(state)) {
    pass('S2', 'STATE.md com seções de posição e continuidade')
  }

  const lines = state.split('\n').length
  if (lines > 140) {
    warn('S3', 'STATE.md grande demais', `${lines} linhas (alvo: ≤ 100)`,
      'é um digest, não um arquivo: mova detalhes para PROJECT.md/summaries')
  }

  if (/Last activity:\[?\s*$/m.test(state) || /\[YYYY-MM-DD\]/.test(state)) {
    warn('S4', 'STATE.md com placeholder de data', 'Last activity ainda tem template',
      'registre a data e o que aconteceu')
  }
}

// ---------------------------------------------------------------- ROADMAP.md
function parseRoadmap() {
  if (!has('.planning/ROADMAP.md')) return { phases: [] }
  const text = read('.planning/ROADMAP.md')
  const phases = []
  const blocks = text.split(/^###\s+Phase\s+/m).slice(1)
  for (const block of blocks) {
    const head = block.split('\n')[0].trim()
    const numMatch = head.match(/^([\d.]+)\s*:?\s*(.*)$/)
    const number = numMatch ? numMatch[1] : head
    const name = numMatch ? numMatch[2].replace(/\s*\(INSERTED\)\s*$/i, '').trim() : ''
    phases.push({
      number,
      name,
      block,
      hasGoal: /\*\*Goal\*\*\s*:\s*\S/.test(block),
      hasCriteria: /\*\*Success Criteria\*\*/.test(block) && /^\s+\d+\./m.test(block),
      hasRequirements: /\*\*Requirements\*\*\s*:/i.test(block),
      requirements: (block.match(/\*\*Requirements\*\*\s*:\s*\[([^\]]*)\]/i)?.[1] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    })
  }
  return { text, phases }
}

function checkRoadmap() {
  if (!has('.planning/ROADMAP.md')) return { phases: [] }
  const { text, phases } = parseRoadmap()

  if (!/^##\s+Phases/m.test(text)) {
    fail('R1', 'ROADMAP.md sem seção "## Phases"', '', 'o parser do GSD depende dos bullets de fase')
  }
  if (!phases.length) {
    fail('R2', 'ROADMAP.md sem blocos "### Phase N:"', '',
      'cada fase precisa de Goal, Depends on, Requirements, Success Criteria e Plans')
    return { phases }
  }

  const broken = phases.filter((p) => !p.hasGoal || !p.hasCriteria)
  if (broken.length) {
    fail('R3', 'Fase sem Goal ou Success Criteria',
      broken.map((p) => `Phase ${p.number}`).join(', '), 'gate A do AGENTS.md')
  } else {
    pass('R3', `${phases.length} fases com Goal + Success Criteria`)
  }

  const noReq = phases.filter((p) => !p.hasRequirements)
  if (noReq.length) {
    warn('R4', 'Fase sem campo Requirements',
      noReq.map((p) => `Phase ${p.number}`).join(', '), 'rastreabilidade quebra')
  }

  // IDs citados no roadmap devem existir em REQUIREMENTS.md
  if (has('.planning/REQUIREMENTS.md')) {
    const reqText = read('.planning/REQUIREMENTS.md')
    const ids = new Set([...reqText.matchAll(/\*\*([A-Z]{2,5}-\d{2})\*\*/g)].map((m) => m[1]))
    const cited = new Set(phases.flatMap((p) => p.requirements))
    const orphans = [...cited].filter((id) => !ids.has(id))
    if (orphans.length) {
      fail('R5', 'Requirement citado no roadmap não existe', orphans.join(', '),
        'crie o requisito em REQUIREMENTS.md ou corrija o ID na fase')
    } else if (cited.size) {
      pass('R5', `Rastreabilidade OK (${cited.size} requisitos citados)`)
    }
  }
  return { phases }
}

// ---------------------------------------------------------------- gates de fase
function checkPhaseGates(roadmapPhases) {
  const phaseDirs = dirs('.planning/phases')
  if (!phaseDirs.length) {
    warn('G0', 'Nenhum diretório de fase', '.planning/phases/ vazio',
      'a fase atual ainda não foi aberta (normal só antes da primeira execução)')
    return
  }

  for (const dir of phaseDirs) {
    const rel = join('.planning/phases', dir)
    const files = readdirSync(join(ROOT, rel))
    const plans = files.filter((f) => f.endsWith('-PLAN.md'))
    const summaries = files.filter((f) => f.endsWith('-SUMMARY.md'))
    const contexts = files.filter((f) => f.endsWith('-CONTEXT.md'))
    const verification = files.filter((f) => f.endsWith('-VERIFICATION.md'))

    // Gate C: plano sem discussão registrada
    if (plans.length && !contexts.length) {
      fail('G1', `Fase ${dir}: plano sem CONTEXT.md`, `${plans.length} plano(s)`,
        'gate C — registre a discussão (ou anote skip-discuss no CONTEXT)')
    }

    // Gate E: plano executado sem resumo
    if (plans.length > summaries.length) {
      fail('G2', `Fase ${dir}: plano sem SUMMARY`, `${plans.length} planos / ${summaries.length} resumos`,
        'gate E — fase não fecha sem resumo por plano executado')
    }

    // plano listado no roadmap mas ausente no disco
    const dirNumber = dir.match(/^(\d+(?:\.\d+)?)/)?.[1] ?? null
    const roadmapPhase = roadmapPhases.find((p) => padPhase(p.number) === dirNumber)
    if (roadmapPhase && plans.length && !verification.length) {
      const progressRow = new RegExp(`\\|\\s*${String(roadmapPhase.number).replace('.', '\\.')}\\.?\\s[^|]*\\|[^|]*\\|\\s*Complete`, 'i')
      if (progressRow.test(read('.planning/ROADMAP.md'))) {
        fail('G3', `Fase ${dir}: marcada Complete sem VERIFICATION.md`, '',
          'fase completa exige evidência de verificação')
      }
    }

    if (plans.length && contexts.length && summaries.length >= plans.length) {
      pass('G4', `Fase ${dir}: planos, contextos e resumos completos`)
    }
  }
}

// ---------------------------------------------------------------- governança em texto
function checkGovernanceDocs() {
  if (!has('AGENTS.md')) {
    fail('D1', 'AGENTS.md ausente', 'nenhum agente não-Claude recebe as regras',
      'é a fonte canônica — ver docs/gsd/GOVERNANCA.md')
  } else {
    const agents = read('AGENTS.md')
    const missing = AGENTS_SECTIONS.filter(
      (s) => !new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(agents),
    )
    if (missing.length) {
      fail('D2', 'AGENTS.md sem seções obrigatórias', missing.join(', '),
        'as seções são o contrato que o agente lê')
    } else {
      pass('D2', 'AGENTS.md com as 5 seções obrigatórias')
    }
  }

  const missingDocs = GOVERNANCE_DOCS.filter((f) => !has(f))
  if (missingDocs.length) {
    warn('D3', 'Documentação de governança incompleta', missingDocs.join(', '),
      'instalação, fluxo, política e comandos precisam existir em pt-BR')
  } else {
    pass('D3', 'docs/gsd completo (5 documentos)')
  }
}

// ---------------------------------------------------------------- instalação do motor
function checkEngine() {
  const localVersion = has('.claude/gsd-core/VERSION') ? read('.claude/gsd-core/VERSION').trim() : null
  if (!localVersion) {
    warn('E1', 'gsd-core não instalado neste repositório', 'falta .claude/gsd-core/VERSION',
      'rode: npx @opengsd/gsd-core@latest --claude --local --relative-includes')
  } else {
    pass('E1', `gsd-core local instalado (v${localVersion})`)
    if (!has('.claude/gsd-core/bin/gsd-tools.cjs')) {
      fail('E2', 'gsd-tools ausente na instalação local', '',
        'reinstale: npx @opengsd/gsd-core@latest --claude --local')
    }
  }

  const home = process.env.HOME || process.env.USERPROFILE || ''
  if (home && existsSync(join(home, '.claude/gsd-core/VERSION'))) {
    info('E3', 'gsd-core global instalado')
  } else {
    info('E3', 'gsd-core global não detectado', 'instalação por projeto apenas (aceitável)')
  }
}

// ---------------------------------------------------------------- ambiente + handoff do ciclo
function checkEnvironmentAndHandoff() {
  // E7: o registro de ambiente precisa estar coerente com o que está instalado
  if (has('.github/gsd/environment.json') && has('scripts/gsd/bootstrap-env.mjs')) {
    try {
      execFileSync('node', ['scripts/gsd/bootstrap-env.mjs', '--check'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      pass('E7', 'Ambiente do agente coerente (motor + skills instalados)')
    } catch (err) {
      const out = String(err.stdout ?? '')
      const missing = out.split('\n').filter((l) => l.includes('❌')).map((l) => l.trim()).slice(0, 3)
      fail('E7', 'Ambiente do agente incompleto', missing.join(' | ') || 'ver scripts/gsd/bootstrap-env.mjs',
        'rode: node scripts/gsd/bootstrap-env.mjs --install (ver docs/gsd/AMBIENTE.md)')
    }
  } else {
    warn('E7', 'Registro de ambiente ausente', '.github/gsd/environment.json',
      'sem ele a próxima sessão não sabe o que reinstalar — ver docs/gsd/AMBIENTE.md')
  }

  // E8: a abertura de sessão tem de estar declarada (hooks + pelo menos um bloqueante)
  if (has('.github/gsd/environment.json')) {
    try {
      const env = JSON.parse(read('.github/gsd/environment.json'))
      const hooks = env.session_start?.hooks ?? []
      const blocking = hooks.filter((h) => h.blocking)
      if (!hooks.length) fail('E8', 'Sem hooks de abertura declarados', 'environment.json → session_start.hooks', 'ver docs/gsd/AMBIENTE.md §6')
      else if (!blocking.length) warn('E8', 'Nenhum hook de abertura é bloqueante', `${hooks.length} hook(s)`, 'sem bloqueio, a abertura vira sugestão')
      else pass('E8', `${hooks.length} hooks de abertura (${blocking.length} bloqueante(s))`)
    } catch {
      warn('E8', 'environment.json ilegível', 'session_start', 'corrija o JSON')
    }
  }

  // E9: relatórios marcados `repro: required` têm de citar comando para cada afirmação
  if (has('scripts/gsd/repro-check.mjs')) {
    const r = spawnSync('node', ['scripts/gsd/repro-check.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    r.out = `${r.stdout ?? ''}${r.stderr ?? ''}`
    if (r.status === 0) pass('E9', 'relatórios: toda afirmação tem comando de reprodução')
    else if (r.status === 2) info('E9', 'nenhum relatório exige reprodutibilidade ainda')
    else fail('E9', 'relatório com afirmação sem comando', r.out.split('\n').filter((l) => l.includes('❌')).slice(0, 2).join(' '), 'node scripts/gsd/repro-check.mjs')
  }

  // E10: o ciclo fecha antes do PR (hook declarado + script presente)
  if (has('.github/gsd/environment.json')) {
    try {
      const env = JSON.parse(read('.github/gsd/environment.json'))
      const pp = env.session_start?.pre_pr
      if (pp?.cmd && has('scripts/gsd/pre-pr.mjs')) pass('E10', 'hook de pré-submissão de PR declarado (regera o handoff)')
      else warn('E10', 'sem hook de pré-submissão de PR', 'session_start.pre_pr', 'a abertura da próxima sessão fica sem memória fresca')
    } catch {}
  }

  // E11: o ciclo fecha depois do merge (hook pós-retorno declarado + script presente)
  if (has('.github/gsd/environment.json')) {
    try {
      const env = JSON.parse(read('.github/gsd/environment.json'))
      const pp = env.session_start?.post_pr
      if (pp?.cmd && has('scripts/gsd/post-pr.mjs')) pass('E11', 'hook pós-retorno de PR declarado (sincroniza main e reabre a sessão)')
      else warn('E11', 'sem hook pós-retorno de PR', 'session_start.post_pr', 'após o merge o handoff fica obsoleto até alguém lembrar')
    } catch {}
  }

  // H1: o handoff do ciclo tem de existir e ser recente (ciclo sem handoff é ciclo incompleto)
  const handoff = '.planning/handoff/HANDOFF.md'
  if (!has(handoff)) {
    fail('H1', 'Handoff do ciclo ausente', handoff,
      'rode: node scripts/gsd/cycle-digest.mjs --write (ver AGENTS.md §8.1)')
  } else {
    const days = Math.floor((Date.now() - statSync(join(ROOT, handoff)).mtimeMs) / 86400000)
    if (days > 7) warn('H1', `Handoff do ciclo com ${days} dias`, handoff, 'rode o digest para atualizar')
    else pass('H1', `Handoff do ciclo em dia (${days}d)`)
  }
}

// ---------------------------------------------------------------- julgamento (decisões)
function checkDecisions() {
  if (!has('scripts/gsd/decision.mjs')) {
    warn('J1', 'Módulo de julgamento ausente', 'scripts/gsd/decision.mjs', 'ver docs/gsd/JULGAMENTO.md')
    return
  }
  try {
    execFileSync('node', ['scripts/gsd/decision.mjs', 'check'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const out = execFileSync('node', ['scripts/gsd/decision.mjs', 'list', '--json'], { encoding: 'utf8' })
    const d = JSON.parse(out)
    if (d.overdue > 0) warn('J1', `${d.overdue} decisão(ões) com revisão vencida`, '.planning/decisions/', 'rode: node scripts/gsd/decision.mjs check')
    else pass('J1', `${d.total} decisão(ões) registrada(s), todas válidas e em dia`)
  } catch (err) {
    fail('J1', 'Registro de decisão inválido', String(err.stdout ?? '').split('\n').filter(Boolean).slice(0, 2).join(' | '),
      'cada decisão precisa de frontmatter completo e as 7 seções (docs/gsd/JULGAMENTO.md)')
  }
}

// ---------------------------------------------------------------- automação (blocos SHA256)
function checkAutomation() {
  const missing = AUTOMATION_FILES.filter((f) => !has(f))
  if (missing.length) {
    warn('F1', 'Automação incompleta', missing.join(', '),
      'veja docs/gsd/AUTOMACAO.md — sem isso o PR roda sem gate por blocos')
  } else {
    pass('F1', 'Automação presente (blocos, política, gate e monitor)')
  }

  if (has('.github/gsd/blocks.json')) {
    try {
      const cfg = JSON.parse(read('.github/gsd/blocks.json'))
      const blocks = Object.keys(cfg.blocks ?? {})
      const noTasks = blocks.filter((id) => (cfg.blocks[id].tasks ?? []).length === 0)
      pass('F2', `${blocks.length} blocos definidos (${noTasks.length} só de digest: ${noTasks.join(', ') || '—'})`)
    } catch {
      fail('F2', 'blocks.json inválido', 'JSON não parseável', 'corrija o arquivo')
    }
  }

  if (!has('.github/gsd/blocks.lock.json')) {
    info('F3', 'Sem lock de blocos', 'nenhum bloco marcado como "verificado" — rode o workflow "GSD · Lock de blocos"')
  } else {
    try {
      const lock = JSON.parse(read('.github/gsd/blocks.lock.json'))
      pass('F3', `Lock de blocos de ${lock.generated_at ?? '—'} (${Object.keys(lock.blocks ?? {}).length} blocos)`)
    } catch {
      warn('F3', 'blocks.lock.json inválido', '', 'rode o workflow "GSD · Lock de blocos"')
    }
  }
}

// ---------------------------------------------------------------- drift
function checkDrift() {
  let out = ''
  try {
    out = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' })
  } catch {
    return info('T1', 'git indisponível', 'checagem de drift ignorada')
  }
  const lines = out.split('\n').filter(Boolean)
  if (!lines.length) return pass('T1', 'Árvore limpa')

  const touchesPlanning = lines.some((l) => l.includes('.planning/'))
  const codeLines = lines.filter(
    (l) => !l.includes('.planning/') && !/\.md$/.test(l) && !l.includes('.claude/'),
  )

  if (codeLines.length && !touchesPlanning) {
    warn('T1', 'Drift: código alterado sem atualizar .planning/',
      `${codeLines.length} arquivo(s) de código sem registro de estado`,
      'se for via rápida: atualize STATE.md (Last activity) + todos/completed/')
  } else {
    pass('T1', 'Sem drift relevante')
  }
}

// ---------------------------------------------------------------- próximos passos
function nextStep(roadmapPhases) {
  const phaseDirs = dirs('.planning/phases')
  const current = roadmapPhases.find((p) => {
    const dir = phaseDirs.find((d) => d.startsWith(padPhase(p.number) + '-') || d === padPhase(p.number))
    if (!dir) return true
    const files = readdirSync(join(ROOT, '.planning/phases', dir))
    return !files.some((f) => f.endsWith('-VERIFICATION.md'))
  })

  if (!current) {
    return 'Todas as fases abertas foram verificadas — abra a próxima fase (edite .planning/ROADMAP.md) ou feche o milestone.'
  }
  const pad = padPhase(current.number)
  const dir = phaseDirs.find((d) => d.startsWith(pad + '-') || d === pad)
  if (!dir) return `Phase ${current.number} (${current.name}): rodar a discussão → criar .planning/phases/${pad}-<nome>/${pad}-CONTEXT.md`
  const files = readdirSync(join(ROOT, '.planning/phases', dir))
  if (!files.some((f) => f.endsWith('-CONTEXT.md'))) return `Phase ${current.number}: escrever ${pad}-CONTEXT.md (Discuss)`
  if (!files.some((f) => f.endsWith('-PLAN.md'))) return `Phase ${current.number}: escrever ${pad}-NN-PLAN.md (Plan)`
  const plans = files.filter((f) => f.endsWith('-PLAN.md')).length
  const summaries = files.filter((f) => f.endsWith('-SUMMARY.md')).length
  if (summaries < plans) return `Phase ${current.number}: executar plano ${pad}-${String(summaries + 1).padStart(2, '0')} e escrever o SUMMARY (Execute)`
  if (!files.some((f) => f.endsWith('-VERIFICATION.md'))) return `Phase ${current.number}: escrever ${pad}-VERIFICATION.md (Verify)`
  return `Phase ${current.number}: abrir o PR e atualizar STATE.md (Ship)`
}

// ---------------------------------------------------------------- execução
checkArtifacts()
checkState()
const { phases } = checkRoadmap()
checkPhaseGates(phases)
checkGovernanceDocs()
checkAutomation()
checkEnvironmentAndHandoff()
checkDecisions()
checkEngine()
checkDrift()

const counts = results.reduce(
  (acc, r) => ({ ...acc, [r.level]: (acc[r.level] ?? 0) + 1 }),
  { FAIL: 0, WARN: 0, PASS: 0, INFO: 0 },
)

const next = nextStep(phases)
const failed = counts.FAIL > 0 || (FLAG_STRICT && counts.WARN > 0)

if (FLAG_JSON) {
  console.log(JSON.stringify({ root: ROOT, counts, next, failed, results }, null, 2))
  process.exit(failed ? 1 : 0)
}

const icon = { FAIL: '❌', WARN: '⚠️ ', PASS: '✅', INFO: 'ℹ️ ' }
// Cor só quando faz sentido: TTY, sem NO_COLOR e sem --no-color (o comentário do PR é texto puro).
const USE_COLOR = !args.has('--no-color') && !process.env.NO_COLOR && !process.env.GITHUB_ACTIONS
const color = USE_COLOR
  ? { FAIL: '\x1b[31m', WARN: '\x1b[33m', PASS: '\x1b[32m', INFO: '\x1b[36m' }
  : { FAIL: '', WARN: '', PASS: '', INFO: '' }
const reset = USE_COLOR ? '\x1b[0m' : ''

console.log('')
console.log('  GSD · verificação de governança — flymd')
console.log(`  raiz: ${relative(process.cwd(), ROOT) || '.'}`)
console.log('')

if (!FLAG_STATUS) {
  for (const r of results) {
    console.log(`  ${icon[r.level]} ${r.id}  ${r.title}`)
    if (r.detail) console.log(`      ${r.detail}`)
    if (r.hint && r.level !== 'PASS') console.log(`      → ${r.hint}`)
  }
  console.log('')
}

console.log(
  `  ${color.FAIL}${counts.FAIL} falha(s)${reset} · ${color.WARN}${counts.WARN} aviso(s)${reset} · ` +
    `${color.PASS}${counts.PASS} ok${reset} · ${counts.INFO} info`,
)
console.log(`  próximo passo: ${next}`)
console.log('')

process.exit(failed ? 1 : 0)
