# Ambiente do agente — atualização, instalação e uso

Este documento existe porque "instalei aqui e funcionou" não sobrevive a uma sessão nova. Tudo aqui é
**verificável por comando** e **reproduzível em máquina limpa ou sandbox recriado**.

> Registro legível por máquina: `.github/gsd/environment.json` · Verificação: `node scripts/gsd/bootstrap-env.mjs --check`

---

## 1. O que precisa existir

| Componente | Onde vive | Versionado? | Como volta |
|---|---|---|---|
| Motor GSD (`@opengsd/gsd-core` 1.26.0) | `.claude/gsd-core/` + `~/.claude/gsd-core/` | não (`.claude/` é gitignored) | `node scripts/gsd/bootstrap-env.mjs --install` |
| Skill `session-management` (vendorizada) | `skills/session-management/` **(repo)** → `.claude/skills/session-management/` | **sim** | idem (copia do vendor) |
| Contrato do processo | `AGENTS.md`, `docs/gsd/`, `.planning/` | sim | já está no clone |
| Dependências npm | `node_modules/` | não | `corepack pnpm@9 install --node-linker=hoisted` |

Regra: **o que é contrato é versionado; o que é binário/instalável é reconstruído por script.** Assim
uma sessão nova nunca começa "meio configurada".

## 2. Instalação em 1 comando (sessão nova, clone limpo)

```bash
node scripts/gsd/bootstrap-env.mjs --check      # o que falta (exit 1 se crítico)
node scripts/gsd/bootstrap-env.mjs --install    # instala motor + skills (idempotente)
node scripts/gsd/bootstrap-env.mjs --check      # confirma
```

Adicione `--global` ao install para também registrar o motor no nível do usuário (`~/.claude/`), útil
quando você trabalha em vários clones.

O instalador é **idempotente e comparativo**: copia as skills do vendor e compara por SHA256; se a cópia
instalada divergir do vendor, o `--check` aponta drift em vez de fingir que está tudo bem.

## 3. Skills vendorizadas (12)

Todas de [conorbronsdon/agent-skills](https://github.com/conorbronsdon/agent-skills) (MIT),
`main@9fe396c…`, em `skills/<nome>/` → instaladas em `.claude/skills/<nome>/`.

| Skill | Para quê (no nosso fluxo) |
|---|---|
| `session-management` | ciclo de sessão: start / update / end / today |
| `decision-review` | juiz de decisão: premissas × previsão × observado, com gatilho de revisão |
| `code-review` | revisão proporcional ao risco (tiering, revisor independente, achados verificados) |
| `eval-integrity` | auditoria de avaliação/benchmark em 7 dimensões |
| `claim-check` | separa afirmação verificada de assumida |
| `repo-health` | o quickstart/README ainda funciona nesta release? |
| `context-health` | por que o agente perde instruções |
| `skill-audit` | conflitos entre instalações de skills |
| `ssot-check` | cópias manuais de um fato canônico (versão, número, path) |
| `reconcile` | deriva entre sessões paralelas |
| `recover` | worktrees/branches órfãs (read-only por padrão) |
| `skill-creator` | criar skill nova conforme o spec |

Fora do escopo: skills de domínio de conteúdo (`guest-circuit`, `angel-diligence`, `social-preview`,
`interview-prep`, `content-repurpose`) — registrado em `.github/gsd/environment.json` → `skills_policy`.

### Uso: `session-management`

**Por que esta primeiro:** é a que trata o problema que nos custou 11 meses de APK — ausência de fechamento de
ciclo. Ela define quatro comandos:

| Comando | O que faz |
|---|---|
| `/start` | carrega estado, checa o que mudou desde a última sessão, entrega briefing |
| `/update` | checkpoint no meio da sessão |
| `/end` | extrai resumo, decide o que fica, registra decisões, checa trabalho não commitado |
| `/today` | batida diária: staleness, prazos, itens velhos |

**Como usamos (adaptação registrada):** o skill assume `state/*.md` + `sessions/*.md`. Aqui o estado
canônico já é `.planning/` (`STATE.md`, `CONCERNS.md`, `todos/`, `ROADMAP.md`) — então **não duplicamos
estado**. O `/end` foi convertido em código executável:

```bash
node scripts/gsd/cycle-digest.mjs --write     # coleta dívidas, prioriza e grava .planning/handoff/HANDOFF.md
node scripts/gsd/cycle-digest.mjs --issues    # abre/atualiza issue por dívida priorizada (label gsd:debt)
```

Invocação no agente: `/session-management start|update|end|today` (Claude Code). Em runtimes sem barra
(Codex, Cursor, Arena), peça "use a skill session-management, seção /end".

Julgamento sob dúvida (juízes e avaliações): ver [`JULGAMENTO.md`](JULGAMENTO.md) — tiers T0/T1/T2,
rubrica, contra-argumento obrigatório e registro em `.planning/decisions/`.

## 4. Atualizar a skill (upstream mudou)

```bash
# 1. veja o que mudou lá
gh api repos/conorbronsdon/agent-skills/contents/session-management/SKILL.md -q .content | base64 -d | diff - skills/session-management/SKILL.md

# 2. atualize o vendor e o registro (ref + hashes)
cp /caminho/novo/SKILL.md skills/session-management/SKILL.md
node scripts/gsd/bootstrap-env.mjs --update
node scripts/gsd/bootstrap-env.mjs --install
```

O `--update` regrava `upstream_ref`/hashes em `.github/gsd/environment.json`; o `verify` passa a exigir a
nova verdade. Nunca copie direto para `.claude/skills/` — o que não está no vendor não volta na próxima
sessão.

## 5. Verificação contínua

`npm run gsd:verify` inclui os checks de ambiente (E1–E6) e falha se:

- o motor GSD não estiver instalado localmente;
- alguma skill do registro não estiver instalada ou divergir do vendor;
- o registro citar skill cujo vendor não existe no repo.

Rodar `--check` no início de cada sessão é barato (<1 s) e evita a pior falha possível: **achar que o
processo está ativo quando ele não está**.

## 6. Hooks de abertura de sessão (`npm run gsd:env`)

`npm run gsd:env` não é "um check": é o **runner dos hooks de abertura**, declarados em
`.github/gsd/environment.json` → `session_start.hooks`. Adicionar um hook é editar JSON.

| Hook | Verifica | Bloqueante |
|---|---|---|
| `env` | motor GSD + 12 skills instalados, Node, dependências, hook de runtime | **sim** |
| `governance` | artefatos, gates, ambiente e decisões (`verify.mjs`) | **sim** |
| `decisions` | decisões abertas / revisão vencida (`decision.mjs check`) | não |
| `handoff` | `.planning/handoff/HANDOFF.md` existe e tem ≤ 7 dias | não |
| `divergence` | distância `main` × `fork/android` (faz fetch/unshallow quando falta ref) | não |
| `repo` | branch atual, worktree limpo, commits não enviados | não |

Saída: `0 falha bloqueante` libera a sessão; hook bloqueante falhando retorna exit 1 e diz o comando de
correção. `--quiet` (usado pelo runtime) imprime **uma linha**; `--json` serve ao tooling;
`--only=env,decisions` roda um subconjunto.

### Hook automático no runtime

`npm run gsd:env:install` grava o hook em `.claude/settings.json`:

```json
{ "hooks": { "SessionStart": [ { "hooks": [ { "type": "command",
  "command": "node scripts/gsd/session-start.mjs --quiet" } ] } ] } }
```

Como `.claude/` é gitignored, o registro versionado é o `environment.json` (`session_start.runtime_hook`)
+ o instalador — a próxima sessão reconstrói o hook sozinha.

## 7. O que a governança injeta em cada atividade

Ver `AGENTS.md` §8.1. Resumo: ao **começar**, leia `STATE.md` + `HANDOFF.md`; ao **fechar**, rode o digest,
grave o handoff e abra issue para o que ficou; no **PR**, o gate publica o resultado do ciclo com a
próxima ação priorizada por impacto × dependência.
