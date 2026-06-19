import zh, { type I18nKey } from './zh'
import en from './en'

const locales: Record<string, Record<I18nKey, string>> = { zh, en }

let currentLang: 'zh' | 'en' = 'zh'

export function setLang(lang: 'zh' | 'en'): void {
  currentLang = lang
}

export function t(key: I18nKey): string {
  return locales[currentLang]?.[key] ?? locales['zh'][key] ?? key
}

export type { I18nKey }
