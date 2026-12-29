#!/usr/bin/env node
/**
 * GSD · blocos verificados por SHA256 (construção em "lego").
 *
 * Conceito: o repositório é dividido em BLOCOS independentes (core, editor, library,
 * extensions, exporters, backend, governance, toolchain, tests). Cada bloco tem:
 *   - globs    : arquivos que o compõem
 *   - depends_on: blocos de que depende (entra no digest efetivo)
 *   - tasks    : suítes que cobrem aquele bloco (test, typecheck, build, governance, rust)
 *
 * Desse modelo saem três garantias:
 *   1. GATE POR CONTEÚDO — uma task só roda se o digest dos seus insumos mudou.
 *   2. REUSO VERIFICADO  — o resultado de uma task é cacheado pela chave = digest dos insumos;
 *                          se a mesma combinação já passou, ela é reaproveitada (sha256 confere).
 *   3. LOCK DE BLOCOS    — `.github/gsd/blocks.lock.json` guarda os digests do último estado verde
 *                          da main; o monitor usa isso para dizer o que está "construído e verificado".
 *
 * Uso:
 *   node scripts/ci/blocks.mjs --plan [--base origin/main] [--github-output]
 *   node scripts/ci/blocks.mjs --lock          # grava o lock (main verde)
 *   node scripts/ci/blocks.mjs --verify        # compara estado atual com o lock (exit 1 se divergir)
 *   node scripts/ci/blocks.mjs --status        # tabela legível
 *
 * Sem dependências externas — roda em qualquer runner com Node 22.
 */

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { execFileSync } from 'node:child_process'

const argv = process.argv.slice(2)
const hasFlag = (f) => argv.includes(f)
const argOf = (f, d = null) => {
  const i = argv.indexOf(f)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}

const MODE = ['--plan', '--lock', '--verify', '--status'].find((f) => argv.includes(f)) ?? '--status'
const BASE = argOf('--base', process.env.GSD_BASE_REF || 'origin/main')
const HEAD = argOf('--head', process.env.GSD_HEAD || 'HEAD')
const GH_OUTPUT = hasFlag('--github-output')
const JSON_OUT = hasFlag('--json') || MODE === '--plan'

const CONFIG_PATH = '.github/gsd/blocks.json'
const LOCK_PATH = '.github/gsd/blocks.lock.json'
const POLICY_PATH = '.github/gsd/policy.json'

// ───────────────────────────────────────────────────────────── utilidades

const sha256 = (data) => createHash('sha256').update(data).digest('hex')

function projectRoot() {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
  } catch {
    return process.cwd()
  }
}
const ROOT = projectRoot()
const readJSON = (p, fallback = null) => {
  const abs = join(ROOT, p)
  if (!existsSync(abs)) return fallback
  try {
    return JSON.parse(readFileSync(abs, 'utf8'))
  } catch (err) {
    console.error(`[blocks] JSON inválido em ${p}: ${err.message}`)
    process.exit(2)
  }
}

/** Converte um glob (com **, *, ?) em RegExp ancorada no caminho POSIX relativo. */
function globToRegExp(glob) {
  const normalized = glob.replace(/^\.\//, '').split(sep).join('/')
  let re = ''
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized[i]
    if (c === '*') {
      if (normalized[i + 1] === '*') {
        // ** — casa qualquer coisa (inclusive vazio) atravessando diretórios
        const slashAfter = normalized[i + 2] === '/'
        re += slashAfter ? '(?:.*/)?' : '.*'
        i += slashAfter ? 2 : 1
      } else {
        re += '[^/]*'
      }
    } else if (c === '?') {
      re += '[^/]'
    } else if ('\\^$+{}()|[]'.includes(c)) {
      re += `\\${c}`
    } else {
      re += c
    }
  }
  return new RegExp(`^${re}$`)
}

function listFiles(dir, ignoreMatchers, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    const rel = relative(ROOT, abs).split(sep).join('/')
    if (ignoreMatchers.some((m) => m.test(rel) || m.test(rel + '/'))) continue
    if (entry.isDirectory()) listFiles(abs, ignoreMatchers, acc)
    else if (entry.isFile()) acc.push(rel)
  }
  return acc
}

function gitChangedFiles(base, head) {
  const tryDiff = (args) =>
    execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

  try {
    // três pontos: merge-base → compara o que o PR realmente muda
    return tryDiff(['diff', '--name-only', `${base}...${head}`])
  } catch {
    try {
      return tryDiff(['diff', '--name-only', base, head])
    } catch {
      try {
        // fallback: working tree + último commit (ambiente local sem ref base)
        return [...tryDiff(['diff', '--name-only', 'HEAD~1', 'HEAD']), ...tryDiff(['status', '--porcelain']).map((l) => l.slice(3).trim())]
      } catch {
        return null
      }
    }
  }
}

// ───────────────────────────────────────────────────────────── modelo de blocos

const config = readJSON(CONFIG_PATH)
if (!config?.blocks) {
  console.error(`[blocks] ${CONFIG_PATH} ausente ou sem "blocks"`)
  process.exit(2)
}
const policy = readJSON(POLICY_PATH, { tasks: {} })
const lock = readJSON(LOCK_PATH, null)

const ignoreMatchers = (config.ignore ?? []).map(globToRegExp)
const allFiles = listFiles(ROOT, ignoreMatchers)

/** digest = sha256 de (caminho + sha256(conteúdo)) ordenado — muda se qualquer byte mudar. */
function blockDigest(block) {
  const matchers = block.globs.map(globToRegExp)
  const files = allFiles.filter((f) => matchers.some((m) => m.test(f))).sort()
  const h = createHash('sha256')
  let bytes = 0
  for (const f of files) {
    const content = readFileSync(join(ROOT, f))
    bytes += content.length
    h.update(`${f}\0${sha256(content)}\n`)
  }
  return { digest: h.digest('hex'), files, bytes }
}

const blocks = {}
for (const [id, block] of Object.entries(config.blocks)) {
  const { digest, files, bytes } = blockDigest(block)
  blocks[id] = {
    id,
    digest,
    files: files.length,
    bytes,
    depends_on: block.depends_on ?? [],
    tasks: block.tasks ?? [],
  }
}

/** digest efetivo = próprio digest + fecho das dependências (ordem estável). */
function effectiveDigest(id, seen = new Set()) {
  if (seen.has(id)) return ''
  seen.add(id)
  const b = blocks[id]
  const parts = [b.digest]
  for (const dep of [...b.depends_on].sort()) {
    parts.push(effectiveDigest(dep, seen))
  }
  return sha256(parts.join('|'))
}

for (const id of Object.keys(blocks)) blocks[id].effective_digest = effectiveDigest(id)

// ───────────────────────────────────────────────────────────── diff → blocos

const changedFiles = gitChangedFiles(BASE, HEAD)
const everythingChanged = changedFiles === null
const changedSet = new Set(changedFiles ?? [])

const changedBlocks = []
for (const id of Object.keys(blocks)) {
  if (everythingChanged) {
    changedBlocks.push(id)
    continue
  }
  const matchers = config.blocks[id].globs.map(globToRegExp)
  if ([...changedSet].some((f) => matchers.some((m) => m.test(f)))) changedBlocks.push(id)
}

/** afetados = alterados + quem depende deles (transitivo). */
const affected = new Set(changedBlocks)
let grew = true
while (grew) {
  grew = false
  for (const [id, b] of Object.entries(blocks)) {
    if (affected.has(id)) continue
    if (b.depends_on.some((d) => affected.has(d))) {
      affected.add(id)
      grew = true
    }
  }
}

/** Arquivos que não pertencem a nenhum bloco: nunca disparam task → ponto cego do pipeline. */
function unmappedFiles() {
  const matchers = Object.values(config.blocks).flatMap((b) => b.globs.map(globToRegExp))
  return allFiles.filter((f) => !matchers.some((m) => m.test(f)))
}

// ───────────────────────────────────────────────────────────── plano de tasks

/** Uma entrada de matriz por task, com chave de cache = digest combinado dos insumos da task. */
function buildPlan() {
  const byTask = new Map()
  for (const id of affected) {
    for (const task of blocks[id].tasks) {
      if (!byTask.has(task)) byTask.set(task, [])
      byTask.get(task).push(id)
    }
  }

  const matrix = []
  for (const [task, ids] of [...byTask.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const sorted = [...ids].sort()
    const keySource = sorted.map((id) => `${id}:${blocks[id].effective_digest}`).join('|')
    matrix.push({
      task,
      blocks: sorted.join(','),
      cache_key: sha256(`${config.schema ?? 1}|${task}|${keySource}`).slice(0, 40),
      blocking: policy?.tasks?.[task]?.blocking !== false,
    })
  }

  const lockDigests = lock?.blocks ?? {}
  const verified = Object.keys(blocks).filter((id) => lockDigests[id]?.effective_digest === blocks[id].effective_digest)
  const unverified = Object.keys(blocks).filter((id) => !verified.includes(id))

  return {
    schema: config.schema ?? 1,
    base: BASE,
    head: HEAD,
    changed_files: everythingChanged ? null : (changedFiles ?? []).length,
    changed_blocks: changedBlocks,
    affected_blocks: [...affected].sort(),
    blocks: Object.fromEntries(
      Object.entries(blocks).map(([id, b]) => [
        id,
        {
          digest: b.digest,
          effective_digest: b.effective_digest,
          files: b.files,
          bytes: b.bytes,
          changed: changedBlocks.includes(id),
          tasks: b.tasks,
          lock: lockDigests[id]?.effective_digest ?? null,
          verified: lockDigests[id]?.effective_digest === b.effective_digest,
        },
      ]),
    ),
    matrix,
    verified_blocks: verified,
    unverified_blocks: unverified,
    unmapped_files: unmappedFiles(),
    run: matrix.length > 0,
  }
}

// ───────────────────────────────────────────────────────────── saídas

const plan = buildPlan()

if (GH_OUTPUT) {
  const out = process.env.GITHUB_OUTPUT
  if (!out) {
    console.error('[blocks] --github-output requer GITHUB_OUTPUT definido')
    process.exit(2)
  }
  const lines = [
    ['matrix', JSON.stringify(plan.matrix)],
    ['run', String(plan.run)],
    ['changed_blocks', plan.changed_blocks.join(',')],
    ['affected_blocks', plan.affected_blocks.join(',')],
    ['changed_files', String(plan.changed_files ?? -1)],
    ['verified_blocks', plan.verified_blocks.join(',')],
    ['unverified_blocks', plan.unverified_blocks.join(',')],
    ['fingerprint', sha256(JSON.stringify(plan.blocks))],
  ]
  writeFileSync(out, lines.map(([k, v]) => `${k}=${v}`).join('\n') + '\n', { flag: 'a' })
}

if (MODE === '--lock') {
  const payload = {
    schema: config.schema ?? 1,
    generated_at: new Date().toISOString(),
    source: { base: BASE, head: HEAD },
    // O que valia como "verde" no momento do lock — o lock herda a política, não inventa garantia.
    policy: Object.fromEntries(
      Object.entries(policy?.tasks ?? {}).map(([task, cfg]) => [task, cfg.blocking !== false ? 'blocking' : 'advisory']),
    ),
    blocks: Object.fromEntries(
      Object.entries(blocks).map(([id, b]) => [
        id,
        { digest: b.digest, effective_digest: b.effective_digest, files: b.files },
      ]),
    ),
  }
  mkdirSync(dirname(join(ROOT, LOCK_PATH)), { recursive: true })
  writeFileSync(join(ROOT, LOCK_PATH), JSON.stringify(payload, null, 2) + '\n')
  console.log(`[blocks] lock gravado em ${LOCK_PATH} (${Object.keys(blocks).length} blocos)`)
  process.exit(0)
}

if (MODE === '--verify') {
  if (!lock) {
    console.error(`[blocks] ${LOCK_PATH} não existe — rode --lock na main`)
    process.exit(1)
  }
  const drifted = Object.keys(blocks).filter(
    (id) => lock.blocks?.[id]?.effective_digest !== blocks[id].effective_digest,
  )
  if (drifted.length) {
    console.error(`[blocks] ${drifted.length} bloco(s) divergentes do lock: ${drifted.join(', ')}`)
    process.exit(1)
  }
  console.log(`[blocks] todos os ${Object.keys(blocks).length} blocos conferem com o lock`)
  process.exit(0)
}

if (JSON_OUT) {
  console.log(JSON.stringify(plan, null, 2))
  process.exit(0)
}

// tabela legível
const flag = (v) => (v ? '✔' : '·')
console.log('\n  GSD · blocos (SHA256)\n')
console.log('  bloco         arquivos  digesto        estado')
console.log('  ─────────────────────────────────────────────────────────────')
for (const [id, b] of Object.entries(plan.blocks)) {
  const state = b.verified ? 'verificado (reuso)' : b.changed ? 'ALTERADO' : b.lock ? 'divergente' : 'sem lock'
  console.log(
    `  ${flag(b.changed)} ${id.padEnd(12)} ${String(b.files).padStart(6)}  ${b.effective_digest.slice(0, 12)}  ${state}`,
  )
}
console.log('\n  tasks necessárias: ' + (plan.matrix.length ? plan.matrix.map((m) => m.task).join(', ') : 'nenhuma (reuso total)'))
console.log('  blocos verificados no lock: ' + (plan.verified_blocks.length || 0) + '/' + Object.keys(plan.blocks).length)
if (plan.unmapped_files.length) {
  console.log(`  ⚠ ${plan.unmapped_files.length} arquivo(s) fora de qualquer bloco (não disparam task):`)
  for (const f of plan.unmapped_files.slice(0, 12)) console.log('      ' + f)
  if (plan.unmapped_files.length > 12) console.log(`      … +${plan.unmapped_files.length - 12}`)
}
console.log('')
