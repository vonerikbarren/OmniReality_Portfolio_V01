/**
 * systems/OmniPost.js (V329) - the lobby's finish: fog, vignette, a gentle curve and dither. SERVICES.post. Numbers in utils/OmniPostModel.js.
 *
 * Only the lobby uses it. Modes: off, low (fog only, drawn the normal way), on (fog, then a render target with 4x multisampling and the grade). It loads its three.js pieces only when first turned on, falls back to plain rendering if anything fails, and turns itself down a step
 * when the frame rate stays under about 28 fps. Saved choice: localStorage 'omni:post' = on / low / off. Automation (headless tests) starts off.
 * VR sessions are never post-processed. The scene's tone mapping is paused while it renders (lobby materials are not tone mapped).
 *
 * Standard module contract (constructor(context, options) / init / update(delta SECONDS) / destroy / onResize).
 *   options.base     the BaseScene (it calls base.postRender() instead of its own render while this returns true)
 *   options.active   () => boolean   (true in the lobby)
 */
import * as THREE from 'three'
import { LOOKS, MODES, modeFor, stepDown, makeMeter } from '../utils/OmniPostModel.js'

const FRAG = `
uniform sampler2D tDiffuse; uniform float uVig; uniform float uCurve; uniform float uSat; uniform float uDither; varying vec2 vUv;
float hash (vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main () {
  vec4 c = texture2D(tDiffuse, vUv); vec3 col = clamp(c.rgb, 0.0, 1.0);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, uSat);
  col = mix(col, col * col * (3.0 - 2.0 * col), uCurve);
  vec2 q = (vUv - 0.5) * vec2(1.0, 0.92); col *= 1.0 - uVig * smoothstep(0.25, 0.8, length(q) * 1.4);
  col += (hash(gl_FragCoord.xy) - 0.5) * (uDither / 255.0);
  gl_FragColor = vec4(col, c.a);
}`
const VERT = 'varying vec2 vUv; void main () { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'

export default class OmniPost {
  constructor (context, options = {}) {
    this.ctx = context; this.o = options; this.mode = 'off'; this.state = 'idle'   // idle | loading | ready | failed
    this.meter = makeMeter(); this.fogOn = false; this.composer = null; this.pass = null; this._asked = null; this.autoStepped = false
    this.win = options.win || (typeof window !== 'undefined' ? window : null)
  }

  init () {
    let saved = null; try { saved = this.win.localStorage.getItem('omni:post') } catch (_) { /* storage blocked */ }
    const automated = !!(this.win.navigator && this.win.navigator.webdriver), saveData = !!(this.win.navigator && this.win.navigator.connection && this.win.navigator.connection.saveData)
    if (automated) this.o.noAuto = true   // a software renderer is always slow: do not step down while a test is looking
    this.set(modeFor({ saved, automated, saveData }), false)
    if (this.o.base) this.o.base.postRender = () => this.render()
  }
  onResize () { this._size() }
  destroy () { if (this.o.base && this.o.base.postRender) this.o.base.postRender = null; this._fog(false); if (this.composer) { this.composer.dispose && this.composer.dispose(); this.composer = null } }

  _active () { return this.o.active ? !!this.o.active() : true }
  get () { return { mode: this.mode, state: this.state, fog: this.fogOn, auto: this.autoStepped, fps: this.meter.average() ? Math.round(1 / this.meter.average()) : 0 } }

  /** Choose a mode. `save` stores it (a person's choice), otherwise it is only for this visit (the automatic step down). */
  set (mode, save = true) {
    if (!MODES.includes(mode)) return false
    this.mode = mode; this.meter.reset()
    if (save) { try { this.win.localStorage.setItem('omni:post', mode) } catch (_) { /* storage blocked */ } this.autoStepped = false }
    if (mode === 'on' && !this.composer && this.state !== 'loading' && this.state !== 'failed') this._load()
    if (this.composer) this._look()
    return true
  }

  async _load () {
    this.state = 'loading'
    try {
      const [{ EffectComposer }, { RenderPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js')])
      const r = this.ctx.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2())
      const target = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: LOOKS.on.msaa })
      const composer = new EffectComposer(r, target)
      composer.addPass(new RenderPass(this.ctx.scene, this.ctx.camera))
      this.pass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uVig: { value: 0 }, uCurve: { value: 0 }, uSat: { value: 1 }, uDither: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG })
      composer.addPass(this.pass); composer.addPass(new OutputPass())
      this.composer = composer; this.state = 'ready'; this._size(); this._look()
    } catch (e) { this.state = 'failed'; this.composer = null; console.warn('OmniPost: the lobby finish could not start, plain rendering stays', e && e.message) }
  }

  _size () {
    if (!this.composer) return
    const r = this.ctx.renderer, s = r.getSize(new THREE.Vector2())
    this.composer.setPixelRatio(Math.min(r.getPixelRatio(), LOOKS.on.pixelRatio)); this.composer.setSize(s.x, s.y)   // never above 1.5x: a Fold7 at 3x would be four times the work
  }
  _look () {
    const k = LOOKS[this.mode]; if (!this.pass) return
    const u = this.pass.uniforms; u.uVig.value = k.vignette; u.uCurve.value = k.curve; u.uSat.value = k.sat; u.uDither.value = k.dither
    this._size()
  }
  _fog (on) {
    const sc = this.ctx.scene; if (!sc) return
    if (on) {
      const k = LOOKS[this.mode], bg = sc.background && sc.background.isColor ? sc.background.getHex() : 0xffffff
      if (!sc.fog) sc.fog = new THREE.Fog(bg, k.fogNear, k.fogFar); else { sc.fog.color.setHex(bg); sc.fog.near = k.fogNear; sc.fog.far = k.fogFar }
      this.fogOn = true
    } else if (this.fogOn) { sc.fog = null; this.fogOn = false }
  }

  update (delta) {
    const lobby = this._active(), k = LOOKS[this.mode]
    this._fog(lobby && k.fog)
    if (lobby && this.mode !== 'off' && !this.o.noAuto) {
      this.meter.add(delta)
      if (this.meter.slow()) { this.autoStepped = true; this.set(stepDown(this.mode), false) }
      else if (this.meter.ready()) this.meter.reset()
    }
  }

  /** Called by the scene instead of its own render. Returns true when it drew the frame. */
  render () {
    if (this.mode !== 'on' || !this.composer || !this._active()) return false
    const r = this.ctx.renderer; if (r.xr && r.xr.isPresenting) return false
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping
    try { this.composer.render() } finally { r.toneMapping = tm }
    return true
  }
}
