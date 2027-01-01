---
id: DEC-20270101-webdav-p1-vs-typecheck
date: 2027-01-01
title: Priorizar WebDAV (risco de perda de dados) ou a dívida de tipos (03-03/03-04)?
tier: T1
status: implemented
reversibility: reversível (nenhuma mudança de contrato; teste antes de código)
owner: agente (arena)
review_by: 2027-01-14
---

# Priorizar WebDAV (risco de perda de dados) ou a dívida de tipos (03-03/03-04)?

## Contexto

O digest de ciclo elegeu duas frentes com score quase idêntico:

- **CONCERN P1 — WebDAV:** a sincronização "pode apagar dados se a detecção de remoto vazio falhar"
  (`src/extensions/webdavSync.ts`, 149 KB, **sem teste**).
- **Fase 3 (03-03/03-04):** 110 erros de tipo restantes, dos quais 21 são `TS18047`
  (possivelmente `null`) e 5 são TDZ (`TS2448/2454`) em `main.ts:10705-10713`.

Evidência disponível: `npm test` cobre 13 casos e **nenhum** toca WebDAV; o ratchet de tipos garante que
a dívida não cresce, então adiar 03-03/03-04 não piora o número. Não há relato de perda de dados em
issue — o risco é **estático** (leitura de código), não observado. Foi por isso que a pergunta virou
decisão em vez de "óbvio".

## Opções consideradas

| Opção | Custo | Risco | Efeito esperado |
|---|---|---|---|
| **A.** Seguir 03-03/03-04 (tipos) | baixo (1–2 sessões) | baixo | −21 erros, zero ganho visível ao usuário |
| **B.** WebDAV primeiro, com teste de caracterização | médio (1 sessão timeboxed) | médio (mexe em fluxo de dados) | sabe-se se o risco é real; se for, corrige-se antes de perder arquivo |
| **C.** Os dois em paralelo | alto | alto (dois contextos de risco no mesmo PR) | nenhum — viola o "um incremento por PR" |

## Critérios e pesos

| Critério | Peso | A | B | Nota |
|---|---:|---:|---:|---|
| impacto no usuário | 3 | 1 | 5 | perda de arquivo é irreparável; erro de tipo é invisível ao usuário |
| risco de regressão | 3 | 2 | 3 | B tem rede fraca (sem teste), mas o primeiro passo é *escrever o teste* |
| custo de execução | 2 | 5 | 3 | A é mecânico; B exige ler 149 KB e entender o protocolo |
| reversibilidade | 2 | 5 | 4 | B começa por teste: nada em produção muda no passo 1 |
| **ponderado** | | **2,75** | **3,92** | |

## Julgamento

**B, timeboxed em uma sessão e começando por teste de caracterização** — não por correção. Motivo: o
critério de maior peso (impacto no usuário) só é atendido por B, e o custo de errar para o lado do
dado é assimétrico. Mas o risco de B é que a preocupação seja **teórica**; por isso o primeiro passo não
muda lógica nenhuma, apenas transforma a suspeita em teste que passa ou falha.

Se o teste mostrar que a guarda está correta, o registro vira "risco descartado com evidência" e a
frente volta para 03-03/03-04 no mesmo ciclo. Se mostrar caminho real de perda, sobe para o topo do
roadmap (Fase 4 ganha um plano de 0) e o digest passa a apontá-lo como bloqueador.

## Argumento mais forte contra a decisão

**B persegue um risco não observado enquanto a dívida de tipos se acumula em um arquivo de 11 mil
linhas, onde 21 `null` possíveis já são bugs latentes em produção.** Adiar 03-04 mantém exatamente o
tipo de fragilidade que gerou o APK parado: problema conhecido, sem dono. Além disso, "escrever teste
para entender" pode virar uma sessão inteira lendo um arquivo de 149 KB sem produzir nenhuma correção.

Mitigação aceita: o timebox é **uma sessão**; sem teste escrito, o plano B é abandonado e a decisão
revisada — não estendida por inércia.

## Próximo passo reversível

1. Escrever um teste de caracterização do "remoto vazio" em `tests/` (sem tocar `webdavSync.ts`).
2. Rodar: se passar, registrar o resultado neste arquivo e voltar para 03-03.
3. Nenhum comportamento muda no passo 1 → reversível por `git revert`.

## Gatilho de revisão

- **Revisar em:** 2027-01-14
- **Sinal que muda a decisão:** teste de caracterização demonstrando caminho de apagamento (→ B vira
  bloqueador, prioridade máxima); ou 30+ dias sem o teste escrito (→ decisão expira, volta A).
- **O que observar:** se usuários relatam arquivos desaparecendo após sync (issue/release notes).

---

## Adendo 2027-01-01 — evidência coletada e resultado

**Status:** decidido → **executado no mesmo ciclo** (o timebox não foi necessário: o teste escreveu-se em
uma sessão, como o gatilho previa).

### O que a evidência mostrou

| Premissa do registro | Observado | Fonte |
|---|---|---|
| "a detecção de remoto vazio pode falhar" | **Parcialmente falso**: quando a listagem **falha**, `listRemoteRecursively` lança e o plano nem é construído (`webdavSync.ts:1634`) | leitura de código |
| "o risco é apagar dados" | **Verdadeiro por composição**: uma listagem que **funciona e volta vazia** (root errado, namespace recriado, credencial que lista nada) marcava *todos* os arquivos locais inalterados como `delete-local` | teste `tests/webdav-plan-rules.test.mjs` ("RISCO: com remoto vazio e manifesto cheio…") |
| "não há teste em WebDAV" | Confirmado: 0 de 13 testes tocavam o módulo | `npm test` antes da mudança |

### O que mudou

1. **Regras puras extraídas** para `src/extensions/webdavPlanRules.ts` (`decideLocalMissingRule`,
   `isSuspiciousEmptyRemote`) — a política de apagar local deixou de viver inline em um arquivo de 149 KB.
2. **Guarda anti-perda**: listagem remota vazia + manifesto com arquivos + estratégia `auto` ⇒ **aborta a
   rodada** com log `[empty-remote-guard]` e status na UI, em vez de planejar deleções.
3. **13 testes de caracterização** (`tests/webdav-plan-rules.test.mjs`) fixando cada ramo da política,
   incluindo o caminho perigoso e a prova de que a guarda o fecha.

### Verificação

- `npm test` → **25/25** (13 antigos + 12 novos) · `npm run typecheck` → **110** (sem regressão) ·
  `npm run build` → verde (36,7 s).
- Comportamento preservado nos casos legítimos: `keep` continua não apagando, `ask` continua perguntando,
  arquivo nunca sincronizado continua sendo upload.

### Risco residual (novo, honesto)

A guarda cobre **vazio**. Não cobre **listagem parcial** (servidor que devolve 200 com um subconjunto —
truncamento, falha silenciosa de um subdiretório): os arquivos omitidos ainda cairiam em `delete-local`.
Mitigação proposta para o próximo ciclo: heurística de proporção (`faltando > 50% do manifesto` ⇒ aborta)
— registrada em `CONCERNS.md` como risco P2, não implementada aqui por não haver evidência de campo.

### Recomendação do juiz (decision-review)

**Manter** a decisão e a implementação. **Coletar evidência** antes de endurecer mais: observar 2 semanas
de logs `[empty-remote-guard]` em uso real. Revisão mantida para **2027-01-14**.
