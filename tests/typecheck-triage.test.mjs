/**
 * Regressão do incremento 3.10 — triagem dos 7 erros de tipo restantes da Fase 3.
 *
 * Diferente dos incrementos anteriores, 3.10 **fecha** a subtrilha de tipos: os 7 erros que sobravam
 * foram classificados um a um em "bug real" ou "ruído aceito". Este arquivo fixa o que era bug:
 *
 *  - `TS2440` (`main.ts`) — havia **duas** implementações de `isLikelyLocalPath`: uma exportada por
 *    `src/core/pathUtils.ts` (a casa canônica, criada na extração) e outra declarada solta em
 *    `main.ts`. Vivia em conflito de declaração; qualquer correção futura numa cópia deixaria a outra
 *    para trás. A cópia local foi removida.
 *  - `TS2306` (`main.ts`) — `src/modes/sourcePreviewSplit.ts` é carregado por **efeito colateral**
 *    (`import('./modes/sourcePreviewSplit')`) e registra `window.flymd.flymdToggleSplitPreview`, mas
 *    não tinha nenhum `export`, ou seja, não era módulo para o TS. Sem essa garantia o import dinâmico
 *    fica sob suspeita: se alguém "limpar" o arquivo ou o import falhar, a view dividida some **sem
 *    erro visível** — o `.catch(...)` só faz `console.warn`.
 *
 * Os outros cinco erros eram ruído de `lib`/overload e estão justificados no SUMMARY do 3.10.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { isLikelyLocalPath } from '../src/core/pathUtils.ts'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('isLikelyLocalPath (casa canônica): reconhece os 4 formatos locais', () => {
  assert.equal(isLikelyLocalPath('C:\\Users\\fly\\doc.md'), true)   // drive Windows
  assert.equal(isLikelyLocalPath('D:/notas/doc.md'), true)          // drive com barra
  assert.equal(isLikelyLocalPath('\\\\servidor\\share\\a.md'), true) // UNC
  assert.equal(isLikelyLocalPath('/home/fly/a.md'), true)           // absoluto unix
})

test('isLikelyLocalPath: rejeita strings vazias e caminhos relativos/URLs', () => {
  assert.equal(isLikelyLocalPath(''), false)
  assert.equal(isLikelyLocalPath('   '), false)
  assert.equal(isLikelyLocalPath('docs/a.md'), false)
  assert.equal(isLikelyLocalPath('https://x.com/a.md'), false)
  assert.equal(isLikelyLocalPath(undefined), false)
})

test('main.ts não redeclara isLikelyLocalPath (a cópia local saiu; sobra só o import)', () => {
  const main = ler('src/main.ts')
  assert.match(main, /import \{[^}]*isLikelyLocalPath[^}]*\} from '\.\/core\/pathUtils'/)
  assert.doesNotMatch(
    main,
    /^\s*function isLikelyLocalPath\s*\(/m,
    'declaração local de isLikelyLocalPath voltou: conflita com o import (TS2440) e pode divergir da cópia de core/pathUtils',
  )
})

test('sourcePreviewSplit.ts é módulo (tem export) — o import dinâmico precisa disso', () => {
  const src = ler('src/modes/sourcePreviewSplit.ts')
  assert.match(src, /^\s*export\s*\{\s*\}\s*$/m, 'arquivo sem export não é módulo (TS2306)')
  // continua registrando a API consumida pelo menu de main.ts
  assert.match(src, /flymd\.flymdToggleSplitPreview\s*=/)
})

test('main.ts carrega o split preview em exatamente um sítio de import dinâmico', () => {
  const main = ler('src/main.ts')
  const sítios = main.match(/import\('\.\/modes\/sourcePreviewSplit'\)/g) ?? []
  assert.equal(sítios.length, 1)
})

test('aboutOverlay evitar replaceAll (o projeto compila com lib < ES2021)', () => {
  const src = ler('src/ui/aboutOverlay.ts')
  assert.doesNotMatch(src, /\.replaceAll\(/, 'replaceAll exige ES2021; use regex de 1 caractere')
})

test('s3.ts: HMAC passa por asBufferSource, sem depender de key.buffer', () => {
  const src = ler('src/uploader/s3.ts')
  assert.match(src, /from '\.\.\/core\/bytes'/)
  assert.match(src, /importKey\('raw',\s*asBufferSource\(/)
  assert.doesNotMatch(src, /key\.buffer/, 'key.buffer é ArrayBufferLike e não satisfaz BufferSource sob TS 5.7')
})
