import { useRef, useState, useEffect, useCallback } from 'react'
import type Konva from 'konva'
import { useEditorStore } from '../store/editorStore'
import { exportToFile } from '../lib/storage'
import Canvas from './Canvas'
import Toolbar from './Toolbar'
import ExportModal from './ExportModal'

export default function Editor() {
  const stageRef = useRef<Konva.Stage>(null)
  const [showExport, setShowExport] = useState(false)

  const chart = useEditorStore((s) => s.chart)
  const zoom = useEditorStore((s) => s.zoom)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const deleteNode = useEditorStore((s) => s.deleteNode)
  const setZoom = useEditorStore((s) => s.setZoom)

  const title = chart?.title || chart?.data.head.text || '鱼骨图'

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey

      if (mod && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
        return
      }

      if (mod && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        redo()
        return
      }

      if (mod && e.key === 's') {
        e.preventDefault()
        if (chart) exportToFile(chart)
        return
      }

      if (e.key === 'Delete') {
        if (document.activeElement?.tagName === 'TEXTAREA') return
        if (selectedNodeId && selectedNodeId !== 'head') {
          deleteNode(selectedNodeId)
        }
        return
      }
    },
    [chart, selectedNodeId, undo, redo, deleteNode],
  )

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? -0.05 : 0.05
        setZoom(zoom + delta)
      }
    },
    [zoom, setZoom],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('wheel', handleWheel)
    }
  }, [handleKeyDown, handleWheel])

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        background: 'var(--color-bg)',
      }}
    >
      <div
        style={{
          height: 'var(--topbar-height)',
          background: 'var(--color-surface)',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 var(--gap-md)',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontSize: 'var(--font-size-lg)',
            fontWeight: 600,
            color: 'var(--color-text)',
            fontFamily: 'var(--font-family)',
          }}
        >
          {title}
        </span>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Toolbar onExportClick={() => setShowExport(true)} />

        <div style={{ flex: 1, overflow: 'hidden' }}>
          <Canvas stageRef={stageRef} />
        </div>
      </div>

      <div
        style={{
          height: 'var(--bottombar-height)',
          background: 'var(--color-surface)',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 var(--gap-md)',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontSize: 'var(--font-size-xs)',
            color: 'var(--color-text-muted)',
            fontFamily: 'var(--font-family)',
          }}
        >
          缩放: {Math.round(zoom * 100)}%
        </span>
        <span
          style={{
            fontSize: 'var(--font-size-xs)',
            color: 'var(--color-text-muted)',
            fontFamily: 'var(--font-family)',
          }}
        >
          Ctrl+Z 撤销 &nbsp; Ctrl+Y 重做 &nbsp; Ctrl+S 保存 &nbsp; Ctrl+滚轮 缩放 &nbsp; Delete 删除
        </span>
      </div>

      {showExport && (
        <ExportModal
          stageRef={stageRef}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  )
}


