import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { runGated } from '../proGate'
import { Header } from './ui'
import type { KnowledgeGraph, KnowledgeNode, KnowledgeEdge } from '../../../shared/types'

const api = window.api

const TYPE_COLORS: Record<string, string> = {
  entity: '#4f46e5',
  topic: '#16a34a',
  source: '#ea580c',
  concept: '#9333ea'
}

const TYPE_LABELS: Record<string, string> = {
  entity: '实体',
  topic: '主题',
  source: '来源',
  concept: '概念'
}

const VIEW_W = 900
const VIEW_H = 640

interface Pos {
  x: number
  y: number
}

/**
 * Fruchterman–Reingold force-directed layout. Deterministic (seeded by node
 * order) so the same graph always renders the same way.
 */
function computeLayout(graph: KnowledgeGraph): Record<string, Pos> {
  const nodes = graph.nodes
  const n = nodes.length
  const pos: Record<string, Pos> = {}
  const idx: Record<string, number> = {}
  const cx = VIEW_W / 2
  const cy = VIEW_H / 2
  if (n === 0) return pos

  const ringR = Math.min(VIEW_W, VIEW_H) / 2 - 80
  nodes.forEach((node, i) => {
    const angle = (i / n) * Math.PI * 2
    pos[node.id] = { x: cx + ringR * Math.cos(angle), y: cy + ringR * Math.sin(angle) }
    idx[node.id] = i
  })

  const area = VIEW_W * VIEW_H
  const k = Math.sqrt(area / n) * 1.4
  const disp: Pos[] = nodes.map(() => ({ x: 0, y: 0 }))
  let temp = VIEW_W / 6

  const iterations = n > 60 ? 240 : 360
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < n; i++) {
      disp[i].x = 0
      disp[i].y = 0
    }
    // Repulsion between every pair of nodes.
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pos[nodes[i].id].x - pos[nodes[j].id].x
        const dy = pos[nodes[i].id].y - pos[nodes[j].id].y
        const dist = Math.hypot(dx, dy) || 0.01
        const force = (k * k) / dist
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force
        disp[i].x += fx
        disp[i].y += fy
        disp[j].x -= fx
        disp[j].y -= fy
      }
    }
    // Attraction along edges (weakened so connected clusters don't collapse).
    for (const e of graph.edges) {
      const a = idx[e.source]
      const b = idx[e.target]
      if (a === undefined || b === undefined) continue
      const dx = pos[nodes[a].id].x - pos[nodes[b].id].x
      const dy = pos[nodes[a].id].y - pos[nodes[b].id].y
      const dist = Math.hypot(dx, dy) || 0.01
      const force = ((dist * dist) / k) * 0.55
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force
      disp[a].x -= fx
      disp[a].y -= fy
      disp[b].x += fx
      disp[b].y += fy
    }
    // Apply displacement (capped by temperature) + gentle gravity toward center.
    for (let i = 0; i < n; i++) {
      const id = nodes[i].id
      const d = Math.hypot(disp[i].x, disp[i].y) || 0.01
      const lim = Math.min(d, temp)
      pos[id].x += (disp[i].x / d) * lim
      pos[id].y += (disp[i].y / d) * lim
      pos[id].x += (cx - pos[id].x) * 0.006
      pos[id].y += (cy - pos[id].y) * 0.006
      pos[id].x = Math.max(56, Math.min(VIEW_W - 56, pos[id].x))
      pos[id].y = Math.max(56, Math.min(VIEW_H - 56, pos[id].y))
    }
    temp *= 0.975
  }

  // Collision resolution: ensure circles (plus label room) never overlap.
  for (let pass = 0; pass < 80; pass++) {
    let moved = false
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const pi = pos[nodes[i].id]
        const pj = pos[nodes[j].id]
        const minDist = nodeRadius(nodes[i].weight) + nodeRadius(nodes[j].weight) + 34
        const dx = pi.x - pj.x
        const dy = pi.y - pj.y
        const dist = Math.hypot(dx, dy) || 0.01
        if (dist < minDist) {
          const push = (minDist - dist) / 2
          const ux = dx / dist
          const uy = dy / dist
          pi.x += ux * push
          pi.y += uy * push
          pj.x -= ux * push
          pj.y -= uy * push
          moved = true
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const p = pos[nodes[i].id]
      p.x = Math.max(56, Math.min(VIEW_W - 56, p.x))
      p.y = Math.max(56, Math.min(VIEW_H - 56, p.y))
    }
    if (!moved) break
  }

  fitToView(nodes, pos)
  return pos
}

/**
 * Rescale + center the computed positions so the graph's bounding box fills the
 * viewport with even padding. Keeps the force layout's relative structure while
 * eliminating wasted whitespace and off-center clustering.
 */
function fitToView(nodes: KnowledgeNode[], pos: Record<string, Pos>): void {
  const n = nodes.length
  if (n === 0) return
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of nodes) {
    const p = pos[node.id]
    const r = nodeRadius(node.weight)
    minX = Math.min(minX, p.x - r)
    minY = Math.min(minY, p.y - r)
    maxX = Math.max(maxX, p.x + r)
    maxY = Math.max(maxY, p.y + r)
  }
  const padX = 70
  const padY = 64
  const bw = maxX - minX || 1
  const bh = maxY - minY || 1
  const scale = Math.min((VIEW_W - padX * 2) / bw, (VIEW_H - padY * 2) / bh, 1.9)
  const offsetX = (VIEW_W - bw * scale) / 2 - minX * scale
  const offsetY = (VIEW_H - bh * scale) / 2 - minY * scale
  for (const node of nodes) {
    const p = pos[node.id]
    p.x = p.x * scale + offsetX
    p.y = p.y * scale + offsetY
  }
}

function nodeRadius(weight: number): number {
  return 11 + Math.min(20, Math.sqrt(Math.max(1, weight)) * 4)
}

function Sparkline({ data, color }: { data: number[]; color: string }): JSX.Element {
  const w = 168
  const h = 36
  const max = Math.max(1, ...data)
  const n = data.length
  const stepX = n > 1 ? w / (n - 1) : w
  const pts = data.map((v, i) => {
    const x = i * stepX
    const y = h - 4 - (v / max) * (h - 8)
    return [x, y] as const
  })
  const line = pts
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ')
  const area = `${line} L${w},${h} L0,${h} Z`
  return (
    <svg width={w} height={h} style={{ display: 'block', overflow: 'visible' }}>
      <path d={area} fill={color} fillOpacity={0.12} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === n - 1 ? 2.8 : 1.6} fill={color} />
      ))}
    </svg>
  )
}

function trendDirection(trend: number[]): { label: string; color: string; icon: string } {
  if (trend.length < 2)
    return { label: '数据不足', color: 'var(--color-text-tertiary)', icon: 'ri-subtract-line' }
  const half = Math.floor(trend.length / 2)
  const past = trend.slice(0, half).reduce((a, b) => a + b, 0)
  const recent = trend.slice(half).reduce((a, b) => a + b, 0)
  if (recent > past * 1.15 && recent > past)
    return { label: '升温', color: '#dc2626', icon: 'ri-arrow-up-line' }
  if (recent < past * 0.85) return { label: '降温', color: '#2563eb', icon: 'ri-arrow-down-line' }
  return { label: '平稳', color: 'var(--color-text-secondary)', icon: 'ri-arrow-right-line' }
}

export default function KnowledgeGraphPanel(): JSX.Element {
  const toast = useStore((s) => s.toast)
  const selectArticle = useStore((s) => s.selectArticle)
  const [graph, setGraph] = useState<KnowledgeGraph | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedNode, setSelectedNode] = useState<KnowledgeNode | null>(null)
  const [hoverNode, setHoverNode] = useState<string | null>(null)

  const generateGraph = async (): Promise<void> => {
    setLoading(true)
    try {
      const g = (await runGated('knowledgeGraph', () => api.knowledgeGraph.generate())) as
        | KnowledgeGraph
        | undefined
      if (g) {
        setGraph(g)
        setSelectedNode(null)
        toast(`生成完成：${g.nodes.length} 个节点，${g.edges.length} 条关系`, 'success')
      }
    } catch (e) {
      toast('生成失败: ' + (e as Error).message, 'error')
    }
    setLoading(false)
  }

  const layout = useMemo(() => (graph ? computeLayout(graph) : {}), [graph])

  const getNodeEdges = (nodeId: string): KnowledgeEdge[] => {
    if (!graph) return []
    return graph.edges.filter((e) => e.source === nodeId || e.target === nodeId)
  }

  // Node ids that are connected to the focused (selected/hovered) node.
  const focusId = hoverNode || selectedNode?.id || null
  const neighborIds = useMemo(() => {
    const set = new Set<string>()
    if (!graph || !focusId) return set
    set.add(focusId)
    for (const e of graph.edges) {
      if (e.source === focusId) set.add(e.target)
      if (e.target === focusId) set.add(e.source)
    }
    return set
  }, [graph, focusId])

  return (
    <div className="panel-shell">
      <Header
        title="知识图谱"
        subtitle="从阅读内容中自动提取实体、关系，发现知识网络"
        icon="ri-mind-map"
        onClose={() => useStore.setState({ panel: 'reader' })}
        actions={
          <button
            onClick={generateGraph}
            disabled={loading}
            className="ch-btn ch-btn-primary ch-btn-sm"
          >
            {loading ? (
              <i className="ri-loader-4-line animate-spin mr-1" />
            ) : (
              <i className="ri-refresh-line mr-1" />
            )}
            {graph ? '重新生成' : '生成图谱'}
          </button>
        }
      />

      <div className="flex-1 overflow-hidden flex min-h-0">
        <div className="flex-1 flex flex-col min-w-0">
          {!graph && !loading && (
            <div className="empty-state m-auto">
              <div className="empty-state-icon">
                <i className="ri-mind-map" />
              </div>
              <div className="text-sm font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                探索你的知识网络
              </div>
              <div className="text-xs mt-1.5" style={{ color: 'var(--color-text-tertiary)' }}>
                AI 从已读文章中提取实体和关系，构建个人知识图谱
              </div>
              <button onClick={generateGraph} className="ch-btn ch-btn-primary ch-btn-sm mt-4">
                <i className="ri-sparkling-line mr-1" />
                开始生成
              </button>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <i
                className="ri-loader-4-line animate-spin text-3xl"
                style={{ color: 'var(--color-accent)' }}
              />
              <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                AI 正在分析文章内容，提取知识关系...
              </span>
            </div>
          )}

          {graph && !loading && (
            <>
              {/* Type Legend */}
              <div
                className="flex gap-4 px-6 py-2.5 border-b shrink-0"
                style={{ borderColor: 'var(--color-border)' }}
              >
                {Object.entries(TYPE_LABELS).map(([type, label]) => (
                  <span key={type} className="text-xs flex items-center gap-1">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ background: TYPE_COLORS[type] }}
                    />
                    {label}
                  </span>
                ))}
                <span className="text-xs ml-auto" style={{ color: 'var(--color-text-tertiary)' }}>
                  {graph.nodes.length} 节点 · {graph.edges.length} 关系 · 点击节点查看关联
                </span>
              </div>

              {/* SVG network graph */}
              <div
                className="flex-1 min-h-0 overflow-hidden"
                style={{ background: 'var(--color-bg)' }}
              >
                <svg
                  width="100%"
                  height="100%"
                  viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                  preserveAspectRatio="xMidYMid meet"
                  style={{ display: 'block' }}
                  onClick={() => setSelectedNode(null)}
                >
                  <defs>
                    <filter id="kgNodeShadow" x="-50%" y="-50%" width="200%" height="200%">
                      <feDropShadow
                        dx="0"
                        dy="2"
                        stdDeviation="3"
                        floodColor="#0f172a"
                        floodOpacity="0.22"
                      />
                    </filter>
                    <radialGradient id="kgNodeSheen" cx="35%" cy="28%" r="75%">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                      <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Edges */}
                  {graph.edges.map((edge, i) => {
                    const a = layout[edge.source]
                    const b = layout[edge.target]
                    if (!a || !b) return null
                    const active =
                      !focusId || (neighborIds.has(edge.source) && neighborIds.has(edge.target))
                    const isFocusEdge =
                      focusId && (edge.source === focusId || edge.target === focusId)
                    const midX = (a.x + b.x) / 2
                    const midY = (a.y + b.y) / 2
                    return (
                      <g key={i} opacity={active ? 1 : 0.06}>
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={isFocusEdge ? 'var(--color-accent)' : 'var(--color-border)'}
                          strokeWidth={isFocusEdge ? 2.5 : 1 + Math.min(3, edge.weight - 1)}
                          strokeOpacity={isFocusEdge ? 0.9 : 0.7}
                          strokeLinecap="round"
                        />
                        {isFocusEdge && (
                          <text
                            x={midX}
                            y={midY - 4}
                            textAnchor="middle"
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              fill: 'var(--color-accent)',
                              paintOrder: 'stroke',
                              stroke: 'var(--color-surface)',
                              strokeWidth: 3,
                              strokeLinejoin: 'round',
                              pointerEvents: 'none'
                            }}
                          >
                            {edge.relation}
                          </text>
                        )}
                      </g>
                    )
                  })}

                  {/* Nodes */}
                  {graph.nodes.map((node) => {
                    const p = layout[node.id]
                    if (!p) return null
                    const r = nodeRadius(node.weight)
                    const active = !focusId || neighborIds.has(node.id)
                    const isSelected = selectedNode?.id === node.id
                    const color = TYPE_COLORS[node.type] || '#64748b'
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${p.x}, ${p.y})`}
                        opacity={active ? 1 : 0.18}
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedNode(isSelected ? null : node)
                        }}
                        onMouseEnter={() => setHoverNode(node.id)}
                        onMouseLeave={() => setHoverNode(null)}
                      >
                        {isSelected && (
                          <circle
                            r={r + 7}
                            fill="none"
                            stroke={color}
                            strokeWidth={2}
                            strokeOpacity={0.35}
                          />
                        )}
                        <circle
                          r={r}
                          fill={color}
                          stroke="#fff"
                          strokeWidth={isSelected ? 2.5 : 1.5}
                          filter="url(#kgNodeShadow)"
                        />
                        <circle r={r} fill="url(#kgNodeSheen)" style={{ pointerEvents: 'none' }} />
                        <text
                          y={r + 14}
                          textAnchor="middle"
                          style={{
                            fontSize: 12,
                            fontWeight: isSelected ? 700 : 500,
                            fill: 'var(--color-text)',
                            paintOrder: 'stroke',
                            stroke: 'var(--color-bg)',
                            strokeWidth: 3.5,
                            strokeLinejoin: 'round',
                            pointerEvents: 'none'
                          }}
                        >
                          {node.label.length > 10 ? node.label.slice(0, 10) + '…' : node.label}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              </div>
            </>
          )}
        </div>

        {/* Selected Node Detail */}
        {selectedNode && graph && (
          <div
            className="w-64 shrink-0 border-l p-5 overflow-y-auto"
            style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
          >
            <div className="flex items-center gap-2 mb-3">
              <span
                className="w-3 h-3 rounded-full"
                style={{ background: TYPE_COLORS[selectedNode.type] }}
              />
              <span className="text-sm font-semibold">{selectedNode.label}</span>
            </div>
            <div className="text-xs mb-4" style={{ color: 'var(--color-text-tertiary)' }}>
              类型：{TYPE_LABELS[selectedNode.type]} · 权重：{selectedNode.weight}
            </div>

            {/* Trend */}
            {selectedNode.trend && selectedNode.trend.some((v) => v > 0) && (
              <div className="mb-4">
                {(() => {
                  const dir = trendDirection(selectedNode.trend!)
                  return (
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="text-xs font-medium">近期热度（6 周）</h4>
                      <span
                        className="text-xs font-medium inline-flex items-center gap-0.5"
                        style={{ color: dir.color }}
                      >
                        <i className={dir.icon} />
                        {dir.label}
                      </span>
                    </div>
                  )
                })()}
                <Sparkline data={selectedNode.trend} color={TYPE_COLORS[selectedNode.type]} />
              </div>
            )}

            {/* Related articles */}
            {selectedNode.articles && selectedNode.articles.length > 0 && (
              <div className="mb-4">
                <h4 className="text-xs font-medium mb-1.5">
                  关联文章（{selectedNode.articles.length}）
                </h4>
                <div className="flex flex-col gap-1">
                  {selectedNode.articles.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => selectArticle(a.id)}
                      className="text-xs p-2 rounded text-left transition-colors"
                      style={{
                        background: 'var(--color-bg-secondary)',
                        color: 'var(--color-text)'
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = 'var(--color-accent-soft)')
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = 'var(--color-bg-secondary)')
                      }
                      title={a.title}
                    >
                      <div className="line-clamp-2 leading-snug">{a.title}</div>
                      {a.publishedAt && (
                        <div className="mt-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
                          {new Date(a.publishedAt).toLocaleDateString('zh-CN')}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <h4 className="text-xs font-medium mb-1.5">
              关联节点（{getNodeEdges(selectedNode.id).length}）
            </h4>
            <div className="flex flex-col gap-1">
              {getNodeEdges(selectedNode.id).map((edge, i) => {
                const otherId = edge.source === selectedNode.id ? edge.target : edge.source
                const otherNode = graph.nodes.find((n) => n.id === otherId)
                return (
                  <div
                    key={i}
                    className="text-xs p-1.5 rounded cursor-pointer hover:bg-opacity-80"
                    style={{ background: 'var(--color-bg-secondary)' }}
                    onClick={() => otherNode && setSelectedNode(otherNode)}
                  >
                    <span style={{ color: TYPE_COLORS[otherNode?.type || 'entity'] }}>
                      {otherNode?.label || otherId}
                    </span>
                    <span className="ml-1" style={{ color: 'var(--color-text-tertiary)' }}>
                      ({edge.relation})
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
