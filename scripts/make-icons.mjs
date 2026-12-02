// Génère les icônes PNG de l'appli (haltère sur fond sombre), sans dépendance.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

function png(size, draw) {
  const px = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b] = draw(x / size, y / size)
      const i = (y * size + x) * 4
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255
    }
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0)
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

const BG = [15, 17, 21], FG = [79, 156, 249]
// Rectangles arrondis [x0, y0, x1, y1, rayon] en coordonnées 0..1 (zone sûre au centre)
const shapes = [
  [0.47 - 0.25, 0.485, 0.53 + 0.25, 0.515, 0.01],   // barre
  [0.26, 0.31, 0.33, 0.69, 0.03],   // disque gauche
  [0.67, 0.31, 0.74, 0.69, 0.03],   // disque droit
  [0.19, 0.38, 0.25, 0.62, 0.025],  // petit disque gauche
  [0.75, 0.38, 0.81, 0.62, 0.025],  // petit disque droit
]
const inRR = (x, y, [x0, y0, x1, y1, r]) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}
const draw = (x, y) => (shapes.some((s) => inRR(x, y, s)) ? FG : BG)

mkdirSync('public', { recursive: true })
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]])
  writeFileSync(`public/${name}`, png(size, draw))
console.log('icônes générées')
