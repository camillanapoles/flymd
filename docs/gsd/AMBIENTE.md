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

## 3. Skill vendorizada: `session-management`

**Origem:** [conorbronsdon/agent-skills](https://github.com/conorbronsdon/agent-skills) · licença MIT ·
`main@9fe396c74fdcf463de04a20c7edfedf996975de7` · vendor em `skills/session-management/`.

**Por que esta:** é a que trata o problema que nos custou 11 meses de APK — ausência de fechamento de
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

## 6. O que a governança injeta em cada atividade

Ver `AGENTS.md` §8.1. Resumo: ao **começar**, leia `STATE.md` + `HANDOFF.md`; ao **fechar**, rode o digest,
grave o handoff e abra issue para o que ficou; no **PR**, o gate publica o resultado do ciclo com a
próxima ação priorizada por impacto × dependência.
