# Phase 2 — Contexto: baseline verde

**Discussão:** 2026-12-29 · **Requisitos:** BASE-02, BASE-03

## Pergunta da fase

Antes de refatorar qualquer coisa: **o que é "verde" aqui, e eu consigo reproduzir isso sem depender do CI?**

## O que descobrimos na discussão

- O CI dizia "test verde, build verde, typecheck com 131 erros", mas nada disso era reproduzível
  localmente: `npm ci` falha neste ambiente com `Exit handler never called!` (bug do npm) e deixa
  `node_modules` com diretórios vazios. Durante meses isso significou "só o CI sabe".
- Alternativa que funciona: `corepack pnpm@9 install --node-linker=hoisted` (~12 s). O `--node-linker=hoisted`
  não é detalhe: com o layout estrito aparecem ~106 erros **falsos** de `Cannot find module`.
- Com `tsc` real na mão: **131 erros** em 24 arquivos — exatamente o número que o CI reportava. A
  contagem bate, então o baseline é confiável.
- 72 dos 131 estão em `src/main.ts`; 21 são `TS18047` (possivelmente `null`) e 15 são `TS2304`
  (nome inexistente — cheiro de código morto/bug).

## Decisão

Não tentar zerar os 131 erros nesta fase. Em vez disso:

1. Publicar o baseline com número, comando e duração (`.planning/reports/BASELINE.md`).
2. Transformar `typecheck` em **ratchet** bloqueante: falha se o total subir, mostra quais arquivos
   pioraram, e só desce com `--update` explícito no commit.
3. Documentar os comandos no `AGENTS.md` (incluindo o bootstrap do ambiente) — o DoD agora aponta para
   comandos que realmente rodam.

Motivo: mexer em 9 mil linhas de `src/main.ts` sem rede de testes seria trocar um risco conhecido por
um desconhecido. O ratchet compra o direito de pagar a dívida devagar, na Fase 3, sem aceitar regressão.
