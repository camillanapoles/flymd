# Trilha Android / APK — origem, histórico e o que limitou

**Investigação:** 2026-12-29 · **Método:** `gsd-map-codebase` + evidência de API/arquivo (comandos no fim)
**Repositório:** `camillanapoles/flymd` (fork) ← `flyhunterl/flymd` (upstream, 906 ★)

---

## 1. Resposta curta

O APK **nunca foi publicado pelo `main`**. Ele sai de uma **branch paralela chamada `android`**, por
tags próprias (`android-v0.x.y`), num **trilho de release separado** do desktop (`v1.4.x`).
Esse trilho parou em **`android-v0.1.6`, de 2026-01-16** — ~11,5 meses atrás.

O que limitou, em ordem de peso:

1. **Trilha paralela, não pipeline**: o app Android vive numa branch que **divergiu** do `main` — hoje está **141 commits à frente e 364 atrás** (82 arquivos diferentes).
2. **Custo de sincronização proibitivo**: trazer 11 meses de `main` para dentro dela significa resolver conflito em `src/mobile.ts`, `src/mobile.css` e na UI mobile própria — trabalho manual grande, sempre refeito.
3. **Assinatura depende de segredo**: o release exige keystore (`ANDROID_KEYSTORE_*`, `TAURI_PRIVATE_KEY`) e o `.jks` está no `.gitignore` → sem o segredo, só existe build **debug**.
4. **Toolchain rígida e projeto Android não versionado**: `src-tauri/gen/android/` é gerado no build (`tauri android init`) e o CI fixa NDK `26.1.10909125`, JDK 17, Node 20.
5. **Nenhum gatilho automático no `main`**: o `android-build.yml` que existe aqui é **só `workflow_dispatch`**; o `push: tags: android-v*` só existe na versão da branch `android`.
6. **O fork herda apenas o `main`** (base `605ca76`, 2026-12-04) — o código Android dedicado não veio junto, e o fork não tem os segredos de assinatura.
   Resultado medido: **0 releases e 0 tags** no fork.

---

## 2. Linha do tempo (evidência)

| Data | Evento | Fonte |
|------|--------|-------|
| 2025-12-26 → 2026-01-16 | 14 releases `android-v0.0.3` … `android-v0.1.6`, cada uma com 1 asset `flymd_android_0.x.y.apk` | `gh api repos/flyhunterl/flymd/releases` |
| 2026-01-16 09:35Z | **Último commit da branch `android`** (`增加保存指定目录的 UI`) | `gh api repos/flyhunterl/flymd/branches/android` |
| 2026-01-16 10:11Z | **Último APK publicado** (`android-v0.1.6`) | idem releases |
| 2026-03 → 2026-11 | 9 releases desktop (`v1.3.4` … `v1.4.5`) — **nenhuma com APK** | idem releases |
| 2026-11-30 | `v1.4.5` (última release desktop) | idem |
| 2026-12-04 | Último commit do `main` que o fork usa (`605ca76`) | `git log` |
| 2026-12-27 | Criação do fork `camillanapoles/flymd` | API do repo |
| 2026-12-29 | Fork: **0 releases, 0 tags** | `gh release list`, `gh api .../tags` |

Ou seja: o README continua anunciando "安卓版（Beta）", mas o artefato Android está congelado desde
janeiro — o texto promete algo que o pipeline atual não entrega mais.

---

## 3. O que existe **só** na branch `android` (por que o fork não consegue)

Comparação `main...android` (82 arquivos). Delta relevante:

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
mobile dedicada nem os patches de build.

---

## 4. O que limita, item por item

### 4.1 A trilha é uma branch divergente, não um pipeline

```
main      ──●──●──●──●──●──●──●──●──●──●──●──●  (v1.3.4 … v1.4.5, 364 commits)
              \                       ↗
android        ●──●──●──●──●──●──●───┘   (141 commits próprios, parou em 2026-01-16)
```

Enquanto a trilha Android é uma branch, todo avanço do desktop **aumenta a dívida** de sincronização.
Não é um "modo" do app: é um fork interno do app.

### 4.2 Conflito concentrado justamente no que diverge

Os 364 commits do `main` mexeram exatamente nas áreas que a branch android reescreveu
(`src/mobile.*`, plugins embutidos, `index.json`, `package.json`). Um merge não é "resolver 5
conflitos": é reconciliar duas UIs mobile concorrentes.

### 4.3 Assinatura: segredo fora do repositório

`BUILD_ANDROID.md` (linhas 33-57) manda configurar `ANDROID_KEYSTORE_PATH`,
`ANDROID_KEYSTORE_PASSWORD`, `TAURI_PRIVATE_KEY`, `TAURI_KEY_PASSWORD` em *Settings → Secrets*.
O keystore `flymd-release.jks` está no `.gitignore` — **de propósito**. Um fork, por definição, não
tem esses segredos: consegue no máximo gerar APK **debug** (não instalável como release nem
atualizável sobre a versão assinada).

### 4.4 Projeto Android gerado, não versionado

`src-tauri/gen/` está no `.gitignore`. O projeto Gradle nasce de `tauri android init` no runner, com
versões fixas (NDK `26.1.10909125`, JDK 17, Node 20). Qualquer deriva de toolchain quebra o build
sem uma linha de código mudar — e não há lockfile do projeto Android no repositório.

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

Publicar APK, do `main`, exige agora: rodar manualmente, ter os segredos, e anexar o artefato à mão.

---

## 5. Opções para destravar (o que eu recomendo)

| Opção | O que é | Custo | Risco |
|-------|---------|-------|-------|
| **A. Reviver a trilha** | merge `main → android` em ondas + fase dedicada | alto (82 arquivos, conflitos de UI) | alto: refazer a cada release desktop |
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

## 6. Como reproduzir esta análise

```bash
# trilho de release do APK e quando parou
gh api "repos/flyhunterl/flymd/releases?per_page=100" \
  -q '.[] | select([.assets[].name] | join(" ") | test("apk";"i")) | "\(.tag_name) \(.published_at)"'

# divergência entre a trilha e o main
gh api "repos/flyhunterl/flymd/compare/main...android" -q '"ahead:\(.ahead_by) behind:\(.behind_by) files:\(.files|length)"'

# o que só existe na trilha
gh api "repos/flyhunterl/flymd/compare/main...android" \
  -q '.files[] | select(.filename | test("android|mobile|gradle|tauri.conf";"i")) | "\(.status) \(.filename) (+\(.additions)/-\(.deletions))"'

# gatilho do workflow na versão do main vs. da trilha
grep -A3 '^on:' .github/workflows/android-build.yml
gh api "repos/flyhunterl/flymd/contents/.github/workflows/android-build.yml?ref=android" -q .content | base64 -d | sed -n '1,25p'

# segredos e keystore
sed -n '33,57p' BUILD_ANDROID.md
grep -nE "jks|keystore" .gitignore
```

---

## 7. Aprendizado para a governança

Este caso valida duas regras do `AGENTS.md`:

- **§1.6 (sem mudança silenciosa de contrato):** o README promete Android; o pipeline não entrega desde janeiro. Documentação que promete o que o build não faz é dívida, não marketing.
- **§3 (gates) / Fase 2:** sem baseline verde e sem lock de blocos, uma trilha como a `android` apodrece silenciosamente — ninguém percebe que parou porque nada falha.
