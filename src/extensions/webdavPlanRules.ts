/**
 * Regras puras de decisão do plano de sincronização WebDAV.
 *
 * Existem para que a política "quando apagar um arquivo local?" seja **testável sem servidor**.
 * A lógica original vivia inline dentro de `webdavSync.ts` (arquivo de 149 KB, sem teste), onde uma
 * mudança de uma linha podia apagar dados de usuário sem que nenhum teste percebesse.
 *
 * Fonte da verdade do comportamento: `tests/webdav-plan-rules.test.mjs`.
 * Contexto da decisão: `.planning/decisions/2027-01-01-webdav-p1-vs-typecheck.md`.
 */

export type LocalDeleteStrategy = 'auto' | 'keep' | 'ask'

/** Resultado da análise de um arquivo que existe localmente e não existe no remoto. */
export type LocalMissingDecision =
  | 'keep' // 'keep': o usuário escolheu nunca apagar local
  | 'ask' // 'ask': perguntar ao usuário
  | 'delete-local' // 'auto' + nunca sincronizado? não: 'auto' + local inalterado desde o último sync
  | 'keep-modified' // conflito: local mudou depois do último sync → preservar
  | 'upload-new' // nunca sincronizado → enviar como novo

export interface LocalMissingInput {
  /** Já existe registro do último sync para esta chave? */
  hasLast: boolean
  strategy?: LocalDeleteStrategy | string | null
  /** Hash do arquivo local agora */
  localHash?: string | null
  /** Hash registrado no último sync */
  lastHash?: string | null
}

/**
 * Decide o que fazer quando o arquivo existe localmente e não aparece no remoto.
 *
 * Regra de ouro preservada do comportamento original: **só apaga local quando há prova de que o
 * remoto é a fonte de verdade (já sincronizado) e o local não mudou depois disso.**
 */
export function decideLocalMissingRule(input: LocalMissingInput): LocalMissingDecision {
  const { hasLast, strategy, localHash, lastHash } = input

  if (!hasLast) return 'upload-new' // nunca sincronizado → é arquivo novo, não arquivo apagado

  const chosen = (strategy ?? 'auto') as LocalDeleteStrategy
  if (chosen === 'keep') return 'keep'
  if (chosen === 'ask') return 'ask'

  const localUnchanged = (localHash ?? '') === (lastHash ?? '')
  return localUnchanged ? 'delete-local' : 'keep-modified'
}

export interface EmptyRemoteInput {
  /** Quantos arquivos o scan remoto devolveu */
  remoteFiles: number
  /** Quantos arquivos o manifesto do último sync conhece */
  lastManifestFiles: number
  strategy?: LocalDeleteStrategy | string | null
}

/**
 * "Remoto vazio" é suspeito quando o servidor respondeu com sucesso uma listagem **vazia** apesar de o
 * último sync ter conhecido arquivos. Nesse caso, seguir o plano normal marcaria todos os arquivos
 * locais como `delete-local` — ou seja, um servidor sem conteúdo (root errado, namespace recriado,
 * credencial sem permissão de listagem que retorna 200 vazio) apagaria a biblioteca do usuário.
 *
 * O scan já aborta quando a listagem **falha** (`listRemoteRecursively` lança). Esta guarda cobre o
 * caso oposto: listagem que *funciona* e volta vazia.
 */
export function isSuspiciousEmptyRemote(input: EmptyRemoteInput): boolean {
  const { remoteFiles, lastManifestFiles, strategy } = input
  if ((strategy ?? 'auto') !== 'auto') return false // 'keep'/'ask' não apagam sozinhos
  if (lastManifestFiles === 0) return false // primeira sincronização: nada a perder
  return remoteFiles === 0
}
