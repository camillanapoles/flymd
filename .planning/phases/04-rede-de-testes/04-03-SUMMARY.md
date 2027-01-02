# Incremento 04-03 — Fumaça dos exportadores: DOCX com bytes reais, PDF com fronteira medida

**Executado:** 2027-01-01 · **Requisito:** QUAL-02 · **Status:** critério 2 do ROADMAP **parcialmente** fechado
**Resultado:** `npm test` **54 → 61** (7 novos) · `tsc` 0 · `build` **29,53 s** · nenhuma linha de produção alterada

## DOCX — teste real, no código de produção

`tests/exporters-smoke.test.mjs` exercita `exportDocx('<h1>…</h1>')` de `src/exporters/docx.ts` (não uma cópia)
e **abre o ZIP** resultante com `node:zlib` — sem adicionar dependência.

Dois detalhes que só apareceram ao abrir o arquivo:

1. **O HTML não vira `w:r/w:t`.** `html-docx` coloca o HTML num **altChunk** (`word/afchunk.mht`) e deixa o
   Word converter ao abrir (`<w:altChunk r:id="htmlChunk"/>`). Ou seja: a fidelidade da formatação depende do
   importador HTML do Word, não do nosso código. O teste verifica o texto **no chunk** e a referência em
   `document.xml` — antes eu tinha escrito o assert no lugar errado e ele falhou, o que é a evidência de que
   o teste mede o arquivo de verdade.
2. **Não dá `require` no vendor.** A raiz é `"type": "module"`, então `public/vendor/html-docx.js` seria
   carregado como ESM — e o bundle usa `with`, proibido em modo estrito (`SyntaxError: Strict mode code may
   not include a with statement`). Solução: `new Function('module','exports', src)`, que roda em modo sloppy,
   como o `<script>` faz no app.

```
$ node --test tests/exporters-smoke.test.mjs
ok 1 - DOCX: sai um ZIP válido, não um blob qualquer
ok 2 - DOCX: contém a estrutura mínima de um pacote OOXML
ok 3 - DOCX: o HTML vai como altChunk, e document.xml aponta para ele
ok 4 - DOCX: o texto exportado chega ao chunk (com as tags de formatação)
ok 5 - DOCX: HTML vazio ainda gera um pacote válido (não devolve bytes vazios)
ok 6 - PDF: importar o módulo não toca em document nem em canvas
ok 7 - PDF: sem DOM, falha rápido e NÃO devolve bytes falsos

$ npm test           → # tests 61 · # pass 61 · # fail 0
$ npx tsc --noEmit   → 0 erros
$ npm run build      → ✓ built in 29.53s
```

## PDF — o que deu para medir, e o que não dá

`exportPdf` precisa de `html2canvas` (canvas real) e `jsPDF`. Em `node --test` **não existe canvas**, então o
teste estrutural do PDF não é possível aqui. Em vez de inventar um teste que "passa" sem medir nada, ficaram
dois invariantes que **importam** e são verificáveis:

| Invariante | Por que importa | Resultado |
|---|---|---|
| importar `pdf.ts` não toca em `document` | se alguém mover trabalho de DOM para o escopo de módulo, o app quebra no boot (e o `main.ts` importa este arquivo) | ok (módulo importado com `document` indefinido) |
| sem DOM, `exportPdf` **rejeita rápido** e não devolve bytes | devolver um PDF vazio seria pior que falhar: o usuário acharia que exportou | rejeita em **52 ms** com `document is not defined` |

Comando que reproduz a medição original:

```
$ node -e "const m = await import('./src/exporters/pdf.ts'); m.exportPdf({}).catch(e => console.log('rejeitou:', e.message))"
rejeitou: document is not defined
```

**Consequência para o ROADMAP:** o critério 2 ("PDF e DOCX têm teste de fumaça") fica **meio fechado** —
DOCX sim, PDF não. Registrado em `CONCERNS.md` #22 com a opção real (job headless com Chromium no CI, ou
extrair a preparação de DOM do PDF para uma função pura testável em 4.4).

## Revisão

Lentes na mesma thread, **sem revisor independente** (mesma família; declarado, não conta como sign-off).
Veredito clean — 0 Critical / 0 Important. 1 Nit: o teste injeta `globalThis.window/self` para o bundle UMD;
isolado por processo do `node --test`, mas é um efeito colateral global — documentado no topo do arquivo.
Não coberto: abrir o `.docx` no Word (o teste valida estrutura OOXML, não renderização).
