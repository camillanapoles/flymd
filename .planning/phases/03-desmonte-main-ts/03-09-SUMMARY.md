# Incremento 3.9 — `TS2322` / `TS1345` / `TS2554` / `TS7006` (dívida de forma)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Decisão:** `DEC-20270101-f3-tipos-vs-extracao-f4`
**Resultado:** `tsc` **31 → 7** · os 4 códigos do escopo **23 → 0** · `npm test` **32/32** (7 novos) · `build` verde

## O achado que valeu o incremento: a ordenação da biblioteca não funcionava

Os `TS2554` ("expected N arguments, got M") apontavam para chamadas como `getLibrarySort()` —
e a assinatura é `getLibrarySort(store: Store | null)`. Em **todas** as chamadas o `store` era omitido:

| Chamada | O que acontecia de verdade |
|---|---|
| `getLibrarySort()` (2 sítios de init/refresh) | `store` = `undefined` → `if (!store) return 'name_asc'` → **preferência salva ignorada** |
| `setLibrarySort(mode)` (menu de ordenação) | `store` = a própria string do modo → `if (!store) return` → **nada era gravado** |

Ou seja: o usuário escolhia a ordenação, a árvore reordenava na hora e a escolha **desaparecia no
próximo boot** — sem erro visível, porque o `catch` de cada função engolia. É o terceiro bug silencioso
que a dívida de tipos expõe (depois do TDZ mascarado do 03-03 e do F12 morto do 03-07).

**Correção:** passar `store` nos 4 sítios. E um teste que **falha no código antigo**:

```
$ git stash && npm test   → 31 pass / 1 fail   (guarda de sítio de chamada)
$ npm test                → 32 pass / 0 fail
```

## Os outros grupos

| Grupo | Sítios | Causa | Correção |
|---|---:|---|---|
| `TS2322` | 8 | TS 5.7 tornou `Uint8Array` genérico: `Uint8Array<ArrayBufferLike>` não é `BlobPart`/`BufferSource` | helpers `asBlobPart` / `asBufferSource` em `src/core/bytes.ts` (uma conversão, um nome, um comentário) |
| `TS1345` | 6 | callback tipado `() => void` testado por truthiness (o runtime devolve `Promise` e o `.catch` existia para isso) | mapa `() => unknown`, `UnwatchFn` lido como `unknown` — o guard passa a ser coerente |
| `TS7006` | 4 | parâmetros implícitos em callbacks de `any` | `(_ctx: any)`, `(markdown: string)`, `(t: MediaStreamTrack)` |
| `TS2554` (3º) | 1 | `refreshStatus(evento)` — a função não recebe argumento (o próprio comentário já dizia) | `refreshStatus()` |

## Revisão pela skill `code-review`

**Tier:** *Code* · **Head revisado:** `sha256` do diff pré-commit · **Revisor independente:** ❌ não
disponível (mesma família) → lentes na mesma thread, resultado declarado **same-family only**.

| Lente | Verificação | Resultado |
|---|---|---|
| Reference-comparison (WebCrypto/Blob) | os casts são no-op? | `Blob([asBlobPart(bytes)])` → 4 bytes; `PBKDF2` + `AES-GCM` com `asBufferSource` → 20 bytes de ciphertext ✔ |
| Adversarial | o fix do sort pode reordenar a árvore sem o usuário pedir? | sim, e é o objetivo: agora a preferência **salva** vale no boot. Sem store (null) → `name_asc`, igual antes ✔ |
| Operacional | IO extra no boot? | 1 `store.get` a mais (já existia no caminho, era só não usado) ✔ |

**Veredito:** clean — 0 Critical, 0 Important. 1 Nit: `asBlobPart`/`asBufferSource` escondem
`ArrayBufferLike`; documentado no módulo e inofensivo (não há `SharedArrayBuffer` em nenhum caminho).

## Próximo (3.10 — triagem, não correção cega)

7 erros restantes, todos singulares, cada um classificado como **bug** ou **aceito**:

| Arquivo | Código | Hipótese inicial |
|---|---|---|
| `pluginMenuManager.ts:361` | `TS1355` | `as const` aplicado a algo que não é literal — provável inofensivo |
| `i18n.ts:12` | `TS2551` | `navigator.userLanguage` (IE11) — código morto moderno |
| `main.ts:205` | `TS2440` | **import conflita com declaração local** — pode ser bug de fato |
| `main.ts:297` | `TS2306` | arquivo sem `export` importado como módulo — checar se é usado |
| `sourceLineNumbers.ts:336` | `TS2556` | spread em parâmetros — checar aridade real |
| `aboutOverlay.ts:15` | `TS2550` | `replaceAll` com `lib: ES2020` — só config de `lib` |
| `s3.ts:48` | `TS2769` | overload de fetch/hash — checar tipo |
