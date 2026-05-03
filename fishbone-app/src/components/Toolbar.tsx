import { useRef } from 'react'
import { useEditorStore } from '../store/editorStore'
import { importFromFile, exportToFile, clearAllDrafts } from '../lib/storage'

interface ToolbarProps {
  onExportClick: () => void
}

export default function Toolbar({ onExportClick }: ToolbarProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  const chart = useEditorStore((s) => s.chart)
  const historyIndex = useEditorStore((s) => s.historyIndex)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const selectNode = useEditorStore((s) => s.selectNode)
  const setPendingBone = useEditorStore((s) => s.setPendingBone)
  const addSubBone = useEditorStore((s) => s.addSubBone)
  const deleteNode = useEditorStore((s) => s.deleteNode)
  const undo = useEditorStore((s) => s.undo)
  const initChart = useEditorStore((s) => s.initChart)
  const loadChart = useEditorStore((s) => s.loadChart)
  const headScale = useEditorStore((s) => s.headScale)
  const setHeadScale = useEditorStore((s) => s.setHeadScale)
  const boneLengthScale = useEditorStore((s) => s.boneLengthScale)
  const setBoneLengthScale = useEditorStore((s) => s.setBoneLengthScale)
  const fontSize = useEditorStore((s) => s.fontSize)
  const setFontSize = useEditorStore((s) => s.setFontSize)
  const spineColor = useEditorStore((s) => s.spineColor)
  const setSpineColor = useEditorStore((s) => s.setSpineColor)
  const boneAngleDeg = useEditorStore((s) => s.boneAngleDeg)
  const setBoneAngleDeg = useEditorStore((s) => s.setBoneAngleDeg)

  const boneCount = chart?.data.bones.length ?? 0
  const canUndo = historyIndex > 0
  const canAddBone = boneCount < 12

  const selectedBone = selectedNodeId
    ? chart?.data.bones.find((b) => b.id === selectedNodeId)
    : null
  const canAddSubBone = selectedBone !== null && selectedBone !== undefined && selectedBone.children.length < 20

  const handleOpenFile = () => {
    fileRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const loaded = await importFromFile(file)
      loadChart(loaded)
      selectNode(null)
    } catch (err) {
      alert(err instanceof Error ? err.message : '文件加载失败')
    }
    e.target.value = ''
  }

  const handleSave = () => {
    if (chart) exportToFile(chart)
  }

  const handleReset = () => {
    if (!window.confirm('确定要清空所有鱼骨吗？此操作不可撤销。')) return
    clearAllDrafts()
    initChart()
  }

  const sepStyle: React.CSSProperties = {
    width: 36,
    height: 1,
    background: 'var(--color-border)',
    margin: '4px 6px',
  }

  return (
    <div
      style={{
        width: 'var(--toolbar-width)',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 12,
        gap: 'var(--gap-xs)',
        background: 'var(--color-surface)',
        borderRight: '1px solid var(--color-border)',
      }}
    >
      <button
        className="btn-toolbar"
        disabled={!canAddBone}
        title="添加上方主骨（点击脊柱放置）"
        onClick={() => setPendingBone('top')}
      >
        <span className="icon">↑</span>
        <span className="label">主骨</span>
      </button>

      <button
        className="btn-toolbar"
        disabled={!canAddBone}
        title="添加下方主骨（点击脊柱放置）"
        onClick={() => setPendingBone('bottom')}
      >
        <span className="icon">↓</span>
        <span className="label">主骨</span>
      </button>

      <div style={sepStyle} />

      <button
        className="btn-toolbar"
        disabled={!canAddSubBone}
        title="添加子骨"
        onClick={() => selectedBone && addSubBone(selectedBone.id)}
      >
        <span className="icon">+</span>
        <span className="label">子骨</span>
      </button>

      <button
        className="btn-toolbar"
        disabled={!selectedNodeId || selectedNodeId === 'head'}
        title="删除选中节点 Delete"
        onClick={() => selectedNodeId && deleteNode(selectedNodeId)}
      >
        <span className="icon" style={{ color: selectedNodeId && selectedNodeId !== 'head' ? 'var(--color-danger)' : undefined }}>✕</span>
        <span className="label">删除</span>
      </button>

      <div style={sepStyle} />

      <button
        className="btn-toolbar"
        disabled={!canUndo}
        title="撤销 Ctrl+Z"
        onClick={undo}
      >
        <span className="icon">↩</span>
        <span className="label">撤销</span>
      </button>

      <button
        className="btn-toolbar"
        title="重置"
        onClick={handleReset}
      >
        <span className="icon">↻</span>
        <span className="label">重置</span>
      </button>

      <div style={sepStyle} />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <span style={{ fontSize: 9, color: 'var(--color-text-muted)', fontFamily: 'var(--font-family)' }}>鱼头</span>
        <input
          type="range"
          min="50"
          max="300"
          step="10"
          value={Math.round(headScale * 100)}
          onChange={(e) => setHeadScale(Number(e.target.value) / 100)}
          style={{ writingMode: 'vertical-lr', direction: 'rtl', height: 60, width: 20, cursor: 'pointer', accentColor: 'var(--color-primary)' }}
        />
        <span style={{ fontSize: 9, color: 'var(--color-text)', fontFamily: 'var(--font-family)' }}>{Math.round(headScale * 100)}%</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <span style={{ fontSize: 9, color: 'var(--color-text-muted)', fontFamily: 'var(--font-family)' }}>骨长</span>
        <input
          type="range"
          min="50"
          max="300"
          step="10"
          value={Math.round(boneLengthScale * 100)}
          onChange={(e) => setBoneLengthScale(Number(e.target.value) / 100)}
          style={{ writingMode: 'vertical-lr', direction: 'rtl', height: 60, width: 20, cursor: 'pointer', accentColor: 'var(--color-primary)' }}
        />
        <span style={{ fontSize: 9, color: 'var(--color-text)', fontFamily: 'var(--font-family)' }}>{Math.round(boneLengthScale * 100)}%</span>
      </div>

      <div style={sepStyle} />

      <button
        className="btn-toolbar"
        title="导出图片"
        onClick={onExportClick}
      >
        <span className="icon">⤓</span>
        <span className="label">导出</span>
      </button>

      <button
        className="btn-toolbar"
        title="保存到本地"
        onClick={handleSave}
      >
        <span className="icon">💾</span>
        <span className="label">保存</span>
      </button>

      <button
        className="btn-toolbar"
        title="打开文件"
        onClick={handleOpenFile}
      >
        <span className="icon">📂</span>
        <span className="label">打开</span>
      </button>

      <div style={sepStyle} />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
        <span style={{ fontSize: 9, color: 'var(--color-text-muted)', fontFamily: 'var(--font-family)' }}>字号</span>
        <button className="btn-toolbar" style={{ width: 32, height: 24, fontSize: 14 }} onClick={() => setFontSize(fontSize + 1)} title="放大">A+</button>
        <span style={{ fontSize: 10, color: 'var(--color-text)', fontFamily: 'var(--font-family)' }}>{fontSize}</span>
        <button className="btn-toolbar" style={{ width: 32, height: 24, fontSize: 12 }} onClick={() => setFontSize(fontSize - 1)} title="缩小">A-</button>
      </div>

      <div style={sepStyle} />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
        <span style={{ fontSize: 9, color: 'var(--color-text-muted)', fontFamily: 'var(--font-family)' }}>颜色</span>
        {['#2a6fdb', '#e04a4a', '#4caf50', '#ff9800', '#9c27b0', '#333333'].map(c => (
          <div key={c} onClick={() => setSpineColor(c)} style={{ width: 20, height: 20, borderRadius: 10, background: c, cursor: 'pointer', border: spineColor === c ? '2px solid #fff' : '2px solid transparent', boxSizing: 'border-box' }} />
        ))}
      </div>

      <div style={sepStyle} />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <span style={{ fontSize: 9, color: 'var(--color-text-muted)', fontFamily: 'var(--font-family)' }}>角度</span>
        <input type="range" min="45" max="60" step="1" value={boneAngleDeg} onChange={(e) => setBoneAngleDeg(Number(e.target.value))} style={{ writingMode: 'vertical-lr', direction: 'rtl', height: 50, width: 20, cursor: 'pointer', accentColor: 'var(--color-primary)' }} />
        <span style={{ fontSize: 9, color: 'var(--color-text)', fontFamily: 'var(--font-family)' }}>{boneAngleDeg}°</span>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept=".fishbone.json,.json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </div>
  )
}
