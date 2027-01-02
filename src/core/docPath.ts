// 文档路径的几个小工具（从 main.ts 抽出，Fase 4 / 04-02）
//
// 只做字符串运算：不碰 DOM、不做 IO、**不 import**（这样才能被 `node --test` 直接加载，和
// webdavPlanRules / librarySort 一样）。入参是 `string`：把 `{path}`/`{filePath}` 之类的对象收敛成
// 字符串属于边界问题，继续留在 main.ts 的 `normalizePath(...)` 调用点。
//
// 这些函数决定「打开的文件属于哪个目录 / 叫什么名字 / 算不算 markdown 文档」，边界情况必须被
// 测试钉住 —— 抽出来之前它们没有任何测试。

/**
 * 父目录。根目录下的文件返回 `''`（没有可用的父目录），盘符根返回带分隔符的 `C:/` 或 `C:\`，
 * 这样 `getParentDir(p) + sep + name` 能重新拼回原路径。
 */
export function getParentDir(path: string): string {
  const p = String(path ?? '').trim()
  const idx = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'))
  if (idx <= 0) return ''
  const dir = p.slice(0, idx)
  if (/^[a-zA-Z]:$/.test(dir)) return dir + p[idx]
  return dir
}

/** 最后一段名字（去掉尾部所有分隔符）；`/`、`''` 之类没有名字的路径返回空串或去尾后的原串 */
export function getPathName(path: string): string {
  const p = String(path ?? '').replace(/[\\/]+$/, '')
  return p.split(/[\\/]+/).filter(Boolean).pop() || p
}

/** 算不算「markdown 类文档」。注意：**不含** pdf —— 预览链接那边另有 `PREVIEW_LOCAL_DOC_EXT_RE` */
export function isMarkdownLikeDocPath(path: string): boolean {
  return /\.(md|markdown|txt)$/i.test(String(path || ''))
}
