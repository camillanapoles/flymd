/**
 * Fase 4 (04-02) — caminho do documento: `getParentDir`, `getPathName`, `isMarkdownLikeDocPath`.
 *
 * Estavam em `main.ts` (3 funções, 3 sítios de chamada, zero teste) e decidem coisas visíveis:
 * o nome da biblioteca temporária na UI e qual diretório vira raiz da árvore de arquivos quando o
 * usuário abre um `.md` solto. Erro aqui cria uma árvore apontando para o lugar errado — sem erro na tela.
 *
 * Comportamento **caracterizado**, não "melhorado": os casos estranhos (raiz sem pai, nome com espaço
 * à direita, `pdf` que NÃO é markdown-like) estão travados como são hoje.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { getParentDir, getPathName, isMarkdownLikeDocPath } from '../src/core/docPath.ts'

test('getParentDir: caminhos POSIX e Windows', () => {
  assert.equal(getParentDir('/home/fly/a.md'), '/home/fly')
  assert.equal(getParentDir('C:\\notas\\a.md'), 'C:\\notas')
  assert.equal(getParentDir('//srv/share/a.md'), '//srv/share')
})

test('getParentDir: raiz de drive mantém o separador (para rejuntar o caminho)', () => {
  assert.equal(getParentDir('C:\\a.md'), 'C:\\')
  assert.equal(getParentDir('C:/a.md'), 'C:/')
  assert.equal(getParentDir('C:\\') + 'a.md', 'C:\\a.md')
})

test('getParentDir: arquivo relativo ou na raiz não tem pai (string vazia)', () => {
  assert.equal(getParentDir('a.md'), '')
  assert.equal(getParentDir('/a.md'), '')
  assert.equal(getParentDir(''), '')
  assert.equal(getParentDir('   '), '')
})

test('getPathName: última parte, ignorando separadores finais', () => {
  assert.equal(getPathName('/home/fly/a.md'), 'a.md')
  assert.equal(getPathName('C:\\notas\\a.md'), 'a.md')
  assert.equal(getPathName('/home/fly/'), 'fly')
  assert.equal(getPathName('/home/fly///'), 'fly')
  assert.equal(getPathName('so-um-nome.md'), 'so-um-nome.md')
})

test('getPathName: sem nome devolve vazio; espaço à direita é preservado', () => {
  assert.equal(getPathName(''), '')
  assert.equal(getPathName('/'), '')
  // caracterização: só o começo é aparado (o caminho vem de `normalizePath(...).trim()` no chamador)
  assert.equal(getPathName('  /x/y.md  '), 'y.md  ')
})

test('isMarkdownLikeDocPath: md/markdown/txt em qualquer caixa', () => {
  assert.equal(isMarkdownLikeDocPath('a.md'), true)
  assert.equal(isMarkdownLikeDocPath('A.MD'), true)
  assert.equal(isMarkdownLikeDocPath('/x/b.markdown'), true)
  assert.equal(isMarkdownLikeDocPath('C:\\x\\c.txt'), true)
})

test('isMarkdownLikeDocPath: pdf NÃO é markdown-like, nem extensão composta', () => {
  // pdf abre no preview por outro caminho (`PREVIEW_LOCAL_DOC_EXT_RE`), não vira raiz de biblioteca
  assert.equal(isMarkdownLikeDocPath('d.pdf'), false)
  assert.equal(isMarkdownLikeDocPath('x.md.bak'), false)
  assert.equal(isMarkdownLikeDocPath('sem-extensao'), false)
  assert.equal(isMarkdownLikeDocPath(''), false)
  assert.equal(isMarkdownLikeDocPath(undefined), false)
})
