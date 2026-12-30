# Verification — Phase 2

| Critério (ROADMAP) | Como verificar | Resultado |
|---|---|---|
| `npm test` e `npm run build` verdes a partir de clone limpo, Node documentado | `pnpm@9 install --node-linker=hoisted && npm test && npm run build` | ✅ 13/13 e build em 35 s (Node v22.22.3) |
| Cada comando de verificação listado em `AGENTS.md` com o que cobre | `AGENTS.md` §6.1 (tabela com comando, cobertura, resultado, duração) | ✅ |
| Riscos de `CONCERNS.md` priorizados com destino | `CONCERNS.md` (P1–P3 + "onde fecha") | ✅ |
| Typecheck sem regressão (ratchet) | `npm run typecheck` | ✅ 131 = baseline |
| Ratchet realmente bloqueia | inserir erro de tipo temporário → guard falha e aponta o arquivo | ✅ (testado e revertido) |
| Governança íntegra | `npm run gsd:verify` | ✅ 16 ok |
