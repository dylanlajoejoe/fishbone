import { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import { Stage, Layer, Line, Rect, Group, Text, Circle, Shape } from 'react-konva'
import type Konva from 'konva'
import KonvaLib from 'konva'
import { useEditorStore } from '../store/editorStore'
import { computeLayout, getSpineBounds } from '../lib/layout'
import type { Bone, SubBone, LayoutResult } from '../types'

const CANVAS_H = 1000
const HEAD_W = 80
const HEAD_H = 65

interface CanvasProps {
  stageRef: React.RefObject<Konva.Stage | null>
}

export default function Canvas({ stageRef }: CanvasProps) {
  const chart = useEditorStore((s) => s.chart)
  const zoom = useEditorStore((s) => s.zoom)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const pendingBone = useEditorStore((s) => s.pendingBone)
  const selectNode = useEditorStore((s) => s.selectNode)
  const addBone = useEditorStore((s) => s.addBone)
  const setPendingBone = useEditorStore((s) => s.setPendingBone)
  const setHeadText = useEditorStore((s) => s.setHeadText)
  const updateBone = useEditorStore((s) => s.updateBone)
  const updateBoneSpineFraction = useEditorStore((s) => s.updateBoneSpineFraction)
  const updateSubBone = useEditorStore((s) => s.updateSubBone)
  const autoAddBone = useEditorStore((s) => s.autoAddBone)
  const headScale = useEditorStore((s) => s.headScale)
  const setHeadScale = useEditorStore((s) => s.setHeadScale)
  const boneLengthScale = useEditorStore((s) => s.boneLengthScale)
  const fontSize = useEditorStore((s) => s.fontSize)
  const spineColor = useEditorStore((s) => s.spineColor)
  const boneAngleDeg = useEditorStore((s) => s.boneAngleDeg)

  const [viewportW, setViewportW] = useState(() => window.innerWidth - 60)

  useEffect(() => {
    const handleResize = () => setViewportW(window.innerWidth - 60)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const CANVAS_W = useMemo(() => viewportW, [viewportW])

  const [tailOffset, setTailOffset] = useState(0)

  const [editing, setEditing] = useState<{
    id: string; x: number; y: number; originalText: string
  } | null>(null)
  const [previewX, setPreviewX] = useState<number | null>(null)
  const previewXRef = useRef<number | null>(null)
  const [headHovered, setHeadHovered] = useState(false)
  const [hoveredGapIdx, setHoveredGapIdx] = useState(-1)
  const [hoveredGapSide, setHoveredGapSide] = useState<'top' | 'bottom' | null>(null)
  const [isDraggingTail, setIsDraggingTail] = useState(false)
  const tailDragOffRef = useRef(0)
  const dragBoneIdRef = useRef<string | null>(null)
  const dragBoneStartXRef = useRef(0)
  const dragBoneStartGXRef = useRef(0)
  const dragBoneMovedRef = useRef(false)
  const dragBoneSideRef = useRef<'top' | 'bottom'>('bottom')
  const isDraggingHeadRef = useRef(false)
  const dragHeadStartRef = useRef({ mouseX: 0, scale: 1 })

  useEffect(() => {
    if (!isDraggingTail) return
    const handleUp = () => setIsDraggingTail(false)
    window.addEventListener('mouseup', handleUp)
    return () => window.removeEventListener('mouseup', handleUp)
  }, [isDraggingTail])

  useEffect(() => {
    const handleUp = () => {
      if (isDraggingHeadRef.current) {
        isDraggingHeadRef.current = false
        return
      }
      const bid = dragBoneIdRef.current
      if (!bid) return
      const bone = chart?.data.bones.find((b: Bone) => b.id === bid)
      if (bone && dragBoneMovedRef.current) {
        const theNode = stageRef.current?.findOne(`#${bid}`)
        if (theNode) {
          const par = theNode.getParent()
          if (par) {
            const lb = chart && layout ? layout.get(bone.id) : null
            if (lb) {
              const newX = lb.parentX + par.x()
              const frac = Math.max(0.05, Math.min(0.95, (newX - spine.startX) / (spine.endX - spine.startX)))
              updateBoneSpineFraction(bid, frac, dragBoneSideRef.current)
            }
            par.x(0)
          }
        }
      }
      dragBoneIdRef.current = null
      dragBoneMovedRef.current = false
    }
    window.addEventListener('mouseup', handleUp)
    return () => window.removeEventListener('mouseup', handleUp)
  }, [chart])

  useEffect(() => {
    if (!pendingBone) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingBone(null)
        setPreviewX(null)
        previewXRef.current = null
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [pendingBone, setPendingBone])

  const layout = useMemo<LayoutResult | null>(() => {
    if (!chart) return null
    return computeLayout(chart.data, CANVAS_W, CANVAS_H, tailOffset, boneLengthScale, boneAngleDeg)
  }, [chart, CANVAS_W, tailOffset, boneLengthScale, boneAngleDeg])

  const spine = useMemo(() => getSpineBounds(CANVAS_W, CANVAS_H, tailOffset), [CANVAS_W, tailOffset])

  const gapMidpoints = useMemo(() => {
    if (!chart || chart.data.bones.length < 2) return []
    const sorted = [...chart.data.bones].sort((a, b) => a.spineFraction - b.spineFraction)
    const spineLen = spine.endX - spine.startX
    const gaps: { x: number; y: number; frac: number; leftX: number; rightX: number; leftFrac: number; rightFrac: number }[] = []
    for (let i = 0; i < sorted.length - 1; i++) {
      const lx = spine.startX + sorted[i].spineFraction * spineLen
      const rx = spine.startX + sorted[i + 1].spineFraction * spineLen
      const midFrac = (sorted[i].spineFraction + sorted[i + 1].spineFraction) / 2
      gaps.push({ x: spine.startX + midFrac * spineLen, y: spine.y, frac: midFrac, leftX: lx, rightX: rx, leftFrac: sorted[i].spineFraction, rightFrac: sorted[i + 1].spineFraction })
    }
    return gaps
  }, [chart, spine])

  const handleStageClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (editing) return
      if (pendingBone) {
        const stage = e.target.getStage()
        if (!stage) return
        const pos = stage.getPointerPosition()
        if (!pos) return
        const frac = Math.max(0.05, Math.min(0.95, (pos.x - spine.startX) / (spine.endX - spine.startX)))
        addBone(pendingBone, frac)
        setPreviewX(null)
        previewXRef.current = null
        return
      }
      const target = e.target
      const nodeId = target.attrs?.id as string | undefined
      if (nodeId && nodeId !== 'spine' && nodeId !== 'head-bg') {
        selectNode(nodeId)
      } else if (target === e.target.getStage()) {
        selectNode(null)
      }
    },
    [editing, pendingBone, addBone, spine, selectNode],
  )

  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const stage = e.target.getStage()
      if (!stage) return
      const raw = stage.getPointerPosition()
      if (!raw) return
      const pos = { x: raw.x - stage.x(), y: raw.y - stage.y() }

      if (isDraggingHeadRef.current) {
        const delta = pos.x - dragHeadStartRef.current.mouseX
        const newScale = dragHeadStartRef.current.scale + delta / 80
        setHeadScale(Math.max(0.5, Math.min(3, newScale)))
        return
      }

      if (dragBoneIdRef.current) {
        const bid = dragBoneIdRef.current
        const boneNode = stage.findOne(`#${bid}`)
        if (boneNode) {
          const parent = boneNode.getParent()
          const lb = chart?.data.bones.find((b: Bone) => b.id === bid)
          const bll = lb && layout ? layout.get(lb.id) : null
          if (parent && bll) {
            const delta = pos.x - dragBoneStartXRef.current
            const newGX = dragBoneStartGXRef.current + delta
            const clamped = Math.max(
              spine.startX - bll.parentX,
              Math.min(spine.endX - bll.parentX, newGX)
            )
            parent.x(clamped)
            dragBoneMovedRef.current = true
            dragBoneSideRef.current = pos.y < spine.y ? 'top' : 'bottom'
          }
        }
        return
      }

      if (!pendingBone) {
        if (previewXRef.current !== null) {
          setPreviewX(null)
          previewXRef.current = null
        }
      } else {
        const px = Math.max(spine.startX, Math.min(spine.endX, pos.x))
        setPreviewX(px)
        previewXRef.current = px
      }

      let foundIdx = -1
      let foundSide: 'top' | 'bottom' | null = null
      if (gapMidpoints.length > 0) {
        const mouseFrac = (pos.x - spine.startX) / (spine.endX - spine.startX)
        const distFromSpine = Math.abs(pos.y - spine.y)
        if (distFromSpine < 20) {
          for (let i = 0; i < gapMidpoints.length; i++) {
            if (mouseFrac >= gapMidpoints[i].leftFrac && mouseFrac <= gapMidpoints[i].rightFrac) {
              foundIdx = i
              foundSide = pos.y < spine.y ? 'top' : 'bottom'
              break
            }
          }
        }
      }
      setHoveredGapIdx(foundIdx)
      setHoveredGapSide(foundSide)

      if (isDraggingTail) {
        const desiredStartX = pos.x - tailDragOffRef.current
        const clampedStartX = Math.max(CANVAS_W * 0.05, Math.min(CANVAS_W * 0.25, desiredStartX))
        const newOffset = clampedStartX - CANVAS_W * 0.125
        setTailOffset(newOffset)
      }
    },
    [pendingBone, spine, gapMidpoints, isDraggingTail, CANVAS_W, chart, layout],
  )

  const handleMouseLeave = useCallback(() => {
    setPreviewX(null)
    previewXRef.current = null
    setHeadHovered(false)
    setHoveredGapIdx(-1)
    setHoveredGapSide(null)
  }, [])

  const handleDblClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const target = e.target
      const nodeId = target.attrs?.id as string | undefined
      if (!nodeId) return
      const stage = e.target.getStage()
      if (!stage) return
      const pos = stage.getPointerPosition()
      if (!pos) return
      let originalText = ''
      if (nodeId === 'head') {
        originalText = chart?.data.head.text ?? ''
      } else if (layout) {
        const bone = chart?.data.bones.find((b: Bone) => b.id === nodeId)
        if (bone) {
          originalText = bone.label
        } else {
          for (const b of chart?.data.bones ?? []) {
            const sub = findSub(b.children, nodeId)
            if (sub) { originalText = sub.text; break }
          }
        }
      }
      setEditing({ id: nodeId, x: pos.x, y: pos.y, originalText })
      selectNode(nodeId)
    },
    [chart, layout, selectNode],
  )

  const commitEdit = useCallback(() => {
    if (!editing) return
    const input = document.getElementById('fishbone-edit-input') as HTMLInputElement | null
    const text = input?.value ?? editing.originalText
    if (!text.trim()) { setEditing(null); return }
    if (editing.id === 'head') {
      setHeadText(text.trim())
    } else {
      const bone = chart?.data.bones.find((b: Bone) => b.id === editing.id)
      if (bone) { updateBone(editing.id, text.trim()) } else { updateSubBone(editing.id, text.trim()) }
    }
    setEditing(null)
  }, [editing, chart, setHeadText, updateBone, updateSubBone])

  const handleTap = useCallback((e: Konva.KonvaEventObject<TouchEvent>) => { handleStageClick(e as unknown as Konva.KonvaEventObject<MouseEvent>) }, [handleStageClick])
  const handleDblTap = useCallback((e: Konva.KonvaEventObject<TouchEvent>) => { handleDblClick(e as unknown as Konva.KonvaEventObject<MouseEvent>) }, [handleDblClick])

  const gridSize = 40
  const gridLines = useMemo(() => {
    const lines: { points: number[] }[] = []
    for (let x = 0; x <= CANVAS_W; x += gridSize) lines.push({ points: [x, 0, x, CANVAS_H] })
    for (let y = 0; y <= CANVAS_H; y += gridSize) lines.push({ points: [0, y, CANVAS_W, y] })
    return lines
  }, [CANVAS_W])

  const HW = HEAD_W * headScale
  const HH = HEAD_H * headScale

  if (!chart || !layout) return null

  return (
    <>
      <Stage
        ref={stageRef}
        width={CANVAS_W}
        height={CANVAS_H}
        scaleX={zoom}
        scaleY={zoom}
        draggable
        onClick={handleStageClick}
        onTap={handleTap}
        onDblClick={handleDblClick}
        onDblTap={handleDblTap}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ background: '#f5f5f5' }}
      >
        <Layer listening={false}>
          {gridLines.map((line, i) => <Line key={`g${i}`} points={line.points} stroke="#e8e8e8" strokeWidth={0.5} listening={false} />)}
        </Layer>

        <Layer>
          <Line id="spine" points={[spine.startX, spine.y, spine.endX, spine.y]} stroke={spineColor} strokeWidth={3.5} lineCap="round" />

          {pendingBone && previewX !== null && (
            <>
              <Line points={[previewX, spine.y - 80, previewX, spine.y + 80]} stroke="#2a6fdb" strokeWidth={2} dash={[6, 4]} listening={false} />
              <Circle x={previewX} y={spine.y} radius={6} fill="#2a6fdb" opacity={0.7} listening={false} />
              <Text x={previewX + 12} y={spine.y - 60} text={pendingBone === 'top' ? '上方主骨' : '下方主骨'} fill="#2a6fdb" fontSize={12} fontFamily="PingFang SC,Microsoft YaHei,sans-serif" listening={false} />
            </>
          )}

          <Group>
            <Shape id="head-bg" sceneFunc={(ctx, shape) => { const sx = spine.endX; const sy = spine.y; const hw = HW; const hh = HH; ctx.beginPath(); ctx.moveTo(sx, sy - hh * 0.48); ctx.bezierCurveTo(sx + hw * 0.15, sy - hh * 0.72, sx + hw * 0.45, sy - hh * 0.5, sx + hw * 0.72, sy - hh * 0.22); ctx.bezierCurveTo(sx + hw * 0.88, sy - hh * 0.08, sx + hw, sy + hh * 0.04, sx + hw * 1.02, sy); ctx.bezierCurveTo(sx + hw * 0.98, sy + hh * 0.02, sx + hw * 0.88, sy + hh * 0.08, sx + hw * 0.72, sy + hh * 0.22); ctx.bezierCurveTo(sx + hw * 0.45, sy + hh * 0.5, sx + hw * 0.15, sy + hh * 0.72, sx, sy + hh * 0.48); ctx.closePath(); ctx.fillShape(shape) }} fill={spineColor}
              onMouseDown={(e: Konva.KonvaEventObject<MouseEvent>) => {
                const stage = e.target.getStage()
                if (!stage) return
                const raw = stage.getPointerPosition()
                if (!raw) return
                e.cancelBubble = true
                e.evt.stopPropagation()
                isDraggingHeadRef.current = true
                dragHeadStartRef.current = { mouseX: raw.x - stage.x(), scale: headScale }
              }}
            />
            <Rect x={spine.endX - 12} y={spine.y - HH * 0.75} width={HW * 2.6} height={HH * 1.5} fill="rgba(0,0,0,0.01)" onMouseEnter={() => setHeadHovered(true)} onMouseLeave={() => setHeadHovered(false)} onMouseDown={(e: Konva.KonvaEventObject<MouseEvent>) => { e.cancelBubble = true; e.evt.stopPropagation() }} onClick={(e: Konva.KonvaEventObject<MouseEvent>) => { e.cancelBubble = true; e.evt.stopPropagation(); autoAddBone() }} />
            <Shape id="head-mouth" sceneFunc={(ctx, shape) => { const sx = spine.endX; const sy = spine.y; const hw = HW; const hh = HH; ctx.beginPath(); ctx.moveTo(sx + hw * 0.88, sy - hh * 0.06); ctx.bezierCurveTo(sx + hw * 0.96, sy - hh * 0.01, sx + hw * 1.02, sy + hh * 0.01, sx + hw * 0.88, sy + hh * 0.06); ctx.strokeShape(shape) }} stroke={spineColor} strokeWidth={2} />
            <Text id="head" x={spine.endX + 6} y={spine.y - HH * 0.35} width={HW * 0.52} height={HH * 0.6} text={chart.data.head.text} fill="#fff" fontSize={14} fontFamily="PingFang SC,Microsoft YaHei,sans-serif" align="center" verticalAlign="middle" />
          </Group>

          <Group onMouseDown={(e: Konva.KonvaEventObject<MouseEvent>) => { e.cancelBubble = true; e.evt.stopPropagation(); const stage = e.target.getStage(); if (stage) { const raw = stage.getPointerPosition(); if (raw) tailDragOffRef.current = raw.x - stage.x() - spine.startX } setIsDraggingTail(true) }}>
            <Shape id="tail-fin" sceneFunc={(ctx, shape) => { const tx = spine.startX; const ty = spine.y; const halfW = 28; const halfH = 18; ctx.beginPath(); ctx.moveTo(tx - 3, ty); ctx.quadraticCurveTo(tx - 18, ty - halfH * 0.5, tx - halfW, ty - halfH); ctx.quadraticCurveTo(tx - 20, ty, tx - halfW, ty + halfH); ctx.quadraticCurveTo(tx - 18, ty + halfH * 0.5, tx - 3, ty); ctx.closePath(); ctx.fillShape(shape) }} fill={spineColor} />
          </Group>

          {headHovered && (
            <Group x={spine.endX + HW * 0.82} y={spine.y - HH * 0.55} listening={false}>
              <Rect x={-18} y={-20} width={95} height={34} fill="rgba(255,255,255,0.01)" stroke="transparent" cornerRadius={6} />
              <Circle radius={14} fill="#2a6fdb" stroke="#fff" strokeWidth={2} />
              <Line points={[-7, 0, 7, 0]} stroke="#fff" strokeWidth={3} lineCap="round" />
              <Line points={[0, -7, 0, 7]} stroke="#fff" strokeWidth={3} lineCap="round" />
              <Text x={20} y={-8} text="添加鱼骨" fill="#2a6fdb" fontSize={12} fontFamily="PingFang SC,Microsoft YaHei,sans-serif" />
            </Group>
          )}

          {gapMidpoints.map((gap, idx) => {
            const boneAngleRad = (boneAngleDeg * Math.PI) / 180
            const angle = Math.PI - boneAngleRad
            const previewLen = 120
            const gapW = gap.rightX - gap.leftX
            return (
              <Group key={`gap-${idx}-${gap.frac.toFixed(3)}`}>
                <Rect x={gap.leftX} y={gap.y - 20} width={gapW} height={40} fill="rgba(0,0,0,0.01)" onMouseDown={(e: Konva.KonvaEventObject<MouseEvent>) => { e.cancelBubble = true; e.evt.stopPropagation() }} onClick={(e: Konva.KonvaEventObject<MouseEvent>) => { e.cancelBubble = true; e.evt.stopPropagation(); const stage = e.target.getStage(); if (!stage) return; const raw = stage.getPointerPosition(); if (!raw) return; const side: 'top' | 'bottom' = (raw.y - stage.y()) < gap.y ? 'top' : 'bottom'; addBone(side, gap.frac) }} />
                {hoveredGapIdx === idx && hoveredGapSide && (
                  <>
                    <Line points={hoveredGapSide === 'top' ? [gap.x, gap.y, gap.x + previewLen * Math.cos(-angle), gap.y + previewLen * Math.sin(-angle)] : [gap.x, gap.y, gap.x + previewLen * Math.cos(angle), gap.y + previewLen * Math.sin(angle)]} stroke="#2a6fdb" strokeWidth={2} dash={[6, 4]} listening={false} />
                    <Circle x={gap.x} y={gap.y} radius={5} fill="#2a6fdb" opacity={0.6} listening={false} />
                  </>
                )}
              </Group>
            )
          })}

          {chart.data.bones.map((bone: Bone) => {
            const bl = layout.get(bone.id)
            if (!bl) return null
            const pl = bl
            const isTop = bone.position === 'top'
            const lines = bone.label.split('\n')
            const measurer = new KonvaLib.Text({ text: lines.join('\n'), fontSize, fontFamily: 'PingFang SC,Microsoft YaHei,sans-serif' })
            let actualW = measurer.getTextWidth() + 10
            if (actualW < 60) actualW = 60
            let maxTextW = actualW
            const sameSideBones = chart.data.bones.filter((b) => b.position === bone.position).sort((a, b) => a.spineFraction - b.spineFraction)
            const bi = sameSideBones.findIndex((b) => b.id === bone.id)
            const nBones = sameSideBones.length
            let leftTip: number
            let rightTip: number
            if (bi > 0) {
              leftTip = layout.get(sameSideBones[bi - 1].id)?.x ?? pl.x - 200
            } else {
              if (nBones > 1) {
                const rightNeighbor = layout.get(sameSideBones[1].id)?.x ?? pl.x + 200
                leftTip = pl.x - Math.abs(pl.x - rightNeighbor)
              } else {
                leftTip = spine.startX
              }
            }
            if (bi < nBones - 1) {
              rightTip = layout.get(sameSideBones[bi + 1].id)?.x ?? pl.x + 200
            } else {
              if (nBones > 1) {
                const leftNeighbor = layout.get(sameSideBones[nBones - 2].id)?.x ?? pl.x - 200
                rightTip = pl.x + Math.abs(pl.x - leftNeighbor)
              } else {
                rightTip = spine.endX
              }
            }
            const gapLimit = Math.min(Math.abs(pl.x - leftTip), Math.abs(rightTip - pl.x)) * 2 - 10
            if (gapLimit > 0 && gapLimit < maxTextW) maxTextW = gapLimit
            const wrappedLines: string[] = []
            for (const line of lines) {
              if (measurer.setText(line).getTextWidth() <= maxTextW) {
                wrappedLines.push(line)
              } else {
                let rem = line
                while (rem.length > 0) {
                  let brk = 1
                  for (let i = 1; i <= rem.length; i++) {
                    if (measurer.setText(rem.slice(0, i)).getTextWidth() > maxTextW) break
                    brk = i
                  }
                  wrappedLines.push(rem.slice(0, brk))
                  rem = rem.slice(brk)
                }
              }
            }
            measurer.setText(bone.label)
            const textWidth = maxTextW
            const displayText = wrappedLines.join('\n')
            const textHeight = Math.max(22, wrappedLines.length * (fontSize + 4))
            const textX = pl.x - textWidth / 2
            const textY = isTop ? pl.y - textHeight - 6 : pl.y + 8
            return (
              <Group
                key={bone.id}
                onMouseDown={(e: Konva.KonvaEventObject<MouseEvent>) => {
                  if (e.evt.button !== 0) return
                  e.cancelBubble = true
                  e.evt.stopPropagation()
                  dragBoneIdRef.current = bone.id
                  dragBoneMovedRef.current = false
                  const stage = e.target.getStage()
                  if (stage) {
                    const raw = stage.getPointerPosition()
                    if (raw) {
                      dragBoneStartXRef.current = raw.x - stage.x()
                      dragBoneStartGXRef.current = 0
                    }
                  }
                }}
              >
                <Line id={bone.id} points={[pl.parentX, spine.y, pl.x, pl.y]} stroke={spineColor} strokeWidth={3} lineCap="round" hitStrokeWidth={14} listening={!selectedNodeId || selectedNodeId !== bone.id} />
                <Text id={bone.id} x={textX} y={textY} width={textWidth} height={textHeight} text={displayText} fill="#333" fontSize={fontSize} fontFamily="PingFang SC,Microsoft YaHei,sans-serif" align="center" verticalAlign={isTop ? 'bottom' : 'top'} hitStrokeWidth={10} />
                {selectedNodeId === bone.id && <Rect x={textX - 5} y={textY - 3} width={textWidth} height={textHeight + 6} stroke="#4a9eff" strokeWidth={1.5} dash={[4, 3]} cornerRadius={2} listening={false} />}
                {bone.children.map((sub: SubBone, subIdx: number) => {
                  const sl = layout.get(sub.id)
                  if (!sl) return null
                  const subN = bone.children.length
                  const subFSize = fontSize - 1
                  const sm = new KonvaLib.Text({ text: sub.text, fontSize: subFSize, fontFamily: 'PingFang SC,Microsoft YaHei,sans-serif' })
                  let subMaxW = sm.getTextWidth() + 10
                  if (subMaxW < 50) subMaxW = 50
                  let leftPX: number, rightPX: number
                  if (subIdx > 0) {
                    const lp = layout.get(bone.children[subIdx - 1].id)
                    leftPX = Math.min(lp?.parentX ?? sl.parentX - 60, lp?.x ?? sl.parentX - 60)
                  } else {
                    leftPX = bl.parentX
                  }
                  if (subIdx < subN - 1) {
                    const rp = layout.get(bone.children[subIdx + 1].id)
                    rightPX = Math.max(rp?.parentX ?? sl.parentX + 60, rp?.x ?? sl.parentX + 60)
                  } else {
                    rightPX = bl.x
                  }
                  const anchor = Math.min(sl.parentX, sl.x)
                  const leftGap = anchor - leftPX
                  const rightGap = rightPX - anchor
                  const subGap = Math.min(leftGap, rightGap) - 10
                  const boneGapCap = (gapLimit + 10) / 3
                  let finalGap = subGap > 0 ? subGap : 200
                  if (boneGapCap < finalGap) finalGap = boneGapCap
                  if (finalGap > 0 && finalGap < subMaxW) subMaxW = finalGap
                  if (subMaxW > 200) subMaxW = 200
                  const origW = sm.getTextWidth() + 10
                  const needWrap = origW > subMaxW
                  const subWrapped: string[] = []
                  if (needWrap) {
                    for (const l of sub.text.split('\n')) {
                      if (l.length === 0) continue
                      if (sm.setText(l).getTextWidth() <= subMaxW) {
                        subWrapped.push(l)
                      } else {
                        let rem = l
                        while (rem.length > 0) {
                          let brk = 1
                          for (let i = 1; i <= rem.length; i++) {
                            if (sm.setText(rem.slice(0, i)).getTextWidth() > subMaxW) break
                            brk = i
                          }
                          subWrapped.push(rem.slice(0, brk))
                          rem = rem.slice(brk)
                        }
                      }
                    }
                  } else {
                    for (const l of sub.text.split('\n')) {
                      if (l.length > 0) subWrapped.push(l)
                    }
                  }
                  sm.setText(sub.text)
                  if (subWrapped.length === 0) subWrapped.push(' ')
                  const subDisplay = subWrapped.join('\n')
                  return (
                    <Group key={sub.id}>
                      <Line id={sub.id} points={[sl.parentX, sl.parentY, sl.x, sl.y]} stroke={spineColor} strokeWidth={2.5} hitStrokeWidth={12} />
                      <Text id={sub.id} x={Math.min(sl.parentX, sl.x) - subMaxW - 4} y={sl.y - 15} width={subMaxW} text={subDisplay} fill="#333" fontSize={subFSize} fontFamily="PingFang SC,Microsoft YaHei,sans-serif" align="right" padding={0} hitStrokeWidth={10} />
                      {selectedNodeId === sub.id && <Rect x={Math.min(sl.parentX, sl.x) - subMaxW - 8} y={sl.y - 17} width={subMaxW} height={20} stroke="#4a9eff" strokeWidth={1.5} dash={[4, 3]} cornerRadius={2} listening={false} />}
                    </Group>
                  )
                })}
              </Group>
            )
          })}
        </Layer>
      </Stage>

      {editing && (
        <div style={{ position: 'fixed', left: editing.x + 4, top: editing.y - 12, zIndex: 1000 }}>
          <textarea
            id="fishbone-edit-input"
            autoFocus
            defaultValue={editing.originalText}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commitEdit()
              if (e.key === 'Escape') setEditing(null)
            }}
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-primary)',
              padding: '4px 8px',
              fontSize: '13px',
              color: 'var(--color-text)',
              borderRadius: '3px',
              fontFamily: 'var(--font-family)',
              outline: 'none',
              minWidth: '120px',
              resize: 'none',
              overflow: 'hidden',
            }}
            rows={Math.max(1, editing.originalText.split('\n').length)}
          />
        </div>
      )}
    </>
  )
}

function findSub(subs: SubBone[], id: string): SubBone | null {
  for (const s of subs) { if (s.id === id) return s; if (s.children) { const found = findSub(s.children, id); if (found) return found } }
  return null
}
