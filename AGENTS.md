# AGENTS.md — Regras de trabalho do flymd (padrão GSD Core)

> **Este arquivo vale para qualquer agente** que trabalhe neste repositório: Claude Code, Codex,
> Cursor, Windsurf, Copilot, Cline, agente do Arena ou um humano seguindo o mesmo método.
> É a **fonte canônica** das regras. Se algo aqui conflitar com hábito seu, este arquivo vence.
>
> Motor: `@opengsd/gsd-core` 1.26.0 · Artefatos: `.planning/` · Verificação: `npm run gsd:verify`
> Detalhes: [`docs/gsd/GOVERNANCA.md`](docs/gsd/GOVERNANCA.md) · [`docs/gsd/FLUXO.md`](docs/gsd/FLUXO.md) · [`docs/gsd/INSTALACAO.md`](docs/gsd/INSTALACAO.md) · [`docs/gsd/COMANDOS.md`](docs/gsd/COMANDOS.md)

---

## 0. Leitura obrigatória no início de cada sessão

Nesta ordem, antes de responder qualquer pedido de mudança:

1. `.planning/STATE.md` — onde o projeto parou
2. `.planning/PROJECT.md` — core value, restrições e decisões travadas
3. `.planning/codebase/CONCERNS.md` — riscos conhecidos (P0/P1 bloqueiam atalhos)
4. `.planning/ROADMAP.md` — a fase atual e seus critérios de sucesso
5. `npm run gsd:verify` — o estado real, não o suposto

Não peça ao usuário o contexto que está nesses arquivos.

---

## 1. Regras que não se negociam

1. **Nenhuma mudança de produto sem fase no roadmap.** Se o pedido não cabe em fase existente, crie uma fase (decimal, ex.: `3.1`, se for urgente) *antes* de escrever código.
2. **Nenhum código sem plano.** Um plano é `PLAN.md` com frontmatter (`files_modified`, `requirements`, `must_haves`) e, em cada task, `verify` + `acceptance_criteria`.
3. **Discussão antes de planejamento.** Decisões de implementação ficam em `{fase}-CONTEXT.md`, não na conversa.
4. **Contexto limpo é sagrado.** Cada unidade de execução começa com o plano + os arquivos que ele lista. Não carregue o repositório inteiro "por segurança".
5. **Nunca ler arquivo gigante inteiro.** `src/main.ts` (478 KB), `src/extensions/webdavSync.ts` (149 KB), `src/wysiwyg/v2/index.ts` (106 KB), `src/extensions/pluginHost.ts` (88 KB), `ROADMAP.md` (88 KB): use `grep -n`, `sed -n 'a,bp'` ou `read_file` com faixa de linhas.
6. **Sem mudança silenciosa de contrato.** Comandos Rust `flymd_*`, API de plugin (`plugin.md`), formato de `index.json`/`schema2.json`, chaves do `plugin-store`: mudança exige plano explícito + documentação no mesmo commit.
7. **Estado é atualizado ao final de toda atividade** — inclusive na via rápida. `STATE.md` é a memória que sobrevive à sessão.
8. **"Pronto" sem comando que prove não é pronto.** Se você não consegue citar o comando que demonstra o funcionamento, a tarefa está incompleta.
9. **Nunca commitar** `dist/`, `src-tauri/target/`, `.claude/`, `node_modules/`, credenciais ou arquivos pessoais listados no `.gitignore`.

---

## 2. O laço obrigatório

| Passo | Você produz | Critério de saída (só avança quando) |
|-------|-------------|--------------------------------------|
| **1. Discutir** | `.planning/phases/XX-nome/XX-CONTEXT.md` | decisões de implementação registradas com IDs (`D-01`, `D-02`…) e escopo da fase explícito |
| **2. Planejar** | `XX-NN-PLAN.md` (um por unidade paralelizável) | cada task tem `files`, `action` concreta, `verify` executável e `acceptance_criteria`; `requirements` preenchido; `must_haves` definido |
| **3. Executar** | commits + `XX-NN-SUMMARY.md` | `npm test` e `npm run build` verdes; resumo com arquivos, decisões e `requirements-completed` |
| **4. Verificar** | `XX-VERIFICATION.md` (+ UAT se houver UI) | cada critério de sucesso do roadmap tem evidência (comando + saída) |
| **5. Entregar** | PR + `STATE.md` + tabela de progresso do roadmap | PR descreve fase/planos; `npm run gsd:verify` verde |

Instruções operacionais de cada passo: [`docs/gsd/FLUXO.md`](docs/gsd/FLUXO.md).
Se você é um runtime com slash commands (`/gsd-plan-phase`, `/gsd-execute-phase`, …), use-os — eles executam exatamente este laço.

---

## 3. Gates (o que trava o trabalho)

| Gate | Condição de bloqueio | Como destravar |
|------|----------------------|----------------|
| A | Fase sem `Goal` e `Success Criteria` no `ROADMAP.md` | editar o roadmap (formato em `docs/gsd/FLUXO.md#editar-o-roadmap`) |
| B | `PLAN.md` sem `must_haves` ou task sem `verify` | completar o plano |
| C | Fase com plano e sem `CONTEXT.md` | rodar a discussão (ou registrar `skip-discuss` no CONTEXT) |
| D | `npm test` vermelho | corrigir antes de executar o próximo plano |
| E | Plano executado sem `SUMMARY.md` | escrever o resumo (fase não fecha sem ele) |
| F | `npm run gsd:verify` com FAIL | corrigir o artefato apontado |

Drift (código alterado sem atualização de `.planning/`) é **aviso**, não bloqueio — mas aviso ignorado por duas sessões vira bloqueio na revisão.

---

## 4. Via rápida (correção pequena)

Use **somente** quando tudo abaixo for verdade:

- ≤ 2 arquivos alterados e ≤ 80 linhas no total
- nenhuma mudança de contrato público (comandos Rust, API de plugin, formato de arquivo/store, `index.json`)
- nenhuma dependência nova, nenhuma migração de dados
- sem mudança de UI que exija verificação visual
- bug reproduzível (você sabe dizer o antes e o depois)

Obrigatório mesmo assim:

```bash
npm test && npm run typecheck && npm run gsd:verify   # antes de dizer que acabou
```

- commit no formato `fix(quick): <descrição>`
- registro em `.planning/STATE.md` → `Last activity` **e** item em `.planning/todos/completed/`
- se o mesmo arquivo precisar de via rápida duas vezes no mesmo dia → pare e abra fase

---

## 5. Qual caminho para cada tipo de atividade

| Atividade | Caminho |
|-----------|---------|
| Bug crítico em produção (perda de dados, crash no boot) | Fase decimal (`N.1 INSERTED`) com 1 plano; discussão mínima registrada |
| Funcionalidade nova | Fase completa: discutir → planejar → executar → verificar → entregar |
| Refatoração | Fase completa; **teste de regressão primeiro** (falha antes, passa depois) |
| Documentação / tradução | Via rápida se ≤2 arquivos; senão plano único de fase decimal |
| Atualização de dependência | Plano de fase (risco de regressão em bundle/boot) |
| Investigação / spike | `.planning/spikes/` ou `.planning/debug/`; virar fase só se gerar mudança |
| Pergunta sobre o código | responda direto; **não** crie artefato |

---

## 6. Convenções

- **Planejamento e governança:** português (pt-BR), nomes de artefato e IDs em inglês (`PLAN`, `SUMMARY`, `REQ-01`).
- **Código de produto:** manter o idioma do arquivo (comentários/strings em chinês, identificadores em inglês). Nunca traduzir comentários existentes.
- **Commits:**
  - `docs(gsd): …` — planejamento, governança, mapa de código
  - `plan(pN): …` — adição/ajuste de planos
  - `feat(pN): NN-NN <o que entrega>` / `fix(pN): NN-NN <o que corrige>` — execução de plano
  - `fix(quick): …` — via rápida
  - Para código de produto, o histórico do projeto usa chinês (`修复 …`, `新增 …`) — siga o padrão do arquivo/área tocada.
- **Nomenclatura de fase:** `XX-nome-em-kebab-case` em `.planning/phases/`; fases decimais `XX.Y`.

---

## 6.1 Ambiente local (medido em 2026-12-29)

O que realmente funciona neste repositório, com o número de cada comando:

| Comando | O que cobre | Resultado medido | Duração |
|---------|-------------|------------------|---------|
| `npm test` | 13 testes de unidade (node:test) | 13/13 verde | ~4 s |
| `npm run typecheck` | `tsc --noEmit` com ratchet | 131 erros pré-existentes (sem regressão) | ~13 s |
| `npx tsc --noEmit` | idem, sem ratchet (diagnóstico bruto) | 131 erros em 24 arquivos | ~7 s |
| `npm run build` | `tsc` + `vite build` (assets) | verde, `dist/` gerado | ~35 s |
| `cargo check --manifest-path src-tauri/Cargo.toml` | backend Rust | exige WebKitGTK/NDK; no CI é sinal, não bloqueio | — |
| `npm run gsd:verify` | integridade da governança | 16 ok | <1 s |
| `npm run ci:divergence` | distância entre trilhas | `behind`/conflito/hotspots | <1 s |

**Instalação de dependências (importante):** `npm ci` falha em alguns ambientes (`Exit handler never called!`,
bug do npm) e deixa `node_modules` só com diretórios vazios. Alternativa verificada:

```bash
corepack pnpm@9 install --node-linker=hoisted   # layout plano, compatível com o tsc deste repo
```

`--node-linker=hoisted` importa: com o layout estrito do pnpm aparecem ~100 erros falsos de
`Cannot find module` (dependências transitivas não hoisted). **Não versione `pnpm-lock.yaml`** — o lock
oficial do projeto é o `package-lock.json`.

## 7. Definition of Done

- [ ] Plano vinculado a `requirements` do `REQUIREMENTS.md`
- [ ] Teste que falha antes da mudança (ou justificativa registrada de por que é inviável)
- [ ] `npm test` verde
- [ ] `npm run typecheck` sem **regressão** (ratchet: baseline de 131 erros em `.github/gsd/typecheck-baseline.json`, medido em 2026-12-29 — ver `.planning/reports/BASELINE.md`)
- [ ] Se você **reduziu** a dívida de tipos: `node scripts/ci/typecheck-guard.mjs --update` no mesmo commit
- [ ] `npm run build` verde
- [ ] `SUMMARY.md` escrito e `STATE.md` atualizado
- [ ] `npm run gsd:verify` verde
- [ ] Dúvida relevante julgada e registrada (`docs/gsd/JULGAMENTO.md`, tier T1/T2) — ou T0 anotado no `STATE.md`
- [ ] Se mudou contrato público: `plugin.md`/`plugin.en.md`/`README` atualizados no mesmo commit

---

## 8.0 Julgamento sob dúvida (juízes e avaliações)

Dúvida real se resolve **por escrito**, não por preferência. Doutrina completa: `docs/gsd/JULGAMENTO.md`.

| Tier | Quando | Obrigatório |
|------|--------|-------------|
| **T0** | trivial, reversível em minutos | decide + 1 linha em `STATE.md` → `Decisions` |
| **T1** | relevante, reversível com esforço | rubrica (pesos) + argumento **contra** + próximo passo reversível + gatilho de revisão, em `.planning/decisions/` |
| **T2** | irreversível/caro (dado, contrato público, release) | T1 + dois juízes adversariais + evidência `arquivo:linha` + plano de reversão |

```bash
node scripts/gsd/decision.mjs new <slug> --title "..." --tier T1 --review-by AAAA-MM-DD
node scripts/gsd/decision.mjs check        # frontmatter + 7 seções + revisões vencidas
```

Juízes disponíveis (skills vendorizadas em `skills/`, instaladas por `npm run gsd:env:install`):
`decision-review` (decisão ainda se sustenta?), `code-review` (PR sob risco), `eval-integrity`
(número/benchmark confiável?), `claim-check` (afirmação verificada?), `repo-health`, `context-health`,
`ssot-check`, `skill-audit`, `reconcile`, `recover`, `session-management`, `skill-creator`.

Regras duras:

- T1/T2 **sem registro = trabalho bloqueado** (o `verify` reprova: check **J1**).
- Registro sem "argumento mais forte contra" não é julgamento — é confirmação.
- Toda T1/T2 tem `review_by`; vencida, o digest a coloca em **P1** até ser revisada (manter/ajustar/reverter/coletar evidência).
- Resultado diferente do previsto **não apaga** o registro: vira adendo datado.

## 8.1 Injeção contínua do padrão GSD (obrigatório em toda atividade)

O processo não depende de alguém lembrar. Três pontos de injeção, todos com comando:

| Momento | Ação obrigatória | Comando / artefato |
|---------|------------------|--------------------|
| **Abrir sessão/atividade** | rodar **todos os hooks de abertura** e então ler a posição real e as dívidas priorizadas (não o que você lembra) | `npm run gsd:env` (hooks declarados em `.github/gsd/environment.json` → `session_start`: env → governance → decisions → handoff → divergence → repo) · `.planning/STATE.md` · `.planning/handoff/HANDOFF.md` |
| **Durante** | decisão tomada é decisão registrada — no mesmo commit | `.planning/STATE.md` → `Decisions` |
| **Fechar ciclo** | coletar dívidas/pendências, priorizar por impacto × dependência, gravar handoff e abrir issue para o que sobrou | `node scripts/gsd/cycle-digest.mjs --write --issues` |
| **No PR** | o gate devolve resultado do ciclo + próxima ação priorizada (nada de "confira os checks") | comentário fixo do `pr-gate.yml` |
| **Semanal** | dívida sem issue não existe: o workflow `cycle-digest.yml` reconcilia handoff ↔ issues | `.github/workflows/cycle-digest.yml` |

Regra dura: **ciclo que termina sem handoff é ciclo incompleto.** O `gsd:verify` reprova `.planning/handoff/HANDOFF.md`
ausente ou com mais de 7 dias.

## 8. Automação (o que o CI faz por você)

O pipeline é montado em blocos reutilizáveis e nunca roda tudo: ele olha o **SHA256 dos insumos**.

| Camada | O que acontece |
|--------|----------------|
| 1 · gate por conteúdo | task só executa se algum arquivo do bloco (ou de quem depende dele) mudou |
| 2 · reuso verificado | se aquele conjunto exato de insumos já passou, o resultado é reaproveitado |
| 3 · lock de blocos | `.github/gsd/blocks.lock.json` registra o último estado verde da `main` |

- **Não adicione suíte nova ao CI sem bloco.** Arquivo fora de bloco não dispara nada: rode `node scripts/ci/blocks.mjs --status` e acuse o ponto cego.
- **`policy.json` manda no bloqueio.** Mudar o que reprova um PR é mudar esse arquivo — com justificativa escrita.
- **Merge automático é opt-in** pelo label `gsd:automerge` + todos os checks verdes + mesmo SHA.
- **O ciclo continua no PR:** o comentário do gate mostra o próximo passo do GSD naquele branch.
- Detalhes e depuração: [`docs/gsd/AUTOMACAO.md`](docs/gsd/AUTOMACAO.md).

---

## 9. Comandos de referência

```bash
npm run gsd:verify     # checa a integridade da governança (.planning, gates, drift)
npm run gsd:status     # resumo: fase atual, planos, avisos
npm run gsd:next       # qual é o próximo passo do laço
npm test               # node --test tests/*.test.mjs
npm run build          # vite build
npx tsc --noEmit       # type-check real (hoje fora do pipeline)
npm run tauri:dev      # app desktop em dev
node scripts/ci/blocks.mjs --status          # blocos SHA256: o que mudou / o que está verificado
node scripts/ci/blocks.mjs --plan --json     # plano de execução do CI
GSD_DRY_RUN=1 node scripts/ci/monitor.mjs    # monitor de PRs sem efeitos colaterais
node .claude/gsd-core/bin/gsd-tools.cjs init progress   # visão da CLI do GSD
```

---

## 10. Quando não houver certeza

Pergunte **antes** de inventar. Toda resposta a uma pergunta de escopo vira decisão no `CONTEXT.md`
da fase (`D-xx`). Decisão que afeta mais de uma fase é registrada em `PROJECT.md` → *Key Decisions*.
