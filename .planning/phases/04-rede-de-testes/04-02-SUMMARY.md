# Incremento 04-02 — Caminho do documento extraído (3 funções, 7 testes de borda)

**Executado:** 2027-01-01 · **Requisito:** QUAL-01 · **Decisão:** `DEC-20270101-f3-tipos-vs-extracao-f4`
**Resultado:** `main.ts` **11.175 → 11.161** (−14) · `npm test` **47 → 54** (7 novos) · `tsc` 0 · `build` verde 32,3 s

## O que foi movido

`src/core/docPath.ts` (34 linhas): `getParentDir`, `getPathName`, `isMarkdownLikeDocPath` — as três decidem
(a) qual diretório vira raiz da biblioteca temporária quando se abre um `.md` solto e (b) o nome mostrado na
UI. Nenhuma tinha teste.

## Decisão de fronteira: módulo sem import

`getParentDir`/`getPathName` começavam chamando `normalizePath` (de `src/core/fsSafe.ts`), que aceita
`{path}`/`{filePath}` além de string. Importar `fsSafe` do módulo novo **não funciona** para teste:

```
$ node -e "import('./src/core/docPath.ts')"
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/home/user/flymd/src/core/pathCompare'
  imported from /home/user/flymd/src/core/fsSafe.ts
```

`fsSafe` puxa `@tauri-apps/*` e outros módulos sem extensão no especificador (o Vite resolve, o
`node --test` não). Em vez de mexer no `tsconfig` (`allowImportingTsExtensions`) e arrastar a cadeia inteira,
a coerção ficou **na borda**: o módulo recebe `string` (como `webdavPlanRules`/`librarySort`, que também não
importam nada) e `main.ts` mantém `normalizePath(...)` nos pontos de entrada. Nos 3 sítios atuais os valores
já são strings normalizadas.

## Teste/QA (evidência)

```
$ npm test           → # tests 54 · # pass 54 · # fail 0
$ npx tsc --noEmit   → 0 erros
$ npm run build      → ✓ 32,3 s
$ wc -l src/main.ts  → 11.161   (antes: 11.175)
```

Casos que uma "simplificação" quebraria e agora estão travados:

| Caso | Comportamento atual (travado) |
|---|---|
| `getParentDir('C:\\a.md')` | `'C:\\'` — a raiz de drive **mantém o separador**, senão `pai + 'a.md'` não recompõe o caminho |
| `getParentDir('/a.md')`, `getParentDir('a.md')` | `''` — arquivo na raiz/relativo não tem pai (a árvore não é aberta) |
| `getPathName('/home/fly///')` | `'fly'` — separadores finais todos aparados |
| `getPathName('  /x/y.md  ')` | `'y.md  '` — espaço à direita **preservado** (só o começo é aparado no chamador) |
| `isMarkdownLikeDocPath('d.pdf')` | `false` — PDF abre no preview por **outro** caminho (`PREVIEW_LOCAL_DOC_EXT_RE`), não vira raiz de biblioteca |
| `isMarkdownLikeDocPath('x.md.bak')` | `false` |

## Revisão

Lentes na mesma thread, **sem revisor independente** (mesma família; declarado, não conta como sign-off).
Veredito clean — 0 Critical / 0 Important / 0 Nit. Não coberto: abrir um `.md` solto no app real.
