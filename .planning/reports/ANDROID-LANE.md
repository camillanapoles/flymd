# Duas trilhas: `main` (escopo) × `fork/android` (entrega Android)

**Decisão de arquitetura de trabalho** — 2026-12-29
**Medições:** feitas neste repositório, sobre `origin/main` e `origin/fork/android` (histórico completo, repositório não-shallow).

---

## 1. Papéis (quem manda no quê)

| Trilha | Papel | Autoridade | Pode divergir em |
|--------|-------|-----------|------------------|
| `main` (= `flyhunterl/flymd` + governança GSD nossa) | **produto e escopo** | funcionalidades, UX desktop, plugins, i18n, exportadores, contrato de arquivo | nada — é a fonte da verdade funcional |
| `fork/android` (= `1a784af2`, 2026-01-16) | **entrega Android** | build, assinatura, APK, camada mobile/SAF, otimização de tamanho e tempo de build | `src/mobile*`, `src/platform/android*`, `scripts/patch-android-*`, `src-tauri/gen/android`, workflow de release Android |

Regra de ouro: **feature nasce na `main`; Android consome.** O que a trilha Android produz é
*aparato de entrega*, nunca funcionalidade concorrente. Se o Android precisar de uma funcionalidade
que não existe, ela entra primeiro na `main` (mesmo que pequena) e desce por merge.

## 2. Estado medido (2026-12-29)

```
ponto de separação: 809cb5d "0.8.9" — 2025-12-24
main (= origin/main, v1.4.5):  367 commits à frente  (1 ano de evolução)
fork/android (= 1a784af2, 0.1.6): 141 commits à frente (trilha própria, parada em 2026-01-16)
arquivos tocados pelos DOIS lados: 57  ← superfície de conflito real
```

Top da superfície de conflito (commits em cada lado desde a separação):

| Arquivo | commits na `main` | commits no `android` | leitura |
|---------|------------------:|---------------------:|---------|
| `src/main.ts` | 96 | 58 | **hotspot nº 1** — duas versões da mesma orquestração |
| `src/style.css` | 64 | 8 | estilos desktop + mobile misturados |
| `src-tauri/tauri.conf.json` | 62 | 19 | config de build das duas plataformas |
| `package.json` | 56 | 24 | scripts e deps |
| `src-tauri/Cargo.toml` / `Cargo.lock` | 56 / 56 | 21 / 20 | deps Rust + NDK |
| `src/i18n.ts` | 36 | 12 | strings |
| `src-tauri/src/main.rs` | 18 | 1 | comandos Tauri |
| `src/wysiwyg/v2/index.ts` | 12 | 4 | editor |
| `index.json` | 11 | 4 | catálogo de plugins |

Os outros 48 arquivos da interseção têm poucos commits de cada lado — conflito previsível e barato.
**O custo do catch-up está concentrado em 4 arquivos** (`src/main.ts`, `style.css`, `tauri.conf.json`, `package.json`).

## 2.1 Medição de 2027-01-02: merge de teste (não estimativa)

Até aqui o catch-up era descrito por estimativa ("~5 arquivos" na onda 1). Medido com worktree de
`origin/fork/android` (`1a784af2`) e `git merge --no-commit origin/main`:

| Métrica | Valor |
|---|---|
| Separação | `809cb5da` (2025-12-24) |
| `main` ausente no Android (`behind`) | **388 commits** |
| Commits próprios do Android (`ahead`) | 141 |
| Arquivos tocados dos dois lados | 57 |
| **Arquivos que conflitam** | **38** |
| **Hunks de conflito** | **197** |
| `src/main.ts` | 8.858 linhas de diferença · **36 hunks** em 15.388 linhas |

Consequência direta: **um merge único não existe** — 38 arquivos em conflito não se revisam numa sentada,
e `src/main.ts` sozinho tem 36 hunks. O runbook por ondas (§5) deixa de ser preferência e passa a ser o
caminho medido.

### Distribuição dos conflitos por onda (mesmo merge, mesmos números)

| Onda | Arquivos em conflito | Hunks (topo) |
|---|---:|---|
| 0. Fundação (governança) | **0** | — (Android não tem `.planning/`, entra como adição) |
| 1. Núcleo (`src/core`, `src/utils`, `src/modes`, `src/tabs`) | **6** | `webdavSync` 12 · `fileTree` 10 · `print` 5 · `imageUpload` 3 |
| 2. UI/estilos (`src/ui`, `src/windows`, `src/extensions`, `src/wysiwyg`, `public/plugins`) | **20** | `s3-gallery` 38 · `editor-enhancer` 24 · `style.css` 11 · `i18n` 7 · `dialog` 6 |
| 3. Hotspot (`src/main.ts`) | **1** | **36 hunks** — onda de revisão linha a linha |
| 4. Toolchain (`package.json`, `Cargo.*`, `tauri.conf.json`, `.gitignore`, `index.json`, `src/uploader`) | **11** | lockfiles (`package-lock.json`/`Cargo.lock`) e `tauri.conf.json` |

Leitura: as ondas 1 e 0 são baratas (6 arquivos e adição pura); a onda 2 é a maior em **contagem**; a onda 3
é a maior em **risco**. A ordem do §5 continua válida — o que muda é que agora cada onda tem número.

## 3. Lacuna funcional: o que a `main` tem e o Android não

40 arquivos em `src/` existem só na `main`. Em termos de funcionalidade:

| Área | O que o usuário ganha | Arquivos principais |
|------|----------------------|---------------------|
| **Voz / transcrição (ASR)** | ditar no editor, gerenciador de microfone, plugin de transcrição | `src/extensions/asrNote.ts`, `micManager.ts`, `speechTranscribe.ts`, `pluginRibbonManager.ts` |
| **Colagem inteligente de imagem/URL** | colar imagem do clipboard, baixar imagem remota, transformar URL em link com título | `src/core/htmlPasteImages.ts`, `pasteRemoteImages.ts`, `pasteUrlTitle.ts`, `imageTarget.ts` |
| **Paleta de comandos / navegação** | Cmd+K com ações, outline por aba, símbolos | `src/core/commandPalette.ts`, `defaultOutlineTab.ts`, `headingIds.ts`, `symbolAutoCompletion.ts` |
| **Transferência de abas entre janelas** | arrastar aba de uma janela para outra (protocolo próprio) | `src/tabs/tabTransfer*.ts` (3) |
| **Impressão / PDF** | pipeline de impressão | `src/core/print.ts` |
| **Proxy de rede e anúncios online** | proxy configurável, avisos do projeto | `src/core/networkProxy.ts`, `onlineAnnouncements.ts` |
| **Plugins novos** | `doc-mindmap` (mapa mental, 4 assets vendorizados), `editor-enhancer` | `public/plugins/doc-mindmap/**`, `editor-enhancer/**` |
| **Janelas e UI** | janelas auxiliares (8 arquivos em `src/ui/`, 3 em `src/windows/`) | `src/ui/**`, `src/windows/**` |
| **Modos de edição** | números de linha na fonte, autosave fixo | `src/modes/sourceLineNumbers.ts`, `stickyAutoSave.ts` |
| **Testes** | suíte vitest + `tsc && vite build` no build | `tests/**`, `package.json` |

O Android também nunca adotou `tsc && vite build` (lá o build é **só** `vite build`) — ou seja,
**não há typecheck na trilha Android**. Isso é dívida herdada, não decisão.

## 4. Regras de merge (contrato, não sugestão)

1. **Forward-only, sempre `main → fork/android`.** Nunca `android → main` por merge; o retorno é por
   *port* de arquivos específicos (build/APK) em PR pequeno.
2. **Cadência curta**: merge de `main` na trilha Android **a cada ≤14 dias** (ou a cada release
   desktop). Objetivo: manter `behind` abaixo de ~50 commits e a interseção de conflito abaixo de 60
   arquivos. `behind` crescente é tratado como risco P1, não como "depois eu vejo".
3. **Orçamento de conflito**: se um merge `main → android` exigir editar mais de 3 dos 4 hotspots,
   ele **para** e vira fase própria (planejada no GSD), não um "merge de sexta".
4. **Android toca `src/main.ts` só por extensão**: registradores/hooks (`src/platform.ts`,
   `platform-integration.ts`, `src/mobile*.ts`). Diff em `src/main.ts` na trilha Android deve ficar
   **pequeno e auditável** (meta: <100 linhas). Se passar disso, a funcionalidade sobe para a `main`.
5. **Config compartilhada com marcadores**: `tauri.conf.json`/`package.json`/`Cargo.toml` — sempre
   diff mínimo; o aparato Android entra por script (`scripts/patch-android-*.cjs`) que roda no build,
   não por edição manual do config. É o mecanismo que a trilha já usa — preservar.
6. **Nada de release Android a partir da `main`**: APK sai só de `fork/android` por tag `android-v*`.

## 5. Runbook do catch-up (primeira grande sincronização)

Ondas, cada uma com PR próprio e gate verde. Ordem definida por risco de conflito, não por gosto:

| Onda | Conteúdo | Conflitos medidos (2027-01-02) |
|------|----------|----------|
| **0. Fundação** | governança GSD portada (este handoff), `engines`/typecheck medidos, build Android reproduzível em CI | **0** — adição pura, destrava a medição |
| **1. Núcleo** | `src/core/**`, `src/utils/**`, `src/modes/**`, `src/tabs/**` (arquivos que a trilha Android quase não tocou) | **6 arquivos** (`webdavSync` 12 hunks, `fileTree` 10) |
| **2. UI e estilos** | `src/ui/**`, `src/windows/**`, `src/style.css` → extrair o que é mobile para `src/mobile.css` antes de mesclar | **20 arquivos** (maior contagem: plugins 38+24 hunks, `style.css` 11) |
| **3. Hotspot** | `src/main.ts` — merge assistido, com `src/main.ts` da `main` como base e reaplicação só dos hooks mobile | **1 arquivo / 36 hunks** — maior risco, por último entre os de código |
| **4. Toolchain** | `package.json`, `tsconfig`, `tauri.conf.json`, `Cargo.*`, `src-tauri/gen` → adotar `tsc && vite build` + vitest | **11 arquivos** (lockfiles e `tauri.conf.json`) — exige regerar lock, não resolver à mão |
| **5. Release** | `android-v0.2.0` (assinado por tag), checklist de device | prova de que a trilha voltou a entregar |

Comandos da onda (exemplo, onda 1):

```bash
git switch fork/android && git pull
git merge --no-ff origin/main -- \
  src/core src/utils src/modes src/tabs
# conflitos esperados: ~5 arquivos; resolver, buildar, abrir PR para fork/android
npm run build && npx tsc --noEmit   # comparar com o baseline medido na onda 0
```

> `git merge` com pathspec faz merge parcial; o restante continua pendente e é registrado em
> `.planning/STATE.md` (roadmap da trilha Android), nunca "esquecido".

## 6. Como o GSD sobrevive nas duas trilhas

**Compartilhado (deve ser idêntico nas duas trilhas; sync `main → android` a cada onda):**

```
AGENTS.md                      contrato lido por qualquer agente
docs/gsd/*.md                  documentação do processo
.github/gsd/{blocks,policy}.json  (policy difere só em node_version e no que bloqueia)
.github/workflows/{_plan,_task,pr-gate,pr-monitor,blocks-lock,gsd-governance,divergence}.yml
scripts/ci/*.mjs               motor de blocos/evaluação/monitor/divergência
scripts/gsd/verify.mjs         verificador (Node puro, sem deps)
.planning/config.json          preferências do motor
.planning/reports/*.md         análises que valem para as duas trilhas
```

**Específico da trilha (nunca sincronizar por cima):**

```
.planning/PROJECT.md · REQUIREMENTS.md · ROADMAP.md · STATE.md · phases/ · codebase/ · todos/
```

Justificativa: o mesmo *processo*, planejamento separado. A trilha Android tem seu próprio milestone
(v0.2-android) e seus próprios gates; copiar `STATE.md`/`ROADMAP.md` da `main` apagaria o progresso
dela.

**Verificação de paridade** (rodar depois de cada sync):

```bash
for f in AGENTS.md scripts/gsd/verify.mjs scripts/ci/blocks.mjs .github/gsd/blocks.json; do
  git diff --quiet origin/main:./$f origin/fork/android:./$f && echo "ok  $f" || echo "DIFF $f"
done
```

## 7. Sinais de saúde (o que monitorar, com número)

| Sinal | Fórmula | Limite aceitável | Ação quando estoura |
|-------|---------|------------------|---------------------|
| `behind` | commits de `main` ausentes na trilha | ≤ 50 | onda de sync imediata |
| interseção de conflito | arquivos tocados dos dois lados desde o merge-base | ≤ 60 | onda de sync antes de qualquer feature |
| `src/main.ts` diff | linhas alteradas na trilha vs. `main` | ≤ 100 | mover lógica para `src/mobile*`/`platform` |
| build Android | tempo de `assembleDebug` no CI | baseline + 20% | investigar antes de otimizar |
| tamanho APK | bytes do `.apk` por ABI | baseline + 10% | revisar assets/plugins embutidos |
| typecheck | erros de `tsc --noEmit` | 0 (meta) | dívida medida, não silenciosa |

Automação: `scripts/ci/divergence.mjs` + `.github/workflows/divergence.yml` (diário) calculam
`behind`, interseção e hotspots, publicam no resumo do job e abrem/atualizam **uma** issue quando um
limite é violado. Sem número, "está divergindo" é opinião.

## 8. O que **não** fazer

- ❌ `git merge main` completo na trilha Android sem plano de conflito — foi assim que a trilha morreu.
- ❌ Desenvolver feature na trilha Android "porque é mais rápido" — cria funcionalidade concorrente e
  garante conflito no hotspot `src/main.ts`.
- ❌ Copiar `.planning/STATE.md`/`ROADMAP.md` entre trilhas.
- ❌ Publicar APK sem tag `android-v*` e sem changelog — quebra a rastreabilidade que o GSD exige.
