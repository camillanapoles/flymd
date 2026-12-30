# Baseline técnico do repositório — "verde" com número

**Medido:** 2026-12-29 · **Node:** v22.22.3 · **TypeScript:** 5.9.3 · **Repositório:** `camillanapoles/flymd` @ `main`

Este documento responde uma pergunta só: **o que "verde" significa aqui?** Antes dele, "funciona na
minha máquina" era uma resposta válida (e o CI não tinha com o que comparar).

## 1. Como reproduzir (ambiente limpo)

```bash
# 1. dependências — npm ci NÃO funciona em todos os ambientes (bug do npm: "Exit handler never called!")
corepack pnpm@9 install --node-linker=hoisted

# 2. os três comandos que definem o baseline
npm test           # 13 testes
npm run typecheck  # ratchet de tsc
npm run build      # tsc + vite build
```

`--node-linker=hoisted` é obrigatório: com o layout estrito do pnpm aparecem ~106 erros **falsos** de
`Cannot find module` (dependências transitivas como `jspdf`, `@milkdown/utils`, `prosemirror-*` não são
hoisted). O lock oficial do projeto é `package-lock.json` — **não** versione `pnpm-lock.yaml`.

## 2. Os números

| Suíte | Comando | Resultado | Duração |
|-------|---------|-----------|---------|
| Testes | `npm test` (node:test, 13 casos) | **13/13 verde** | ~4 s |
| Tipos | `npm run typecheck` | **131 erros** em 24 arquivos — travados por ratchet | ~13 s |
| Build | `npm run build` | **verde**, `dist/` gerado | ~35 s |
| Governança | `npm run gsd:verify` | **16 ok**, 0 falha | <1 s |
| Divergência de trilhas | `npm run ci:divergence` | behind/conflito/hotspots | <1 s |
| Rust | `cargo check --manifest-path src-tauri/Cargo.toml` | exige WebKitGTK; sinal, não bloqueio | — |

Build gera dois chunks acima do limite de 1 MB (`mermaid` 5,7 MB, `vendor` 2,3 MB) — registrado como
risco de performance de carregamento, não como falha.

## 3. Os 131 erros de tipo, por código

| Código | Nº | O que significa na prática |
|--------|----|----------------------------|
| `TS18047` | 21 | valor possivelmente `null` usado direto — **candidato a bug em runtime** |
| `TS2304` | 15 | nome não definido (`closers`, `isEditMode`, `getEditor`…) — **código morto ou bug** |
| `TS2345` | 12 | argumento de tipo incompatível (comum em `ArrayBuffer`/`View`) |
| `TS7016` | 11 | módulo sem declaração de tipo (`markdown-it`, `js-yaml`…) — falta `@types/*` |
| `TS2339` | 10 | propriedade que não existe no tipo |
| `TS2322` | 8 | atribuição de tipo incompatível |
| `TS7006` | 8 | parâmetro com `any` implícito |
| `TS2307` | 8 | import de asset/módulo sem declaração (`katex.min.css`, `?url`, `?worker`) |
| `TS1345` | 6 | expressão `void` testada como booleana — cheiro de lógica |
| `TS2552`/`TS2554`/`TS2448`/`TS2454` | 21 | nome/aridade/uso antes de atribuir — **revisar** |

Por arquivo — a dívida é concentrada (o que é boa notícia):

| Arquivo | Erros |
|---------|------:|
| `src/main.ts` | **72** |
| `src/extensions/extensionsPanel.ts` | 13 |
| `src/wysiwyg/v2/index.ts` | 7 |
| `src/extensions/pluginHost.ts` | 6 |
| `src/ui/linkDialogs.ts` | 5 |
| `src/wysiwyg/v2/plugins/math.ts` | 3 |
| outros 18 arquivos | 25 |

## 4. Por que ratchet, e não `tsc` verde

Consertar 131 erros mexendo em `src/main.ts` **antes** de existir baseline verde de testes seria trocar
um risco conhecido (erros de tipo) por um desconhecido (regressão silenciosa). A ordem correta:

1. **Agora (Fase 2):** trava o número. `.github/gsd/typecheck-baseline.json` guarda total, por código e
   por arquivo. `node scripts/ci/typecheck-guard.mjs` **falha se o total subir** e mostra quais arquivos
   pioraram. Virou bloqueante em `policy.json`.
2. **Fase 3 (desmonte do `main.ts`):** cada extração de módulo leva junto os erros daquele trecho.
   A cada redução, `--update` regrava o baseline no mesmo commit.
3. **Fim:** baseline em 0 → ratchet vira `tsc --noEmit` puro.

## 5. O que ainda não está medido (honestidade)

- **Chamadas reais ao `tauri android build`**: exige JDK 17 + NDK `26.1.10909125` + projeto `gen/android`
  gerado; não roda neste ambiente. É o objeto da trilha Android (fase 2 de lá).
- **`cargo check`**: exige WebKitGTK; fica como sinal no CI.
- **Runtime de UI**: os 13 testes são de unidade (markdown, exportadores, utilitários); nada cobre
  editor WYSIWYG, abas ou janelas — risco mapeado em `CONCERNS.md` e endereçado na Fase 4.

## 6. Comandos de diagnóstico brutos

```bash
# lista crua de erros (sem ratchet)
npx tsc --noEmit

# top arquivos por erro
npx tsc --noEmit | grep -oE '^src/[^(]+' | sort | uniq -c | sort -rn | head

# top códigos por erro
npx tsc --noEmit | grep -oE 'error TS[0-9]+' | sort | uniq -c | sort -rn

# regravar baseline depois de reduzir a dívida
node scripts/ci/typecheck-guard.mjs --update
```
