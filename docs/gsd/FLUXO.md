# Fluxo de trabalho — como aplicar o GSD em cada atividade

Este é o manual operacional do laço definido em [`AGENTS.md`](../../AGENTS.md) §2.
Vale tanto para um agente com slash commands (`/gsd-plan-phase`) quanto para um agente sem eles
(que executa os mesmos passos lendo os templates em `.claude/gsd-core/`).

---

## Visão geral

```
Discutir → Planejar → Executar → Verificar → Entregar
  CONTEXT    PLAN       código+     VERIFICATION  PR +
             (por plano) SUMMARY    (+ UAT)       STATE/roadmap
```

Cada passo grava um artefato em `.planning/phases/XX-nome/`. É isso que permite uma sessão nova
continuar de onde a anterior parou sem carregar o histórico da conversa.

---

## 1. Abrir uma fase

Fase vem do `.planning/ROADMAP.md`. Se o trabalho não está lá:

1. Edite `ROADMAP.md` seguindo exatamente este formato (o parser da CLI depende dele):

```markdown
### Phase 3: Desmonte incremental do `src/main.ts`
**Goal**: uma frase com o resultado observável
**Depends on**: Phase 2
**Requirements**: [CORE-01, CORE-02]
**Success Criteria** (what must be TRUE):
  1. critério verificável por comando ou observação
  2. outro critério
**Plans**: TBD
```

2. Adicione o requisito correspondente em `.planning/REQUIREMENTS.md` (ID `CAT-01`) e na tabela de
   traceability.
3. Valide: `node .claude/gsd-core/bin/gsd-tools.cjs roadmap validate` → `{"warnings": []}`

3. Crie o diretório da fase:

```bash
mkdir -p .planning/phases/03-desmonte-main-ts
```

Fase decimal para urgência: `3.1` → diretório `03.1-nome` e título `### Phase 3.1: Nome (INSERTED)`.

---

## 2. Discutir (`XX-CONTEXT.md`)

**Objetivo:** decidir *como* antes de decidir *o que fazer primeiro*.

Template: `.claude/gsd-core/templates/context.md`.
Prompt para o agente:

```
Siga o GSD. Leia .planning/STATE.md, .planning/phases/03-*/03-CONTEXT.md (se existir),
.planning/codebase/CONCERNS.md e o bloco da Phase 3 no ROADMAP.
Faça no máximo 5 perguntas de implementação — só as que mudam o resultado.
Depois escreva/atualize 03-CONTEXT.md com decisões numeradas (D-01, D-02…).
Não escreva código neste passo.
```

Critério de saída: todo trade-off relevante tem `D-xx`, e o campo de escopo da fase diz o que está
**fora** dela.

---

## 3. Planejar (`XX-NN-PLAN.md`)

Cada plano deve caber em um contexto limpo (≈1 domínio, poucos arquivos).
Template: `.claude/gsd-core/templates/phase-prompt.md`.
Prompt:

```
Escreva os planos da Phase 3 a partir de 03-CONTEXT.md.
Um plano por domínio, na ordem de dependência. Cada task precisa de:
files, read_first, action concreta (sem "ajustar X"), verify executável e acceptance_criteria.
Preencha o frontmatter (phase, plan, wave, depends_on, files_modified, requirements, must_haves).
```

Critério de saída (gate B): todo task tem `verify`; todo plano tem `requirements` e `must_haves`.

**Ordem importa:** na Fase 3 e 4, o teste de regressão é uma task *antes* da refatoração.

---

## 4. Executar (`XX-NN-SUMMARY.md`)

Antes de cada plano:

```bash
git status --porcelain     # árvore limpa
npm test                   # gate D: verde
```

Prompt:

```
Execute .planning/phases/03-*/03-01-PLAN.md.
Regras: um plano por vez; leia só os arquivos listados em read_first (main.ts por faixa de linha,
nunca inteiro); não altere arquivos fora de files_modified sem parar e perguntar.
Ao terminar: rode npm test e npm run build, escreva 03-01-SUMMARY.md
(frontmatter + Accomplishments + key-files + requirements-completed) e atualize STATE.md.
```

Commits: `feat(p3): 03-01 <o que entrega>`.

Critério de saída (gate E): `SUMMARY.md` existe e os testes foram executados (cole a saída).

---

## 5. Verificar (`XX-VERIFICATION.md` + UAT)

Template: `.claude/gsd-core/templates/verification-report.md`.

- Cada **Success Criteria** do roadmap recebe uma linha com evidência (comando + saída ou screenshot).
- Se a fase tem UI, gere `XX-UAT.md` com passos que um humano executa em ≤ 5 min.
- Verificação falha → abra plano de correção no mesmo diretório (`03-04-PLAN.md`) com `depends_on`
  nos planos afetados. Não edite o SUMMARY anterior.

---

## 6. Entregar

```bash
npm test && npm run gsd:verify && npx tsc --noEmit
```

1. Atualize `.planning/STATE.md` (posição, decisões, bloqueios, `Last activity`).
2. Atualize a tabela de progresso no `ROADMAP.md` (`0/3 → 3/3`, `Complete`, data).
3. Abra o PR (`gh pr create`) descrevendo fase, planos e evidência de verificação.
4. `npm run gsd:verify` precisa estar verde no PR (workflow `gsd-governance`).

---

## Via rápida

Ver [`AGENTS.md` §4](../../AGENTS.md). Resumo operacional:

```bash
# 1. corrija
# 2. registre
echo "- [$(date +%F)] fix(quick): <descrição> — arquivos: a.ts, b.ts" >> .planning/todos/completed/$(date +%F)-quick.md
# 3. atualize STATE.md → Last activity
# 4. verifique
npm test && npm run gsd:verify
# 5. commit
git commit -am "fix(quick): <descrição>"
```

Se em algum momento você perceber que está tocando mais de 2 arquivos, mudando contrato ou
precisando de teste novo → **pare**, abra fase e siga o laço completo.

---

## Editar o roadmap (repriorizar)

- Reordenar fases: mova os blocos `### Phase N:` e renumerе **só** se ainda não houver diretório em
  `.planning/phases/` (diretório e título precisam casar pelo número).
- Adiar: mova a fase para `## Deferred` do `STATE.md` e remova o bloco do roadmap.
- Adicionar urgência: fase decimal `N.1` com sufixo `(INSERTED)`.
- Sempre rode `roadmap validate` depois.

---

## O que fazer quando o verificador reprova

| Código | Significado | Ação |
|--------|-------------|------|
| A2/A3 | artefato de planejamento/mapa ausente | restaurar do git ou regerar (onboarding) |
| S1/S2 | STATE.md sem frontmatter/seções | completar com o template `templates/state.md` |
| R3/R5 | fase sem Goal/Success Criteria, ou requisito inexistente | corrigir o roadmap / criar o requisito |
| G1 | plano sem CONTEXT (gate C) | escrever o CONTEXT (ou anotar `skip-discuss`) |
| G2 | plano sem SUMMARY (gate E) | escrever o resumo da execução |
| G3 | fase marcada Complete sem evidência | escrever `VERIFICATION.md` |
| D2 | AGENTS.md sem seções obrigatórias | repor as seções |
| T1 | drift (código sem estado) | atualizar `STATE.md` / `todos/completed/` |
