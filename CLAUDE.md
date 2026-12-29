# CLAUDE.md — flymd

@AGENTS.md

As regras de trabalho deste repositório estão em **`AGENTS.md`** (importado acima) e valem para
qualquer agente. Não duplique regra aqui: edite `AGENTS.md`.

## Notas específicas do Claude Code

- O GSD Core está instalado **neste projeto** em `.claude/` (gitignored) e **globalmente** em
  `~/.claude/`. Os slash commands `/gsd-*` vêm da instalação; os templates e workflows ficam em
  `.claude/gsd-core/`.
- Reinstalar/atualizar: `npx @opengsd/gsd-core@latest --claude --local --relative-includes`
  (detalhes em `docs/gsd/INSTALACAO.md`).
- Se `/gsd-*` não aparecer, reinicie o Claude Code: os comandos são carregados no início da sessão.
- Antes de qualquer tarefa: ler `.planning/STATE.md` e rodar `npm run gsd:verify`
  (`AGENTS.md` §0).
- Arquivos grandes (`src/main.ts` 478 KB, `webdavSync.ts` 149 KB, `wysiwyg/v2/index.ts` 106 KB) devem
  ser lidos por faixa de linha, nunca inteiros.
