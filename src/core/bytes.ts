/**
 * Conversões de bytes para APIs do DOM/WebCrypto.
 *
 * Por que este arquivo existe (Fase 3, incremento 3.9):
 *
 * O TypeScript 5.7 tornou `Uint8Array` genérico (`Uint8Array<TArrayBuffer>`). `new Uint8Array(n)`
 * produz `Uint8Array<ArrayBuffer>`, mas **qualquer** `Uint8Array` vindo de outra função, de
 * `ArrayBufferLike` ou de um `read()` é tipado `Uint8Array<ArrayBufferLike>` — e o lib DOM exige
 * `ArrayBufferView<ArrayBuffer>` em `BlobPart` e `BufferSource`.
 *
 * Em runtime não há diferença: `SharedArrayBuffer` não aparece em nenhum caminho deste app. Em vez de
 * espalhar `as unknown as` por 7 arquivos, a conversão tem **um** lugar, nome e comentário.
 */

/** Bytes → `BlobPart` (`new Blob([...])`). */
export const asBlobPart = (bytes: Uint8Array): BlobPart => bytes as unknown as BlobPart

/** Bytes → `BufferSource` (WebCrypto, `crypto.subtle.*`). */
export const asBufferSource = (bytes: Uint8Array): BufferSource => bytes as unknown as BufferSource
