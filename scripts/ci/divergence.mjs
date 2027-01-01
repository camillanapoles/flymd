#!/usr/bin/env node
/**
 * Mede a divergência entre a trilha de produto (`main`) e a trilha Android (`fork/android`).
 *
 * Uso:
 *   node scripts/ci/divergence.mjs            # relatório legível
 *   node scripts/ci/divergence.mjs --json     # JSON (para tooling)
 *   node scripts/ci/divergence.mjs --strict   # exit 1 quando algum limite de policy.json for violado
 *
 * Limites ficam em `.github/gsd/policy.json` → `lanes`. Sem número, "está divergindo" é opinião.
 * Sem dependências externas: usa apenas git + Node puro.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const args = new Set(process.argv.slice(2))
const FLAG_JSON = args.has('--json')
const FLAG_STRICT = args.has('--strict')

const git = (cmd) => execFileSync('git', cmd, { encoding: 'utf8' }).trim()
const gitSafe = (cmd) => {
  try {
    return git(cmd)
  } catch {
    return ''
  }
}
const lines = (s) => (s ? s.split('\n').filter(Boolean) : [])

const policyPath = '.github/gsd/policy.json'
const policy = existsSync(policyPath) ? JSON.parse(readFileSync(policyPath, 'utf8')) : {}
const lanes = {
  base: 'origin/main',
  head: 'origin/fork/android',
  max_behind: 50,
  max_overlap_files: 60,
  max_main_ts_diff: 100,
  ...(policy.lanes ?? {}),
}

for (const ref of [lanes.base, lanes.head]) {
  if (!gitSafe(['rev-parse', '--verify', '--quiet', ref])) {
    console.error(
      `ERRO: ref "${ref}" não existe localmente.\n` +
        `Rode: git fetch origin ${lanes.base.replace(/^origin\//, '')} ${lanes.head.replace(/^origin\//, '')}`,
    )
    process.exit(2)
  }
}

let mergeBase
try {
  mergeBase = git(['merge-base', lanes.base, lanes.head])
} catch {
  console.error(`[divergence] sem base comum entre ${lanes.base} e ${lanes.head} (refs ausentes ou históricos não relacionados).`)
  console.error(`[divergence] rode: git fetch origin +refs/heads/main:refs/remotes/origin/main +refs/heads/fork/android:refs/remotes/origin/fork/android`)
  process.exit(2)
}
const mergeBaseDate = git(['log', '-1', '--format=%cs', mergeBase])
const aheadBase = Number(git(['rev-list', '--count', `${mergeBase}..${lanes.base}`]))
const aheadHead = Number(git(['rev-list', '--count', `${mergeBase}..${lanes.head}`]))

const filesBase = lines(git(['diff', '--name-only', mergeBase, lanes.base]))
const filesHead = lines(git(['diff', '--name-only', mergeBase, lanes.head]))
const overlap = filesBase.filter((f) => filesHead.includes(f))

const hotspots = overlap
  .map((file) => ({
    file,
    commits_base: Number(git(['rev-list', '--count', `${mergeBase}..${lanes.base}`, '--', file])),
    commits_head: Number(git(['rev-list', '--count', `${mergeBase}..${lanes.head}`, '--', file])),
  }))
  .sort((a, b) => b.commits_base + b.commits_head - (a.commits_base + a.commits_head))
  .slice(0, 10)

// Diff de src/main.ts entre as trilhas (proxy de "quanto a trilha Android mexeu na orquestração")
const mainTsDiff = Number(
  gitSafe(['diff', '--numstat', `${lanes.base}`, `${lanes.head}`, '--', 'src/main.ts'])
    .split('\t')
    .slice(0, 2)
    .reduce((acc, n) => acc + (Number.parseInt(n, 10) || 0), 0),
)

const breaches = []
if (aheadBase > lanes.max_behind) breaches.push(`behind=${aheadBase} > ${lanes.max_behind}`)
if (overlap.length > lanes.max_overlap_files)
  breaches.push(`arquivos em conflito=${overlap.length} > ${lanes.max_overlap_files}`)
if (mainTsDiff > lanes.max_main_ts_diff)
  breaches.push(`diff de src/main.ts=${mainTsDiff} > ${lanes.max_main_ts_diff}`)

const report = {
  base: lanes.base,
  head: lanes.head,
  merge_base: { sha: mergeBase, date: mergeBaseDate },
  behind: aheadBase,
  ahead: aheadHead,
  files_base: filesBase.length,
  files_head: filesHead.length,
  overlap_files: overlap.length,
  main_ts_diff_lines: mainTsDiff,
  hotspots,
  limits: {
    max_behind: lanes.max_behind,
    max_overlap_files: lanes.max_overlap_files,
    max_main_ts_diff: lanes.max_main_ts_diff,
  },
  breaches,
  healthy: breaches.length === 0,
}

if (FLAG_JSON) {
  console.log(JSON.stringify(report, null, 2))
} else {
  const status = report.healthy ? '✅ dentro dos limites' : '⚠️ limites violados'
  console.log(`# Divergência das trilhas — ${status}\n`)
  console.log(`base:       ${report.base}`)
  console.log(`head:       ${report.head}`)
  console.log(`separação:  ${report.merge_base.sha.slice(0, 8)} (${report.merge_base.date})`)
  console.log(`behind:     ${report.behind} commits de ${report.base} ausentes em ${report.head}`)
  console.log(`ahead:      ${report.ahead} commits próprios de ${report.head}`)
  console.log(`conflito:   ${report.overlap_files} arquivos tocados dos dois lados`)
  console.log(`src/main.ts: ${report.main_ts_diff_lines} linhas de diferença`)
  if (report.hotspots.length) {
    console.log('\n## Hotspots')
    console.log('| arquivo | commits base | commits trilha |')
    console.log('|---|---:|---:|')
    for (const h of report.hotspots) console.log(`| ${h.file} | ${h.commits_base} | ${h.commits_head} |`)
  }
  if (breaches.length) {
    console.log('\n## Limites violados')
    for (const b of breaches) console.log(`- ${b}`)
    console.log('\nPróximo passo: abrir onda de sincronização (ver `.planning/reports/ANDROID-LANE.md` §5).')
  }
}

const md = []
md.push(`## Divergência das trilhas: ${report.healthy ? 'ok' : 'atenção'}`)
md.push('')
md.push(`- \`behind\`: **${report.behind}** (limite ${lanes.max_behind})`)
md.push(`- arquivos em conflito: **${report.overlap_files}** (limite ${lanes.max_overlap_files})`)
md.push(`- \`src/main.ts\`: **${report.main_ts_diff_lines}** linhas (limite ${lanes.max_main_ts_diff})`)
if (breaches.length) {
  md.push('')
  md.push(`**Limites violados:** ${breaches.join('; ')}`)
}
writeFileSync('/tmp/divergence.md', md.join('\n'))

if (process.env.GITHUB_STEP_SUMMARY) {
  try {
    const fs = await import('node:fs')
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md.join('\n')}\n`)
  } catch {
    /* resumo é opcional */
  }
}
if (process.env.GITHUB_OUTPUT) {
  const fs = await import('node:fs')
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `breach=${breaches.length > 0}\n`)
}

if (FLAG_STRICT && breaches.length) process.exit(1)
