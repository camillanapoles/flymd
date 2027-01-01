# Roadmap: flymd

## Overview

O produto já existe e é usado (v1.4.5). Este milestone não é greenfield: o objetivo é instalar um
método de trabalho que sobreviva a sessões de agente (GSD Core), estabelecer o baseline técnico do
código atual e então atacar os dois maiores riscos herdados — o monólito `src/main.ts` e a ausência
de rede de testes — antes de mexer em toolchain e higiene de repositório. Cada fase é pequena o
suficiente para caber em um plano executável por um agente com contexto limpo.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): trabalho planejado do milestone
- Decimal phases (2.1, 2.2): inserções urgentes (marcadas com INSERTED)

- [x] **Phase 1: Fundação de governança GSD** - instalar gsd-core (local + global), inicializar `.planning/`, regras em `AGENTS.md`, verificador executável e mapa de código
- [x] **Phase 1.1: Automação do PR (INSERTED)** - pipeline em blocos SHA256, reuso verificado por cache, gate com veredito, monitor contínuo e merge automático opt-in
- [ ] **Phase 2: Baseline verde** - garantir `npm test` e `npm run build` confiáveis e documentar o comando de verificação de cada área
- [ ] **Phase 3: Desmonte incremental do `src/main.ts`** - extrair domínios com teste de regressão antes e medição de boot
- [ ] **Phase 4: Rede de testes dos modos e exportadores** - regressão para código/leitura/WYSIWYG e fumaça de PDF/DOCX, rodando em CI
- [ ] **Phase 5: Toolchain e higiene** - `engines`, alinhamento CI/local, build Android reproduzível, licença e `.gitignore`

## Phase Details

### Phase 1: Fundação de governança GSD
**Goal**: Qualquer agente que abrir este repositório sabe, sem perguntar, que existe um método obrigatório — e consegue verificar por comando se está seguindo.
**Depends on**: Nothing (primeira fase)
**Requirements**: [GOV-01, GOV-02, GOV-03, GOV-04, GOV-05, BASE-01]
**Success Criteria** (what must be TRUE):
  1. `npx @opengsd/gsd-core@latest --claude --local` e `--global` estão aplicados, com `.claude/gsd-core/VERSION` = 1.26.0 e `gsd-tools` executando
  2. `.planning/` contém PROJECT, REQUIREMENTS, ROADMAP, STATE e `codebase/` completo, e `node .claude/gsd-core/bin/gsd-tools.cjs progress` lê o roadmap sem erro
  3. `AGENTS.md` na raiz define o laço obrigatório, os gates e a via rápida, e é suficiente para um agente novo
  4. `npm run gsd:verify` passa no estado atual e falha (exit ≠ 0) quando um artefato obrigatório é removido ou corrompido
  5. `docs/gsd/` explica instalação, fluxo por atividade, governança e comandos em pt-BR
**Plans**: 4 plans

Plans:
- [x] 01-01: Instalar gsd-core local + global e validar `gsd-tools`
- [x] 01-02: Inicializar `.planning/` (config, PROJECT, REQUIREMENTS, ROADMAP)
- [x] 01-03: Mapear o código existente em `.planning/codebase/`
- [x] 01-04: Escrever governança (`AGENTS.md`, `docs/gsd/`) e o verificador `npm run gsd:verify`

### Phase 1.1: Automação do PR (INSERTED)
**Goal**: O trabalho no PR roda sozinho — só o que mudou, reaproveitando o que já foi verificado — e o ciclo GSD continua visível e avançando sem intervenção manual.
**Depends on**: Phase 1
**Requirements**: [GOV-06, GOV-07, GOV-08]
**Success Criteria** (what must be TRUE):
  1. `node scripts/ci/blocks.mjs --plan` produz a matriz de tasks a partir do diff, e um PR que só muda documentação não executa test/typecheck/build
  2. A mesma combinação de insumos já verificada é reconhecida por SHA256 e registrada como "reuso verificado", sem reexecutar a suíte
  3. O gate publica veredito em um comentário único do PR, com o próximo passo do ciclo GSD daquele branch
  4. `pr-monitor.yml` roda por agendamento, atualiza o dashboard e reexecuta falhas apenas em PRs com label de recuperação
  5. Merge automático acontece somente com label `gsd:automerge`, checks verdes e SHA do head conferindo
**Plans**: 1 plan

Plans:
- [x] 01.1-01: blocos SHA256, workflows reutilizáveis, gate, monitor, automerge e documentação

### Phase 1.2: Handoff da governança para a trilha Android (INSERTED)
**Goal**: A trilha `fork/android` — onde a entrega Android realmente acontece — passa a operar com o mesmo contrato de processo, com planejamento próprio e divergência medida por número.
**Depends on**: Phase 1.1
**Requirements**: [GOV-09, TOOL-04]
**Success Criteria** (what must be TRUE):
  1. Existe um commit aplicável (`git am`) que instala `AGENTS.md`, `docs/gsd/`, verificador, CI em blocos e `.planning/` próprio na trilha Android, validado com `git apply --check` + `verify.mjs` verde
  2. `scripts/ci/divergence.mjs` + `divergence.yml` medem `behind`, arquivos em conflito e hotspots entre `main` e a trilha, com limites em `policy.json`
  3. As regras de merge entre as trilhas (autoridade de escopo, cadência, orçamento de conflito, runbook em ondas) estão documentadas em `.planning/reports/ANDROID-LANE.md`
  4. Nenhum arquivo de código de produto é alterado nesta fase (só governança e automação)
**Plans**: 1 plan

Plans:
- [x] 01.2-01: port da governança (patch validado) + medição de divergência + estratégia das duas trilhas

### Phase 2: Baseline verde
**Goal**: Saber exatamente o que "verde" significa neste repositório antes de qualquer refatoração, e conseguir reproduzir isso localmente e no CI.
**Depends on**: Phase 1
**Requirements**: [BASE-02, BASE-03]
**Success Criteria** (what must be TRUE):
  1. `npm test` e `npm run build` passam a partir de um clone limpo, com a versão de Node documentada
  2. Cada comando de verificação (test, build, typecheck de fato, build Tauri) está listado em `AGENTS.md` com o que cobre
  3. Os riscos de `CONCERNS.md` estão priorizados e cada um aponta para uma fase ou um todo
**Plans**: 1 plan

Plans:
- [x] 02-01: baseline medido (teste/build/typecheck com duração), ratchet de tipos bloqueante e comandos no DoD

### Phase 3: Desmonte incremental do `src/main.ts`
**Goal**: Reduzir o arquivo de ~478 KB a um orquestrador, extraindo um domínio por plano, sem mudança observável de comportamento.
**Depends on**: Phase 2
**Requirements**: [CORE-01, CORE-02, CORE-03]
**Success Criteria** (what must be TRUE):
  1. Cada plano extrai exatamente um domínio para `src/core/`, `src/tabs/`, `src/ui/` ou `src/modes/`, com `main.ts` apenas importando e orquestrando
  2. Cada extração tem teste de regressão que falha no código antigo e passa no novo (quando tecnicamente viável, com justificativa registrada quando não for)
  3. Tempo de boot medido antes/depois em cada plano, sem regressão acima do limite definido no plano
  4. `npm run build` continua produzindo o mesmo conjunto de chunks manuais
**Plans**: 03-01 … 03-08 executados (extração do laço Mermaid, órfãs, TDZ, `TS18047/7016/2307/2339/2345`)

> **Revisão de continuidade — 2027-01-01** (decisão `DEC-20270101-f3-tipos-vs-extracao-f4`):
> 03-03…03-08 reduziram a dívida de tipos de **110 → 31** (`−72%`), mas isso **não** é o critério de
> sucesso desta fase (extrair domínio com teste). Para não violar a regra de segurança da própria fase
> ("não extrair sem teste"), a ordem passa a ser:
> **3.9** fechar os códigos de forma (`TS2322/1345/2554/7006`, 23 erros) → **3.10** triar os 8 restantes
> (bug vs. aceito, documentado) → **Fase 4 antecipada** (rede de testes nos alvos de extração) →
> **retomar extração** (3.11+) com teste que falha antes e passa depois.
> Subtrilha de tipos **encerra** em 3.10; o ratchet continua proibido de subir.

### Phase 4: Rede de testes dos modos e exportadores
**Goal**: Poder mudar comportamento de edição e exportação com uma rede que acusa regressão, e ter essa rede rodando em todo PR.
**Depends on**: Phase 3
**Requirements**: [QUAL-01, QUAL-02, QUAL-03]
**Success Criteria** (what must be TRUE):
  1. Existe teste de regressão cobrindo entrada/saída básica nos três modos, usando o padrão `node --test` + `jsdom` já presente
  2. Exportadores PDF e DOCX têm teste de fumaça verificando estrutura mínima da saída
  3. CI executa `npm test` em pull request e o resultado aparece no PR
**Plans**: em andamento — **antecipada** (decisão `DEC-20270101-f3-tipos-vs-extracao-f4`): a rede de testes
dos domínios a extrair (editor/abas, I/O de arquivo, exportadores) roda **antes** da extração, não depois.
`04-01` feito (links do preview → `src/core/previewLinks.ts`, 8 testes, `main.ts` −76 linhas); próximos
`04-02` (caminho do documento) e `04-03` (fumaça dos exportadores — fecha o critério 2). `04-CONTEXT.md`
lista os 5 alvos e a regra de trabalho.

### Phase 5: Toolchain e higiene
**Goal**: Eliminar divergências que hoje fazem "funciona na minha máquina" ser uma resposta válida.
**Depends on**: Phase 4
**Requirements**: [TOOL-01, TOOL-02, TOOL-03]
**Success Criteria** (what must be TRUE):
  1. `engines` no `package.json` declara Node/npm e CI usa a mesma versão
  2. `BUILD_ANDROID.md` reproduz um build a partir de ambiente limpo, com versões fixadas.
     *Desbloqueio conhecido (2026-12-29, ver `.planning/reports/ANDROID-APK.md`):* o app Android vive numa
     branch `android` divergente (141 à frente / 364 atrás do `main`, 82 arquivos) que este fork não tem;
     faltam os `scripts/patch-android-*.cjs`, `src/platform/androidSaf.ts`, a UI mobile dedicada e os
     segredos `ANDROID_KEYSTORE_*`/`TAURI_PRIVATE_KEY`. Publicar APK exige, nesta ordem:
     (i) spike de portabilidade do delta mobile sobre a `main`; (ii) reinserir o gatilho `android-v*`;
     (iii) documentar o caminho "APK debug sem assinatura" para quem só quer testar.
  3. Licença coerente entre `package.json`, `README.md` e `THIRD-PARTY-NOTICES.md`
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 1.1 → 1.2 → 2 → 3 → 4 → 5
Inserções urgentes entram como fase decimal (ex.: 3.1) sem renumerar o restante.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Fundação de governança GSD | 4/4 | Complete | 2026-12-29 |
| 1.1. Automação do PR (INSERTED) | 1/1 | Complete | 2026-12-29 |
| 1.2. Handoff da governança para a trilha Android (INSERTED) | 1/1 | Complete | 2026-12-29 |
| 2. Baseline verde | 1/1 | Complete | 2026-12-29 |
| 3. Desmonte incremental do main.ts | 2/TBD | In progress | - |
| 4. Rede de testes dos modos e exportadores | 0/TBD | Not started | - |
| 5. Toolchain e higiene | 0/TBD | Not started | - |
