# Incremento 05-01 — APK via GitHub Actions: workflow da trilha + YAML endurecido e testado

**Executado:** 2027-01-02 · **Requisitos:** TOOL-02, TOOL-03
**Resultado:** `android-build.yml` builda a **lane** (antes buildaria a `main`, sem app mobile) · **35 actions
pinadas por SHA** · timeouts em 9 jobs · `tests/workflows.test.mjs` **7 guardas** · `npm test` 61 → **68**

## Por que isto é o caminho do objetivo

`main → fork/android → APK alinhado`. O APK não pode ser construído nesta sandbox (sem `cargo`/`java`/SDK),
então **o runner do Actions é o ambiente de produção do build**. O workflow antigo, porém, fazia checkout do
ref onde *ele* roda — ou seja, da `main`, que não tem `src/platform*`, nem hooks mobile. O APK sairia do
código errado.

Agora o workflow aceita a lane e faz `checkout` dela:

```bash
# buildar a trilha, a partir de qualquer branch (a main inclusive)
gh workflow run "Android · APK (lane)" -f lane=fork/android -f build_type=debug
gh run watch
```

| item | antes | depois |
|---|---|---|
| ref buildada | ref do workflow (main) | `inputs.ref \|\| inputs.lane` (default `fork/android`) |
| caches | nenhum | npm (`hashFiles`), Rust (`Swatinem`), Gradle (`gradle/actions`) |
| tempo limite | nenhum (6 h de runner) | `timeout-minutes: 60` |
| concorrência | duas execuções podiam se atropelar | `concurrency` por lane+build_type, `cancel-in-progress` |
| permissões | default (escrita) | `contents: read`; `write` só no job de release |
| assinatura | `KEYSTORE_PATH` apontando para segredo inexistente | keystore **base64** decodificado no runner + `keystore.properties`; sem secret ⇒ `::warning::` e APK não assinado (nunca "assinado" mentiroso) |
| evidência | só o APK | `sha256`, tamanho, `aapt2 dump badging` e flags reais da CLI no **resumo do job** |
| release | condição exigia tag, mas dispatch roda em branch | job separado, `draft`, disparado por tag `android-v*` |

### Segredos necessários (só para release)

| secret | conteúdo | como gerar |
|---|---|---|
| `ANDROID_KEYSTORE_BASE64` | keystore em base64 | `base64 -w0 release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | senha do keystore | — |
| `ANDROID_KEY_ALIAS` | alias da chave | `keytool -list -keystore …` |
| `ANDROID_KEY_PASSWORD` | senha da chave | — |

Sem eles o build **debug** funciona normalmente — é o caminho documentado para fork (CONCERNS #18).

## YAML endurecido — o resto do repositório

Os outros 9 workflows usavam tags móveis (`actions/checkout@v4` etc.). Pelo guia do `awesome-copilot`
(actions por SHA, menor privilégio, `retention-days`), 35 referências foram **pinadas por SHA resolvido via
API do GitHub** (não copiado de exemplo) e 9 jobs ganharam `timeout-minutes`.

Detalhe que quase passou: `timeout-minutes` **não é permitido** em job que chama outro workflow (`uses:` no
nível do job). A inserção automática colocou a chave nos `plan`/`task` do `pr-gate.yml`; corrigido (2
remoções) e o guard agora proíbe essa combinação.

## Teste/QA (evidência)

```
$ node --test tests/workflows.test.mjs
ok 1 - todo workflow do repositório continua YAML com nome e gatilho
ok 2 - nenhuma action é usada por tag móvel — só por SHA de 40 caracteres
ok 3 - todo job declara timeout-minutes
ok 4 - job reutilizável não declara chaves proibidas (timeout-minutes)
ok 5 - workflows que tocam segredos declaram permissions e concurrency
ok 6 - nenhum workflow imprime segredo em log
ok 7 - o workflow do Android builda a TRILHA (não a main) e publica artefato com sha256

$ npm test           → # tests 68 · # pass 68 · # fail 0   (antes: 61)
$ npx tsc --noEmit   → 0 erros
$ npm run build      → verde
$ pyyaml: 10 arquivos parseados · bash -n em todos os `run:` → ok
```

## Não verificado (e por quê)

- **APK de verdade**: precisa do runner (é o ponto do incremento); a primeira execução com
  `-f lane=fork/android` é o teste real.
- **Flags da CLI Tauri**: a sandbox não tem o CLI instalado. Em vez de fixar um palpite, o passo de build
  consulta `tauri android build --help`, usa `--apk` **só se anunciado** e registra a saída no resumo.

## Revisão

Lentes na mesma thread, **sem revisor independente** (mesma família; declarado). Clean — 0 Critical /
0 Important / 1 Nit: os pins por SHA não são atualizados automaticamente; renovação fica para um bot
(Dependabot/Renovate) em vez de pin manual.
