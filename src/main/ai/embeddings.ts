import { getDb } from '../db'

type Extractor = (
  text: string,
  opts: { pooling: 'mean'; normalize: boolean }
) => Promise<{ data: Float32Array }>

let extractorPromise: Promise<Extractor> | null = null

async function getExtractor(): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const mod = (await import('@huggingface/transformers')) as unknown as {
        pipeline: (task: string, model: string) => Promise<Extractor>
      }
      return mod.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2')
    })()
  }
  return extractorPromise
}

export async function embed(text: string): Promise<Float32Array> {
  const extractor = await getExtractor()
  const out = await extractor(text.slice(0, 4000), { pooling: 'mean', normalize: true })
  return Float32Array.from(out.data)
}

export async function indexArticle(articleId: number, text: string): Promise<void> {
  const vec = await embed(text)
  const db = getDb()
  db.prepare(
    'INSERT INTO embeddings(article_id, dim, vector) VALUES (?, ?, ?) ON CONFLICT(article_id) DO UPDATE SET dim=excluded.dim, vector=excluded.vector'
  ).run(articleId, vec.length, Buffer.from(vec.buffer))
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i++) dot += a[i] * b[i]
  return dot
}

export async function semanticSearch(query: string, limit = 50): Promise<number[]> {
  const qv = await embed(query)
  const db = getDb()
  const rows = db.prepare('SELECT article_id, vector FROM embeddings').all() as {
    article_id: number
    vector: Buffer
  }[]
  const scored = rows.map((r) => {
    const vec = new Float32Array(r.vector.buffer, r.vector.byteOffset, r.vector.byteLength / 4)
    return { id: r.article_id, score: cosine(qv, vec) }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.id)
}

// Backfill embeddings for articles missing them (called opportunistically).
export async function backfillEmbeddings(
  rows: { id: number; text: string }[],
  max = 20
): Promise<void> {
  const db = getDb()
  const existing = db.prepare('SELECT article_id FROM embeddings WHERE article_id = ?')
  let count = 0
  for (const row of rows) {
    if (count >= max) break
    const has = existing.get(row.id)
    if (has) continue
    try {
      await indexArticle(row.id, row.text)
      count++
    } catch {
      break // model unavailable; stop trying this round
    }
  }
}
