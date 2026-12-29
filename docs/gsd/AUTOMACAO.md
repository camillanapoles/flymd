# Automação de CI — blocos SHA256, cache verificado e ciclo do PR

Automação que sustenta o método descrito em [`AGENTS.md`](../../AGENTS.md): **só roda o que mudou**,
**reaproveita o que já foi verificado** e **mantém o ciclo do PR girando** sem intervenção manual.

Fonte de verdade:

| Arquivo | Papel |
|---------|-------|
| `.github/gsd/blocks.json` | divisão do repositório em blocos (globs, dependências, tasks) |
| `.github/gsd/policy.json` | o que bloqueia, o que só informa, regras de automerge e monitor |
| `.github/gsd/blocks.lock.json` | digests SHA256 do último estado verde da main |
| `scripts/ci/blocks.mjs` | calcula digests, plano e matriz de tasks |
| `scripts/ci/evaluate.mjs` | veredito do PR + comentário |
| `scripts/ci/comment.mjs` | comentário único (sticky) no PR |
| `scripts/ci/monitor.mjs` | monitor de PRs por agendamento |

---

## 1. O modelo de "lego": blocos

O repositório é dividido em blocos independentes. Cada bloco declara **globs** (o que o compõe),
**depends_on** (quem influencia) e **tasks** (quais suítes o cobrem).

| Bloco | Cobre | Tasks |
|-------|-------|-------|
| `governance` | `.planning/`, `AGENTS.md`, `CLAUDE.md`, `docs/gsd/`, `scripts/gsd/`, `.github/gsd/` | `governance` |
| `toolchain` | `package.json`, lockfile, `vite.config.ts`, `tsconfig.json`, `index.html`, `.github/workflows/`, `scripts/ci/` | `governance, test, typecheck, build` |
| `core` | `src/core/`, `src/utils/`, `src/theme.ts`, `src/platform.ts` | `test, typecheck` |
| `editor` | `src/main.ts`, `src/modes/`, `src/wysiwyg/`, `src/plugins/`, `src/*.css` | `test, typecheck` |
| `library` | `src/fileTree.ts`, `src/ui/`, `src/tabs/`, `src/windows/`, `src/i18n.ts` | `test, typecheck` |
| `extensions` | `src/extensions/`, `public/plugins/`, `index.json`, `schema2.json`, `plugin*.md` | `typecheck` |
| `exporters` | `src/exporters/`, `src/uploader/` | `typecheck` |
| `backend` | `src-tauri/` | `rust` |
| `tests` | `tests/` | `test` |
| `docs` | README/ROADMAP/LICENSE/release-notes/issue templates | — (só digest) |

Digest de um bloco = `sha256` sobre `caminho + sha256(conteúdo)` de todos os arquivos, ordenados.
**Digest efetivo** = digest do bloco + digest efetivo das dependências (fecho transitivo).

```bash
node scripts/ci/blocks.mjs --status      # tabela: digests, alterado, verificado
node scripts/ci/blocks.mjs --plan --json # plano completo (o que o CI consome)
```

Arquivo fora de qualquer bloco **nunca dispara task** — o `--status` acusa como *fora de bloco*.
Se você criar um diretório novo, adicione o glob em `blocks.json`.

### Estado medido (2026-12-29, PR #1)

| Task | 1ª execução (frio) | Reexecução do mesmo SHA | Reuso |
|------|--------------------|-------------------------|-------|
| `governance` | 15 s | 10 s | ✅ reaproveitada |
| `test` | 27 s | 13 s | ✅ reaproveitada |
| `build` | 54 s | 10 s | ✅ reaproveitada |
| `typecheck` | 25 s | 19 s | ❌ reexecuta (falha não entra no cache — 131 erros de baseline) |

Total do gate: ~2 min no frio, ~1 min quente. `plan` leva 7–10 s.

> **Nota operacional:** workflows sem gatilho `pull_request`/`push` (`pr-monitor.yml`, `blocks-lock.yml`)
> só ficam acionáveis por `schedule`/`workflow_dispatch` **depois de estarem na branch padrão**. Em
> branch de PR eles não aparecem em `gh workflow list` — é comportamento do GitHub, não bug.

---

## 2. As três camadas de economia (e de garantia)

```
PR aberto
   │
   ├─ camada 1 · GATE POR CONTEÚDO     "o digest mudou?"      → não mudou: task nem existe
   │
   ├─ camada 2 · REUSO VERIFICADO      "esse digest já passou?" → sim: não reexecuta, marca reuso
   │
   └─ camada 3 · LOCK DE BLOCOS        "o que está verde na main?" → informa e semeia a camada 2
```

| Camada | Mecanismo | Garantia |
|--------|-----------|----------|
| 1 | `_plan.yml` compara `origin/<base>...HEAD` com os globs | task só roda se algum insumo mudou (direta ou transitivamente) |
| 2 | `actions/cache` com chave `gsd-v1-<os>-node<ver>-<task>-<sha256>` | resultado já verificado é reaproveitado; a chave **é** o SHA256 dos insumos, então não há risco de reuso indevido |
| 3 | `.github/gsd/blocks.lock.json` (atualizado na main) | blocos "construídos e verificados" são identificáveis e auditáveis |

A camada 2 só grava resultado **verde** (falha nunca entra no cache) e a chave inclui OS, versão de
Node, nome da task e o schema (`policy.cache_schema`). Para invalidar tudo: suba `cache_schema`.

---

## 3. Workflows

| Workflow | Gatilho | O que faz |
|----------|---------|-----------|
| `_plan.yml` | chamado | calcula blocos, digests e a matriz de tasks |
| `_task.yml` | chamado | executa 1 suíte com reuso por SHA256; publica resultado e log |
| `pr-gate.yml` | `pull_request` | orquestra `plan → tasks → gate → automerge` e comenta no PR |
| `pr-monitor.yml` | cron `*/30` + manual | dashboard de PRs, recuperação de falhas, disparo do gate |
| `blocks-lock.yml` | manual | grava o lock de blocos (último estado verde) |
| `gsd-governance.yml` | `pull_request` | verificação rápida de `.planning/` (independente do gate) |

`build.yml` (release) e `android-build.yml` **não** foram alterados: a automação não interfere na
entrega.

### Comandos por task (allowlist interna)

| Task | Comando | Bloqueia? |
|------|---------|-----------|
| `governance` | `node scripts/gsd/verify.mjs` | sim |
| `test` | `npm test` | sim |
| `typecheck` | `npx tsc --noEmit` | **não** (baseline da Fase 2) |
| `build` | `npm run build` | sim |
| `rust` | `cargo check --manifest-path src-tauri/Cargo.toml` | **não** (informativo) |

O comando nunca vem de input: `_task.yml` resolve por `case`. `policy.json` só diz se bloqueia e por quê.

---

## 4. Comentário e veredito no PR

Um único comentário (`<!-- gsd-automation -->`) é **atualizado** a cada execução:

- veredito: liberado / bloqueado
- tabela de tasks: passou agora · reuso verificado (sha256) · falhou (bloqueia) · falhou (aviso)
- blocos alterados e afetados por dependência
- arquivos fora de bloco (ponto cego do pipeline)
- `<details>` com o **estado do ciclo GSD** naquele branch (`scripts/gsd/verify.mjs --status`)
- como destravar cada falha

---

## 5. Merge automático (opt-in)

Só acontece quando **todas** as condições valem:

1. todos os checks bloqueantes verdes (`gate` = success);
2. PR **não** é rascunho;
3. PR tem o label **`gsd:automerge`**;
4. o SHA do head do PR é o mesmo que foi avaliado (`--match-head-commit`).

```bash
gh pr edit 123 --add-label gsd:automerge
```

Método: squash (configurável em `policy.json → automerge.method`). Sem o label, o PR nunca é
mesclado sozinho.

---

## 6. Monitor (`pr-monitor.yml`)

A cada 30 minutos, e sob demanda:

| Situação | Ação |
|----------|------|
| PR sem nenhum check | dispara `pr-gate.yml` na branch do PR |
| PR com checks falhando + label `gsd:auto-recover` | `gh run rerun --failed` (limite `max_recoveries`) |
| Qualquer PR aberto | atualiza o comentário-dashboard |
| PR sem atividade há > `stale_days` | marcado como **parado** no dashboard |

Relatório em artefato `.gsd/monitor.json` (30 dias) + job summary.

Rodar localmente (dry-run, sem efeitos):

```bash
GSD_DRY_RUN=1 GITHUB_REPOSITORY=camillanapoles/flymd node scripts/ci/monitor.mjs
```

---

## 7. Lock de blocos

```bash
node scripts/ci/blocks.mjs --lock          # grava .github/gsd/blocks.lock.json
node scripts/ci/blocks.mjs --verify        # exit 1 se algum bloco divergir do lock
```

No GitHub: **Actions → GSD · Lock de blocos → Run workflow** (commita o lock com `[skip ci]`).
Atualize o lock quando a `main` estiver verde — é o que dá sentido ao "reuso de blocos verificados".

---

## 8. Adicionar/alterar um bloco

1. Edite `.github/gsd/blocks.json` (glob novo, dependência nova ou task nova).
2. `node scripts/ci/blocks.mjs --status` → confirme que não sobrou arquivo fora de bloco.
3. Se mexeu em task/bloqueio, atualize `.github/gsd/policy.json` com a justificativa.
4. Rode `npm run gsd:verify` e abra o PR normalmente (o gate roda sozinho).

## 9. Depurar o pipeline

| Sintoma | Onde olhar |
|---------|-----------|
| task não rodou e deveria | `plan` → passo *Resumo do plano*: bloco não estava em `affected_blocks` → falta glob |
| task rodou e não deveria | `plan` → arquivo listado em `changed_blocks` que não pertence ao bloco |
| "reuso verificado" suspeito | log da task diz o `cache_key`; compare com `node scripts/ci/blocks.mjs --plan` |
| gate bloqueado | comentário do PR (seção *Como destravar*) + artefato `gsd-log-<task>` |
| monitor não comenta | permissões: o workflow precisa de `pull-requests: write` e `issues: write` |
