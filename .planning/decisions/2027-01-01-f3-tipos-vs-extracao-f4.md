---
id: DEC-20270101-f3-tipos-vs-extracao-f4
date: 2027-01-01
title: Fechar a dívida de tipos em 1 incremento e trazer a rede de testes (Fase 4) para antes da extração
tier: T1
status: decided
reversibility: reordenar de volta é barato (nada publicado)
owner: agente
review_by: 2027-02-01
---

# Fechar a dívida de tipos em 1 incremento e trazer a rede de testes (Fase 4) para antes da extração

## Contexto

A Fase 3 ("desmonte incremental do `main.ts`") tem como critério de sucesso **extrair um domínio por
plano**, com teste de regressão e boot medido. Entre 03-03 e 03-08 os incrementos executados foram, na
prática, **redução de dívida de tipos**: 110 → 31 erros (`−72%`), seis PRs. Isso foi necessário (a
extração precisa de um arquivo que o compilador entenda) mas não é a fase.

Agora há duas pressões em conflito:

1. restam **31 erros** em 11 códigos, dos quais só 4 concentram 23 (`TS2322` 8, `TS1345` 6, `TS2554` 5,
   `TS7006` 4). Cada incremento extra custa ~1 PR e rende cada vez menos;
2. a extração de domínio é justamente o que a própria fase proíbe fazer **sem teste** ("não refatorar
   por estética; cada incremento precisa ser verificável sem testes de UI"). Hoje só existem 25 testes,
   nenhum cobrindo editor/abas/janelas — e a Fase 4 (rede de testes) está **depois** da Fase 3 no roadmap.

Ou seja: o roadmap manda extrair antes de ter rede, e a regra de segurança da própria fase proíbe
extrair sem rede. É uma dependência circular real, não uma preferência.

## Opções consideradas

| Opção | Custo | Risco | Efeito esperado |
|---|---|---|---|
| **A. continuar a dívida de tipos até 0** | 4–6 PRs | baixo | arquivo totalmente tipado, mas nenhuma extração feita; Fase 3 continua sem entregar o critério de sucesso |
| **B. fechar a dívida em 1 incremento e ir para Fase 4** | 1 PR + 2–3 PRs de teste | baixo/médio | tipos param em "ruído aceitável", rede de testes nasce **antes** da extração e a destrava |
| **C. extrair agora, ignorando a regra** | 1 PR | alto | viola a regra de segurança da fase; regressão invisível em UI |

## Critérios e pesos

| Critério | Peso | A | B | C | Nota |
|---|---:|---:|---:|---:|---|
| impacto no usuário | 3 | 3 | 4 | 3 | B destrava mudanças futuras com rede; A não muda comportamento |
| risco de regressão | 3 | 5 | 4 | 2 | 3 erros restantes são quase todos de forma, não de fluxo |
| custo | 2 | 2 | 4 | 3 | A consome 4–6 PRs; B resolve em 1 |
| reversibilidade | 2 | 4 | 4 | 3 | reordenar fases é reversível; extração sem rede não |
| **média ponderada** | | **3,50** | **4,00** | **2,71** | |

## Argumento mais forte contra a decisão

"Parar a dívida de tipos em 31 é aceitar meio caminho: os `TS2306`/`TS2440`/`TS2551` restantes podem
esconder **bugs reais**, como já aconteceu com `TS18047`/`TS2339` (atajo F12 morto, código inalcançável)."

Resposta honesta: **procede em parte**. Por isso B não é "parar agora" — é "fechar num incremento os
códigos de forma (23 dos 31) e **triar um a um** os 8 restantes, registrando cada um como
bug-real ou ruído-aceito". Erro triado e documentado não é dívida escondida; erro esquecido é.

## Julgamento

**B.** Em ordem:

1. **3.9** (agora): eliminar `TS2322` 8, `TS1345` 6, `TS2554` 5, `TS7006` 4 no mesmo PR, com revisão pela
   skill `code-review`.
2. **3.10**: triar os 8 restantes (`TS2769` 2, `TS2556`, `TS2551`, `TS2550`, `TS2440`, `TS2306`, `TS1355`)
   — cada um classificado como **bug** (corrigir) ou **aceito** (documentado em `CONCERNS.md` com o
   motivo). Fecha a subtrilha de tipos da Fase 3.
3. **Fase 4 antecipada** — rede de testes cobrindo exatamente os domínios que serão extraídos
   (editor/abas, I/O de arquivo, exportadores), com `jsdom` já usado nos testes atuais.
4. **Retomar a extração** (3.11+) só depois que o domínio correspondente tiver teste que falha no código
   antigo e passa no novo — é o critério 2 da própria fase.

Gatilho para reconsiderar: se os 8 restantes revelarem **dois ou mais bugs de fluxo**, a dívida de tipos
volta a ser prioridade antes da Fase 4.

## Próximo passo reversível

Barata, porque a decisão é **ordem**, não código: 3.9 é o próximo PR de qualquer forma; se a rede de
testes não destravar a extração em duas sessões, voltamos ao roadmap original (extração com teste mínimo
por incremento) sem nada a desfazer.

Menor passo agora: **3.9** (23 erros de forma num único PR, com revisão pela skill `code-review`). Se
3.9 revelar bug de fluxo em vez de forma, paramos e reavaliamos antes de tocar em 3.10.

## Gatilho de revisão

**2027-02-01** — checar: (a) 3.9 e 3.10 fechados? (b) Fase 4 produziu testes para os alvos de extração?
(c) a dívida de tipos voltou a subir? (ratchet nunca sobe.)
