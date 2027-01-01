<!-- repro: required — toda afirmação abaixo cita R<n>; R<n> é definido com comando executável em §6 -->
# Trilha Android / APK — origem, histórico e o que limitou

**Investigação:** 2026-12-29 · **Método:** `gsd-map-codebase` + evidência de API/arquivo
**Revisão:** 2027-01-01 — cada afirmação ganhou um `R<n>`; §6 lista o comando que a reproduz e a saída
esperada. Se um comando não reproduzir o texto, **o texto está errado** e deve ser corrigido no mesmo PR.
**Repositório:** `camillanapoles/flymd` (fork) ← `flyhunterl/flymd` (upstream, 906 ★)

---

## 1. Resposta curta

O APK **nunca foi publicado pelo `main`**. Ele sai de uma **branch paralela chamada `android`**, por
tags próprias (`android-v0.x.y`), num **trilho de release separado** do desktop (`v1.4.x`).
Esse trilho parou em **`android-v0.1.6`, de 2026-01-16** — ~11,5 meses atrás. `R1`

O que limitou, em ordem de peso:

1. **Trilha paralela, não pipeline**: o app Android vive numa branch que **divergiu** do `main` — hoje está **141 commits à frente e 364 atrás** (82 arquivos diferentes). `R4`
2. **Custo de sincronização proibitivo**: trazer 11 meses de `main` para dentro dela significa resolver conflito em `src/mobile.ts`, `src/mobile.css` e na UI mobile própria — trabalho manual grande, sempre refeito. `R5`
3. **Assinatura depende de segredo**: o release exige keystore (`ANDROID_KEYSTORE_*`, `TAURI_PRIVATE_KEY`) e o `.jks` está no `.gitignore` → sem o segredo, só existe build **debug**. `R7`
4. **Toolchain rígida e projeto Android não versionado**: `src-tauri/gen/android/` é gerado no build (`tauri android init`) e o CI fixa NDK `26.1.10909125`, JDK 17, Node 20. `R8` `R13`
5. **Nenhum gatilho automático no `main`**: o `android-build.yml` que existe aqui é **só `workflow_dispatch`**; o `push: tags: android-v*` só existe na versão da branch `android`. `R6`
6. **O fork herda apenas o `main`** (base `605ca76`, 2026-12-04) — o código Android dedicado não veio junto, e o fork não tem os segredos de assinatura. `R10` `R7`
   Resultado medido: **0 releases e 0 tags** no fork. `R9`

---

## 2. Linha do tempo (evidência)

| Data | Evento | arXiv / Repro |
|------|--------|---------------|
| 2025-12-26 → 2026-01-16 | 14 releases `android-v0.0.3` … `android-v0.1.6`, cada uma com 1 asset `flymd_android_0.x.y.apk` | `R1` |
| 2026-01-16 09:35Z | **Último commit da branch `android`** (`增加保存指定目录的 UI`) | `R2` |
| 2026-01-16 10:11Z | **Último APK publicado** (`android-v0.1.6`) | `R1` |
| 2026-03 → 2026-11 | 9 releases desktop (`v1.3.4` … `v1.4.5`) — **nenhuma com APK** | `R3` |
| 2026-11-30 | `v1.4.5` (última release desktop) | `R3` |
| 2026-12-04 | Último commit do `main` que o fork usa (`605ca76`) | `R10` |
| 2026-12-27 | Criação do fork `camillanapoles/flymd` | `R11` |
| 2026-12-29 | Fork: **0 releases, 0 tags** | `R9` |

Ou seja: o README continua anunciando "安卓版（Beta）", mas o artefato Android está congelado desde
janeiro — o texto promete algo que o pipeline atual não entrega mais.

---

## 3. O que existe **só** na branch `android` (por que o fork não consegue)

Comparação `main...android` (82 arquivos) `R4`. Delta relevante `R5`:

| Arquivo | Situação | Papel |
|---------|----------|-------|
| `src/mobile.ts` | +344 / −115 | lógica mobile (teclado, toolbar, safe area) |
| `src/mobile.css` | +719 / −133 | layout mobile próprio |
| `src/mobileFloatingToolbarBuiltIn.ts` | +1.745 | barra flutuante nativa do app |
| `src/mobileSelectionToolbar.ts` | +320 | toolbar de seleção |
| `src/platform/androidSaf.ts` | +195 | Storage Access Framework (abrir/salvar via SAF) |
| `src/platform/androidLibrary.ts` | +41 | biblioteca no Android |
| `scripts/patch-android-immersive.cjs` | +851 | patch de imersão (status bar) |
| `scripts/patch-android-signing.cjs` | +171 | assinatura do APK |
| `scripts/patch-android-{icons,softinput,tauri-settings}.cjs`, `ensure-android-init.cjs` | +73…+86 cada | ícones, teclado, config, init |
| `src-tauri/vendor/ndk-context`, `Cargo.toml` (+22/−3), `Cargo.lock`, `tauri.conf.json` (+3/−3) | alterados/adicionados | suporte NDK e config mobile |
| `.github/workflows/android-build.yml` | +154 / −16 | inclui **`push: tags: android-v*`** → publicação automática |
| `BUILD_ANDROID.md` | **removido** | substituído pelos scripts de patch |

Nada disso está no `main` — portanto nada disso está no fork. O que existe aqui é a base mobile
genérica (`src/mobile.ts`, comandos Rust `android_*` de SAF em `src-tauri/src/main.rs`), sem a UI
mobile dedicada nem os patches de build. `R12`

---

## 4. O que limita, item por item

### 4.1 A trilha é uma branch divergente, não um pipeline

```
main      ──●──●──●──●──●──●──●──●──●──●──●──●  (v1.3.4 … v1.4.5, 364 commits)
              \                       ↗
android        ●──●──●──●──●──●──●───┘   (141 commits próprios, parou em 2026-01-16)
```

Enquanto a trilha Android é uma branch, todo avanço do desktop **aumenta a dívida** de sincronização.
Não é um "modo" do app: é um fork interno do app. `R4`

### 4.2 Conflito concentrado justamente no que diverge

Os 364 commits do `main` mexeram exatamente nas áreas que a branch android reescreveu
(`src/mobile.*`, plugins embutidos, `index.json`, `package.json`). Um merge não é "resolver 5
conflitos": é reconciliar duas UIs mobile concorrentes. `R5`

### 4.3 Assinatura: segredo fora do repositório

`BUILD_ANDROID.md` (linhas 33-57) manda configurar `ANDROID_KEYSTORE_PATH`,
`ANDROID_KEYSTORE_PASSWORD`, `TAURI_PRIVATE_KEY`, `TAURI_KEY_PASSWORD` em *Settings → Secrets*.
O keystore `flymd-release.jks` está no `.gitignore` — **de propósito**. Um fork, por definição, não
tem esses segredos: consegue no máximo gerar APK **debug** (não instalável como release nem
atualizável sobre a versão assinada). `R7`

### 4.4 Projeto Android gerado, não versionado

`src-tauri/gen/` está no `.gitignore`. O projeto Gradle nasce de `tauri android init` no runner, com
versões fixas (NDK `26.1.10909125`, JDK 17, Node 20). Qualquer deriva de toolchain quebra o build
sem uma linha de código mudar — e não há lockfile do projeto Android no repositório. `R8` `R13`

### 4.5 Sem gatilho automático no `main`

```yaml
# .github/workflows/android-build.yml — versão do main (a nossa)
on:
  workflow_dispatch:      # só manual
```

```yaml
# versão da branch android
on:
  workflow_dispatch:
  push:
    tags: [ 'android-v*' ]   # publica release ao empurrar tag
```

Publicar APK, do `main`, exige agora: rodar manualmente, ter os segredos, e anexar o artefato à mão. `R6`

---

## 5. Opções para destravar (o que eu recomendo)

| Opção | O que é | Custo | Risco |
|-------|---------|-------|-------|
| **A. Reviver a trilha** | merge `main → android` em ondas + fase dedicada | alto (82 arquivos, conflitos de UI) `R4` | alto: refazer a cada release desktop |
| **B. Beta ocasional** | rebase incremental da branch e 1 APK por trimestre | médio | APK sempre "velho" em relação ao desktop |
| **C. Recomeçar mobile sobre a `main` atual** | portar só o delta útil (`androidSaf.ts`, `androidLibrary.ts`, `patch-android-*`, toolbar) e descartar a UI mobile divergente; versionar `gen/android` *template* + lock de versões | médio | precisa validação em device real |
| **D. Congelar oficialmente** | assumir desktop-only, corrigir o README e arquivar a intenção | baixo | perde o público Android |

**Recomendação:** **C**, precedida de um **spike barato** — medir quanto do delta mobile ainda
compila sobre a `main` atual (script de patch + `npm run build` + `tauri android init`), antes de
prometer qualquer prazo. Enquanto o spike não fecha, aplicar **D como verdade pública** (README sem
promessa de APK atualizado).

Isso é exatamente o requisito **TOOL-02** do roadmap ("build Android documentado e reproduzível") —
agora com lista de bloqueios concreta em vez de intenção genérica.

---

## 6. Comandos de reprodução

Cada `R<n>` é um comando que sustenta as afirmações marcadas com ele. Rodar é barato; o custo do
relatório errado é alto.

| id | Comando | Saída esperada |
|----|---------|----------------|
| **R1** | `gh api "repos/flyhunterl/flymd/releases?per_page=100" --paginate -q '.[] \| select([.assets[].name] \| join(" ") \| test("apk";"i")) \| "\(.tag_name) \(.published_at)"'` | 14 linhas `android-v0.0.3 … android-v0.1.6`; a última com data `2026-01-16` |
| **R2** | `gh api repos/flyhunterl/flymd/branches/android -q '"\(.commit.commit.committer.date) \(.commit.commit.message \| split("\n")[0])"'` | `2026-01-16T…Z 增加保存指定目录的 UI` |
| **R3** | `gh api "repos/flyhunterl/flymd/releases?per_page=100" --paginate -q '.[] \| select(.tag_name\|test("^v1\\.")) \| "\(.tag_name) \(.published_at) \(.assets\|length) asset(s)"'` | 9 linhas `v1.3.4 … v1.4.5`, todas `0 asset(s)` |
| **R4** | `gh api "repos/flyhunterl/flymd/compare/main...android" -q '"ahead:\(.ahead_by) behind:\(.behind_by) files:\(.files\|length)"'` | `ahead:141 behind:364 files:82` |
| **R5** | `gh api "repos/flyhunterl/flymd/compare/main...android" --paginate -q '.files[] \| select(.filename \| test("android\|mobile\|gradle\|tauri.conf";"i")) \| "\(.status) \(.filename) (+\(.additions)/-\(.deletions))"'` | ~20 linhas com `src/mobile.ts`, `scripts/patch-android-*.cjs`, `BUILD_ANDROID.md` (`removed`) |
| **R6** | `grep -A3 '^on:' .github/workflows/android-build.yml` **e** `gh api "repos/flyhunterl/flymd/contents/.github/workflows/android-build.yml?ref=android" -q .content \| base64 -d \| sed -n '1,25p'` | local: só `workflow_dispatch`; na trilha: `push: tags: [ 'android-v*' ]` |
| **R7** | `sed -n '33,57p' BUILD_ANDROID.md` **e** `grep -nE "jks\|keystore" .gitignore` | 4 segredos listados (`ANDROID_KEYSTORE_PATH`, `…_PASSWORD`, `TAURI_PRIVATE_KEY`, `TAURI_KEY_PASSWORD`); `.jks` ignorado |
| **R8** | `grep -nE "src-tauri/gen\|gen/android" .gitignore` **e** `git ls-files src-tauri/gen \| wc -l` | linha de ignore presente; `0` arquivos versionados |
| **R9** | `gh release list -R camillanapoles/flymd` **e** `gh api repos/camillanapoles/flymd/tags -q 'length'` | saída vazia; `0` |
| **R10** | `git log -1 --format='%h %ad %s' --date=short 605ca76` | `605ca76 2026-12-04 修复 Linux X11 启动崩溃…` |
| **R11** | `gh api repos/camillanapoles/flymd -q '.created_at'` | `2026-12-27T…Z` |
| **R12** | `ls src/mobile.ts src/mobile.css 2>&1; grep -c 'fn android_' src-tauri/src/main.rs; ls src/platform/android*.ts 2>&1` | base existe; `>0` comandos `android_*`; `androidSaf.ts`/`androidLibrary.ts` **ausentes** |
| **R13** | `grep -nE "ndkVersion\|26.1.10909125\|java-version\|node-version" .github/workflows/android-build.yml` | NDK `26.1.10909125`, JDK `17`, Node `20` |

Verificação mecânica deste arquivo: `node scripts/gsd/repro-check.mjs` (roda também em `gsd:env` e
em `gsd:verify`).

---

## 7. Aprendizado para a governança

Este caso valida duas regras do `AGENTS.md`:

- **§1.6 (sem mudança silenciosa de contrato):** o README promete Android; o pipeline não entrega desde janeiro. Documentação que promete o que o build não faz é dívida, não marketing.
- **§3 (gates) / Fase 2:** sem baseline verde e sem lock de blocos, uma trilha como a `android` apodrece silenciosamente — ninguém percebe que parou porque nada falha.

**Regra nova (2027-01-01):** relatório de investigação sem comando de reprodução é opinião. Todo
`.planning/reports/*.md` marcado com `<!-- repro: required -->` precisa citar `R<n>` em cada
afirmação e definir cada `R<n>` com comando — cobrado por `repro-check.mjs` no hook de abertura.
