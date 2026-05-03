import type { FishboneData, Bone, SubBone, LayoutResult } from '../types'

const BASE_BONE_LENGTH = 150
const SUB_CHILD_SPACING = 32
const SUB_LINE_LENGTH = 30

function getAngle(position: 'top' | 'bottom', boneAngleRad: number): number {
  const a = Math.PI - boneAngleRad
  return position === 'top' ? -a : a
}

function getPerpAngle(boneAngle: number): number {
  const a = boneAngle + Math.PI / 2
  return Math.cos(a) < 0 ? a : boneAngle - Math.PI / 2
}

function computeSubBones(
  bone: Bone,
  spineX: number,
  spineY: number,
  boneAngle: number,
  boneLength: number,
  result: LayoutResult,
): void {
  const dirX = Math.cos(boneAngle)
  const dirY = Math.sin(boneAngle)
  const perpAngle = getPerpAngle(boneAngle)
  const perpX = Math.cos(perpAngle)
  const n = bone.children.length

  for (let i = 0; i < n; i++) {
    const sub = bone.children[i]
    if (!sub || typeof sub.id !== 'string') continue
    const dist = ((i + 1) / (n + 1)) * boneLength
    const attachX = spineX + dist * dirX
    const attachY = spineY + dist * dirY
    const endX = attachX + SUB_LINE_LENGTH * perpX

    result.set(sub.id, {
      x: endX,
      y: attachY,
      angle: perpAngle,
      parentX: attachX,
      parentY: attachY,
    })

    if (sub.children && sub.children.length > 0) {
      computeSubSubBones(sub, attachX, attachY, perpAngle, result)
    }
  }
}

function computeSubSubBones(
  parent: SubBone,
  parentX: number,
  parentY: number,
  parentPerpAngle: number,
  result: LayoutResult,
): void {
  const perpX = Math.cos(parentPerpAngle)
  const startDist = 25
  const dirX = Math.cos(parentPerpAngle - Math.PI / 2)

  for (let i = 0; i < parent.children!.length; i++) {
    const child = parent.children![i]
    if (!child || typeof child.id !== 'string') continue
    const dist = startDist + i * SUB_CHILD_SPACING
    const attachX = parentX + dist * perpX
    const attachY = parentY + dist * Math.sin(parentPerpAngle)
    const endX = attachX + SUB_LINE_LENGTH * dirX

    result.set(child.id, {
      x: endX,
      y: attachY,
      angle: parentPerpAngle - Math.PI / 2,
      parentX: attachX,
      parentY: attachY,
    })

    if (child.children && child.children.length > 0) {
      computeSubSubBones(child, attachX, attachY, parentPerpAngle - Math.PI / 2, result)
    }
  }
}

function safeSpineFraction(value: unknown): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    return 0.5
  }
  return Math.max(0.05, Math.min(0.95, value))
}

export function computeLayout(
  data: FishboneData,
  canvasWidth: number,
  canvasHeight: number,
  tailOffset = 0,
  boneLengthScale = 1,
  boneAngleDeg = 45,
): LayoutResult {
  const result: LayoutResult = new Map()
  const boneAngleRad = (boneAngleDeg * Math.PI) / 180

  const SPINE_START_X = Math.max(canvasWidth * 0.05, Math.min(canvasWidth * 0.25, canvasWidth * 0.125 + tailOffset))
  const SPINE_END_X = canvasWidth * 0.875
  const SPINE_Y = canvasHeight / 2

  result.set('head', {
    x: SPINE_END_X,
    y: SPINE_Y,
    angle: 0,
    parentX: SPINE_END_X,
    parentY: SPINE_Y,
  })

  const bones = data?.bones
  if (!Array.isArray(bones) || bones.length === 0) return result

  const validated = bones.map((b, i) => ({
    id: typeof b?.id === 'string' ? b.id : `bone-${i}`,
    label: typeof b?.label === 'string' ? b.label : '主骨',
    position: b?.position === 'top' ? 'top' as const : 'bottom' as const,
    spineFraction: safeSpineFraction(b?.spineFraction),
    children: Array.isArray(b?.children) ? b.children : [],
  }))

  const sorted = [...validated].sort((a, b) => a.spineFraction - b.spineFraction)

  for (let i = 0; i < sorted.length; i++) {
    const bone = sorted[i]
    const frac = bone.spineFraction
    const spineX = SPINE_START_X + frac * (SPINE_END_X - SPINE_START_X)
    const boneAngle = getAngle(bone.position, boneAngleRad)
    const n = bone.children.length
    const boneLength = Math.max(
      BASE_BONE_LENGTH,
      (n + 1) * 35,
    )
    const scaledLen = boneLength * boneLengthScale
    const endX = spineX + scaledLen * Math.cos(boneAngle)
    const endY = SPINE_Y + scaledLen * Math.sin(boneAngle)

    result.set(bone.id, {
      x: endX,
      y: endY,
      angle: boneAngle,
      parentX: spineX,
      parentY: SPINE_Y,
    })

    computeSubBones(bone, spineX, SPINE_Y, boneAngle, scaledLen, result)
  }

  return result
}

export function getSpineBounds(canvasWidth: number, canvasHeight: number, tailOffset = 0) {
  const startX = Math.max(canvasWidth * 0.05, Math.min(canvasWidth * 0.25, canvasWidth * 0.125 + tailOffset))
  return {
    startX,
    endX: canvasWidth * 0.875,
    y: canvasHeight / 2,
  }
}
