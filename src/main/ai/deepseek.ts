import OpenAI from 'openai'
import { getSettings } from '../settings'
import { ChatMessage } from '../../shared/types'

export class AIError extends Error {}

function client(): OpenAI {
  const s = getSettings()
  if (!s.deepseekApiKey) {
    throw new AIError('尚未配置 DeepSeek API Key，请在设置中填写。')
  }
  return new OpenAI({ apiKey: s.deepseekApiKey, baseURL: s.deepseekBaseUrl })
}

export async function chat(messages: ChatMessage[], jsonMode = false): Promise<string> {
  const s = getSettings()
  const c = client()
  const res = await c.chat.completions.create({
    model: s.aiModel,
    messages,
    temperature: jsonMode ? 0.2 : 0.6,
    ...(jsonMode ? { response_format: { type: 'json_object' as const } } : {})
  })
  return res.choices[0]?.message?.content ?? ''
}

/** Simple single-prompt call for innovation features */
export async function rawChat(prompt: string): Promise<string> {
  return chat([{ role: 'user', content: prompt }])
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim()
    return JSON.parse(cleaned) as T
  } catch {
    return fallback
  }
}

export interface SummaryResult {
  tldr: string
  bullets: string[]
  entities: string[]
  tags: string[]
  sentiment: string
}

export async function summarize(title: string, body: string): Promise<SummaryResult> {
  const s = getSettings()
  const style =
    s.summaryStyle === 'detailed'
      ? '详细但精炼'
      : s.summaryStyle === 'concise'
        ? '极简一句话'
        : '要点列表'
  const prompt = `你是资深的高密度信息阅读助手。请用${s.summaryLanguage}对下面这篇文章做${style}的总结。
仅输出 JSON，结构为：
{
  "tldr": "一句话核心结论",
  "bullets": ["要点1", "要点2", "要点3"],
  "entities": ["关键实体/人物/公司/数字"],
  "tags": ["3-5个主题标签"],
  "sentiment": "中性|正面|负面"
}

标题：${title}

正文：
${body.slice(0, 8000)}`
  const raw = await chat([{ role: 'user', content: prompt }], true)
  return parseJson<SummaryResult>(raw, {
    tldr: '',
    bullets: [],
    entities: [],
    tags: [],
    sentiment: '中性'
  })
}

export async function translate(text: string, targetLang: string): Promise<string> {
  const prompt = `把下面内容翻译成${targetLang}，只输出译文，保留段落结构：\n\n${text.slice(0, 8000)}`
  return chat([{ role: 'user', content: prompt }])
}

export interface DigestItem {
  title: string
  source: string
  url: string | null
  snippet: string
}

export async function digest(items: DigestItem[], label: string): Promise<string> {
  const s = getSettings()
  const list = items
    .map((it, i) => `${i + 1}. [${it.source}] ${it.title}\n   ${it.snippet}\n   ${it.url ?? ''}`)
    .join('\n')
  const prompt = `你是资深资讯编辑。下面是${label}的 ${items.length} 条资讯。请用${s.summaryLanguage}生成一份高信噪比的聚合简报（Markdown）：
- 先用 3-5 句概述今天的主要主题
- 然后按主题分组，每组给出要点和涉及的来源
- 合并重复事件，标注重要程度
- 末尾附"值得深读"清单（最多5条，带链接）

资讯列表：
${list}`
  return chat([{ role: 'user', content: prompt }])
}

// Cluster near-duplicate stories. Returns groups of indices that refer to the same event.
export async function clusterTitles(titles: string[]): Promise<number[][]> {
  if (titles.length < 2) return []
  const list = titles.map((t, i) => `${i}: ${t}`).join('\n')
  const prompt = `下面是若干资讯标题（带序号）。把"报道同一事件"的标题分到同一组。
仅输出 JSON：{"groups": [[0,3,5],[1,2]]}（只包含含有2条及以上的组，单独的不用列）。

标题：
${list}`
  const raw = await chat([{ role: 'user', content: prompt }], true)
  const parsed = parseJson<{ groups: number[][] }>(raw, { groups: [] })
  return parsed.groups ?? []
}

export async function rankImportance(
  items: { index: number; title: string; snippet: string }[]
): Promise<Record<number, number>> {
  const list = items.map((it) => `${it.index}: ${it.title} — ${it.snippet}`).join('\n')
  const prompt = `你是高密度信息阅读者的个人助理。给下面每条资讯打"重要性/信息密度"分（0-100，越高越值得优先读）。
仅输出 JSON：{"scores": {"0": 80, "1": 35}}。

资讯：
${list}`
  const raw = await chat([{ role: 'user', content: prompt }], true)
  const parsed = parseJson<{ scores: Record<string, number> }>(raw, { scores: {} })
  const out: Record<number, number> = {}
  for (const [k, v] of Object.entries(parsed.scores ?? {})) out[Number(k)] = Number(v)
  return out
}

export async function newsBrief(query: string, items: DigestItem[]): Promise<string> {
  const s = getSettings()
  const list = items
    .map((it, i) => `${i + 1}. ${it.title}\n   ${it.snippet}\n   ${it.url ?? ''}`)
    .join('\n')
  const prompt = `你是资深情报分析师。围绕主题「${query}」，根据下面最新检索到的资讯，用${s.summaryLanguage}写一份简报（Markdown）：
- 概述（3-5句）
- 关键进展（分点，合并重复，标注来源链接）
- 值得关注的信号/趋势
- 如信息不足请明确说明

检索结果：
${list}`
  return chat([{ role: 'user', content: prompt }])
}

export async function timeline(items: DigestItem[], label: string): Promise<string> {
  const s = getSettings()
  const list = items
    .map((it, i) => `${i + 1}. [${it.source}] ${it.title}\n   ${it.snippet}\n   ${it.url ?? ''}`)
    .join('\n')
  const prompt = `你是资深资讯编辑。请根据下面${label}的资讯，用${s.summaryLanguage}梳理出一条「事件时间线」（Markdown）：
- 按时间/逻辑顺序还原事件脉络
- 用有序列表呈现关键节点，每个节点一句话概括 + 涉及来源
- 合并同一事件的重复报道
- 末尾给出"当前态势"小结（2-3句）
如信息不足以构成时间线，请如实说明。

资讯列表：
${list}`
  return chat([{ role: 'user', content: prompt }])
}

export async function ragChat(messages: ChatMessage[], context: string): Promise<string> {
  const s = getSettings()
  const sys: ChatMessage = {
    role: 'system',
    content: `你是 ConsultHub 的资讯助手。基于用户的资讯库内容回答问题，用${s.summaryLanguage}回答；引用时标注来源标题；库中没有的就如实说不知道。

【资讯库上下文】
${context}`
  }
  return chat([sys, ...messages])
}

export async function testKey(): Promise<{ ok: boolean; message: string }> {
  try {
    const out = await chat([{ role: 'user', content: '回复"ok"两个字即可。' }])
    return { ok: true, message: out.slice(0, 40) || 'ok' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}
