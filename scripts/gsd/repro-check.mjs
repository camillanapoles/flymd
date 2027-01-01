#!/usr/bin/env node
/**
 * GSD · Juiz de reprodutibilidade de relatório (`repro-check`).
 *
 * Regra (doutrina de julgamento, 2027-01-01): **afirmação sem comando de reprodução é opinião.**
 * Um `.planning/reports/*.md` que se declara verificável com `<!-- repro: required -->` precisa:
 *
 *   1. ter uma seção de reprodução (`## … reprodu…`);
 *   2. citar `R<n>` em cada afirmação (via de regra, uma por item de §1/tabela de evidência);
 *   3. definir **cada** `R<n>` citado numa linha `| **R<n>** | comando | saída esperada |`, com
 *      comando em bloco de código (crase);
 *   4. não definir `R<n>` que ninguém cita (definição órfã = documentação morta).
 *
 * Uso: node scripts/gsd/repro-check.mjs [--json]
 * Exit: 0 tudo válido · 1 achados · 2 nada a verificar (nenhum relatório optou por entrar)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const JSON_OUT = process.argv.includes('--json')
const DIR = '.planning/reports'
const MARK = /<!--\s*repro:\s*required\s*-->/i

if (!existsSync(DIR)) {
  console.log(`[repro] ${DIR} não existe`)
  process.exit(2)
}

const arquivos = readdirSync(DIR).filter((f) => f.endsWith('.md'))
const achados = []
const resumo = []

for (const nome of arquivos) {
  const path = join(DIR, nome)
  const txt = readFileSync(path, 'utf8')
  const obrigatorio = MARK.test(txt)

  const citados = new Set([...txt.matchAll(/\bR(\d{1,2})\b/g)].map((m) => Number(m[1])))
  const definidos = new Set()
  for (const linha of txt.split('\n')) {
    const m = linha.match(/^\|\s*\*\*R(\d+)\*\*\s*\|(.*)\|\s*$/)
    if (!m) continue
    const corpo = m[2]
    if (!corpo.includes('`')) {
      achados.push({ path, tipo: 'sem-comando', id: `R${m[1]}`, msg: `R${m[1]} não tem comando em bloco de código` })
      continue
    }
    definidos.add(Number(m[1]))
  }

  const orfaos = [...definidos].filter((id) => !citados.has(id))
  const faltando = [...citados].filter((id) => !definidos.has(id))
  const temSecaoRepro = /^##\s+.*reprodu/im.test(txt)

  if (obrigatorio) {
    if (!temSecaoRepro) achados.push({ path, tipo: 'sem-secao', msg: 'declara `repro: required` mas não tem seção "## … reprodu…"' })
    if (!citados.size) achados.push({ path, tipo: 'sem-citacao', msg: 'nenhuma afirmação cita R<n>' })
    for (const id of faltando) achados.push({ path, tipo: 'citado-indefinido', id: `R${id}`, msg: `R${id} é citado mas não é definido na tabela de reprodução` })
  }
  for (const id of orfaos) {
    achados.push({ path, tipo: 'orfao', id: `R${id}`, msg: `R${id} é definido mas nenhuma afirmação o cita` })
  }

  resumo.push({
    path,
    obrigatorio,
    citados: [...citados].sort((a, b) => a - b),
    definidos: [...definidos].sort((a, b) => a - b),
    ok: !achados.some((a) => a.path === path),
  })
}

if (JSON_OUT) {
  console.log(JSON.stringify({ reports: resumo, findings: achados }, null, 2))
  process.exit(achados.length ? 1 : 0)
}

const obrigatorios = resumo.filter((r) => r.obrigatorio)
console.log(`[repro] ${resumo.length} relatório(s), ${obrigatorios.length} com reprodutibilidade exigida`)

for (const r of resumo) {
  if (!r.obrigatorio) continue
  const marca = r.ok ? '✅' : '❌'
  console.log(`  ${marca} ${r.path} · ${r.citados.length} citação(ões) · ${r.definidos.length} comando(s)`)
}

if (achados.length) {
  for (const a of achados) console.log(`  ❌ ${a.path}: ${a.msg}`)
  console.log(`\n[repro] ${achados.length} achado(s). Cada afirmação precisa de um R<n> com comando e saída esperada.`)
  process.exit(1)
}

if (!obrigatorios.length) {
  console.log('[repro] nenhum relatório declara `<!-- repro: required -->` — nada a cobrar')
  process.exit(2)
}

console.log('[repro] ok — todas as afirmações têm comando de reprodução')
