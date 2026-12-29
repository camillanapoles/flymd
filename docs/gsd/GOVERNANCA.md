# Governança GSD — política de uso contínuo

**Versão:** 1.0 · **Vigente desde:** 2026-12-29 · **Aplica-se a:** qualquer agente ou humano que
altere este repositório · **Fonte canônica das regras:** [`AGENTS.md`](../../AGENTS.md)

---

## 1. Por que existe

Três falhas aparecem em qualquer projeto tocado por agentes de IA:

1. **Degradação de contexto** — quanto mais longa a sessão, pior a qualidade das decisões.
2. **Memória volátil** — o que foi decidido ontem não existe hoje; o agente re-descobre (ou contradiz).
3. **"Pronto" sem prova** — nada verifica se o que foi construído funciona.

O GSD Core ataca as três com artefatos em disco (`PROJECT`, `ROADMAP`, `STATE`, `CONTEXT`, `PLAN`,
`SUMMARY`, `VERIFICATION`) e execução em unidades de contexto limpo. Esta política define como o
flymd usa esse método — e o que acontece quando alguém sai dele.

---

## 2. Princípios

| # | Princípio | Implicação prática |
|---|-----------|--------------------|
| P1 | **Artefato antes de código** | Sem fase+plano, não se escreve código de produto |
| P2 | **Contexto é orçamento** | Cada execução lê só o necessário; arquivos gigantes por faixa de linha |
| P3 | **Estado é escrito, não lembrado** | `STATE.md` ao fim de toda atividade, inclusive via rápida |
| P4 | **Verificação é binária** | Existe comando que prova, ou não está pronto |
| P5 | **Contrato é público** | API de plugin, comandos Rust e formatos de arquivo exigem plano + doc |
| P6 | **Método não substitui julgamento** | Governança serve ao produto; fase sem valor real deve ser cancelada, não cumprida |

---

## 3. Papéis

| Papel | Quem | Responsabilidade |
|-------|------|------------------|
| **Mantenedor** | dono do repositório | prioriza o roadmap, decide trade-offs, aceita PR, aprova UAT |
| **Agente** | Claude Code / Codex / Cursor / Arena | executa o laço, mantém artefatos, nunca decide escopo sozinho |
| **Verificador** | `npm run gsd:verify` + CI | reprova inconsistência estrutural; não julga qualidade de código |
| **Revisor de plano** | agente com contexto limpo (ou humano) | checa se o plano cabe em uma execução e se o `verify` é real |

Nenhum papel pode pular o gate de outro. O agente não se auto-aprova em UAT; o mantenedor não
"conserta direto no main" sem fase (salvo via rápida).

---

## 4. Contrato dos artefatos

| Artefato | Local | Obrigatório quando | Dono |
|----------|-------|--------------------|------|
| `PROJECT.md` | `.planning/` | sempre | mantenedor (agente propõe) |
| `REQUIREMENTS.md` | `.planning/` | sempre | mantenedor |
| `ROADMAP.md` | `.planning/` | sempre | mantenedor |
| `STATE.md` | `.planning/` | sempre, atualizado a cada atividade | agente |
| `config.json` | `.planning/` | sempre (schema do GSD) | agente |
| `codebase/*.md` | `.planning/codebase/` | onboarding e quando a arquitetura muda | agente |
| `XX-CONTEXT.md` | `.planning/phases/XX-nome/` | antes de planejar a fase | agente + mantenedor |
| `XX-NN-PLAN.md` | idem | antes de executar | agente |
| `XX-NN-SUMMARY.md` | idem | ao fim de cada plano | agente |
| `XX-VERIFICATION.md` | idem | antes de declarar a fase completa | agente (+ UAT humano) |
| `todos/pending`, `todos/completed` | `.planning/` | captura de ideias / registro da via rápida | agente |

Regra de ouro: **se não está em `.planning/`, não aconteceu**. Decisão que só existe no chat se perde.

---

## 5. Níveis de rigor (o que se aplica a quê)

| Nível | Quando | Exige |
|-------|--------|-------|
| **Completo** | features, refatoração, mudança de comportamento, dependência nova | laço de 5 passos + UAT quando há UI |
| **Rápido** | ≤2 arquivos, ≤80 linhas, sem contrato novo, bug reproduzível | commit `fix(quick)` + registro + `npm test` + `gsd:verify` |
| **Investigação** | dúvida, spike, medição | artefato em `.planning/debug/` ou `.planning/spikes/`; vira fase só se gerar mudança |
| **Nenhum** | pergunta, leitura de código, revisão | nenhum artefato (mas não editar código) |

Este projeto opera em **rigor equilibrado**: completo por padrão, rápido com limites objetivos e
registro retroativo. Subir para rígido (tudo fase, sem via rápida) é decisão do mantenedor e exige
editar `AGENTS.md` §4 — não é interpretação do agente.

---

## 6. Enforcement

| Camada | Mecanismo | Bloqueia? |
|--------|-----------|-----------|
| Local | `npm run gsd:verify` | sim (exit ≠ 0) em inconsistência estrutural |
| Local | `npm test` antes de executar plano | sim (gate D) |
| PR | workflow `.github/workflows/gsd-governance.yml` | sim (job vermelho) |
| Revisão | leitura humana de `SUMMARY` + `VERIFICATION` | sim (não aprova) |

Drift (código alterado sem atualização de `.planning/`) é **aviso** — porque trabalho em andamento é
legítimo. Aviso repetido em duas sessões seguidas deixa de ser aviso: na revisão, PR com drift
recorrente é devolvido.

---

## 7. Exceções

Só existem três, e todas precisam de registro escrito:

1. **Incidente** (perda de dados, app não abre): corrija primeiro, registre imediatamente depois como
   fase decimal `N.1` retroativa com plano e summary em algumas linhas.
2. **Segurança** (segredo exposto, RCE em plugin): correção imediata + aviso ao mantenedor; o
   artefato vem depois, com prioridade máxima.
3. **Experimento descartável** em branch pessoal: sem artefatos, mas nada volta para `main` sem o laço.

Nunca é exceção: "achei rápido fazer direto", "o teste demora", "já sei o que fazer".

---

## 8. Métricas de saúde do método

Verificadas no fechamento de cada fase (não são KPIs de produtividade):

| Métrica | Alvo | Como verificar |
|---------|------|----------------|
| Fases com `VERIFICATION.md` antes de `Complete` | 100% | `npm run gsd:verify` |
| Planos com `SUMMARY.md` | 100% | idem (gate G2) |
| Drift em PRs | 0 | aviso `T1` |
| `STATE.md` ≤ 100 linhas | sim | aviso `S3` |
| Fase que "estourou" o plano (precisou de plano extra) | registrar no SUMMARY | leitura |
| UAT pendente acumulado | 0 ao fechar fase | `VERIFICATION.md` |

---

## 9. Revisão desta política

- Revisão a cada fechamento de milestone (`STATE.md` → Deferred Items).
- Mudanças em `AGENTS.md` ou nesta política são elas mesmas **fase decimal** com plano (dogfooding).
- Se o método começar a atrapalhar (fases burocráticas, artefatos vazios), o ajuste é no método — não
  no silêncio de quem o ignora.
