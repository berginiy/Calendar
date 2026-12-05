/** Только http(s): ссылки javascript:, data: и т.п. никогда не становятся кликабельными. */
export function isHttpUrl(value: string): boolean {
  if (/\s/.test(value)) return false
  try {
    const u = new URL(value)
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.length > 0
  } catch {
    return false
  }
}
