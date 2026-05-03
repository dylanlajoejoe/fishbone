export interface FishboneChart {
  id: string
  title: string
  data: FishboneData
}

export interface FishboneData {
  head: { text: string }
  bones: Bone[]
}

export interface Bone {
  id: string
  label: string
  position: 'top' | 'bottom'
  spineFraction: number
  children: SubBone[]
}

export interface SubBone {
  id: string
  text: string
  children?: SubBone[]
}

export interface NodeLayout {
  x: number
  y: number
  angle: number
  parentX: number
  parentY: number
}

export type LayoutResult = Map<string, NodeLayout>

export interface EditorStore {
  chart: FishboneChart | null
  selectedNodeId: string | null
  history: FishboneChart[]
  historyIndex: number
  zoom: number
  pendingBone: 'top' | 'bottom' | null

  initChart: () => void
  setHeadText: (text: string) => void
  addBone: (position: 'top' | 'bottom', spineFraction?: number) => void
  deleteBone: (id: string) => void
  updateBone: (id: string, label: string) => void
  addSubBone: (parentId: string) => void
  updateSubBone: (id: string, text: string) => void
  deleteNode: (id: string) => void
  undo: () => void
  redo: () => void
  setZoom: (z: number) => void
  selectNode: (id: string | null) => void
  loadChart: (chart: FishboneChart) => void
  setPendingBone: (p: 'top' | 'bottom' | null) => void
}

declare global {
  interface Window {
    __store: unknown
  }
}
