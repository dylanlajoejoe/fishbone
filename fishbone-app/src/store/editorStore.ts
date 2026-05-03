import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { FishboneChart, Bone, SubBone } from '../types'
import { saveDraft } from '../lib/storage'

const MAX_HISTORY = 50

function cloneChart(chart: FishboneChart): FishboneChart {
  return structuredClone(chart)
}

function redistributeBones(bones: Bone[]): void {
  const n = bones.length
  if (n === 0) return
  bones.sort((a, b) => a.spineFraction - b.spineFraction)
  for (let i = 0; i < n; i++) {
    bones[i].spineFraction = (i + 1) / (n + 1)
  }
}

function findSubBoneById(subs: SubBone[], id: string): SubBone | null {
  for (const sub of subs) {
    if (sub.id === id) return sub
    if (sub.children) {
      const found = findSubBoneById(sub.children, id)
      if (found) return found
    }
  }
  return null
}

function findBoneById(bones: Bone[], id: string): Bone | null {
  for (const bone of bones) {
    if (bone.id === id) return bone
    if (findSubBoneById(bone.children, id)) return bone
  }
  return null
}

function removeSubBoneById(subs: SubBone[], id: string): boolean {
  const idx = subs.findIndex((s) => s.id === id)
  if (idx !== -1) {
    subs.splice(idx, 1)
    return true
  }
  for (const sub of subs) {
    if (sub.children && removeSubBoneById(sub.children, id)) return true
  }
  return false
}

function removeNode(bones: Bone[], id: string): boolean {
  const idx = bones.findIndex((b) => b.id === id)
  if (idx !== -1) {
    bones.splice(idx, 1)
    return true
  }
  for (const bone of bones) {
    if (removeSubBoneById(bone.children, id)) return true
  }
  return false
}

interface EditorActions {
  initChart: () => void
  setHeadText: (text: string) => void
  addBone: (position: 'top' | 'bottom', spineFraction?: number) => void
  deleteBone: (id: string) => void
  updateBone: (id: string, label: string) => void
  updateBoneSpineFraction: (id: string, fraction: number, position?: 'top' | 'bottom') => void
  addSubBone: (parentId: string) => void
  updateSubBone: (id: string, text: string) => void
  deleteNode: (id: string) => void
  autoAddBone: () => void
  undo: () => void
  redo: () => void
  setZoom: (z: number) => void
  selectNode: (id: string | null) => void
  loadChart: (chart: FishboneChart) => void
  setPendingBone: (p: 'top' | 'bottom' | null) => void
  setHeadScale: (s: number) => void
  setBoneLengthScale: (s: number) => void
  setFontSize: (s: number) => void
  setSpineColor: (c: string) => void
  setBoneAngleDeg: (d: number) => void
}

interface EditorState {
  chart: FishboneChart | null
  selectedNodeId: string | null
  history: FishboneChart[]
  historyIndex: number
  zoom: number
  pendingBone: 'top' | 'bottom' | null
  lastAutoPosition: 'top' | 'bottom'
  headScale: number
  boneLengthScale: number
  fontSize: number
  spineColor: string
  boneAngleDeg: number
}

export const useEditorStore = create<EditorState & EditorActions>((set, get) => ({
  chart: null,
  selectedNodeId: null,
  history: [],
  historyIndex: -1,
  zoom: 1,
  pendingBone: null,
  lastAutoPosition: 'bottom',
  headScale: 1,
  boneLengthScale: 1,
  fontSize: 14,
  spineColor: '#2a6fdb',
  boneAngleDeg: 45,

  initChart: () => {
    const chart: FishboneChart = {
      id: nanoid(),
      title: '',
      data: {
        head: { text: '问题' },
        bones: [],
      },
    }
    set({
      chart,
      history: [cloneChart(chart)],
      historyIndex: 0,
      selectedNodeId: null,
  lastAutoPosition: 'bottom',
  headScale: 1,
    })
    saveDraft(chart)
  },

  setHeadText: (text: string) => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    next.data.head.text = text
    pushHistory(state, next, set)
  },

  addBone: (position: 'top' | 'bottom', spineFraction?: number) => {
    const state = get()
    if (!state.chart) return
    if (state.chart.data.bones.length >= 12) return
    const next = cloneChart(state.chart)
    const existingFractions = next.data.bones.map((b) => b.spineFraction)
    const frac =
      spineFraction ??
      (existingFractions.length > 0
        ? Math.min(1, Math.max(...existingFractions) + 0.08)
        : 0.2)
    const newBone: Bone = {
      id: nanoid(),
      label: '主骨',
      position,
      spineFraction: Math.max(0.05, Math.min(0.95, frac)),
      children: [],
    }
    next.data.bones.push(newBone)
    next.data.bones.sort((a, b) => a.spineFraction - b.spineFraction)
    redistributeBones(next.data.bones)
    pushHistory(state, next, set)
    set({ pendingBone: null })
  },

  deleteBone: (id: string) => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    const idx = next.data.bones.findIndex((b) => b.id === id)
    if (idx !== -1) {
      next.data.bones.splice(idx, 1)
      redistributeBones(next.data.bones)
      pushHistory(state, next, set)
    }
  },

  updateBone: (id: string, label: string) => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    const bone = next.data.bones.find((b) => b.id === id)
    if (bone) {
      bone.label = label
      pushHistory(state, next, set)
    }
  },

  updateBoneSpineFraction: (id: string, fraction: number, position?: 'top' | 'bottom') => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    const bone = next.data.bones.find((b) => b.id === id)
    if (bone) {
      bone.spineFraction = Math.max(0.05, Math.min(0.95, fraction))
      if (position) bone.position = position
      next.data.bones.sort((a, b) => a.spineFraction - b.spineFraction)
      redistributeBones(next.data.bones)
      pushHistory(state, next, set)
    }
  },

  addSubBone: (parentId: string) => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    const bone = next.data.bones.find((b) => b.id === parentId)
    if (bone) {
      const newSub: SubBone = {
        id: nanoid(),
        text: '子骨',
      }
      bone.children.push(newSub)
      pushHistory(state, next, set)
    }
  },

  updateSubBone: (id: string, text: string) => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    const bone = findBoneById(next.data.bones, id)
    if (!bone) return
    const sub = findSubBoneById(bone.children, id)
    if (sub) {
      sub.text = text
      pushHistory(state, next, set)
    }
  },

  deleteNode: (id: string) => {
    const state = get()
    if (!state.chart) return
    const next = cloneChart(state.chart)
    const wasBone = next.data.bones.some((b) => b.id === id)
    if (removeNode(next.data.bones, id)) {
      if (wasBone) redistributeBones(next.data.bones)
      pushHistory(state, next, set)
    }
  },

  autoAddBone: () => {
    const state = get()
    if (!state.chart) return
    if (state.chart.data.bones.length >= 12) return

    const next = cloneChart(state.chart)
    const newBone: Bone = {
      id: nanoid(),
      label: '主骨',
      position: 'bottom',
      spineFraction: 0.05,
      children: [],
    }
    next.data.bones.push(newBone)
    redistributeBones(next.data.bones)

    const sorted = [...next.data.bones].sort((a, b) => a.spineFraction - b.spineFraction)
    const newIdx = sorted.findIndex((b) => b.id === newBone.id)
    if (newIdx > 0 && newIdx < sorted.length - 1) {
      newBone.position = sorted[newIdx - 1].position === 'top' ? 'bottom' : 'top'
    } else if (newIdx === 0 && sorted.length > 1) {
      newBone.position = sorted[1].position === 'top' ? 'bottom' : 'top'
    } else {
      newBone.position = state.lastAutoPosition === 'top' ? 'bottom' : 'top'
    }
    set({ lastAutoPosition: newBone.position })

    pushHistory(state, next, set)
  },

  undo: () => {
    const state = get()
    if (state.historyIndex <= 0) return
    const newIndex = state.historyIndex - 1
    const restored = cloneChart(state.history[newIndex])
    set({
      chart: restored,
      historyIndex: newIndex,
      selectedNodeId: null,
    })
    saveDraft(restored)
  },

  redo: () => {
    const state = get()
    if (state.historyIndex >= state.history.length - 1) return
    const newIndex = state.historyIndex + 1
    const restored = cloneChart(state.history[newIndex])
    set({
      chart: restored,
      historyIndex: newIndex,
      selectedNodeId: null,
    })
    saveDraft(restored)
  },

  setZoom: (z: number) => set({ zoom: Math.max(0.1, Math.min(4, z)) }),

  selectNode: (id: string | null) => set({ selectedNodeId: id }),

  setPendingBone: (p: 'top' | 'bottom' | null) => set({ pendingBone: p }),

  setHeadScale: (s: number) => set({ headScale: Math.max(0.5, Math.min(3, s)) }),

  setBoneLengthScale: (s: number) => set({ boneLengthScale: Math.max(0.5, Math.min(3, s)) }),

  setFontSize: (s: number) => set({ fontSize: Math.max(10, Math.min(24, s)) }),

  setSpineColor: (c: string) => set({ spineColor: c }),

  setBoneAngleDeg: (d: number) => set({ boneAngleDeg: Math.max(45, Math.min(60, d)) }),

  loadChart: (chart: FishboneChart) => {
    set({
      chart,
      history: [cloneChart(chart)],
      historyIndex: 0,
      selectedNodeId: null,
    })
    saveDraft(chart)
  },
}))

function pushHistory(
  state: EditorState,
  next: FishboneChart,
  set: (partial: Partial<EditorState>) => void,
) {
  const newHistory = state.history.slice(0, state.historyIndex + 1)
  newHistory.push(next)
  if (newHistory.length > MAX_HISTORY) {
    newHistory.shift()
  }
  set({
    chart: next,
    history: newHistory,
    historyIndex: newHistory.length - 1,
  })
  saveDraft(next)
}
