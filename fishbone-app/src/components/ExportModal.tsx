import { useState } from 'react'
import type Konva from 'konva'
import { useEditorStore } from '../store/editorStore'
import { exportPNG, exportSVG } from '../lib/exporter'

interface ExportModalProps {
  stageRef: React.RefObject<Konva.Stage | null>
  onClose: () => void
}

type Format = 'png' | 'svg' | 'json'

export default function ExportModal({ stageRef, onClose }: ExportModalProps) {
  const chart = useEditorStore((s) => s.chart)
  const [format, setFormat] = useState<Format>('png')
  const [pngScale, setPngScale] = useState<1 | 2 | 3>(2)
  const [jsonCompressed, setJsonCompressed] = useState(false)

  const title = chart?.title || chart?.data.head.text || '鱼骨图'

  const handleExport = () => {
    if (!chart) return

    switch (format) {
      case 'png': {
        const stage = stageRef.current
        if (!stage) return
        exportPNG(stage, pngScale, title)
        break
      }
      case 'svg': {
        const cw = stageRef.current?.width() ?? 1600
        const ch = stageRef.current?.height() ?? 1000
        exportSVG(chart.data, cw, ch, title)
        break
      }
      case 'json': {
        const json = jsonCompressed
          ? JSON.stringify(chart)
          : JSON.stringify(chart, null, 2)
        const blob = new Blob([json], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${title}.fishbone.json`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        break
      }
    }

    onClose()
  }

  const tabStyle = (f: Format): React.CSSProperties => ({
    flex: 1,
    padding: '8px 0',
    border: 'none',
    background: format === f ? 'var(--color-primary)' : 'transparent',
    color: format === f ? '#fff' : 'var(--color-text)',
    cursor: 'pointer',
    fontSize: 'var(--font-size-sm)',
    fontFamily: 'var(--font-family)',
    borderRadius: 'var(--radius-sm)',
    transition: 'background 0.15s',
  })

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          width: 440,
          background: 'var(--color-surface)',
          borderRadius: 'var(--radius-md)',
          padding: 'var(--gap-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--gap-md)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        }}
      >
        <div
          style={{
            fontWeight: 600,
            fontSize: 'var(--font-size-base)',
            color: 'var(--color-text)',
            marginBottom: 4,
          }}
        >
          导出鱼骨图
        </div>

        <div style={{ display: 'flex', gap: 4, background: 'var(--color-bg)', borderRadius: 'var(--radius-sm)', padding: 2 }}>
          {(['png', 'svg', 'json'] as Format[]).map((f) => (
            <button key={f} style={tabStyle(f)} onClick={() => setFormat(f)}>
              {f.toUpperCase()}
            </button>
          ))}
        </div>

        {format === 'png' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-sm)' }}>
            <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
              分辨率
            </span>
            <div style={{ display: 'flex', gap: 'var(--gap-xs)' }}>
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setPngScale(s)}
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    border: `1px solid ${pngScale === s ? 'var(--color-primary)' : 'var(--color-border)'}`,
                    borderRadius: 'var(--radius-sm)',
                    background: pngScale === s ? 'rgba(74,158,255,0.1)' : 'transparent',
                    color: pngScale === s ? 'var(--color-primary)' : 'var(--color-text)',
                    cursor: 'pointer',
                    fontSize: 'var(--font-size-sm)',
                    fontFamily: 'var(--font-family)',
                  }}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
        )}

        {format === 'svg' && (
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', margin: 0 }}>
            矢量格式，文字保持可编辑，可用浏览器或专业软件打开。
          </p>
        )}

        {format === 'json' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--gap-sm)' }}>
            <input
              type="checkbox"
              id="json-compressed"
              checked={jsonCompressed}
              onChange={(e) => setJsonCompressed(e.target.checked)}
              style={{ cursor: 'pointer' }}
            />
            <label
              htmlFor="json-compressed"
              style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text)', cursor: 'pointer' }}
            >
              压缩输出（移除空格和换行）
            </label>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--gap-sm)', marginTop: 4 }}>
          <button className="btn-modal-cancel" onClick={onClose}>
            取消
          </button>
          <button className="btn-modal-primary" onClick={handleExport}>
            导出
          </button>
        </div>
      </div>
    </div>
  )
}
