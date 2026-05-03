import type { FishboneChart } from '../types'

const DRAFT_INDEX_KEY = 'fishbone_drafts_index'
const DRAFT_PREFIX = 'fishbone_draft_'
const MAX_DRAFTS = 20

interface DraftMeta {
  id: string
  title: string
  updatedAt: number
}

function readIndex(): DraftMeta[] {
  try {
    const raw = localStorage.getItem(DRAFT_INDEX_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeIndex(list: DraftMeta[]): void {
  localStorage.setItem(DRAFT_INDEX_KEY, JSON.stringify(list))
}

export function saveDraft(chart: FishboneChart): void {
  const key = DRAFT_PREFIX + chart.id
  localStorage.setItem(key, JSON.stringify(chart))

  const meta: DraftMeta = {
    id: chart.id,
    title: chart.title || chart.data.head.text || '未命名',
    updatedAt: Date.now(),
  }

  const index = readIndex().filter((d) => d.id !== chart.id)
  index.unshift(meta)
  writeIndex(index)
  cleanupOldDrafts()
}

export function loadDraft(id: string): FishboneChart | null {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + id)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function listDrafts(): DraftMeta[] {
  return readIndex()
}

export function deleteDraft(id: string): void {
  localStorage.removeItem(DRAFT_PREFIX + id)
  const index = readIndex().filter((d) => d.id !== id)
  writeIndex(index)
}

export function cleanupOldDrafts(): void {
  const index = readIndex()
  if (index.length <= MAX_DRAFTS) return
  const toDelete = index.slice(MAX_DRAFTS)
  for (const draft of toDelete) {
    localStorage.removeItem(DRAFT_PREFIX + draft.id)
  }
  writeIndex(index.slice(0, MAX_DRAFTS))
}

export function getLatestDraft(): FishboneChart | null {
  const index = readIndex()
  if (index.length === 0) return null
  return loadDraft(index[0].id)
}

export function importFromFile(file: File): Promise<FishboneChart> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const chart = JSON.parse(reader.result as string) as FishboneChart
        if (!chart.id || !chart.data) {
          reject(new Error('无效的鱼骨图文件'))
          return
        }
        resolve(chart)
      } catch {
        reject(new Error('文件格式错误，无法解析 JSON'))
      }
    }
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsText(file)
  })
}

export function clearAllDrafts(): void {
  const index = readIndex()
  for (const draft of index) {
    localStorage.removeItem(DRAFT_PREFIX + draft.id)
  }
  localStorage.removeItem(DRAFT_INDEX_KEY)
}

export function exportToFile(chart: FishboneChart): void {
  const json = JSON.stringify(chart, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${chart.title || '鱼骨图'}.fishbone.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
