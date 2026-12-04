<template>
  <div class="tag-graph">
    <canvas ref="canvasRef" class="tag-graph__canvas"></canvas>
    <div v-if="hoveredTag" class="tag-graph__tooltip" :style="tooltipStyle">
      <span class="tag-graph__tooltip-name">{{ hoveredTag.name }}</span>
      <span class="tag-graph__tooltip-count">{{ hoveredTag.count }} 篇文章</span>
    </div>
    <div v-if="!tags.length" class="tag-graph__empty">暂无标签数据</div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { Tag } from '@/types/blog'

const props = defineProps<{ tags: Tag[] }>()
const router = useRouter()

interface Node {
  id: number
  name: string
  slug: string
  count: number
  x: number
  y: number
  vx: number
  vy: number
  radius: number
}

interface Edge {
  source: number
  target: number
  weight: number
}

interface Palette {
  node: string
  nodeHover: string
  edge: string
  text: string
}

const canvasRef = ref<HTMLCanvasElement | null>(null)
const hoveredTag = ref<(Node & { count: number }) | null>(null)
const tooltipStyle = ref({ left: '0px', top: '0px' })

let nodes: Node[] = []
let edges: Edge[] = []
let animationId = 0
let dragNode: Node | null = null
let pointerDownAt = 0
let pointerStart = { x: 0, y: 0 }
let dpr = 1
/* 画布逻辑尺寸（CSS 像素），绘制与命中检测统一用这套坐标 */
const view = { w: 0, h: 0 }

function cssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function readPalette(): Palette {
  return {
    node: cssVar('--color-accent', '#818cf8'),
    nodeHover: cssVar('--color-accent-2', '#f59e0b'),
    edge: cssVar('--glass-border', 'rgba(129, 140, 248, 0.25)'),
    text: cssVar('--color-text', '#eeeef8'),
  }
}

let palette: Palette = readPalette()
let measureCtx: CanvasRenderingContext2D | null = null

function textWidth(text: string, font: string): number {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * 7
  measureCtx.font = font
  return measureCtx.measureText(text).width
}

function nodeFont(count: number): string {
  return `${Math.min(10 + count, 14)}px Inter, system-ui, sans-serif`
}

function buildGraph() {
  if (!props.tags.length) {
    nodes = []
    edges = []
    return
  }

  const W = view.w || 300
  const H = view.h || 200

  nodes = props.tags.map((t, i) => {
    const angle = (i / props.tags.length) * Math.PI * 2
    const r = Math.min(W, H) * 0.28
    const count = (t as any).post_count || (t as any).count || 1
    const labelW = textWidth(t.name, nodeFont(count))
    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      count,
      x: W / 2 + Math.cos(angle) * r,
      y: H / 2 + Math.sin(angle) * r,
      vx: 0,
      vy: 0,
      // 半径至少容纳文字，避免标签压在节点外或互相遮挡
      radius: Math.max(13 + Math.min(count * 2.5, 15), labelW / 2 + 7),
    }
  })

  edges = []
  if (nodes.length <= 1) return

  const sorted = [...nodes].sort((a, b) => b.count - a.count)
  const hub = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    edges.push({ source: hub.id, target: sorted[i].id, weight: 1 })
  }
  for (let i = 1; i < sorted.length - 1; i += 2) {
    edges.push({ source: sorted[i].id, target: sorted[i + 1].id, weight: 0.5 })
  }
}

function simulate() {
  if (!nodes.length) return

  const W = view.w || 300
  const H = view.h || 200
  const cx = W / 2
  const cy = H / 2

  // 节点间斥力（含半径，避免圆重叠）
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[j].x - nodes[i].x
      const dy = nodes[j].y - nodes[i].y
      const minDist = nodes[i].radius + nodes[j].radius + 10
      let dist = Math.sqrt(dx * dx + dy * dy) || 1
      if (dist < minDist) dist = minDist
      const force = 2600 / (dist * dist)
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force
      nodes[i].vx -= fx
      nodes[i].vy -= fy
      nodes[j].vx += fx
      nodes[j].vy += fy
    }
  }

  // 边上的引力
  const nodeMap = new Map(nodes.map(n => [n.id, n]))
  for (const edge of edges) {
    const s = nodeMap.get(edge.source)
    const t = nodeMap.get(edge.target)
    if (!s || !t) continue
    const dx = t.x - s.x
    const dy = t.y - s.y
    const dist = Math.sqrt(dx * dx + dy * dy) || 1
    const idealDist = s.radius + t.radius + 44
    const force = (dist - idealDist) * 0.012 * edge.weight
    const fx = (dx / dist) * force
    const fy = (dy / dist) * force
    s.vx += fx
    s.vy += fy
    t.vx -= fx
    t.vy -= fy
  }

  // 向心
  for (const n of nodes) {
    n.vx += (cx - n.x) * 0.0022
    n.vy += (cy - n.y) * 0.0022
  }

  for (const n of nodes) {
    if (n === dragNode) continue
    n.vx *= 0.86
    n.vy *= 0.86
    n.x += n.vx
    n.y += n.vy
    n.x = Math.max(n.radius + 2, Math.min(W - n.radius - 2, n.x))
    n.y = Math.max(n.radius + 2, Math.min(H - n.radius - 2, n.y))
  }
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = view.w
  const H = view.h
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)

  const nodeMap = new Map(nodes.map(n => [n.id, n]))

  ctx.strokeStyle = palette.edge
  ctx.lineWidth = 1
  for (const edge of edges) {
    const s = nodeMap.get(edge.source)
    const t = nodeMap.get(edge.target)
    if (!s || !t) continue
    ctx.globalAlpha = edge.weight * 0.55 + 0.15
    ctx.beginPath()
    ctx.moveTo(s.x, s.y)
    ctx.lineTo(t.x, t.y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  for (const n of nodes) {
    const isHovered = hoveredTag.value?.id === n.id
    ctx.beginPath()
    ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2)
    ctx.fillStyle = isHovered ? palette.nodeHover : palette.node
    ctx.globalAlpha = isHovered ? 0.4 : 0.18 + Math.min(n.count / 12, 0.42)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = isHovered ? palette.nodeHover : palette.node
    ctx.lineWidth = isHovered ? 2 : 1.3
    ctx.stroke()

    ctx.fillStyle = isHovered ? palette.nodeHover : palette.text
    ctx.font = nodeFont(n.count)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(n.name, n.x, n.y)
  }
}

function loop() {
  simulate()
  draw()
  animationId = requestAnimationFrame(loop)
}

function hitTest(x: number, y: number): Node | null {
  for (const n of nodes) {
    const dx = n.x - x
    const dy = n.y - y
    if (Math.sqrt(dx * dx + dy * dy) < n.radius + 2) return n
  }
  return null
}

function canvasPoint(e: PointerEvent): { x: number; y: number } {
  const canvas = canvasRef.value!
  const rect = canvas.getBoundingClientRect()
  return {
    x: ((e.clientX - rect.left) / rect.width) * view.w,
    y: ((e.clientY - rect.top) / rect.height) * view.h,
  }
}

function onPointerMove(e: PointerEvent) {
  const canvas = canvasRef.value
  if (!canvas) return
  const { x, y } = canvasPoint(e)

  if (dragNode) {
    dragNode.x = x
    dragNode.y = y
    dragNode.vx = 0
    dragNode.vy = 0
    return
  }

  const found = hitTest(x, y)
  if (found) {
    hoveredTag.value = found
    const rect = canvas.getBoundingClientRect()
    const left = Math.min(Math.max(e.clientX - rect.left + 14, 8), Math.max(rect.width - 130, 8))
    const top = Math.max(e.clientY - rect.top - 34, 6)
    tooltipStyle.value = { left: `${left}px`, top: `${top}px` }
    canvas.style.cursor = 'pointer'
  } else {
    hoveredTag.value = null
    canvas.style.cursor = dragNode ? 'grabbing' : 'default'
  }
}

function onPointerDown(e: PointerEvent) {
  const canvas = canvasRef.value
  if (!canvas) return
  const { x, y } = canvasPoint(e)
  const found = hitTest(x, y)
  if (!found) return
  dragNode = found
  pointerDownAt = Date.now()
  pointerStart = { x, y }
  canvas.setPointerCapture(e.pointerId)
  canvas.style.cursor = 'grabbing'
}

function onPointerUp(e: PointerEvent) {
  const canvas = canvasRef.value
  if (!canvas) return
  const { x, y } = canvasPoint(e)
  const moved = Math.hypot(x - pointerStart.x, y - pointerStart.y)
  const quick = Date.now() - pointerDownAt < 700
  const clicked = dragNode
  dragNode = null
  try {
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
  } catch {
    // ignore
  }
  canvas.style.cursor = 'default'
  // 位移很小才算点击，避免拖拽后跳页
  if (clicked && moved < 10 && quick) {
    router.push(`/posts?tag=${clicked.slug}`)
  }
}

function onPointerLeave() {
  dragNode = null
  hoveredTag.value = null
}

function resizeCanvas() {
  const canvas = canvasRef.value
  const parent = canvas?.parentElement
  if (!canvas || !parent) return
  dpr = window.devicePixelRatio || 1
  const w = parent.clientWidth
  const h = parent.clientHeight
  if (!w || !h) return
  view.w = w
  view.h = h
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  buildGraph()
}

let themeObserver: MutationObserver | null = null

onMounted(() => {
  resizeCanvas()
  loop()

  const canvas = canvasRef.value
  if (canvas) {
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerLeave)
  }
  window.addEventListener('resize', resizeCanvas)

  // 明暗主题切换后重新取色
  themeObserver = new MutationObserver(() => {
    palette = readPalette()
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})

onUnmounted(() => {
  cancelAnimationFrame(animationId)
  const canvas = canvasRef.value
  if (canvas) {
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointerup', onPointerUp)
    canvas.removeEventListener('pointerleave', onPointerLeave)
  }
  window.removeEventListener('resize', resizeCanvas)
  themeObserver?.disconnect()
  themeObserver = null
})

watch(() => props.tags, () => {
  buildGraph()
}, { deep: true })
</script>

<style scoped>
.tag-graph {
  position: relative;
  width: 100%;
  height: 280px;
  overflow: hidden;
}

.tag-graph__canvas {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

.tag-graph__tooltip {
  position: absolute;
  pointer-events: none;
  background: var(--color-bg-deep, rgba(15, 15, 30, 0.95));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  padding: 6px 12px;
  font-size: 0.78rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 10;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}

.tag-graph__tooltip-name {
  font-weight: 600;
  color: var(--color-accent);
}

.tag-graph__tooltip-count {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
}

.tag-graph__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
</style>
