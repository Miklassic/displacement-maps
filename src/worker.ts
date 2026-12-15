/// <reference lib="webworker" />
import { aoBand, aoMap, curvatureMap, roughnessMap } from './material'
import { renderRows } from './patterns'
import { buildHeight } from './pipeline'
import type { JobResult, WorkerRequest } from './types'

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const req = e.data
  const t0 = performance.now()
  let result: JobResult
  switch (req.kind) {
    case 'build':
      result = { id: req.id, height: buildHeight(req.job), ms: 0 }
      break
    case 'rows': {
      const s = req.source
      result = { id: req.id, height: renderRows(s.pattern, s.params, s.seed, s.warp, req.size, req.y0, req.y1, s.flowX, s.flowY, s.time), ms: 0 }
      break
    }
    case 'ao':
      result = { id: req.id, height: aoBand(req.band, req.size, req.margin, req.rows, req.opts), ms: 0 }
      break
    case 'material': {
      const ao = req.ao ? aoMap(req.height, req.size, req.opts) : null
      const curvature = curvatureMap(req.height, req.size, req.opts)
      const roughness = roughnessMap(curvature, req.opts)
      result = { id: req.id, height: new Float32Array(0), ms: 0, material: { ao, curvature, roughness } }
      break
    }
  }
  result.ms = performance.now() - t0
  const transfer: Transferable[] = [result.height.buffer]
  if (result.material) {
    transfer.push(result.material.curvature.buffer, result.material.roughness.buffer)
    if (result.material.ao) transfer.push(result.material.ao.buffer)
  }
  ctx.postMessage(result, transfer)
}
