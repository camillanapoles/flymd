/**
 * Fase 4 (04-03) — fumaça dos exportadores.
 *
 * **DOCX: teste real.** `exportDocx` era o único exportador sem nenhum teste. O caminho de string não
 * precisa de DOM: o único pré-requisito é o bundle `public/vendor/html-docx.js` (que o app carrega por
 * `<script>`), aqui injetado em `globalThis.htmlDocx`. A partir daí exercitamos o **código de produção**
 * (`src/exporters/docx.ts`) e abrimos o ZIP resultante com `node:zlib` — sem dependência nova.
 *
 * **PDF: teste de fronteira.** `exportPdf` depende de `html2canvas` (canvas real) e por isso não é
 * verificável em `node --test`; o que **é** verificável e importa: (a) importar o módulo não toca em
 * `document`, e (b) chamar sem DOM **falha rápido** em vez de travar ou devolver um PDF vazio — devolver
 * bytes falsos seria pior que falhar, porque o usuário acharia que exportou. O teste estrutural do PDF
 * fica registrado como pendência (`.planning/codebase/CONCERNS.md` #22).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

// O bundle é UMD e resolve o "global" pelo `window`/`self` do host; o app roda no WebView, aqui
// emprestamos o `globalThis` para que ele encontre `Blob` (Node 18+ tem Blob nativo).
globalThis.window = globalThis
globalThis.self = globalThis

// Não dá para `require` o vendor: a raiz é `"type": "module"`, então um `.js` é ESM — e o bundle usa
// `with`, que é proibido em modo estrito. `new Function` roda em modo sloppy, como o `<script>` do app.
const vendorSrc = readFileSync(new URL('../public/vendor/html-docx.js', import.meta.url), 'utf8')
const vendorModule = { exports: {} }
new Function('module', 'exports', vendorSrc)(vendorModule, vendorModule.exports)
globalThis.htmlDocx = vendorModule.exports
assert.equal(typeof globalThis.htmlDocx?.asBlob, 'function', 'public/vendor/html-docx.js não expôs asBlob')

const { exportDocx } = await import('../src/exporters/docx.ts')
const { exportPdf } = await import('../src/exporters/pdf.ts')

/** Leitor de ZIP mínimo (só o que o teste precisa): central directory + inflate raw. */
function readZip(bytes) {
  const buf = Buffer.from(bytes)
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  assert.notEqual(eocd, -1, 'ZIP sem end-of-central-directory: o DOCX saiu corrompido')
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const entries = new Map()
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50, 'assinatura do central directory inválida')
    const method = buf.readUInt16LE(p + 10)
    const compSize = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const localOff = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    const localNameLen = buf.readUInt16LE(localOff + 26)
    const localExtraLen = buf.readUInt16LE(localOff + 28)
    const dataStart = localOff + 30 + localNameLen + localExtraLen
    const raw = buf.subarray(dataStart, dataStart + compSize)
    entries.set(name, method === 8 ? inflateRawSync(raw) : raw)
    p += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

const docx = await exportDocx('<h1>Relatório</h1><p>texto <b>em negrito</b> e <i>itálico</i></p>')

test('DOCX: sai um ZIP válido, não um blob qualquer', () => {
  assert.ok(docx instanceof Uint8Array)
  assert.ok(docx.length > 500, `DOCX pequeno demais: ${docx.length} bytes`)
  assert.equal(Buffer.from(docx.subarray(0, 2)).toString('latin1'), 'PK')
})

test('DOCX: contém a estrutura mínima de um pacote OOXML', () => {
  const zip = readZip(docx)
  for (const obrigatório of [
    '[Content_Types].xml',
    '_rels/.rels',
    'word/document.xml',
    'word/_rels/document.xml.rels',
    'word/afchunk.mht',
  ]) {
    assert.ok(zip.has(obrigatório), `faltou ${obrigatório} (tem: ${[...zip.keys()].join(', ')})`)
  }
})

test('DOCX: o HTML vai como altChunk, e document.xml aponta para ele', () => {
  const zip = readZip(docx)
  const documento = zip.get('word/document.xml').toString('utf8')
  // caracterização: html-docx **não** converte HTML em runs `w:r/w:t`; ele embrulha o HTML num
  // altChunk (MHT) e deixa o Word converter ao abrir. Consequência real: a fidelidade da formatação
  // é a do importador HTML do Word, não a nossa — por isso o texto é verificado no MHT abaixo.
  assert.match(documento, /<w:document/)
  assert.match(documento, /<w:altChunk[^>]*r:id="htmlChunk"/)
  assert.match(documento, /<w:pgSz[^>]*w:orient="portrait"/)
})

test('DOCX: o texto exportado chega ao chunk (com as tags de formatação)', () => {
  const chunk = readZip(docx).get('word/afchunk.mht').toString('utf8')
  assert.match(chunk, /Relatório/)
  assert.match(chunk, /negrito/)
  assert.match(chunk, /itálico/)
  assert.match(chunk, /<b>/)
  assert.match(chunk, /<i>/)
})

test('DOCX: HTML vazio ainda gera um pacote válido (não devolve bytes vazios)', () => {
  return exportDocx('').then((bytes) => {
    assert.ok(bytes.length > 500, `saída vazia demais: ${bytes.length} bytes`)
    const zip = readZip(bytes)
    assert.ok(zip.has('word/document.xml'))
    assert.equal(zip.get('word/document.xml').toString('utf8').includes('<w:document'), true)
    assert.ok(zip.has('word/afchunk.mht'))
  })
})

test('PDF: importar o módulo não toca em document nem em canvas', () => {
  // o módulo foi importado no topo deste arquivo com `document` indefinido e não lançou:
  // se alguém mover trabalho de DOM para o escopo de módulo, o app quebra no boot e este teste também.
  assert.equal(typeof exportPdf, 'function')
  assert.equal(typeof globalThis.document, 'undefined')
})

test('PDF: sem DOM, falha rápido e NÃO devolve bytes falsos', async () => {
  const início = Date.now()
  const resultado = await Promise.race([
    exportPdf({}).then(
      (bytes) => ({ tipo: 'resolveu', bytes }),
      (erro) => ({ tipo: 'rejeitou', erro }),
    ),
    new Promise((resolve) => setTimeout(() => resolve({ tipo: 'travou' }), 5000)),
  ])
  const gasto = Date.now() - início

  assert.notEqual(resultado.tipo, 'travou', 'exportPdf ficou pendurado sem DOM (o usuário veria "exportando…" para sempre)')
  assert.equal(resultado.tipo, 'rejeitou', 'sem canvas/DOM o PDF não pode "dar certo": bytes falsos = arquivo em branco na mão do usuário')
  assert.ok(gasto < 5000, `levou ${gasto} ms para falhar`)
})
