// File writers for grayscale height data in 0..1.

async function zlib(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// ---------- PNG, grayscale, 8 or 16 bit ----------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** Grayscale height map as PNG. */
export function encodePng(h: Float32Array, size: number, bits: 8 | 16): Promise<Blob> {
  return encodePngRows(size, bits, 1, (y, out) => out.set(h.subarray(y * size, (y + 1) * size)))
}

/**
 * PNG writer. `fillRow` writes row y as interleaved samples in 0..1.
 * `channels` is 1 for grayscale or 3 for RGB.
 */
export async function encodePngRows(
  size: number,
  bits: 8 | 16,
  channels: 1 | 3,
  fillRow: (y: number, out: Float32Array) => void,
): Promise<Blob> {
  const samples = size * channels
  const bpp = (bits / 8) * channels
  const stride = samples * (bits / 8)
  const max = bits === 16 ? 65535 : 255
  const src = new Float32Array(samples)
  const row = new Uint8Array(stride)
  const raw = new Uint8Array((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    fillRow(y, src)
    for (let i = 0; i < samples; i++) {
      const v = Math.round(Math.min(1, Math.max(0, src[i])) * max)
      if (bits === 16) {
        row[i * 2] = v >> 8
        row[i * 2 + 1] = v & 255
      } else {
        row[i] = v
      }
    }
    // Filter type 1 (Sub): store the difference from the pixel to the left.
    const off = y * (stride + 1)
    raw[off] = 1
    for (let i = 0; i < stride; i++) raw[off + 1 + i] = (row[i] - (i >= bpp ? row[i - bpp] : 0)) & 255
  }

  const ihdr = new Uint8Array(13)
  const iv = new DataView(ihdr.buffer)
  iv.setUint32(0, size)
  iv.setUint32(4, size)
  ihdr[8] = bits
  ihdr[9] = channels === 3 ? 2 : 0 // RGB or grayscale
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const parts = [signature, chunk('IHDR', ihdr), chunk('IDAT', await zlib(raw)), chunk('IEND', new Uint8Array(0))]
  return new Blob(parts as BlobPart[], { type: 'image/png' })
}

// ---------- OpenEXR, one 32-bit float channel "Y", ZIP compression ----------

class Bytes {
  private parts: number[] = []
  u8(v: number) {
    this.parts.push(v & 255)
  }
  i32(v: number) {
    for (let i = 0; i < 4; i++) this.parts.push((v >>> (i * 8)) & 255)
  }
  f32(v: number) {
    const b = new Uint8Array(new Float32Array([v]).buffer)
    for (const x of b) this.parts.push(x)
  }
  str(s: string) {
    for (let i = 0; i < s.length; i++) this.parts.push(s.charCodeAt(i))
    this.parts.push(0)
  }
  bytes(b: Bytes) {
    for (const x of b.parts) this.parts.push(x)
  }
  get length() {
    return this.parts.length
  }
  toArray() {
    return new Uint8Array(this.parts)
  }
}

function attr(out: Bytes, name: string, type: string, write: (b: Bytes) => void) {
  const value = new Bytes()
  write(value)
  out.str(name)
  out.str(type)
  out.i32(value.length)
  out.bytes(value)
}

const LINES_PER_BLOCK = 16

export async function encodeExr(h: Float32Array, size: number): Promise<Blob> {
  const header = new Bytes()
  header.i32(20000630) // magic
  header.i32(2) // version 2, single-part scanline
  attr(header, 'channels', 'chlist', (b) => {
    b.str('Y')
    b.i32(2) // FLOAT
    b.u8(0) // pLinear
    b.u8(0)
    b.u8(0)
    b.u8(0)
    b.i32(1) // x sampling
    b.i32(1) // y sampling
    b.u8(0) // end of list
  })
  attr(header, 'compression', 'compression', (b) => b.u8(3)) // ZIP, 16 lines
  const box = (b: Bytes) => {
    b.i32(0)
    b.i32(0)
    b.i32(size - 1)
    b.i32(size - 1)
  }
  attr(header, 'dataWindow', 'box2i', box)
  attr(header, 'displayWindow', 'box2i', box)
  attr(header, 'lineOrder', 'lineOrder', (b) => b.u8(0))
  attr(header, 'pixelAspectRatio', 'float', (b) => b.f32(1))
  attr(header, 'screenWindowCenter', 'v2f', (b) => {
    b.f32(0)
    b.f32(0)
  })
  attr(header, 'screenWindowWidth', 'float', (b) => b.f32(1))
  header.u8(0) // end of header

  const blockCount = Math.ceil(size / LINES_PER_BLOCK)
  const blocks: Uint8Array[] = []
  for (let k = 0; k < blockCount; k++) {
    const y0 = k * LINES_PER_BLOCK
    const lines = Math.min(LINES_PER_BLOCK, size - y0)
    const raw = new Uint8Array(h.buffer, h.byteOffset + y0 * size * 4, lines * size * 4)
    const packed = await zlib(exrPredict(raw))
    const data = packed.length < raw.length ? packed : raw.slice()
    const block = new Uint8Array(8 + data.length)
    const bv = new DataView(block.buffer)
    bv.setInt32(0, y0, true)
    bv.setInt32(4, data.length, true)
    block.set(data, 8)
    blocks.push(block)
  }

  const headerBytes = header.toArray()
  const table = new Uint8Array(blockCount * 8)
  const tv = new DataView(table.buffer)
  let offset = headerBytes.length + table.length
  for (let k = 0; k < blockCount; k++) {
    tv.setBigUint64(k * 8, BigInt(offset), true)
    offset += blocks[k].length
  }
  return new Blob([headerBytes, table, ...blocks] as BlobPart[], { type: 'image/x-exr' })
}

/** OpenEXR ZIP pre-pass: split even and odd bytes, then delta-encode. */
function exrPredict(raw: Uint8Array): Uint8Array {
  const n = raw.length
  const out = new Uint8Array(n)
  let a = 0
  let b = (n + 1) >> 1
  for (let i = 0; i < n; i += 2) {
    out[a++] = raw[i]
    if (i + 1 < n) out[b++] = raw[i + 1]
  }
  let prev = out[0]
  for (let i = 1; i < n; i++) {
    const cur = out[i]
    out[i] = (cur - prev + 128 + 256) & 255
    prev = cur
  }
  return out
}
