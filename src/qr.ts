// Small QR encoder: byte mode, error correction M, versions 1 to 10 (213 bytes). Enough for a UPI link.
const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346]

const multiply = (x: number, y: number) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x } return z }
function divisor(degree: number) {
  const out = new Array<number>(degree).fill(0); out[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) { for (let j = 0; j < degree; j++) { out[j] = multiply(out[j], root); if (j + 1 < degree) out[j] ^= out[j + 1] } root = multiply(root, 2) }
  return out
}
function remainder(data: number[], div: number[]) {
  const out = div.map(() => 0)
  for (const b of data) { const f = b ^ out.shift()!; out.push(0); div.forEach((c, i) => { out[i] ^= multiply(c, f) }) }
  return out
}

/** Returns rows of dark (true) and light cells, or null when the text is too long. */
export function qrCells(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)]
  let v = 1
  const room = (n: number) => TOTAL[n] - ECC[n] * BLOCKS[n]
  while (v <= 10 && bytes.length * 8 + 4 + (v < 10 ? 8 : 16) > room(v) * 8) v++
  if (v > 10) return null
  const bits: number[] = [], put = (value: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1) }
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8))
  put(0, Math.min(4, room(v) * 8 - bits.length)); put(0, (8 - bits.length % 8) % 8)
  for (let pad = 0xec; bits.length < room(v) * 8; pad ^= 0xec ^ 0x11) put(pad, 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2))

  const count = BLOCKS[v], short = count - TOTAL[v] % count, size = Math.floor(TOTAL[v] / count) - ECC[v], div = divisor(ECC[v])
  const blocks: number[][] = [], checks: number[][] = []
  for (let i = 0, at = 0; i < count; i++) { const n = size + (i < short ? 0 : 1), part = data.slice(at, at + n); at += n; blocks.push(part); checks.push(remainder(part, div)) }
  const stream: number[] = []
  for (let i = 0; i <= size; i++) blocks.forEach(b => { if (i < b.length) stream.push(b[i]) })
  for (let i = 0; i < ECC[v]; i++) checks.forEach(c => stream.push(c[i]))

  const w = v * 4 + 17, cells = Array.from({ length: w }, () => new Array<boolean>(w).fill(false)), fixed = cells.map(r => r.map(() => false))
  const set = (x: number, y: number, dark: boolean) => { if (x >= 0 && y >= 0 && x < w && y < w) { cells[y][x] = dark; fixed[y][x] = true } }
  for (let i = 0; i < w; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [w - 4, 3], [3, w - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4) }
  const spots = v === 1 ? [] : v < 7 ? [6, w - 7] : [6, v * 2 + 8, w - 7]
  spots.forEach((x, i) => spots.forEach((y, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === spots.length - 1) || (i === spots.length - 1 && j === 0)) return
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
  }))
  const format = (mask: number) => {
    let rem = mask
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const f = (mask << 10 | rem) ^ 0x5412, bit = (i: number) => ((f >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(w - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, w - 15 + i, bit(i))
    set(8, w - 8, true)
  }
  format(0)
  if (v >= 7) {
    let rem = v
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const f = v << 12 | rem
    for (let i = 0; i < 18; i++) { const dark = ((f >>> i) & 1) === 1, a = w - 11 + i % 3, b = Math.floor(i / 3); set(a, b, dark); set(b, a, dark) }
  }
  let at = 0
  for (let right = w - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < w; step++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? w - 1 - step : step
      if (!fixed[y][x] && at < stream.length * 8) { cells[y][x] = ((stream[at >>> 3] >>> (7 - (at & 7))) & 1) === 1; at++ }
    }
  }
  // Mask 0 (checkerboard) is always valid; scanners do not need the best-scoring one.
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (!fixed[y][x] && (x + y) % 2 === 0) cells[y][x] = !cells[y][x]
  return cells
}
