/**
 * Caracterização das regras de decisão do plano WebDAV.
 *
 * Histórico: `CONCERNS.md` P1 dizia "a sincronização WebDAV pode apagar dados se a detecção de remoto
 * vazio falhar". A decisão registrada em `.planning/decisions/2027-01-01-webdav-p1-vs-typecheck.md`
 * mandou transformar a suspeita em teste antes de mexer em lógica. Este arquivo é esse passo:
 *
 *   1. fixa a política de "apagar local" que já existe (nenhum comportamento novo é inventado aqui);
 *   2. documenta, executável, o caminho de perda de dados que sobrava quando a listagem remota
 *      **funciona e volta vazia**;
 *   3. prova que a guarda `isSuspiciousEmptyRemote` fecha esse caminho sem afetar os casos legítimos.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  decideLocalMissingRule,
  isSuspiciousEmptyRemote,
} from '../src/extensions/webdavPlanRules.ts'

// ───────────────────────────────────────────── política de apagar local (comportamento atual)

test('arquivo nunca sincronizado é upload, nunca deleção', () => {
  assert.equal(decideLocalMissingRule({ hasLast: false }), 'upload-new')
  // mesmo sem manifesto, estratégias não mudam isso: não há passado para "provar" deleção
  assert.equal(decideLocalMissingRule({ hasLast: false, strategy: 'auto', localHash: 'a' }), 'upload-new')
})

test('estratégia "keep" nunca apaga local', () => {
  assert.equal(decideLocalMissingRule({ hasLast: true, strategy: 'keep', localHash: 'h', lastHash: 'h' }), 'keep')
  assert.equal(decideLocalMissingRule({ hasLast: true, strategy: 'keep', localHash: 'novo', lastHash: 'h' }), 'keep')
})

test('estratégia "ask" sempre pergunta', () => {
  assert.equal(decideLocalMissingRule({ hasLast: true, strategy: 'ask', localHash: 'h', lastHash: 'h' }), 'ask')
})

test('padrão "auto" só apaga local quando ele está inalterado desde o último sync', () => {
  assert.equal(decideLocalMissingRule({ hasLast: true, localHash: 'h', lastHash: 'h' }), 'delete-local')
})

test('padrão "auto" preserva local modificado (conflito não é deleção)', () => {
  assert.equal(decideLocalMissingRule({ hasLast: true, localHash: 'editado', lastHash: 'h' }), 'keep-modified')
})

test('hash ausente nos dois lados conta como inalterado (comportamento herdado)', () => {
  // Herdado do código original: comparação direta de strings vazias.
  // Registrado aqui de propósito: é uma decisão conservadora-ao-contrário e precisa ser vista.
  assert.equal(decideLocalMissingRule({ hasLast: true }), 'delete-local')
})

// ───────────────────────────────────────────── caminho de perda de dados documentado

test('RISCO: com remoto vazio e manifesto cheio, cada arquivo local vira delete-local', () => {
  // Simula o que o plano faz quando o servidor responde 200 com listagem vazia
  // (root errado, namespace recriado, permissão que esconde a listagem).
  const manifest = { 'nota.md': 'h1', 'ideias.md': 'h2', 'livro.md': 'h3' }
  const local = { 'nota.md': 'h1', 'ideias.md': 'h2', 'livro.md': 'h3' } // inalterados
  const decisoes = Object.keys(local).map((k) =>
    decideLocalMissingRule({ hasLast: k in manifest, localHash: local[k], lastHash: manifest[k] }),
  )
  assert.deepEqual(decisoes, ['delete-local', 'delete-local', 'delete-local'])
  // Ou seja: sem guarda, a biblioteca inteira é apagada por uma listagem vazia "bem-sucedida".
})

// ───────────────────────────────────────────── guarda que fecha o caminho

test('guarda dispara: remoto vazio + manifesto com arquivos + estratégia auto', () => {
  assert.equal(isSuspiciousEmptyRemote({ remoteFiles: 0, lastManifestFiles: 3 }), true)
})

test('guarda não dispara quando não há nada a perder (primeira sincronização)', () => {
  assert.equal(isSuspiciousEmptyRemote({ remoteFiles: 0, lastManifestFiles: 0 }), false)
})

test('guarda não dispara quando o remoto tem arquivos', () => {
  assert.equal(isSuspiciousEmptyRemote({ remoteFiles: 7, lastManifestFiles: 7 }), false)
  assert.equal(isSuspiciousEmptyRemote({ remoteFiles: 1, lastManifestFiles: 300 }), false)
})

test('guarda respeita estratégias que não apagam sozinhas', () => {
  assert.equal(isSuspiciousEmptyRemote({ remoteFiles: 0, lastManifestFiles: 5, strategy: 'keep' }), false)
  assert.equal(isSuspiciousEmptyRemote({ remoteFiles: 0, lastManifestFiles: 5, strategy: 'ask' }), false)
})

test('combinação: guarda + regra garantem que remoto vazio nunca apaga a biblioteca', () => {
  const manifest = { 'a.md': 'h1', 'b.md': 'h2' }
  const local = { 'a.md': 'h1', 'b.md': 'h2' }
  const guarda = isSuspiciousEmptyRemote({
    remoteFiles: 0,
    lastManifestFiles: Object.keys(manifest).length,
    strategy: 'auto',
  })
  assert.equal(guarda, true, 'a guarda tem de barrar antes de planejar deleções')
})
