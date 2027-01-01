# Incremento 3.5 — `TS7016` (imports sem declaração de tipos)

**Executado:** 2027-01-01 · **Requisitos:** CORE-02 · **Risco declarado:** baixo (sem tocar lógica)
**Resultado:** `tsc` **77 → 60** · `TS7016` **11 → 0** · `npm test` 25/25 · `build` verde

## Diagnóstico: dois problemas diferentes com o mesmo código de erro

| Grupo | Módulos | Causa | Remédio |
|---|---|---|---|
| Pacote **sem tipos** | `markdown-it` (×4 sítios), `js-yaml`, `markdown-it-footnote` | não havia `@types/*` instalado (nem os pacotes trazem) | `devDependencies`: `@types/markdown-it@14`, `@types/js-yaml@4`, `@types/markdown-it-footnote@3` — **tipos reais**, não `any` |
| Pacote **com tipos, subcaminho sem** | `mermaid/dist/mermaid.esm.mjs` (×2), `katex/contrib/mhchem`, `html2pdf.js/dist/html2pdf.bundle.min.js` | o `types` do pacote cobre o entrypoint, não o arquivo importado | `src/types/vendor-subpaths.d.ts`: reexporta os tipos reais (`export * from 'mermaid'`) e só cai em `any` no bundle do html2pdf |

Ganho extra: com `@types/markdown-it` de verdade, erros **encadeados** desapareceram (77 → 64 antes
mesmo dos shims): o `any` implícito contaminava chamadas de `md.use(...)`, `md.render(...)` etc.

O `Cargo.lock`/`package-lock.json` de `@types/*` entrou no lock commitado (CI usa `npm ci`, então o lock
tem de acompanhar). **Nada de `pnpm-lock.yaml`** (não versionado neste repo, de propósito).

## Verificação (mesmo commit)

| Gate | Antes | Depois |
|---|---|---|
| `npx tsc --noEmit` | 77 | **60** |
| `TS7016` | 11 | **0** |
| `npm test` | 25/25 | **25/25** |
| `npm run build` | verde | **verde** (36,2 s) |

Baseline ratchetada: **60** (era 77). Restante por código: `TS2339` 10, `TS2345` 10, `TS2322` 8, `TS2307` 8.

## Próximo

`TS2307` (8) — módulos não encontrados (provavelmente caminhos/imagens/CSS sem declaração) e depois
`TS2339`/`TS2345`, que já exigem leitura de fluxo. `03-desmonte-main-ts` acumulou **110 → 60 (-45,5%)**.
