/// <reference types="vite/client" />

/**
 * Ambiente do Vite (Fase 3, incremento 3.6 — `TS2307`).
 *
 * `vite/client` traz as declarações dos sufixos que o bundler entende e o TS não:
 * `*.css`, `*?url`, `*?worker`, `*?inline`, `import.meta.env`. Sem ela, todo import
 * desses é "Cannot find module" — 7 dos 8 `TS2307` do repositório.
 *
 * O import faltante restante (`good.png?url`) já é coberto por `*?url`; se aparecer outro
 * asset fora de `src/`, a declaração aqui é o lugar certo (não espalhar `declare module`).
 */
