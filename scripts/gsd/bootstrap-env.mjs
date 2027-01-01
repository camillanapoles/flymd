#!/usr/bin/env node
/**
 * GSD · Bootstrap do ambiente do agente (idempotente).
 *
 * Garante que uma sessão nova — máquina limpa, sandbox recriado, colega clonando — tenha:
 *   1. o motor do GSD (`@opengsd/gsd-core`) instalado em `.claude/` (local) e opcionalmente global;
 *   2. as skills vendorizadas de `skills/` copiadas para `.claude/skills/` (o diretório que o runtime lê);
 *   3. os dados de ambiente conferidos contra `.github/gsd/environment.json`.
 *
 * Nada é instalado às cegas: `--check` só reporta, `--install` age, e os arquivos de skill são
 * comparados por hash com o registro (drift aparece como ERRO, não como surpresa).
 *
 * Uso:
 *   node scripts/gsd/bootstrap-env.mjs --check     # relatório (exit 1 se faltar algo crítico)
 *   node scripts/gsd/bootstrap-env.mjs --install    # instala o que falta (idempotente)
 *   node scripts/gsd/bootstrap-env.mjs --update     # regrava hashes/versões no environment.json
 *   node scripts/gsd/bootstrap-env.mjs --install --global   # também instala o motor no nível do usuário
 * Sem dependências externas: Node puro + `npx` quando pedido.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, cpSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative } from 'node:path'

const argv = new Set(process.argv.slice(2))
const CHECK = argv.has('--check') || argv.size === 0
const INSTALL = argv.has('--install')
const UPDATE = argv.has('--update')
const GLOBAL = argv.has('--global')

const REG_PATH = '.github/gsd/environment.json'
const registry = JSON.parse(readFileSync(REG_PATH, 'utf8'))

const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16)
// lista recursiva de arquivos do vendor (a verdade do que precisa ser instalado)
const walk = (dir, base = dir) => {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full, base))
    else out.push(relative(base, full))
  }
  return out.sort()
}
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts })

// Em CI o motor e as cópias instaladas não existem por definição (.claude/ é gitignored e o runner
// não instala skills). O que CI pode — e deve — verificar é o VENDOR no repositório e o registro.
const CI = !!(process.env.CI || process.env.GITHUB_ACTIONS)

const results = []
const ok = (id, msg) => results.push({ level: 'ok', id, msg })
const info = (id, msg) => results.push({ level: 'info', id, msg })
const warn = (id, msg) => results.push({ level: 'warn', id, msg })
const fail = (id, msg) => results.push({ level: 'fail', id, msg })

// ───────────────────────────────────────────── 1. motor GSD
const motorDir = registry.agent_motor.target_dir
const motorVersionFile = join(motorDir, 'VERSION')
const motorLocal = existsSync(motorVersionFile)
const motorVersion = motorLocal ? readFileSync(motorVersionFile, 'utf8').trim() : null
const motorGlobal = existsSync(join(homedir(), '.claude/gsd-core/VERSION'))

if (CI) {
  info('E1', 'motor GSD não é verificado em CI (instalação por sessão)')
  info('E2', 'motor GSD global não é verificado em CI')
} else if (motorLocal) {
  if (motorVersion === registry.agent_motor.version) ok('E1', `motor GSD local ${motorVersion}`)
  else warn('E1', `motor GSD local ${motorVersion} ≠ registro ${registry.agent_motor.version} (atualize o registro ou o motor)`)
} else {
  fail('E1', 'motor GSD ausente em .claude/gsd-core — rode: node scripts/gsd/bootstrap-env.mjs --install')
}
if (!CI) {
  if (motorGlobal) ok('E2', 'motor GSD global instalado')
  else warn('E2', 'motor GSD global ausente (só o local está ativo)')
}

// ───────────────────────────────────────────── 2. skills vendorizadas
const skillReport = []
for (const skill of registry.skills ?? []) {
  const vendor = skill.vendor_dir
  const dest = skill.install_to
  const files = skill.files?.length ? skill.files : existsSync(vendor) ? walk(vendor) : []
  const missingVendor = files.filter((f) => !existsSync(join(vendor, f)))
  if (missingVendor.length) {
    fail('E3', `${skill.name}: vendor ausente em ${vendor} (${missingVendor.join(', ')})`)
    continue
  }
  const destMissing = files.filter((f) => !existsSync(join(dest, f)))
  if (destMissing.length) {
    // Em CI a cópia instalada não existe (gitignored): o que importa é o vendor estar íntegro.
    if (CI) info('E3', `${skill.name}: vendor presente (cópia instalada não é verificada em CI)`)
    else warn('E3', `${skill.name}: não instalada em ${dest} — rode --install`)
  } else {
    const drift = files.filter((f) => sha(join(vendor, f)) !== sha(join(dest, f)))
    if (drift.length) warn('E3', `${skill.name}: instalada, mas ${drift.join(', ')} difere do vendor (rode --install para sincronizar)`)
    else ok('E3', `${skill.name}: instalada e idêntica ao vendor`)
  }
  skillReport.push({ name: skill.name, vendor, dest, files })
}

// ───────────────────────────────────────────── 2.1 hook de runtime (SessionStart)
const runtimeHook = registry.session_start?.runtime_hook
const settingsPath = runtimeHook?.target ?? '.claude/settings.json'
const hookCommand = runtimeHook?.command ?? 'node scripts/gsd/session-start.mjs --quiet'
const hookInstalled = () => {
  if (!existsSync(settingsPath)) return false
  try {
    const cfg = JSON.parse(readFileSync(settingsPath, 'utf8'))
    const list = cfg.hooks?.[runtimeHook?.event ?? 'SessionStart'] ?? []
    return JSON.stringify(list).includes('session-start.mjs')
  } catch {
    return false
  }
}
const prePush = '.git/hooks/pre-push'
const prePushInstalado = () => existsSync(prePush) && readFileSync(prePush, 'utf8').includes('pre-pr.mjs')
const postMerge = '.git/hooks/post-merge'
const postMergeInstalado = () => existsSync(postMerge) && readFileSync(postMerge, 'utf8').includes('post-pr.mjs')
if (!CI) {
  if (prePushInstalado()) ok('E4b', 'hook pre-push instalado (fecha o ciclo antes do PR)')
  else warn('E4b', 'hook pre-push ausente — rode --install (barra push sem handoff fresco)')
  if (postMergeInstalado()) ok('E4c', 'hook post-merge instalado (realinha handoff e reabre a sessão)')
  else warn('E4c', 'hook post-merge ausente — rode --install (ciclo não fecha sozinho após o merge)')
}
if (CI) info('E4', 'hook de runtime não é verificado em CI')
else if (hookInstalled()) ok('E4', `hook SessionStart instalado (${settingsPath})`)
else warn('E4', `hook SessionStart ausente em ${settingsPath} — rode --install (verifica o ambiente a cada sessão)`)

// ───────────────────────────────────────────── 3. toolchain
try {
  const nodeV = process.version.replace(/^v/, '')
  const major = Number(nodeV.split('.')[0])
  if (major >= 20) ok('E5', `Node ${nodeV}`)
  else fail('E5', `Node ${nodeV} < 20 (mínimo do projeto)`)
} catch {
  warn('E5', 'não consegui ler a versão do Node')
}
(existsSync('node_modules') ? ok : warn)(
  'E6',
  existsSync('node_modules')
    ? 'dependências presentes (node_modules)'
    : 'dependências ausentes — instale antes de testar/buildar (ver docs/gsd/AMBIENTE.md)',
)

// ───────────────────────────────────────────── ações
if (INSTALL) {
  if (!motorLocal || GLOBAL) {
    console.log('[bootstrap] instalando motor GSD...')
    try {
      run('npx', ['-y', '@opengsd/gsd-core@latest', '--claude', '--local'])
      if (GLOBAL) run('npx', ['-y', '@opengsd/gsd-core@latest', '--claude', '--global'])
    } catch (err) {
      console.error(`[bootstrap] falha ao instalar o motor: ${String(err.stderr ?? err.message).slice(0, 300)}`)
    }
  }
  // hook de runtime: garante que a abertura de sessão rode sozinha
  try {
    const cfg = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) : {}
    cfg.hooks = cfg.hooks ?? {}
    const event = runtimeHook?.event ?? 'SessionStart'
    const list = Array.isArray(cfg.hooks[event]) ? cfg.hooks[event] : []
    const jaTem = JSON.stringify(list).includes('session-start.mjs')
    if (!jaTem) {
      list.push({ hooks: [{ type: 'command', command: hookCommand }] })
      cfg.hooks[event] = list
      mkdirSync(dirname(settingsPath), { recursive: true })
      writeFileSync(settingsPath, `${JSON.stringify(cfg, null, 2)}\n`)
      console.log(`[bootstrap] hook ${event} → ${settingsPath}`)
    } else {
      console.log(`[bootstrap] hook ${event} já presente`)
    }
  } catch (err) {
    console.warn(`[bootstrap] não consegui registrar o hook de runtime: ${String(err.message).slice(0, 120)}`)
  }

  // hook pre-push: o ciclo tem de fechar (handoff) antes do PR
  try {
    if (!CI) {
      mkdirSync('.git/hooks', { recursive: true })
      const prePushPath = '.git/hooks/pre-push'
      const corpo = '#!/bin/sh\n# GSD: barra push quando o handoff não descreve o código atual.\n# Instalado por scripts/gsd/bootstrap-env.mjs --install.\nexec node scripts/gsd/pre-pr.mjs --pre-push\n'
      const atual = existsSync(prePushPath) ? readFileSync(prePushPath, 'utf8') : ''
      if (atual.includes('pre-pr.mjs')) {
        console.log('[bootstrap] hook pre-push já presente')
      } else if (atual.trim() && !atual.includes('pre-pr.mjs')) {
        console.warn(`[bootstrap] ${prePushPath} já existe e não é nosso — preservado (rode: node scripts/gsd/pre-pr.mjs --pre-push manualmente)`)
      } else {
        writeFileSync(prePushPath, corpo, { mode: 0o755 })
        console.log('[bootstrap] hook pre-push → .git/hooks/pre-push')
      }
    }
  } catch (err) {
    console.warn(`[bootstrap] não consegui instalar o hook pre-push: ${String(err.message).slice(0, 120)}`)
  }

  // hook post-merge: depois de mesclar, o handoff é realinhado e a abertura roda
  try {
    if (!CI) {
      const postPath = '.git/hooks/post-merge'
      const corpo = '#!/bin/sh\n# GSD: ao integrar o main mesclado, refaz o handoff e reporta a abertura.\n# Instalado por scripts/gsd/bootstrap-env.mjs --install. Nunca bloqueia o merge.\nexec node scripts/gsd/post-pr.mjs --after-merge --quiet || true\n'
      const atual = existsSync(postPath) ? readFileSync(postPath, 'utf8') : ''
      if (atual.includes('post-pr.mjs')) {
        console.log('[bootstrap] hook post-merge já presente')
      } else if (atual.trim()) {
        console.warn(`[bootstrap] ${postPath} já existe e não é nosso — preservado`)
      } else {
        writeFileSync(postPath, corpo, { mode: 0o755 })
        console.log('[bootstrap] hook post-merge → .git/hooks/post-merge')
      }
    }
  } catch (err) {
    console.warn(`[bootstrap] não consegui instalar o hook post-merge: ${String(err.message).slice(0, 120)}`)
  }

  for (const s of skillReport) {
    mkdirSync(s.dest, { recursive: true })
    cpSync(s.vendor, s.dest, { recursive: true })
    console.log(`[bootstrap] skill ${s.name} → ${s.dest}`)
  }
  console.log('[bootstrap] concluído. Rode --check para confirmar.')
  process.exit(0)
}

if (UPDATE) {
  const motorNow = existsSync(motorVersionFile) ? readFileSync(motorVersionFile, 'utf8').trim() : registry.agent_motor.version
  registry.agent_motor.version = motorNow
  registry.updated_at = new Date().toISOString().slice(0, 10)
  for (const skill of registry.skills ?? []) {
    if (!existsSync(skill.vendor_dir)) continue
    skill.files = walk(skill.vendor_dir)
    skill.hashes = Object.fromEntries(skill.files.map((f) => [f, sha(join(skill.vendor_dir, f))]))
  }
  writeFileSync(REG_PATH, `${JSON.stringify(registry, null, 2)}\n`)
  console.log(`[bootstrap] registro atualizado: ${REG_PATH}`)
  process.exit(0)
}

// ───────────────────────────────────────────── relatório
const icon = { ok: '✅', warn: '⚠️', fail: '❌', info: 'ℹ️' }
for (const r of results) console.log(`  ${icon[r.level]} ${r.id} ${r.msg}`)
const fails = results.filter((r) => r.level === 'fail').length
const warns = results.filter((r) => r.level === 'warn').length
console.log('')
console.log(`  ${fails} falha(s) · ${warns} aviso(s) · ${results.filter((r) => r.level === 'ok').length} ok`)
if (fails) console.log('  próximo passo: node scripts/gsd/bootstrap-env.mjs --install')
if (CHECK && fails) process.exit(1)
