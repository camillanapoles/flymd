# Incremento 3.4 — `TS18047` (possivelmente `null`)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Risco declarado:** médio (mexe em fluxo real)
**Resultado:** `tsc` **100 → 77** · `TS18047` **21 → 0** · `npm test` 25/25 · `build` verde

## Onde estavam os 21

| Arquivo | Sítios | Causa real |
|---|---:|---|
| `src/extensions/extensionsPanel.ts` | 13 | `let host: ExtensionsPanelHost \| null` — o TS **não estreita `let` de módulo dentro de callbacks**, mesmo com `if (host)` antes |
| `src/ui/linkDialogs.ts` | 5 | `const` já barradas por early-return, mas usadas dentro de `cleanup()`/`onSubmit()` (closures) |
| `src/main.ts` | 2 | `outline` dentro de `function applyCollapse()` (function declaration é *hoisted* → sem narrowing) + 15 linhas **inalcançáveis** depois de um `return` |
| `src/wysiwyg/v2/plugins/math.ts` | 1 | `let _mathIO` de módulo não estreitado após `if (!_mathIO)` |

## O que mudou (e por quê)

1. **`extensionsPanel.ts`** — onde a guarda `if (host)` já garante o host, o acesso dentro do callback
   passou a `host!`. A alternativa (criar `const h = host` em 5 blocos) duplicaria estado; o comentário
   na declaração explica a regra.
2. **`linkDialogs.ts`** — mesma lógica: `overlay!`, `form!`, `inputText!`, `inputUrl!` depois do
   `if (!overlay || !form || ...) return`, dentro dos callbacks.
3. **`main.ts` / `applyCollapse`** — `outline!` (a guarda está no topo de `renderOutlinePanel`, mas a
   função declarada sofre hoisting e perde o narrowing).
4. **`main.ts` / bloco inalcançável (linhas 10197-10211)** — código depois de
   `await _imageUploader.startAsyncUploadFromFile(...); return`, com `try/catch` de upload para
   image-bank que roda a mesma chamada de novo. Efeito provável: **nulo por construção**. Removido
   (regra 3.1 da fase: código cujo efeito é demonstrável nulo). É a origem de 2 erros: `file` em
   `uploadImageToCloud(file, …)`.
5. **`math.ts`** — `IntersectionObserver` acumulado em `io` local e só publicado em `_mathIO` no fim,
   com guarda final (`if (!io) { onVisible(); return }`). Sem alias, o `let` de módulo nunca estreita.

## Verificação (mesmo commit)

| Gate | Antes | Depois |
|---|---|---|
| `npx tsc --noEmit` | 100 | **77** |
| `TS18047` | 21 | **0** |
| `npm test` | 25/25 | **25/25** |
| `npm run build` | verde | **verde** (35,5 s) |

Baseline ratchetada (`77`), `TS18047` sai do mapa de códigos.

## Risco residual e próximo

- Os `host!` assumem que `initExtensionsPanel(host)` só é chamado com host não nulo — verdade hoje
  (`initExtensionsPanelHost`, 03-03). Se um dia houver reinit sem host, o erro vira exceção clara em vez
  de silêncio: aceitável.
- Próximos da fase: `TS2345` (12) e `TS7016` (11, imports sem tipos) — este último provavelmente
  resolve com `@types/*` declarados, sem tocar lógica.
