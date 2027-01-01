# Incremento 04-01 — Links do preview extraídos com rede de testes

**Executado:** 2027-01-01 · **Requisito:** QUAL-01 · **Decisão:** `DEC-20270101-f3-tipos-vs-extracao-f4`
**Resultado:** `main.ts` **11.251 → 11.175** (−76) · `npm test` **39 → 47** (8 novos) · `tsc` 0 · `build` verde 35,82 s

## O que foi movido

`src/core/previewLinks.ts` (102 linhas): `decodePreviewHrefPath`, `stripPreviewHrefSuffix`,
`normalizePreviewFsPath`, `fileUrlToPreviewPath`, `normalizePreviewAnchorText`, `isPreviewHashLink`.

A dependência escondida virou contrato visível: `normalizePreviewFsPath(input, preferBackslash = false)` —
antes ela lia `currentFilePath` por dentro, e `fileUrlToPreviewPath` herdava isso **sem sinal na assinatura**.
Os 4 sítios em `main.ts` passam `previewPrefersBackslash()` explicitamente.

## Teste/QA (evidência)

```
$ node --test tests/preview-links.test.mjs
ok 1 - decodePreviewHrefPath: decodifica e não lança com % inválido
ok 2 - stripPreviewHrefSuffix: corta query e hash, o que vier primeiro
ok 3 - normalizePreviewFsPath: normaliza separadores e . / ..
ok 4 - normalizePreviewFsPath: raízes absolutas, drive e UNC
ok 5 - normalizePreviewFsPath: relativo com .. preserva o excesso
ok 6 - normalizePreviewFsPath: preferBackslash só afeta drive e UNC
ok 7 - fileUrlToPreviewPath: file:// local, com drive, com host e protocolo estranho
ok 8 - normalizePreviewAnchorText e isPreviewHashLink

$ npm test            → # tests 47 · # pass 47 · # fail 0
$ npx tsc --noEmit    → 0 erros
$ npm run build       → ✓ built in 35.82s
$ wc -l src/main.ts   → 11.175   (antes: 11.251)
```

Casos escolhidos por serem os que uma "simplificação" muda: `..` acima da raiz (`/a/../../b` → `/b`, mas
`rel/../../x` → `../x`), UNC preservando o share, `%` inválido devolvendo o texto cru (em vez de lançar e
derrubar o clique), `file://servidor/share/a.md` → `//servidor/share/a.md` (e `\\servidor\share\a.md` com
`preferBackslash`).

## Nit registrado (não corrigido de passagem)

`isPreviewHashLink` testa **prefixo** (`/^#[^#\s]+/`), então `#a#b` e `#com espaço` passam. Hoje o alvo não
existe, a busca falha e o clique cai no fallback de arquivo — sem dano. Endurecer para `/^#[^#\s]+$/` mudaria
conduta em links que hoje resolvem por prefixo; só com caso real. Está travado como comportamento atual no
teste, com o comentário apontando o Nit.

## Revisão

Lentes na mesma thread, **sem revisor independente** (mesma família; declarado, não conta como sign-off).
Veredito clean — 0 Critical / 0 Important / 1 Nit acima. Não coberto: abertura real do link no app Tauri.
