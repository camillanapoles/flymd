# Phase 1: Fundação de governança GSD - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning

<domain>
## Phase Boundary

Entregar o método de trabalho: gsd-core instalado (local + global), `.planning/` inicializado com
projeto/requisitos/roadmap/estado, mapa do código existente, regras obrigatórias em `AGENTS.md`,
documentação em `docs/gsd/` e um verificador executável (`npm run gsd:verify`).

Fora desta fase: refatorar código de produto, mudar comportamento do app, mexer em CI de build.

</domain>

<decisions>
## Implementation Decisions

### Instalação
- **D-01:** Instalar com o instalador oficial (`npx @opengsd/gsd-core@latest`), nunca copiando `agents/`/`commands/` à mão — o instalador faz as transformações por runtime.
- **D-02:** Escopo híbrido: `--claude --local` no repositório e `--claude --global` no home. O instalador local usa `--relative-includes` para não quebrar em git worktrees.
- **D-03:** Não versionar o motor do GSD (~920 arquivos / 20 MB por escopo). `.claude/` já é gitignored; a reinstalação está documentada.

### Onde a governança vive
- **D-04:** `AGENTS.md` na raiz é a fonte canônica das regras — `.claude/` é gitignored e nem todo agente é Claude Code (Codex, Cursor, Copilot e o agente do Arena leem `AGENTS.md`).
- **D-05:** `CLAUDE.md` na raiz é um ponteiro fino para `AGENTS.md` + notas do GSD, para não duplicar regra.
- **D-06:** Explicação detalhada (política, fluxo, comandos, instalação) fica em `docs/gsd/`, em pt-BR, com `AGENTS.md` apenas apontando.

### Rigor
- **D-07:** Modo equilibrado: features e mudanças de comportamento exigem o laço completo; correções pequenas (1 arquivo, sem mudança de contrato) podem usar a via rápida **com registro retroativo** em `STATE.md` e `todos/`.
- **D-08:** O verificador falha (exit ≠ 0) em inconsistência estrutural de `.planning/`, e apenas avisa em drift (código alterado sem atualização de estado).

### Uso do agente
- **D-09:** Como o Arena não é um runtime da lista do instalador, o agente atua como o runtime: executa os passos do GSD lendo os templates/workflows instalados em `.claude/gsd-core/` e escrevendo os mesmos artefatos.

### Claude's Discretion
- Nomes internos dos planos, tamanho dos arquivos do mapa de código e formato do verificador.

</decisions>

<specifics>
## Specific Ideas

- O verificador deve ser Node puro (sem dependência nova) para rodar em CI e localmente.
- `AGENTS.md` deve começar com um bloco curto "regras que não se negociam" — foi o pedido explícito do mantenedor.
- O roadmap deve refletir riscos reais já medidos (tamanho de arquivo, ausência de teste), não funcionalidades inventadas.

</specifics>

<deferred>
## Deferred Ideas

- Workflow de CI bloqueando PR por governança: criado nesta fase, mas em modo `pull_request` apenas.
- Migrar build para Node 24 / declarar `engines`: Fase 5.
- Integrar `gsd-tools` ao `npm test`: Fase 2.

</deferred>
