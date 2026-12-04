/**
 * 由标题生成链接别名。
 *
 * 不引入拼音依赖：拉丁字母/数字/汉字保留（汉字会被浏览器按 URL 编码，可正常访问），
 * 其余字符折成连字符；纯符号标题回退到时间戳。
 */
export function slugify(title: string): string {
  const normalized = (title || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['"’‘“”]/g, '')
    .replace(/[^\p{Script=Han}\p{L}\p{N}]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
  return normalized || `post-${Date.now().toString(36)}`
}

/** 生成结果里是否含汉字（用于提示建议手动改成英文） */
export function hasHan(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text)
}
