/**
 * Declarações para **subcaminhos** de pacotes que já trazem tipos, mas não para o arquivo que importamos.
 * (Fase 3, incremento 3.5 — `TS7016`.)
 *
 * Regra: quando o pacote tem `types`, reexportamos os tipos reais; só caímos em `any` quando o
 * subcaminho é um bundle sem declaração nenhuma (html2pdf dist).
 */

// mermaid: `mermaid` tem `dist/mermaid.d.ts`, mas o caminho `.mjs` (usado como fallback de import dinâmico) não.
declare module 'mermaid/dist/mermaid.esm.mjs' {
  export * from 'mermaid'
  export { default } from 'mermaid'
}

// katex: `katex` tem `types/katex.d.ts`; `contrib/mhchem` é um plugin sem declaração própria.
declare module 'katex/contrib/mhchem' {
  const mhchem: unknown
  export default mhchem
}

// html2pdf.js: o bundle minificado não acompanha declaração; consumido como `any` explícito no chamador.
declare module 'html2pdf.js/dist/html2pdf.bundle.min.js' {
  const html2pdf: any
  export default html2pdf
}
