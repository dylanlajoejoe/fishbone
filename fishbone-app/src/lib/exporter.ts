import Konva from 'konva'
import type { FishboneChart, FishboneData } from '../types'
import { computeLayout, getSpineBounds } from './layout'

function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportPNG(stage: Konva.Stage, scale: number, title: string): void {
  const dataURL = stage.toDataURL({
    pixelRatio: scale,
    mimeType: 'image/png',
  })
  const link = document.createElement('a')
  link.href = dataURL
  link.download = `${title || '鱼骨图'}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export function exportSVG(
  data: FishboneData,
  canvasWidth: number,
  canvasHeight: number,
  title: string,
): void {
  const layout = computeLayout(data, canvasWidth, canvasHeight)
  const spine = getSpineBounds(canvasWidth, canvasHeight)

  const headSize = 60

  let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}">`
  svgContent += `<rect width="${canvasWidth}" height="${canvasHeight}" fill="#f5f5f5"/>`

  svgContent += `<line x1="${spine.startX}" y1="${spine.y}" x2="${spine.endX}" y2="${spine.y}" stroke="#999" stroke-width="2"/>`

  const headX = spine.endX
  const headY = spine.y - headSize / 2
  const headW = headSize
  const headH = headSize
  svgContent += `<polygon points="${headX},${headY} ${headX + headW * 0.6},${headY} ${headX + headW},${spine.y} ${headX + headW * 0.6},${headY + headH} ${headX},${headY + headH}" fill="#2a6fdb"/>`
  svgContent += `<circle cx="${headX + headW * 0.68}" cy="${spine.y - headH * 0.22}" r="5" fill="#fff"/>`
  svgContent += `<circle cx="${headX + headW * 0.7}" cy="${spine.y - headH * 0.22}" r="2.5" fill="#1a3f6b"/>`
  svgContent += `<text x="${headX + 4}" y="${headY + headSize / 2}" fill="#fff" font-size="14" font-family="PingFang SC,Microsoft YaHei,sans-serif">${escapeXml(data.head.text)}</text>`

  for (const bone of data.bones) {
    const boneLayout = layout.get(bone.id)
    if (!boneLayout) continue

    svgContent += `<line x1="${boneLayout.parentX}" y1="${boneLayout.parentY}" x2="${boneLayout.x}" y2="${boneLayout.y}" stroke="#999" stroke-width="2"/>`

    const labelX = boneLayout.x + 8 * Math.cos(boneLayout.angle)
    const labelY = boneLayout.y + 8 * Math.sin(boneLayout.angle) + 4
    svgContent += `<text x="${labelX}" y="${labelY}" fill="#333" font-size="13" font-family="PingFang SC,Microsoft YaHei,sans-serif">${escapeXml(bone.label)}</text>`

    for (const sub of bone.children) {
      const subLayout = layout.get(sub.id)
      if (!subLayout) continue

      svgContent += `<line x1="${subLayout.parentX}" y1="${subLayout.parentY}" x2="${subLayout.x}" y2="${subLayout.y}" stroke="#999" stroke-width="1.5"/>`

      const textX = subLayout.x + 6
      const textY = subLayout.y + 4
      svgContent += `<text x="${textX}" y="${textY}" fill="#333" font-size="12" font-family="PingFang SC,Microsoft YaHei,sans-serif">${escapeXml(sub.text)}</text>`
    }
  }

  svgContent += '</svg>'

  downloadFile(svgContent, `${title || '鱼骨图'}.svg`, 'image/svg+xml')
}

export function exportJSON(chart: FishboneChart): void {
  const json = JSON.stringify(chart, null, 2)
  downloadFile(json, `${chart.title || '鱼骨图'}.fishbone.json`, 'application/json')
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
