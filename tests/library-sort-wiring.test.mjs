/**
 * Regressão do incremento 3.9: a ordenação da biblioteca precisa **chegar ao store**.
 *
 * Bug encontrado pelo typecheck (`TS2554`): `getLibrarySort`/`setLibrarySort` exigem o `store` como
 * primeiro argumento, mas todas as chamadas em `main.ts` o omitiam — com isso `getLibrarySort()` sempre
 * devolvia o default (`name_asc`) e `setLibrarySort(mode)` era um `return` silencioso. O usuário
 * escolhia a ordenação, a UI reordenava na hora e a preferência **nunca era gravada nem relida**.
 *
 * Este teste fixa o contrato: com store, lê/grava; sem store, cai no default sem lançar.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { getLibrarySort, setLibrarySort } from '../src/core/librarySort.ts'

const fakeStore = (inicial = {}) => {
  const dados = { ...inicial }
  return {
    dados,
    async get(k) {
      return dados[k]
    },
    async set(k, v) {
      dados[k] = v
    },
  }
}

test('lê a preferência salva quando recebe o store', async () => {
  const store = fakeStore({ librarySort: 'mtime_desc' })
  assert.equal(await getLibrarySort(store), 'mtime_desc')
})

test('sem store, cai no default em vez de lançar', async () => {
  assert.equal(await getLibrarySort(null), 'name_asc')
})

test('valor inválido no store cai no default', async () => {
  const store = fakeStore({ librarySort: 'chute' })
  assert.equal(await getLibrarySort(store), 'name_asc')
})

test('grava a escolha no store (antes era no-op silencioso)', async () => {
  const store = fakeStore()
  await setLibrarySort(store, 'name_desc')
  assert.equal(store.dados.librarySort, 'name_desc')
})

test('ida e volta: o que foi gravado é o que volta na leitura', async () => {
  const store = fakeStore()
  await setLibrarySort(store, 'mtime_asc')
  assert.equal(await getLibrarySort(store), 'mtime_asc')
})

test('setLibrarySort sem store não lança', async () => {
  await assert.doesNotReject(() => setLibrarySort(null, 'name_desc'))
})

// ───────────────────────────────────────────── guarda do sítio de chamada (o bug real do 3.9)

import { readFileSync } from 'node:fs'

test('main.ts nunca chama getLibrarySort/setLibrarySort sem o store', () => {
  const src = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')
  const semStore = [
    ...src.matchAll(/\bgetLibrarySort\(\s*\)/g),
    ...src.matchAll(/\bsetLibrarySort\(\s*(?!store)[a-zA-Z_]/g),
  ].map((m) => m[0])
  assert.deepEqual(
    semStore,
    [],
    `chamadas sem o store (preferência de ordenação seria ignorada): ${semStore.join(', ')}`,
  )
})
