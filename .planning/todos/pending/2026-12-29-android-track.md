---
title: Decidir o futuro da trilha Android (APK congelado desde 2026-01-16)
area: tooling
priority: high
created: 2026-12-29
status: pending
---

## Contexto

O APK do Android **não é construído a partir do `main`**: ele sai de uma branch `android` do upstream,
por tags `android-v*`. Última release: `android-v0.1.6` (2026-01-16). Essa branch divergiu
(141 à frente / 364 atrás do `main`, 82 arquivos) e este fork não a possui — logo, 0 releases aqui.

Análise completa e comandos de verificação: `.planning/reports/ANDROID-APK.md`.

## Problema

Sem a trilha, o projeto é desktop-only na prática, mas o README promete Android (Beta). Cada release
desktop aumenta o custo de ressincronizar a branch.

## Próximo passo

1. Spike (timebox 1 dia): aplicar na `main` atual só o delta útil — `scripts/patch-android-*.cjs`,
   `src/platform/androidSaf.ts`, `androidLibrary.ts`, toolbar mobile — e medir o que compila
   (`npm run build` + `tauri android init` + `assembleDebug`).
2. Com o resultado, escolher: reviver a branch (caro), beta trimestral, ou recomeçar mobile sobre a `main`.
3. Até a decisão: ajustar o README para não prometer APK atualizado e documentar em `BUILD_ANDROID.md`
   o caminho "APK debug sem assinatura".
4. Reintroduzir `push: tags: android-v*` no `android-build.yml` só quando houver keystore/segredos.

## Critério de conclusão

`BUILD_ANDROID.md` reproduz build em ambiente limpo **ou** decisão registrada de congelar oficialmente,
com README coerente com a decisão.
