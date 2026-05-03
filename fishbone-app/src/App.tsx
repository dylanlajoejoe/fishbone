import { useEffect } from 'react'
import './App.css'
import Editor from './components/Editor'
import { useEditorStore } from './store/editorStore'
import { getLatestDraft } from './lib/storage'

function validateChart(chart: unknown): boolean {
  if (!chart || typeof chart !== 'object') return false
  const c = chart as Record<string, unknown>
  if (typeof c.id !== 'string' || !c.data || typeof c.data !== 'object') return false
  const data = c.data as Record<string, unknown>
  if (!data.head || typeof data.head !== 'object' || typeof (data.head as Record<string, unknown>).text !== 'string') return false
  if (!Array.isArray(data.bones)) return false
  return true
}

function App() {
  const chart = useEditorStore((s) => s.chart)
  const initChart = useEditorStore((s) => s.initChart)
  const loadChart = useEditorStore((s) => s.loadChart)

  useEffect(() => {
    if (chart) return
    const draft = getLatestDraft()
    if (draft && validateChart(draft)) {
      loadChart(draft)
    } else {
      initChart()
    }
  }, [chart, initChart, loadChart])

  return <Editor />
}

export default App
