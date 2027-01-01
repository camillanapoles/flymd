# Incremento 3.3 — TDZ das funções de plugin (`main.ts`)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Risco declarado:** baixo (mover declarações)
**Resultado:** `tsc` **110 → 100** erros (10 removidos, 0 criados) · `main.ts` 52 → 42 · `TS2448/TS2454` **zerados**

## O que estava errado

`src/main.ts` referenciou o host de plugins no IIFE de boot (linha 10711) antes da destruturação que
existe no fim do módulo:

```ts
// ~10711 (IIFE de boot — roda durante a avaliação do módulo)
installPluginFromGit,          // TS2448/TS2454 ×5 variáveis = 10 erros
...
// ~11161 (fim do módulo)
const { pluginRuntime, installPluginFromGit, activatePlugin, … } = pluginRuntimeHandles
```

Como o IIFE espera `await initStore()`, o runtime **não** quebrava: a microtask do `await` só retoma
depois que a avaliação do módulo termina, e aí os `const` já estão inicializados. Ou seja, o código
funcionava **por sorte de ordenação**, e o `catch {}` em volta engolia qualquer `ReferenceError` que
aparecesse — o painel ficaria sem host (instalar-do-Git / ativar / desativar mudos) sem nenhum sinal.

## O que mudou

1. O bloco `initExtensionsPanel({ … })` saiu do IIFE e virou `initExtensionsPanelHost()` (function
   declaration ao lado da destruturação, onde os bindings já existem).
2. O boot passou a fazer `await initExtensionsPanelHost()` no mesmo ponto — **ordem idêntica**, sem
   depender de microtask, agora explícita.
3. O `catch {}` virou `catch (e) { console.warn('[startup] 扩展面板初始化失败:', e) }`: falha de
   composição deixa de ser invisível (é a mesma família de problema do 03-02).

## Verificação (mesmo commit)

| Gate | Antes | Depois |
|---|---|---|
| `npx tsc --noEmit` | 110 | **100** (baseline ratchetada via `typecheck-guard --update`) |
| `npm test` | 25/25 | **25/25** |
| `npm run build` | verde | **verde** (36,9 s) |

## Próximo da fase

3.4 — `TS18047` (21): guardas de `null` no caminho de arquivo/salvamento. Risco médio porque mexe em
fluxo real; exige leitura de cada sítio antes de tocar.
