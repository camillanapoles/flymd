# Julgamento e avaliação — como decidir sob dúvida

Regra do projeto: **na dúvida, não se decide por impulso nem por "parece melhor" — julga-se por escrito,
com critério, contra-argumento e gatilho de revisão.**

Base: skill `decision-review` (conorbronsdon/agent-skills, MIT), vendorizada em `skills/decision-review/`,
mais `code-review`, `eval-integrity` e `claim-check` como juízes especializados.

---

## 1. Quando este documento se aplica

Qualquer momento em que exista **dúvida real** — não preferência estética:

- duas opções defensáveis com custos/riscos diferentes;
- "consertar agora" vs "registrar e seguir";
- decidir se um risco estático é real ou teórico;
- aceitar ou rejeitar um resultado de avaliação (teste, benchmark, revisão, número de release);
- mudar contrato público (comando, formato de arquivo, API de plugin, `index.json`).

Se a resposta é óbvia e reversível em minutos, não abra processo: decida e **registre uma linha** no
`STATE.md` (`Decisions`).

## 2. Tiers: quanto de julgamento a decisão merece

| Tier | Critério | O que é obrigatório | Onde registra |
|---|---|---|---|
| **T0** | trivial, reversível em minutos, sem efeito externo | decisão + 1 linha de justificativa | `.planning/STATE.md` → Decisions |
| **T1** | relevante, reversível com esforço | **rubrica com pesos** + **argumento mais forte contra** + **próximo passo reversível** + **gatilho de revisão** | `.planning/decisions/AAAA-MM-DD-<slug>.md` |
| **T2** | irreversível ou caro: perda de dados, contrato público, release, migração, exclusão | tudo de T1 + **dois juízes adversariais** (um defende a opção rejeitada) + **evidência citada** (`arquivo:linha`) + **plano de reversão** | idem, com `tier: T2` |

Reversibilidade é o que define o tier, não o tamanho da mudança. "Refatorar 9 mil linhas" pode ser T1;
"apagar uma coluna do store" é T2 mesmo sendo 3 linhas.

## 3. A rubrica (T1/T2)

```markdown
## Contexto            — a dúvida, com evidência e por que não é óbvia
## Opções consideradas  — tabela: custo / risco / efeito esperado (mínimo 2)
## Critérios e pesos    — impacto no usuário 3 · risco de regressão 3 · custo 2 · reversibilidade 2
## Julgamento           — decisão + 3 linhas de justificativa
## Argumento mais forte contra a decisão
## Próximo passo reversível
## Gatilho de revisão   — data + sinal numérico que muda a decisão
```

Sem "Argumento mais forte contra", a decisão não foi tomada — foi confirmada. O campo existe para
registrar o que foi **rejeitado e por quê**, que é o que uma sessão futura precisa auditar.

## 4. Fluxo (comando)

```bash
node scripts/gsd/decision.mjs new <slug> --title "..." --tier T1 --review-by 2027-01-14
# preencha a rubrica; ao concluir mude status: open → decided
node scripts/gsd/decision.mjs check      # valida frontmatter + 7 seções + revisões vencidas
node scripts/gsd/decision.mjs list --json
```

Integrações automáticas:

- `scripts/gsd/cycle-digest.mjs` inclui **decisão aberta** e **revisão vencida** na fila priorizada
  (tipo `decisão`), então isso aparece no handoff e no comentário do PR;
- `npm run gsd:verify` → check **J1**: registro inválido = falha; revisão vencida = aviso.

## 5. Qual juiz chamar (skills vendorizadas)

| Dúvida | Skill / comando | O que ela devolve |
|---|---|---|
| "esta decisão ainda se sustenta?" | `decision-review` | tabela premissa × previsão × observado, qualidade do processo separada do resultado, recomendação (manter/ajustar/reverter/coletar evidência) |
| "este PR está certo?" | `code-review` | tier de risco + revisão adversarial/operacional + achados verificados no arquivo e amarrados ao commit |
| "este número/benchmark é confiável?" | `eval-integrity` | 7 dimensões de credibilidade, PRESENT/PARTIAL/ABSENT com `arquivo:linha` |
| "esta afirmação é verdadeira?" | `claim-check` | separa verificado de assumido; diz o que falta para confirmar |
| "o README/quickstart ainda funciona?" | `repo-health` | verificação executável do que a documentação promete |
| "por que o agente ignorou a instrução?" | `context-health` | rastreio do contexto efetivamente recebido |
| "há duas cópias divergentes deste fato?" | `ssot-check` | valor canônico × cópias, com drift apontado |
| "instalações de skills conflitam?" | `skill-audit` | inventário e conflitos entre raízes |
| "sessões paralelas divergiram?" | `reconcile` | tripwires de deriva entre estado e commits |

Invocation no Claude Code: `/decision-review`, `/code-review`, `/ssot-check`, etc. Em runtimes sem barra
(Arena/Codex): "use a skill `<nome>`, seção relevante".

## 6. Regra de uso contínuo

1. **Dúvida aparece → tier definido antes de agir.** Não se "vê na hora".
2. **T1/T2 sem registro = trabalho bloqueado**: o `verify` cobra o registro, e o digest traz a decisão
   de volta com data de revisão.
3. **Decisão registrada não é decisão eterna**: toda T1/T2 tem `review_by`; quando vence, o digest a
   coloca em P1 até ser revisada (manter, ajustar, reverter ou coletar evidência).
4. **Resultado diferente do previsto não apaga o registro** — vira adendo datado, preservando o histórico
   (é o que permite aprender em vez de reescrever a memória).

## 7. Exemplo real no repositório

`.planning/decisions/2027-01-01-webdav-p1-vs-typecheck.md` — "priorizar WebDAV (risco de perda de
dados) ou a dívida de tipos?". Duas frentes com score quase igual no digest, evidência insuficiente
para decidir por reflexo: rubrica decidiu por **teste de caracterização timeboxed**, com gatilho de
revisão em 14 dias e critério explícito de expiração. É o formato esperado.
