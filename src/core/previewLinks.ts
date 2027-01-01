// 预览区链接与文件路径的工具函数（从 main.ts 抽出，Fase 4：先有测试再谈抽取）
//
// 这里只处理**字符串**：不碰 DOM、不读全局状态、不做 IO。`preferBackslash` 在 main.ts 里由
// 「当前文档是不是 Windows 路径」决定，作为参数传进来 —— 这样这些函数可以脱离窗口单独测试。

/** `decodeURIComponent`，失败时退回 `decodeURI`，再失败就原样返回（坏掉的 `%` 不能让链接崩） */
export function decodePreviewHrefPath(input: string): string {
  try { return decodeURIComponent(input) } catch {}
  try { return decodeURI(input) } catch {}
  return input
}

/** 去掉 `?query` 和 `#hash`，只看路径部分 */
export function stripPreviewHrefSuffix(input: string): string {
  const q = input.indexOf('?')
  const h = input.indexOf('#')
  let end = input.length
  if (q >= 0) end = Math.min(end, q)
  if (h >= 0) end = Math.min(end, h)
  return input.slice(0, end)
}

/**
 * 规范化预览里的文件路径：统一 `/`、消掉 `.`/`..`、保留盘符与 UNC 前缀。
 * `preferBackslash = true` 时把盘符/UNC 结果再转回 `\`（Windows 上用于和 `currentFilePath` 比较）。
 */
export function normalizePreviewFsPath(input: string, preferBackslash = false): string {
  let raw = String(input || '').trim()
  if (!raw) return ''
  raw = raw.replace(/\\/g, '/')

  let prefix = ''
  if (/^[A-Za-z]:\//.test(raw)) {
    prefix = raw.slice(0, 2)
    raw = raw.slice(2)
  } else if (raw.startsWith('//')) {
    const parts = raw.slice(2).split('/').filter(Boolean)
    if (parts.length >= 2) {
      prefix = `//${parts[0]}/${parts[1]}`
      raw = parts.slice(2).join('/')
    } else {
      prefix = '//'
      raw = parts.join('/')
    }
  } else if (raw.startsWith('/')) {
    prefix = '/'
    raw = raw.slice(1)
  }

  const out: string[] = []
  for (const part of raw.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (out.length > 0 && out[out.length - 1] !== '..') out.pop()
      else if (!prefix) out.push('..')
      continue
    }
    out.push(part)
  }

  let result = ''
  if (prefix === '/') {
    result = '/' + out.join('/')
  } else if (prefix === '//') {
    result = '//' + out.join('/')
  } else if (prefix.startsWith('//')) {
    result = out.length > 0 ? `${prefix}/${out.join('/')}` : prefix
  } else if (prefix) {
    result = out.length > 0 ? `${prefix}/${out.join('/')}` : `${prefix}/`
  } else {
    result = out.join('/')
  }

  if (preferBackslash && (/^[A-Za-z]:/.test(result) || result.startsWith('//'))) {
    return result.replace(/\//g, '\\')
  }
  return result
}

/** `file://` URL → 预览用的文件路径；非 `file:` 协议返回 `null` */
export function fileUrlToPreviewPath(input: string, preferBackslash = false): string | null {
  try {
    const url = new URL(input)
    if (url.protocol !== 'file:') return null
    let pathname = decodePreviewHrefPath(url.pathname || '')
    if (/^\/[A-Za-z]:\//.test(pathname)) pathname = pathname.slice(1)
    if (url.host) pathname = `//${url.host}${pathname}`
    return normalizePreviewFsPath(pathname, preferBackslash)
  } catch {
    return null
  }
}

/** 锚点文本解码（坏编码原样返回） */
export function normalizePreviewAnchorText(input: string): string {
  try { return decodeURIComponent(String(input || '')) } catch { return String(input || '') }
}

/** `#algum-id` 形式的锚点链接 */
export function isPreviewHashLink(href: string): boolean {
  return /^#[^#\s]+/.test(String(href || '').trim())
}
