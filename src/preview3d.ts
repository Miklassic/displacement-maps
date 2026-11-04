import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

/** A subdivided plane, displaced on the CPU so normals follow the relief. */
export class Preview3D {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(35, 1, 0.01, 20)
  private controls: OrbitControls
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> | null = null
  private height: Float32Array | null = null
  private size = 0
  private strength = 0.12
  private frame = 0

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    this.renderer.setClearColor(0x17171a)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    host.appendChild(this.renderer.domElement)

    this.camera.position.set(0, 1.25, 1.55)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, 0, 0)
    this.controls.minDistance = 0.4
    this.controls.maxDistance = 6
    this.controls.addEventListener('change', () => this.render())

    this.scene.add(new THREE.HemisphereLight(0xdde4ff, 0x2a2622, 0.7))
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.6)
    sun.position.set(-1.5, 1.1, 0.6)
    this.scene.add(sun)

    new ResizeObserver(() => this.resize()).observe(host)
    this.resize()
  }

  private orm: THREE.DataTexture | null = null

  /**
   * AO in red and roughness in green, like a glTF ORM texture. Pass null to
   * show the plain grey material.
   */
  setMaterial(ao: Float32Array | null, rough: Float32Array | null, n: number) {
    if (!this.mesh) return
    const mat = this.mesh.material
    if (!ao || !rough) {
      mat.aoMap = null
      mat.roughnessMap = null
      mat.roughness = 0.55
      mat.needsUpdate = true
      this.render()
      return
    }
    if (!this.orm || this.orm.image.width !== n) {
      this.orm?.dispose()
      this.orm = new THREE.DataTexture(new Uint8Array(n * n * 4), n, n, THREE.RGBAFormat)
      this.orm.wrapS = this.orm.wrapT = THREE.RepeatWrapping
      this.orm.magFilter = THREE.LinearFilter
      this.orm.minFilter = THREE.LinearMipmapLinearFilter
      this.orm.generateMipmaps = true
    }
    const data = this.orm.image.data as Uint8Array
    // Texture rows run bottom-up, map rows top-down.
    for (let y = 0; y < n; y++) {
      const src = y * n
      const dst = (n - 1 - y) * n
      for (let x = 0; x < n; x++) {
        const o = (dst + x) * 4
        data[o] = Math.round(ao[src + x] * 255)
        data[o + 1] = Math.round(rough[src + x] * 255)
        data[o + 2] = 0
        data[o + 3] = 255
      }
    }
    this.orm.needsUpdate = true
    mat.aoMap = this.orm
    mat.aoMapIntensity = 1
    mat.roughnessMap = this.orm
    mat.roughness = 1
    mat.needsUpdate = true
    this.render()
  }

  setStrength(s: number) {
    this.strength = s
    this.applyHeight()
  }

  setHeight(h: Float32Array, size: number) {
    this.height = h
    if (size !== this.size) {
      this.size = size
      this.mesh?.geometry.dispose()
      const geo = new THREE.PlaneGeometry(1, 1, size - 1, size - 1)
      geo.rotateX(-Math.PI / 2)
      if (this.mesh) {
        this.mesh.geometry = geo
      } else {
        const mat = new THREE.MeshStandardMaterial({ color: 0xc9c6c0, roughness: 0.55, metalness: 0 })
        this.mesh = new THREE.Mesh(geo, mat)
        this.scene.add(this.mesh)
      }
    }
    this.applyHeight()
  }

  private applyHeight() {
    if (!this.mesh || !this.height) return
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    // PlaneGeometry vertex order is row-major from the top edge, like the map.
    for (let i = 0; i < this.height.length; i++) arr[i * 3 + 1] = (this.height[i] - 0.5) * this.strength
    pos.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
    this.mesh.geometry.computeBoundingSphere()
    this.render()
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    // Keep the whole plane in frame when the pane is narrow.
    const dist = 1.95 / Math.min(1, this.camera.aspect)
    const dir = this.camera.position.clone().sub(this.controls.target).normalize()
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dist)
    this.controls.update()
    this.render()
  }

  private render() {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.renderer.render(this.scene, this.camera)
    })
  }
}
