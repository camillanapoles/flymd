/**
 * Fase 4 (04-01) — rede de testes do alvo "links do preview" antes de mexer em `main.ts`.
 *
 * Estas 6 funções moravam soltas em `main.ts` (~70 linhas, sem teste). Elas decidem **qual arquivo o
 * usuário abre ao clicar num link do preview** — ou seja, um erro aqui abre o documento errado ou não
 * abre nada, e nenhuma tela mostra erro.
 *
 * A extração preservou o comportamento **caractere a caractere** (inclusive o
 * `preferBackslash` que o `fileUrlToPreviewPath` herdava por ler `currentFilePath` de dentro do
 * `normalizePreviewFsPath`); agora ele é um parâmetro explícito. Os casos abaixo foram escolhidos para
 * travar exatamente os pontos em que uma "simplificação" futura mudaria conduta:
 *
 *  - `..` que sobe acima da raiz **não** é aparado quando há prefixo (`/a/../../b` → `/b`, e
 *    `rel/../../x` → `../x`)
 *  - UNC (`//host/share`) mantém o share e não deixa `..` comer o host
 *  - `%` inválido não lança (o link continua abrindo)
 *  - `file://` com host (`file://servidor/share/a.md`) vira caminho UNC
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  decodePreviewHrefPath,
  fileUrlToPreviewPath,
  isPreviewHashLink,
  normalizePreviewAnchorText,
  normalizePreviewFsPath,
  stripPreviewHrefSuffix,
} from '../src/core/previewLinks.ts'

test('decodePreviewHrefPath: decodifica e não lança com % inválido', () => {
  assert.equal(decodePreviewHrefPath('notas%20de%20aula.md'), 'notas de aula.md')
  assert.equal(decodePreviewHrefPath('a%2Fb.md'), 'a/b.md')
  assert.equal(decodePreviewHrefPath('100%'), '100%')       // decodeURIComponent lança → decodeURI também → devolve cru
  assert.equal(decodePreviewHrefPath('%E0%A4%A'), '%E0%A4%A')
})

test('stripPreviewHrefSuffix: corta query e hash, o que vier primeiro', () => {
  assert.equal(stripPreviewHrefSuffix('doc.md?x=1#top'), 'doc.md')
  assert.equal(stripPreviewHrefSuffix('doc.md#top?x=1'), 'doc.md')
  assert.equal(stripPreviewHrefSuffix('doc.md'), 'doc.md')
  assert.equal(stripPreviewHrefSuffix(''), '')
})

test('normalizePreviewFsPath: normaliza separadores e . / ..', () => {
  assert.equal(normalizePreviewFsPath('a\\b\\c.md'), 'a/b/c.md')
  assert.equal(normalizePreviewFsPath('./a/./b/../c.md'), 'a/c.md')
  assert.equal(normalizePreviewFsPath('   '), '')
})

test('normalizePreviewFsPath: raízes absolutas, drive e UNC', () => {
  assert.equal(normalizePreviewFsPath('/home/fly/a.md'), '/home/fly/a.md')
  assert.equal(normalizePreviewFsPath('/a/../../b.md'), '/b.md')          // não sobe acima da raiz
  assert.equal(normalizePreviewFsPath('C:\\notas\\a.md'), 'C:/notas/a.md')
  assert.equal(normalizePreviewFsPath('C:/'), 'C:/')
  assert.equal(normalizePreviewFsPath('\\\\srv\\share\\a.md'), '//srv/share/a.md')
})

test('normalizePreviewFsPath: relativo com .. preserva o excesso', () => {
  assert.equal(normalizePreviewFsPath('rel/../../x.md'), '../x.md')
  assert.equal(normalizePreviewFsPath('../a.md'), '../a.md')
})

test('normalizePreviewFsPath: preferBackslash só afeta drive e UNC', () => {
  assert.equal(normalizePreviewFsPath('C:/notas/a.md', true), 'C:\\notas\\a.md')
  assert.equal(normalizePreviewFsPath('//srv/share/a.md', true), '\\\\srv\\share\\a.md')
  assert.equal(normalizePreviewFsPath('/home/a.md', true), '/home/a.md')   // POSIX não muda
  assert.equal(normalizePreviewFsPath('a/b.md', true), 'a/b.md')
})

test('fileUrlToPreviewPath: file:// local, com drive, com host e protocolo estranho', () => {
  assert.equal(fileUrlToPreviewPath('file:///home/fly/a.md'), '/home/fly/a.md')
  assert.equal(fileUrlToPreviewPath('file:///C:/notas/a.md'), 'C:/notas/a.md')
  assert.equal(fileUrlToPreviewPath('file://servidor/share/a.md'), '//servidor/share/a.md')
  assert.equal(fileUrlToPreviewPath('file://servidor/share/a.md', true), '\\\\servidor\\share\\a.md')
  assert.equal(fileUrlToPreviewPath('https://exemplo.com/a.md'), null)
  assert.equal(fileUrlToPreviewPath('nao é url'), null)
})

test('normalizePreviewAnchorText e isPreviewHashLink', () => {
  assert.equal(normalizePreviewAnchorText('%E4%B8%AD%E6%96%87'), '中文')
  assert.equal(normalizePreviewAnchorText('%E0%A4%A'), '%E0%A4%A')
  assert.equal(normalizePreviewAnchorText(undefined), '')

  assert.equal(isPreviewHashLink('#topo'), true)
  assert.equal(isPreviewHashLink('  #topo  '), true)
  assert.equal(isPreviewHashLink('#'), false)
  assert.equal(isPreviewHashLink('doc.md#topo'), false)   // caminho + âncora: não é só âncora
  assert.equal(isPreviewHashLink(''), false)

  // Caracterização (não é o ideal, é o que o código faz): o teste é de **prefixo**, então
  // `#a#b` e `#com espaço` passam — o alvo depois não existe e o clique cai no fallback de arquivo.
  // Fica registrado como Nit do 04-01: endurecer para `/^#[^#\s]+$/` mudaria conduta em links
  // que hoje resolvem por prefixo; não fazer isso sem caso real.
  assert.equal(isPreviewHashLink('#a#b'), true)
  assert.equal(isPreviewHashLink('#com espaço'), true)
})
