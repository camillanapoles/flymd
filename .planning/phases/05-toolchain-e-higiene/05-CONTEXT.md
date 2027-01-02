# Phase 5 — Toolchain e higiene

**Aberta em:** 2027-01-02 · **Requisitos:** TOOL-01, TOOL-02, TOOL-03
**Por que agora:** a trilha Android só volta a entregar se o build rodar **no runner**, e o objetivo declarado
(`main → fork/android → build Android alinhado`) depende disso.

## Estado medido na abertura

- Esta sandbox **não** tem `cargo`, `rustc`, `java` nem Android SDK → o APK **não** pode ser construído aqui.
- `.github/workflows/` com 10 arquivos; `android-build.yml` buildava o ref do próprio workflow (a `main`, sem
  código mobile), sem cache de Rust/Gradle e com assinatura apontando para um keystore inexistente.
- `fork/android` (`1a784af`) **não tem** workflow capaz de publicar APK novo (só `android-build.yml`/
  `build.yml` antigos, igualmente limitados).

## Regra de trabalho

1. Todo YAML de CI é **código de produção**: `tests/workflows.test.mjs` guarda pin por SHA, `timeout-minutes`,
   `permissions`/`concurrency` quando há segredo e ausência de segredo em log.
2. O que não se pode medir localmente (APK) é medido **no runner**, e o resultado volta como artefato +
   `sha256` + resumo do job — nunca como "deve funcionar".
3. Fallback explícito em vez de falha silenciosa: sem keystore, o release avisa e sai não assinado.

## Planos

| # | Alvo | Estado |
|---|---|---|
| 05-01 | APK via GitHub Actions na lane + endurecimento dos 10 workflows | **feito** (`05-01-SUMMARY.md`) |
| 05-02 | `engines` no `package.json` + alinhar Node local/CI (TOOL-01) | pendente |
| 05-03 | licença coerente (`package.json` × `README` × `THIRD-PARTY-NOTICES`) | pendente |
