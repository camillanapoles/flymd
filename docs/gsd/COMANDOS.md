# Comandos do GSD (e como usá-los aqui)

Dois níveis de interface: **slash commands** (dentro do runtime de IA) e **CLI de dados**
(`gsd-tools`, para scripts e verificação). Este repositório usa os dois.

---

## 1. Slash commands (Claude Code, Codex e outros runtimes)

Disponíveis quando o runtime foi instalado com `--claude --local`/`--global` (ver
[`INSTALACAO.md`](INSTALACAO.md)). No plugin nativo o namespace é `/gsd-core:gsd-<comando>`.

### Ciclo principal

| Comando | Passo | Produz |
|---------|-------|--------|
| `/gsd-new-project` | greenfield | PROJECT, REQUIREMENTS, ROADMAP, STATE, CLAUDE.md |
| `/gsd-onboard` | repo existente | mapa do código + onboarding (este projeto) |
| `/gsd-discuss-phase 3` | Discutir | `03-CONTEXT.md` |
| `/gsd-plan-phase 3` | Planejar | `03-NN-PLAN.md` (+ RESEARCH) |
| `/gsd-execute-phase 3` | Executar | commits, `SUMMARY`, `VERIFICATION` |
| `/gsd-verify-work 3` | Verificar | UAT guiado + planos de correção |
| `/gsd-ship 3` | Entregar | PR (usa `gh` + `jq`) |
| `/gsd-next` | — | diz qual é o próximo passo |

### Apoio

`/gsd-map-codebase` (regenerar mapa; `--fast` = 4 arquivos) · `/gsd-debug` (investigação
estruturada) · `/gsd-quick` (via rápida do GSD) · `/gsd-add-todo` · `/gsd-check-todos` ·
`/gsd-add-tests` · `/gsd-code-review` · `/gsd-audit-fix` · `/gsd-audit-milestone` ·
`/gsd-complete-milestone` · `/gsd-new-milestone` · `/gsd-health` (diagnóstico da instalação) ·
`/gsd-settings` · `/gsd-update` · `/gsd-help`

Lista completa: `ls .claude/commands/gsd-*.md`.

---

## 2. CLI de dados (`gsd-tools`)

Caminho local: `.claude/gsd-core/bin/gsd-tools.cjs`. Todos aceitam `--pick <campo>` e `--cwd <path>`.

| Comando | Para que serve |
|---------|----------------|
| `runtime-identity` | versão instalada |
| `init progress` | estado das fases (JSON) |
| `init onboard` | o que falta para o onboarding (mapa, docs) |
| `init plan-phase 3` | contexto/entradas do planejamento |
| `find-phase 3` | diretório, planos e resumos da fase |
| `roadmap validate` | valida o formato do ROADMAP (deve retornar `{"warnings":[]}`) |
| `roadmap analyze` | fases, goals, dependências |
| `progress` | percentual e contagens |
| `state` | config + posição resumida |
| `config-get <chave>` | ler configuração |
| `phases list` | fases em disco |
| `requirements ready-ids` | requisitos prontos para planejar |
| `check` / `validate` | checagens internas do repositório do GSD |
| `--help` | lista dos ~100 comandos disponíveis |

Exemplos usados neste projeto:

```bash
node .claude/gsd-core/bin/gsd-tools.cjs runtime-identity
node .claude/gsd-core/bin/gsd-tools.cjs roadmap validate
node .claude/gsd-core/bin/gsd-tools.cjs init onboard --pick next_action
node .claude/gsd-core/bin/gsd-tools.cjs find-phase 1
```

---

## 3. Scripts deste repositório

| Script | O que faz |
|--------|-----------|
| `npm run gsd:verify` | verificador completo de governança (exit 1 em FAIL) |
| `npm run gsd:status` | resumo curto + próximo passo |
| `npm run gsd:progress` | `gsd-tools init progress` (visão da CLI) |
| `npm test` | testes (`node --test`) |
| `npm run build` | bundle Vite |
| `npx tsc --noEmit` | type-check real (hoje fora do pipeline) |

---

## 4. Mapa artefato ↔ comando

| Artefato | Quem cria |
|----------|-----------|
| `.planning/PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `config.json` | `/gsd-new-project` ou onboarding manual |
| `.planning/STATE.md` | `/gsd-new-project`; atualizado por `/gsd-execute-phase` e por você ao fim de cada atividade |
| `.planning/codebase/*.md` | `/gsd-map-codebase` (ou onboarding assistido) |
| `.planning/phases/XX-*/XX-CONTEXT.md` | `/gsd-discuss-phase` |
| `.planning/phases/XX-*/XX-NN-PLAN.md` | `/gsd-plan-phase` |
| `.planning/phases/XX-*/XX-NN-SUMMARY.md` | `/gsd-execute-phase` |
| `.planning/phases/XX-*/XX-VERIFICATION.md` | `/gsd-execute-phase` / `/gsd-verify-work` |
| `.planning/todos/*` | `/gsd-add-todo`, via rápida |
| PR | `/gsd-ship` (ou `gh pr create`) |

---

## 5. Sem slash commands? (Arena, Cursor sem extensão, etc.)

Peça ao agente, em texto:

```
Siga o fluxo de docs/gsd/FLUXO.md, passo 3 (Planejar), para a Phase 2.
Use o template .claude/gsd-core/templates/phase-prompt.md e escreva os PLAN.md em
.planning/phases/02-baseline-verde/.
```

O agente lê os templates instalados e produz os mesmos artefatos. É exatamente o que foi feito no
bootstrap deste projeto (Fase 1).

## Ambiente e ciclo (2026-12-30)

| Comando | Para quê |
|---------|----------|
| `npm run gsd:env` | **abertura de sessão**: roda todos os hooks (env, governance, decisions, handoff, divergence, repo) |
| `npm run gsd:env:check` | só o check de instalação (motor + skills) |
| `npm run gsd:pr` | **fecha o ciclo antes do PR**: handoff + gates + commit de governança |
| `npm run gsd:pr:check` | os mesmos gates, sem escrever nada |
| `npm run gsd:post-pr` | **pós-retorno do PR**: sincroniza main, refaz handoff, roda a abertura |
| `npm run gsd:repro` | confere se cada afirmação de relatório tem comando de reprodução |
| `npm run gsd:env:install` | instala/atualiza motor GSD e skills vendorizadas |
| `npm run gsd:digest` | lista dívidas/pendências priorizadas (impacto × dependência) |
| `npm run gsd:handoff` | grava `.planning/handoff/HANDOFF.md` **e** abre/atualiza issues (`gsd:debt`) |
| `node scripts/ci/divergence.mjs` | distância entre `main` e a trilha Android |
| `node scripts/ci/typecheck-guard.mjs` | ratchet de tipos (falha se o total subir) |
| `/session-management start\|update\|end\|today` | ciclo de sessão (skill vendorizada em `skills/`) |

## Julgamento (2027-01-01)

| Comando | Para quê |
|---------|----------|
| `node scripts/gsd/decision.mjs new <slug> --title "..." --tier T1` | abre registro de decisão com rubrica |
| `node scripts/gsd/decision.mjs check` | valida registros + revisões vencidas |
| `node scripts/gsd/decision.mjs list --json` | alimenta digest/CI |
| `/decision-review` · `/code-review` · `/claim-check` · `/ssot-check` | juízes (skills vendorizadas) |
