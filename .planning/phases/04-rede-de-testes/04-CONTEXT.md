# Phase 4 — Rede de testes dos modos e exportadores

**Aberta em:** 2027-01-01 · **Requisitos:** QUAL-01, QUAL-02, QUAL-03
**Por que agora:** decisão `DEC-20270101-f3-tipos-vs-extracao-f4` — a subtrilha de tipos fechou (`tsc` = 0) e a
extração de `main.ts` (3.11) fica **atrás** desta fase: não se move código de 11 mil linhas sem rede.

## Estado medido na abertura

- `tests/` com 6 arquivos e **47 casos** (`npm test` verde; roda em todo PR via `pr-gate.yml`).
- `src/main.ts`: **11.175 linhas**. Nenhum teste toca `main.ts` diretamente — os testes existentes cobrem
  `src/core/*` e `src/extensions/*`, que é exatamente o padrão que esta fase precisa estender.
- `tsc --noEmit` = **0** (baseline `0/0` desde 03-10): qualquer regressão de tipo reprova o PR.
- O que **não** existe: teste de fumaça dos exportadores (PDF/DOCX) — critério 2 do ROADMAP.

## Regra de trabalho da fase

1. Cada plano escolhe **um** alvo de extração e entrega, no mesmo commit: (a) a função pura em `src/core/`
   ou `src/extensions/`, (b) teste de caracterização com os casos que uma "simplificação" mudaria, (c) a
   remoção do código de `main.ts` com os call sites ajustados. Sem (b), o plano não entra.
2. Comportamento é **caracterizado**, não "melhorado": quando o código faz algo estranho, o teste trava o
   comportamento atual e o desvio vai como Nit/CONCERNS — não se corrige de passagem.
3. `npm test` e `npm run build` verdes no commit; `tsc` continua em 0.
4. Um alvo por PR, com linhas de `main.ts` antes/depois no corpo.

## Alvos (ordem por risco crescente)

| # | Alvo | Onde vive hoje | Risco |
|---|---|---|---|
| 4.1 | links do preview (decodificar/limpar/normalizar caminho, `file://`, âncoras) | `main.ts:1610-1700` | baixo — **feito** (`04-01-SUMMARY.md`) |
| 4.2 | caminho do documento (dir pai, nome, extensão markdown) | `main.ts:5278-5294` | baixo — **feito** (`04-02-SUMMARY.md`) |
| 4.3 | fumaça dos exportadores | `src/exporters/*` | **feito** em parte — DOCX com bytes reais; PDF só de fronteira (`04-03-SUMMARY.md`, CONCERNS #22) |
| 4.4 | abas / biblioteca (contratos de estado já parcialmente cobertos) | `main.ts`, `src/tabs/*` | médio |
| 4.5 | entrada do editor (pares, listas, auto-completar) | `main.ts` (~8,5k) | alto — só com jsdom |

## Critério de saída da fase

- `main.ts` abaixo de **11k linhas** com todo código movido coberto por teste;
- `npm test` ≥ 60 casos, verde, em todo PR;
- exportadores com fumaça (4.3) — fecha o critério 2 do ROADMAP.
