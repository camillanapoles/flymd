#!/usr/bin/env node
/**
 * GSD · Julgamento: registro e verificação de decisões.
 *
 * Baseado no skill `decision-review` (conorbronsdon/agent-skills, MIT — vendorizado em
 * `skills/decision-review/`): decisão sem premissa explícita não pode ser revisada depois, e decisão
 * sem gatilho de revisão vira mito. A regra aqui é: **na dúvida, julgue por escrito**.
 *
 * Uso:
 *   node scripts/gsd/decision.mjs new <slug> --title "..." [--tier T1] [--reversibility ...] [--review-by AAAA-MM-DD]
 *   node scripts/gsd/decision.mjs check          # valida registros + lista revisões vencidas
 *   node scripts/gsd/decision.mjs list --json    # para o digest/CI
 *
 * Tiers (ver docs/gsd/JULGAMENTO.md):
 *   T0 trivial e reversível  → decide e registra uma linha no STATE
 *   T1 relevante             → rubrica com pesos + contra-argumento + próximo passo reversível
 *   T2 irreversível/caro     → dois juízes adversariais + evidência citada + plano de reversão
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const cmd = argv[0]
const args = argv.slice(1)
const flag = (f, d = null) => {
  const i = args.indexOf(f)
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d
}
const has = (f) => args.includes(f)

const DIR = '.planning/decisions'
const today = new Date().toISOString().slice(0, 10)
const SECTIONS = [
  'Contexto',
  'Opções consideradas',
  'Critérios e pesos',
  'Julgamento',
  'Argumento mais forte contra a decisão',
  'Próximo passo reversível',
  'Gatilho de revisão',
]
const FIELDS = ['id', 'date', 'title', 'tier', 'status', 'reversibility', 'owner', 'review_by']

const list = () => {
  if (!existsSync(DIR)) return []
  return readdirSync(DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const text = readFileSync(join(DIR, f), 'utf8')
      const fm = text.startsWith('---') ? text.split('---')[1] ?? '' : ''
      const field = (k) => (fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) ?? [])[1]?.trim().replace(/^["']|["']$/g, '') ?? ''
      const missingSections = SECTIONS.filter((s) => !new RegExp(`^##\\s+${s}`, 'm').test(text))
      const missingFields = FIELDS.filter((k) => !field(k))
      const overdue = field('review_by') && field('review_by') < today && !/closed|reversed/i.test(field('status'))
      return {
        file: join(DIR, f),
        ...Object.fromEntries(FIELDS.map((k) => [k, field(k)])),
        missing_sections: missingSections,
        missing_fields: missingFields,
        overdue: Boolean(overdue),
        valid: missingSections.length === 0 && missingFields.length === 0,
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

if (cmd === 'new') {
  const slug = args.find((a) => !a.startsWith('--') && a !== flag('--title') && a !== flag('--tier') && a !== flag('--reversibility') && a !== flag('--review-by'))
  if (!slug) {
    console.error('uso: node scripts/gsd/decision.mjs new <slug> --title "..." [--tier T1]')
    process.exit(2)
  }
  const title = flag('--title', slug.replace(/-/g, ' '))
  const tier = (flag('--tier', 'T1') || 'T1').toUpperCase()
  const reversibility = flag('--reversibility', tier === 'T2' ? 'irreversível' : 'reversível')
  const reviewBy = flag('--review-by', new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10))
  const id = `DEC-${today.replace(/-/g, '')}-${slug}`
  const file = join(DIR, `${today}-${slug}.md`)
  if (existsSync(file)) {
    console.error(`[decision] já existe: ${file}`)
    process.exit(1)
  }
  mkdirSync(DIR, { recursive: true })
  const body = `---
id: ${id}
date: ${today}
title: ${title}
tier: ${tier}
status: open
reversibility: ${reversibility}
owner: ${process.env.GSD_OWNER || 'agente'}
review_by: ${reviewBy}
---

# ${title}

## Contexto

(qual dúvida, com que evidência e por que não é óbvia)

## Opções consideradas

| Opção | Custo | Risco | Efeito esperado |
|---|---|---|---|
| A | | | |
| B | | | |

## Critérios e pesos

| Critério | Peso | A | B | Nota |
|---|---:|---:|---:|---|
| impacto no usuário | 3 | | | |
| risco de regressão | 3 | | | |
| custo de execução | 2 | | | |
| reversibilidade | 2 | | | |

## Julgamento

(decisão + justificativa em 3 linhas)

## Argumento mais forte contra a decisão

(o melhor caso para a opção não escolhida — se você não consegue escrever, não julgou)

## Próximo passo reversível

(o menor passo que gera evidência e pode ser desfeito)

## Gatilho de revisão

- **Revisar em:** ${reviewBy}
- **Sinal que muda a decisão:** (número mensurável)
- **O que observar:** 
`
  writeFileSync(file, body)
  console.log(`[decision] criado: ${file} (tier ${tier}, revisão ${reviewBy})`)
  process.exit(0)
}

if (cmd === 'check' || cmd === 'list') {
  const items = list()
  if (has('--json')) {
    console.log(JSON.stringify({ total: items.length, invalid: items.filter((i) => !i.valid).length, overdue: items.filter((i) => i.overdue).length, items }, null, 2))
    process.exit(items.some((i) => !i.valid) ? 1 : 0)
  }
  if (!items.length) {
    console.log('[decision] nenhum registro em .planning/decisions/ (use: new <slug> --title "...")')
    process.exit(0)
  }
  let bad = 0
  for (const it of items) {
    const flags = []
    if (!it.valid) flags.push(`inválido: falta ${[...it.missing_fields, ...it.missing_sections.map((s) => `"## ${s}"`)].join(', ')}`)
    if (it.overdue) flags.push(`REVISÃO VENCIDA (${it.review_by})`)
    if (flags.length) bad++
    console.log(`  ${flags.length ? '❌' : '✅'} ${it.id} · ${it.tier} · ${it.status}${flags.length ? ` — ${flags.join(' | ')}` : ''}`)
  }
  console.log('')
  console.log(`  ${items.length} decisão(ões) · ${bad} com pendência`)
  process.exit(items.some((i) => !i.valid) ? 1 : 0)
}

console.error('uso: node scripts/gsd/decision.mjs new <slug> | check | list [--json]')
process.exit(2)
