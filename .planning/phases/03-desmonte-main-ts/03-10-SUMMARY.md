# Incremento 3.10 — triagem dos 7 restantes (fecha a subtrilha de tipos)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Decisão:** `DEC-20270101-f3-tipos-vs-extracao-f4`
**Resultado:** `tsc` **7 → 0** · `npm test` **39/39** (7 novos) · `build` verde **35,19 s** · baseline regravado em **0/0**
**Natureza:** 1 bug estrutural corrigido (duplicação), 1 contrato de módulo blindado, 5 ruídos de `lib`/overload resolvidos com justificativa — **nenhum** mascarado por `as any` solto.

## Triagem 1-a-1 (o ponto do incremento era classificar, não silenciar)

| Arquivo | Código | Classificação | O que era de fato | Correção |
|---|---|---|---|---|
| `src/main.ts:205` | `TS2440` | **bug estrutural** | *duas* implementações de `isLikelyLocalPath`: a exportada por `src/core/pathUtils.ts` (casa canônica criada na extração) **e** uma cópia solta em `main.ts:11230`. Corpos idênticos **hoje**; qualquer ajuste futuro numa cópia deixaria a outra para trás, e o `tsc` recusava o arquivo inteiro | removida a cópia local; sobra só o import |
| `src/main.ts:297` | `TS2306` | **contrato de módulo** | `src/modes/sourcePreviewSplit.ts` é carregado por **efeito colateral** (`import('./modes/sourcePreviewSplit')`) e registra `window.flymd.flymdToggleSplitPreview`, mas não tinha `export` → não era módulo para o TS. O rollup já emitia o chunk (falha só em tipo), mas o contrato estava solto: bastava alguém "limpar" o arquivo para a view dividida sumir **sem erro** (o `.catch` só faz `console.warn`) | `export {}` no fim do arquivo + guarda de teste |
| `src/modes/sourceLineNumbers.ts:336` | `TS2556` | ruído de overload | `setRangeText` tem overloads por tupla; `...args: any[]` não casa com nenhum | `(originalSetRangeText as any)(...args)` com comentário |
| `src/i18n.ts:12` | `TS2551` | legado (IE11) | `navigator.userLanguage` não existe no `lib` DOM moderno | tipo local `Navigator & { userLanguage?: string }` — mantém o fallback histórico, sem `as any` no `navigator` |
| `src/ui/aboutOverlay.ts:15` | `TS2550` | `lib` < ES2021 | `replaceAll` (4 sítios) exige `lib: ES2021`; o projeto compila em ES2020 | troca por `replace(/x/g, …)` — substituição de 1 caractere, equivalente |
| `src/uploader/s3.ts:48` | `TS2769` | TS 5.7 | `key.buffer` é `ArrayBufferLike`, não `BufferSource` | `new Uint8Array(key)` + `asBufferSource(...)` (helper do 3.9) |
| `src/extensions/pluginMenuManager.ts:361` | `TS1355` | sintaxe | `(cond ? 'bottom' : 'top') as const` — `as const` não se aplica a expressão ternária | `const v: 'bottom' \| 'top' = …` (a união já era inferida) |

## Teste/QA executado (evidência)

`tests/typecheck-triage.test.mjs` — 7 casos: 2 de comportamento de `isLikelyLocalPath` (4 formatos locais +
5 rejeições, incluindo `undefined`) e 5 guardas de contrato (sem redeclaração em `main.ts`, arquivo do split
é módulo, sítio único de import dinâmico, sem `replaceAll`, HMAC via `asBufferSource`).

**O teste pega o código antigo** (stash só de `src/`, teste novo preservado):

```
$ git stash push -- src/ && node --test tests/typecheck-triage.test.mjs
ok 1 - isLikelyLocalPath (casa canônica): reconhece os 4 formatos locais
ok 2 - isLikelyLocalPath: rejeita strings vazias e caminhos relativos/URLs
not ok 3 - main.ts não redeclara isLikelyLocalPath (a cópia local saiu; sobra só o import)
not ok 4 - sourcePreviewSplit.ts é módulo (tem export) — o import dinâmico precisa disso
ok 5 - main.ts carrega o split preview em exatamente um sítio de import dinâmico
not ok 6 - aboutOverlay evitar replaceAll (o projeto compila com lib < ES2021)
not ok 7 - s3.ts: HMAC passa por asBufferSource, sem depender de key.buffer
# pass 3 · # fail 4
```

```
$ npm test                 → # pass 39 · # fail 0
$ npx tsc --noEmit         → 0 linhas de erro
$ node scripts/ci/typecheck-guard.mjs --update
  [typecheck] baseline gravado: 0 erros em 0 arquivos
$ npm run build            → ✓ built in 35.19s
```

**Bundle:** `sourcePreviewSplit` sai como chunk próprio (`dist/assets/sourcePreviewSplit-*.js`) — o import
dinâmico resolve para um módulo real, não cai no `catch`.

## Revisão pela skill `code-review`

**Tier:** *Code* · **Revisor independente:** ❌ não disponível (mesma família) → lentes na mesma thread,
resultado declarado **same-family only**, não conta como sign-off independente.

| Lente | Verificação | Resultado |
|---|---|---|
| Reference-comparison | remover a cópia local muda comportamento? | não: diff dos corpos = idênticos (só comentários); `isLikelyLocalPath` continua resolvido pelo import ✔ |
| Adversarial | `export {}` pode quebrar o loader? | não — o arquivo já era tratado como módulo pelo bundler; `export {}` só formaliza (0 bytes em runtime) ✔ |
| Adversarial | `replaceAll` → regex muda escape de HTML? | não: `&`, `<`, `>`, `"`, `'` são 1 caractere; regex `g` cobre todas as ocorrências ✔ |
| Operacional | o baseline em 0 pode esconder regressão? | não: o guard compara **contra** o baseline e falha em qualquer erro > 0 ✔ |

**Veredito:** clean — 0 Critical, 0 Important, 1 Nit (o `as any` no `setRangeText` é o único cast amplo do
incremento; fica localizado e comentado, e o overload real não é expressável com `any[]` sem tupla).
**Não coberto:** execução real do app Tauri (sem display) — o split view só é exercitado no boot da janela.

## Fecho da subtrilha de tipos

Fase 3 de dívida de tipos: **110 → 0 (−100%)** em 8 incrementos (`03-03`…`03-10`). Pelo critério da decisão
`DEC-20270101-f3-tipos-vs-extracao-f4`, a subtrilha **encerra aqui** e o próximo passo é a **Fase 4 antecipada**
(rede de testes dos alvos de extração), antes de retomar a extração de `main.ts` (`3.11`).

**Bugs reais encontrados pela dívida de tipos (4):** TDZ do host de plugins (`03-03`), F12 morto (`03-07`),
ordenação da biblioteca que não persistia (`03-09`), duplicação de `isLikelyLocalPath` (`03-10`).
