# Incremento 3.8 — `TS2345` (argumento incompatível) · revisado com a skill `code-review`

**Executado:** 2027-01-01 · **Requisitos:** CORE-02
**Resultado:** `tsc` **42 → 31** · `TS2345` **10 → 0** · `npm test` 25/25 · `build` verde

## Os 10 sítios, por causa

| # | Sítios | Causa | Correção |
|---|---:|---|---|
| A | 1 | `t('search.title')` — **chave de i18n inexistente** (tooltip do botão de busca) | chave adicionada em `zh` e `en` (`搜索` / `Search`) |
| B | 1 | `t` repassado a componente cujo contrato pede união de chaves, recebendo `string` | cast no ponto de conversão (`Parameters<typeof t>[0]`) |
| C | 2 | `pushRecent(currentFilePath)` com `currentFilePath: string \| null` | passar o caminho real: `selectedPath` (recém-aberto) e `filePath` (PDF em exibição) |
| D | 5 | `setSize({type:'Physical',…})` / `setPosition({…})` — literais estruturais não satisfazem as classes de DPI | `new PhysicalSize(...)` / `new PhysicalPosition(...)` de `@tauri-apps/api/dpi` |
| E | 1 | `ignoreMutation(m: MutationRecord)` — ProseMirror passa `ViewMutationRecord` (inclui mutações de seleção) | tipo corrigido para `ViewMutationRecord` |

## Revisão pelo procedimento da skill `code-review`

**Tier:** *Code* (código executável; nada de auth/pagamento/deploy) — 1 revisor + 1 lente.
**Head revisado:** diff `sha256:e285078cc6e4e12a` (working tree sobre `2bbb65c`).
**Revisor independente:** ❌ **não disponível neste ambiente** (sem segunda família de modelo / CLI de
revisor). Segundo o fallback da skill, as lentes rodaram **na mesma thread** e o resultado é declarado
como *same-family only* — **não** é sign-off independente.

**Lentes executadas**

| Lente | Pergunta | Achado verificado |
|---|---|---|
| Reference-comparison (Tauri DPI) | `new PhysicalSize(...)` serializa igual ao literal antigo? | `new Size(new PhysicalSize(800,600))` → `{"Physical":{"width":800,"height":600}}`; literal antigo → **idêntico**. Idem `Position`. Sem mudança de comportamento. |
| Adversarial | algum caminho passa valor não-inteiro/fraco? | 5 sítios usam `Math.round`/`innerSize()` (inteiros). `new Size({width,height})` puro produziria `{"undefined":…}` — **não é usado**. |
| Operacional | quebra resize/posição em X11/Windows? | mesma serialização e mesmo `try/catch`; nenhuma chamada nova de rede/IO. |

**Achados**

| Severidade | Achado | Status |
|---|---|---|
| Important | Nenhum | — |
| Nit | `currentFilePath = filePath as any` em `showPdfPreview` mascara o tipo do estado global | **Pré-existente**, fora do escopo deste incremento |
| Nit | `en` tem 8 chaves a menos que `zh` (fallback silencioso para chinês) | **Pré-existente**, registrado para o incremento de i18n |

**Receipt**

```
Review receipt
- Reviewer: lentes na mesma thread (nenhum revisor independente disponível)
- Head: diff sha256:e285078cc6e4e12a sobre 2bbb65c
- Independente dos autores: não (mesma família) — declarado, não conta como sign-off
- Veredito: clean (0 Critical, 0 Important, 2 Nit pré-existentes)
- Achados verificados: 5 de 5 confirmados no arquivo; não reproduzidos: none
- Não coberto: execução real do app Tauri (sem display no ambiente) — resize/posição
  verificados por serialização, não por comportamento em tela
```

## Fase 3 acumulada

`110 → 31` (**−72%**) em seis incrementos. Restante: `TS2322` 8, `TS1345` 6, `TS2554` 5,
`TS2304` 5 (órfãs), `TS7006` 4.
