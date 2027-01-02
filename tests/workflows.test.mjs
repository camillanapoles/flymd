/**
 * Guarda dos workflows de CI/CD (`tests/workflows.test.mjs`).
 *
 * O APK e toda a gestão de CI/CD deste projeto acontecem **no GitHub Actions** — não há build local de
 * Android. Isso torna o YAML código de produção: um `uses:` sem pin, um job sem `timeout-minutes` ou um
 * `permissions` ausente não quebram nenhum teste de produto, mas mudam o que roda com acesso a segredos.
 *
 * As regras abaixo vêm do guia `github/awesome-copilot › instructions/github-actions-ci-cd-best-practices`
 * (actions pinadas, menor privilégio, cache por `hashFiles`, `fetch-depth: 1`, `retention-days`).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const dir = new URL('../.github/workflows/', import.meta.url)
const arquivos = readdirSync(dir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))
const ler = (f) => readFileSync(new URL(f, dir), 'utf8')

/** Quebra o YAML em blocos de job por indentação (`  <nome>:` com 4 espaços de corpo). */
function jobs(texto) {
  const linhas = texto.split('\n')
  const inicio = linhas.findIndex((l) => /^jobs:\s*$/.test(l))
  if (inicio === -1) return {}
  const out = {}
  let atual = null
  for (const linha of linhas.slice(inicio + 1)) {
    const m = linha.match(/^ {2}([A-Za-z0-9_-]+):\s*$/)
    if (m) {
      atual = m[1]
      out[atual] = []
      continue
    }
    if (atual) out[atual].push(linha)
  }
  return out
}

test('todo workflow do repositório continua YAML com nome e gatilho', () => {
  assert.ok(arquivos.length >= 8, `esperava os workflows do GSD, achei ${arquivos.length}`)
  for (const f of arquivos) {
    const texto = ler(f)
    assert.match(texto, /^name:\s*\S/m, `${f}: sem 'name:'`)
    assert.match(texto, /^on:/m, `${f}: sem 'on:'`)
  }
})

test('nenhuma action é usada por tag móvel — só por SHA de 40 caracteres', () => {
  const soltas = []
  for (const f of arquivos) {
    for (const m of ler(f).matchAll(/uses:\s*([^\s#]+)/g)) {
      const ref = m[1]
      if (ref.startsWith('./')) continue // action local do próprio repo
      if (!/@[0-9a-f]{40}$/.test(ref)) soltas.push(`${f}: ${ref}`)
    }
  }
  assert.deepEqual(soltas, [], `actions sem pin por SHA:\n${soltas.join('\n')}`)
})

test('todo job declara timeout-minutes (build travado não come 6h de runner)', () => {
  for (const f of arquivos) {
    for (const [nome, corpo] of Object.entries(jobs(ler(f)))) {
      // job que CHAMA outro workflow (`uses:` no nível do job) não aceita `timeout-minutes`:
      // o limite pertence ao workflow reaproveitado, que é verificado por si só.
      if (corpo.some((l) => /^\s{4}uses:/.test(l))) continue
      assert.ok(
        corpo.some((l) => /^\s{4}timeout-minutes:\s*\d+/.test(l)),
        `${f} › job ${nome}: sem timeout-minutes`,
      )
    }
  }
})

test('job reutilizável não declara chaves proibidas (timeout-minutes)', () => {
  for (const f of arquivos) {
    for (const [nome, corpo] of Object.entries(jobs(ler(f)))) {
      if (!corpo.some((l) => /^\s{4}uses:/.test(l))) continue
      assert.ok(
        !corpo.some((l) => /^\s{4}timeout-minutes:/.test(l)),
        `${f} › job ${nome}: workflow reutilizável não aceita timeout-minutes`,
      )
    }
  }
})

test('workflows que tocam segredos declaram permissions e concurrency', () => {
  for (const f of arquivos) {
    const texto = ler(f)
    if (!/secrets\./.test(texto)) continue
    assert.match(texto, /^permissions:\s*$/m, `${f}: usa secrets mas não declara 'permissions:'`)
    assert.match(texto, /^concurrency:\s*$/m, `${f}: usa secrets mas não declara 'concurrency:'`)
  }
})

test('nenhum workflow imprime segredo em log', () => {
  for (const f of arquivos) {
    const texto = ler(f)
    const vazando = texto
      .split('\n')
      .filter((l) => /echo|printf/.test(l) && /secrets\.\w+/.test(l))
    assert.deepEqual(vazando, [], `${f}: linha de log citando secrets diretamente`)
  }
})

test('o workflow do Android builda a TRILHA (não a main) e publica artefato com sha256', () => {
  const texto = ler('android-build.yml')
  // a lane é input com default fork/android: sem isso o job buildaria a main, que não tem o app mobile
  assert.match(texto, /lane:[\s\S]{0,200}default:\s*'fork\/android'/)
  assert.match(texto, /ref:\s*\$\{\{\s*github\.event\.inputs\.ref \|\| github\.event\.inputs\.lane/)
  // evidência do artefato: hash + resumo do job
  assert.match(texto, /sha256sum/)
  assert.match(texto, /upload-artifact@[0-9a-f]{40}/)
  assert.match(texto, /retention-days:\s*\d+/)
  // sem keystore o release avisa em vez de falhar silenciosamente ou publicar APK não assinado
  assert.match(texto, /ANDROID_KEYSTORE_BASE64/)
  assert.match(texto, /::warning::/)
})
