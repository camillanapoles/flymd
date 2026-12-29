# Handoff: governança GSD para a trilha `fork/android`

Este diretório contém **um commit pronto** (`gsd-port.patch`) que instala o processo GSD na trilha
Android, com planejamento próprio. Ele foi gerado a partir de `1a784af2` e **validado**:

- `git apply --check` → limpo
- `git am` → árvore idêntica à de origem (`4ae6c24`)
- `node scripts/gsd/verify.mjs` depois do `am` → **0 falhas, 13 ok**
- `node scripts/ci/blocks.mjs --lock` → 11 blocos

## Aplicar (1 comando)

```bash
git switch fork/android && git pull --ff-only

# o patch (baixa direto da main, ou copie o arquivo do seu clone)
curl -fsSL -o /tmp/gsd-port.patch \
  https://raw.githubusercontent.com/camillanapoles/flymd/main/.planning/handoff/fork-android/gsd-port.patch

git am /tmp/gsd-port.patch          # 1 commit: chore(gsd): porta a governança GSD para a trilha Android
node scripts/gsd/verify.mjs         # deve dar 0 falhas
node scripts/ci/divergence.mjs      # mede behind/conflito/hotspots
git push origin fork/android
```

Reversão, se algo der errado: `git reset --hard HEAD~1` (antes do push) ou `git revert` (depois).

## O que o commit adiciona

| Caminho | Por quê |
|---------|---------|
| `AGENTS.md`, `docs/gsd/*.md` | contrato de processo lido por qualquer agente |
| `scripts/gsd/verify.mjs` | verificador de governança (Node puro, sem dependências) |
| `scripts/ci/{blocks,evaluate,comment,monitor,divergence}.mjs` | motor de blocos SHA256, gate, comentário, monitor e medição de divergência |
| `.github/workflows/{_plan,_task,pr-gate,pr-monitor,blocks-lock,gsd-governance,divergence}.yml` | CI em blocos com reuso por conteúdo + gates de PR + medição diária de divergência |
| `.github/gsd/blocks.json` | 11 blocos, incluindo `mobile` (`src/mobile*`, `src/platform/android*`, `scripts/patch-android-*`) e `android-build` |
| `.github/gsd/policy.json` | `node_version: 20`; `governance` bloqueante; `build`/`typecheck` **não bloqueantes** até haver baseline; limites de `lanes` |
| `.planning/{PROJECT,REQUIREMENTS,ROADMAP,STATE}.md` | planejamento **próprio** (milestone `v0.2-android`): AND-01..04 + SYNC-01..02, 5 fases |
| `.planning/phases/01-governanca-gsd-android/` | registro da fase 1 (contexto, plano, resumo, verificação) |
| `.planning/codebase/*`, `.planning/reports/*` | mapa de código e diagnósticos compartilhados |
| `package.json` | scripts `gsd:*`, `ci:*`, `typecheck` |
| `.gitignore` | `.gsd/`, `cycle.txt` |

**Não** inclui: `src/`, `src-tauri/`, `android-build.yml`, `build.yml`, `tauri.conf.json`. A trilha
Android não é tocada funcionalmente por este commit — só ganha processo.

## Depois de aplicar (checklist de 5 minutos)

1. **Labels** em Settings → Labels: `gsd:automerge` (verde) e `gsd:divergence`.
2. **Actions**: confirmar que os workflows aparecem e que `GSD · Divergência das trilhas` roda em
   `Run workflow` (o `schedule` só começa no dia seguinte).
3. **`/gsd-map-codebase` nesta trilha** — `.planning/codebase/` veio da `main` e descreve o código
   daquela trilha; precisa ser regenerado aqui (`last_mapped_commit` daqui, não de lá).
4. **Baseline (fase 2)**: `npm run build`, `npx tsc --noEmit`, `assembleDebug` → registrar em
   `.planning/reports/BASELINE-ANDROID.md`. Só depois disso promover `build`/`typecheck` a bloqueantes
   em `.github/gsd/policy.json`.
5. **GSD local (opcional, gitignored)**: `npx @opengsd/gsd-core@latest --claude --local` para ter
   `/gsd-*` nesta trilha.

## Contrato entre as trilhas (resumo)

Autoridade de escopo é a **`main`**; esta trilha entrega Android. Regras completas, orçamento de
conflito e o runbook de sincronização em ondas: `.planning/reports/ANDROID-LANE.md`.

Sinais de saúde medidos por `scripts/ci/divergence.mjs` (limites em `policy.json` → `lanes`):
`behind ≤ 50`, arquivos em conflito `≤ 60`, diff de `src/main.ts` `≤ 100` linhas.
