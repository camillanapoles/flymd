# Instalação do GSD Core neste repositório

**Motores instalados em:** 2026-12-29 · **Versão:** `@opengsd/gsd-core` 1.26.0

O GSD Core é um framework de *meta-prompting / context engineering / spec-driven development* que roda
sobre um agente de código (Claude Code, Codex, Cursor, Copilot, …). O pacote oficial é
**`@opengsd/gsd-core`** — atenção:

| Nome | Situação |
|------|----------|
| `@opengsd/gsd-core` | ✅ **usar este** (motor oficial, v1.26.0) |
| `gsd` (npm) | ❌ pacote não relacionado (v0.0.3) |
| `get-shit-done-cc` | ❌ descontinuado, substituído pelo GSD Core |
| `gsd-core` (npm) | ❌ placeholder defensivo; aponta para `@opengsd/gsd-core` |

## O que está instalado aqui

| Escopo | Caminho | Conteúdo | Versionado? |
|--------|---------|----------|-------------|
| Local (este repo) | `.claude/` | `gsd-core/` (motor + templates/workflows/agentes), `commands/gsd-*.md`, `agents/`, `hooks/`, `settings.local.json` | **Não** (`.gitignore`: `.claude/`) |
| Global (usuário) | `~/.claude/` | `skills/`, `gsd-core/`, `hooks/`, `settings.json` (statusline) | Não (fora do repo) |
| Governança | `AGENTS.md`, `docs/gsd/`, `scripts/gsd/` | regras, documentação e verificador | **Sim** |
| Planejamento | `.planning/` | PROJECT/REQUIREMENTS/ROADMAP/STATE/config + codebase + phases | **Sim** |

Comandos exatos usados:

```bash
# 1) local, dentro do repo (includes relativos → seguro em git worktrees)
npx -y --package=@opengsd/gsd-core@latest -- gsd-core --claude --local --relative-includes

# 2) global, para todos os projetos do usuário
npx -y --package=@opengsd/gsd-core@latest -- gsd-core --claude --global
```

> **Nunca copie arquivos de `agents/` ou `commands/` manualmente.** O instalador converte frontmatter,
> cores e layout por runtime; copiar gera erro de schema e comandos ausentes.

## Instalar em outro runtime

```bash
npx @opengsd/gsd-core@latest --codex --global       # Codex CLI (AGENTS.md + TOML)
npx @opengsd/gsd-core@latest --cursor --local       # Cursor / .cursor
npx @opengsd/gsd-core@latest --copilot --global     # GitHub Copilot
npx @opengsd/gsd-core@latest --windsurf --global    # Windsurf
npx @opengsd/gsd-core@latest --opencode --global    # OpenCode
npx @opengsd/gsd-core@latest --all --global         # todos os runtimes suportados
```

Sem flags, o instalador pergunta o runtime e o escopo (`--global` / `--local`).

**Instalação local + global do mesmo runtime é suportada**: Claude Code resolve o escopo global
primeiro (`/gsd-*` vem da skill global), mas a *workflow spec* é resolvida contra o diretório de
trabalho — então este projeto continua lendo `.claude/gsd-core/` local. Se aparecer aviso de
*install-shadow*, é só informativo (diagnóstico `W028` em `/gsd-health`).

## Caminho sem Node.js

Se a máquina não tem Node (ex.: Windows sem Node), há duas opções:

1. **Opção A (recomendada):** rodar o instalador numa máquina com Node (WSL, container, CI) e copiar
   o diretório gerado (`~/.claude/`, `~/.config/opencode/`, …) para a máquina alvo.
2. **Opção B (manual):** transformar os arquivos de `agents/` à mão seguindo os conversores do
   instalador (`src/runtime-artifact-conversion.cts`: `convertClaudeToOpencodeFrontmatter`,
   `convertClaudeToKiloFrontmatter`, `convertClaudeAgentTo…Agent`). Trabalhoso e propenso a erro —
   usar só quando A é impossível.

Neste repositório, o agente do Arena não é um dos runtimes suportados: ele **atua como o runtime** —
lê os templates/workflows em `.claude/gsd-core/` e escreve os mesmos artefatos em `.planning/`. É por
isso que as regras também vivem em `AGENTS.md` (formato neutro, lido por qualquer agente).

## Requisitos e avisos conhecidos

- `@opengsd/gsd-core` declara **Node ≥ 24**, npm ≥ 10.
- Este ambiente tem **Node 22.22.3** → a instalação emite `npm warn EBADENGINE`. **Nenhum efeito
  observado**: `gsd-tools`, hooks e comandos funcionam. Registrado em
  `.planning/codebase/CONCERNS.md` (#7) e planejado para a Fase 5.
- Para evitar os avisos: use Node 24 via `nvm`/`fnm`/`volta` e reinstale.

## Atualizar

```bash
npx @opengsd/gsd-core@latest --claude --local --relative-includes
npx @opengsd/gsd-core@latest --claude --global
```

Reinstalar restaura a cobertura completa de hooks de guarda (re-lê o `settings.local.json` e
reaplica os hooks do GSD sem tocar nos seus). Atualizações nunca mexem em `.planning/`.

## Desinstalar

```bash
npx @opengsd/gsd-core@latest --claude --local --uninstall
npx @opengsd/gsd-core@latest --claude --global --uninstall
```

A desinstalação remove apenas artefatos do GSD (controlados por `gsd-file-manifest.json`), não o
`.planning/`, `AGENTS.md` ou `docs/gsd/`.

## Verificar a instalação

```bash
npm run gsd:verify                                          # governança + presença do motor
node .claude/gsd-core/bin/gsd-tools.cjs runtime-identity     # {"version":"1.26.0"}
node .claude/gsd-core/bin/gsd-tools.cjs init progress        # visão das fases
```

## Problemas comuns

| Sintoma | Causa | Solução |
|---------|-------|---------|
| `/gsd-*` não aparece no Claude Code | runtime não reiniciado, ou instalação em outro diretório de config | reinicie o Claude Code; confira `.claude/commands/`; `CLAUDE_CONFIG_DIR` aponta para outro lugar? |
| `EBADENGINE` na instalação | Node < 24 | ignorar (funciona) ou atualizar Node |
| `gsd-tools: runtime library not built — compiling once…` | tree sem build (clone git) | primeira execução compila; se falhar: `npm install && npm run build:lib` no diretório do GSD |
| Hooks apontam para caminho de outra máquina | config root compartilhado entre SOs | reinstalar com `--portable-hooks` |
| Local install quebra em git worktrees | includes absolutos | reinstalar com `--relative-includes` |
| "… is not on your PATH" após `--global` | `~/.local/bin` ou similar fora do PATH | seguir o comando que o instalador imprime (bash/zsh/fish) |

## Referências

- Repositório: <https://github.com/open-gsd/gsd-core>
- Guia de instalação por runtime: `docs/how-to/install-on-your-runtime.md` (no repositório acima)
- Configuração: `docs/CONFIGURATION.md`
- Neste projeto: [`GOVERNANCA.md`](GOVERNANCA.md) · [`FLUXO.md`](FLUXO.md) · [`COMANDOS.md`](COMANDOS.md)
