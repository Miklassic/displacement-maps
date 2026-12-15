import { OPEN_GROUPS, PATTERNS, type ParamDef } from './patterns'
import { randomizeLayer, randomizeSliders, randomizeWarp } from './randomize'
import { BLEND_MODES, MAX_LAYERS, images, layerName, newLayer, state, type Layer } from './state'
import type { ParamValues, PatternId } from './types'
import { checkControl, icon, iconButton, rangeControl, segmented, selectControl } from './ui'

export interface LayerHooks {
  /** A setting changed. Re-render the preview. */
  changed: () => void
  /** Load a file into a layer. */
  loadImage: (layer: Layer, file: File) => void
  /** Called before a change the Back button should be able to undo. */
  remember: () => void
}

let host: HTMLElement
let hooks: LayerHooks
/** The layer the user touched last. Global drops and pastes go here. */
export let activeLayerId = 0

export function initLayers(el: HTMLElement, h: LayerHooks) {
  host = el
  hooks = h
  activeLayerId = state.layers[0]?.id ?? 0
}

export function renderLayers() {
  const cards = [...state.layers].reverse().map((l) => layerCard(l))
  const add = document.createElement('button')
  add.type = 'button'
  add.className = 'add-layer'
  add.innerHTML = `${icon('plus')}<span>Add layer</span>`
  add.disabled = state.layers.length >= MAX_LAYERS
  add.title = add.disabled ? `Up to ${MAX_LAYERS} layers` : 'Adds a noise layer on top'
  add.addEventListener('click', () => {
    for (const l of state.layers) l.open = false
    const layer = newLayer({ pattern: 'noise', mode: 'detail', opacity: 0.3, seed: 1 + Math.floor(Math.random() * 9999) })
    state.layers.push(layer)
    activeLayerId = layer.id
    renderLayers()
    hooks.changed()
  })
  host.replaceChildren(...cards, add)
}

function layerCard(layer: Layer): HTMLElement {
  const index = state.layers.indexOf(layer)
  const bottom = index === 0
  const card = document.createElement('div')
  card.className = 'layer'
  card.classList.toggle('off', !layer.visible)
  card.addEventListener('pointerdown', () => {
    activeLayerId = layer.id
  })

  const head = document.createElement('div')
  head.className = 'layer-head'
  const title = document.createElement('button')
  title.type = 'button'
  title.className = 'layer-title'
  title.setAttribute('aria-expanded', String(layer.open))
  const name = document.createElement('span')
  name.className = 'layer-name'
  name.textContent = layerName(layer)
  const meta = document.createElement('span')
  meta.className = 'layer-meta'
  meta.textContent = bottom ? 'Base' : `${BLEND_MODES.find((m) => m[0] === layer.mode)?.[1]} ${Math.round(layer.opacity * 100)}%`
  title.innerHTML = icon('chevron')
  title.append(name, meta)
  title.addEventListener('click', () => {
    layer.open = !layer.open
    renderLayers()
  })

  const actions = document.createElement('div')
  actions.className = 'layer-actions'
  const eye = iconButton(layer.visible ? 'eye' : 'eyeOff', layer.visible ? 'Hide layer' : 'Show layer', () => {
    layer.visible = !layer.visible
    renderLayers()
    hooks.changed()
  })
  const up = iconButton('up', 'Move up', () => move(layer, 1))
  const down = iconButton('down', 'Move down', () => move(layer, -1))
  const del = iconButton('close', 'Delete layer', () => {
    state.layers.splice(state.layers.indexOf(layer), 1)
    images.get(layer.id)?.bitmap.close()
    images.delete(layer.id)
    renderLayers()
    hooks.changed()
  })
  const dice = iconButton('dice', 'Randomize this layer', () => {
    hooks.remember()
    randomizeLayer(layer)
    renderLayers()
    hooks.changed()
  })
  dice.hidden = layer.kind !== 'procedural'
  up.disabled = index === state.layers.length - 1
  down.disabled = bottom
  del.disabled = state.layers.length === 1
  actions.append(dice, eye, up, down, del)
  head.append(title, actions)
  card.append(head)

  if (!layer.open) return card

  const body = document.createElement('div')
  body.className = 'layer-body'
  const updateMeta = () => {
    meta.textContent = `${BLEND_MODES.find((m) => m[0] === layer.mode)?.[1]} ${Math.round(layer.opacity * 100)}%`
  }
  if (!bottom) {
    const row = document.createElement('div')
    row.className = 'blend-row'
    row.append(
      selectControl('Blend', BLEND_MODES, layer.mode, (v) => {
        layer.mode = v as Layer['mode']
        updateMeta()
        hooks.changed()
      }),
      rangeControl({
        label: 'Opacity', min: 0, max: 1, step: 0.01, value: layer.opacity, reset: 0.5,
        anim: `layer.${layer.id}.opacity`,
        onInput: (v) => {
          layer.opacity = v
          updateMeta()
          hooks.changed()
        },
      }),
    )
    body.append(row)
  }

  body.append(
    segmented('Layer source', [['procedural', 'Procedural'], ['image', 'Image']], layer.kind, (v) => {
      layer.kind = v
      renderLayers()
      hooks.changed()
    }),
  )
  const content = document.createElement('div')
  if (layer.kind === 'procedural') proceduralControls(layer, content, name)
  else imageControls(layer, content)
  body.append(
    content,
    checkControl('Invert layer', layer.invert, (v) => {
      layer.invert = v
      hooks.changed()
    }),
  )
  card.append(body)
  return card
}

function move(layer: Layer, dir: 1 | -1) {
  const i = state.layers.indexOf(layer)
  const j = i + dir
  if (j < 0 || j >= state.layers.length) return
  ;[state.layers[i], state.layers[j]] = [state.layers[j], state.layers[i]]
  renderLayers()
  hooks.changed()
}

function paramControl(def: ParamDef, values: ParamValues, animPrefix: string): HTMLElement {
  if (def.kind === 'select') {
    return selectControl(def.label, def.options, String(values[def.key]), (v) => {
      values[def.key] = v
      hooks.changed()
    })
  }
  return rangeControl({
    label: def.label,
    min: def.min,
    max: def.max,
    step: def.step,
    value: Number(values[def.key]),
    reset: def.value,
    anim: animPrefix + def.key,
    onInput: (v) => {
      values[def.key] = v
      hooks.changed()
    },
  })
}

// Which setting groups are open, per pattern. Kept in this browser.
const GROUP_KEY = 'oro.groups'
const groupState: Record<string, boolean> = (() => {
  try {
    return JSON.parse(localStorage.getItem(GROUP_KEY) || '{}')
  } catch {
    return {}
  }
})()

/** A folding group of settings. The title row opens and closes it. */
function groupControl(pattern: string, title: string, children: HTMLElement[], roll?: () => void): HTMLElement {
  const box = document.createElement('details')
  box.className = 'param-group'
  const id = `${pattern}:${title}`
  box.open = groupState[id] ?? OPEN_GROUPS.has(title)
  const head = document.createElement('summary')
  const label = document.createElement('span')
  label.textContent = title
  head.append(label)
  if (roll) {
    // Dice in the title row: new values for this group only. It does not fold the group.
    const dice = iconButton('dice', `Randomize ${title}`, roll)
    dice.classList.add('group-dice')
    dice.addEventListener('click', (e) => e.preventDefault())
    head.append(dice)
  }
  box.append(head, ...children)
  box.addEventListener('toggle', () => {
    groupState[id] = box.open
    try {
      localStorage.setItem(GROUP_KEY, JSON.stringify(groupState))
    } catch {
      // Storage full or blocked: the state lasts until reload.
    }
  })
  return box
}

function proceduralControls(layer: Layer, el: HTMLElement, name: HTMLElement) {
  const params = document.createElement('div')
  const seedRow = document.createElement('div')
  seedRow.className = 'seed'

  // Each roll is a Back step. Seed stays, so only the sliders change.
  const reroll = (fn: () => void) => {
    hooks.remember()
    fn()
    buildParams()
    hooks.changed()
  }
  const rollRow = document.createElement('div')
  rollRow.className = 'roll-row'
  const rollBtn = (text: string, title: string, fn: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.innerHTML = `${icon('dice')}<span>${text}</span>`
    b.title = title
    b.addEventListener('click', () => reroll(fn))
    return b
  }
  rollRow.append(
    rollBtn('Randomize', 'New slider values in the good-looking range. Keeps the seed.', () => randomizeSliders(layer)),
    rollBtn('Wild', 'New slider values anywhere on each slider. Keeps the seed.', () => randomizeSliders(layer, { wide: true })),
  )

  const buildParams = () => {
    const values = layer.params[layer.pattern]
    const ctrl = (d: ParamDef) => paramControl(d, values, `layer.${layer.id}.p.`)
    const defs = PATTERNS[layer.pattern].params
    const groups = new Map<string, ParamDef[]>()
    for (const d of defs) if (d.group) groups.set(d.group, [...(groups.get(d.group) ?? []), d])
    params.replaceChildren(
      ...defs.filter((d) => !d.group).map(ctrl),
      ...[...groups].map(([title, ds]) =>
        groupControl(layer.pattern, title, ds.map(ctrl), () =>
          reroll(() => randomizeSliders(layer, { keys: new Set(ds.map((d) => d.key)) })),
        ),
      ),
    )
    params.append(groupControl(layer.pattern, 'Warp', [
      rangeControl({
        label: 'Warp', min: 0, max: 1, step: 0.01, value: layer.warp, reset: 0,
        anim: `layer.${layer.id}.warp`,
        onInput: (v) => {
          layer.warp = v
          hooks.changed()
        },
      }),
      rangeControl({
        label: 'Warp flow', min: 0, max: 1, step: 0.01, value: layer.flow, reset: 0,
        anim: `layer.${layer.id}.flow`,
        onInput: (v) => {
          layer.flow = v
          hooks.changed()
        },
      }),
    ], () => reroll(() => randomizeWarp(layer))))
  }
  const buildSeed = () => {
    const shuffle = document.createElement('button')
    shuffle.type = 'button'
    shuffle.className = 'ghost'
    shuffle.textContent = 'Shuffle'
    shuffle.addEventListener('click', () => {
      layer.seed = 1 + Math.floor(Math.random() * 9999)
      buildSeed()
      hooks.changed()
    })
    seedRow.replaceChildren(
      rangeControl({
        label: 'Seed', min: 1, max: 9999, step: 1, value: layer.seed, reset: 1,
        onInput: (v) => {
          layer.seed = Math.round(v)
          hooks.changed()
        },
      }),
      shuffle,
    )
  }

  el.append(
    selectControl(
      'Pattern',
      (Object.keys(PATTERNS) as PatternId[]).map((id) => [id, PATTERNS[id].label]),
      layer.pattern,
      (v) => {
        layer.pattern = v as PatternId
        name.textContent = layerName(layer)
        buildParams()
        hooks.changed()
      },
    ),
    rollRow,
    params,
    seedRow,
  )
  buildParams()
  buildSeed()
}

function imageControls(layer: Layer, el: HTMLElement) {
  const drop = document.createElement('label')
  drop.className = 'drop'
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.hidden = true
  input.addEventListener('change', () => {
    if (input.files?.[0]) hooks.loadImage(layer, input.files[0])
    input.value = ''
  })
  const text = document.createElement('span')
  const img = images.get(layer.id)
  text.textContent = img
    ? `${img.name} · ${img.bitmap.width} × ${img.bitmap.height}. Drop or click to replace.`
    : 'Drop an image, paste one, or click to choose. Bright areas become high points.'
  drop.append(input, text)
  drop.addEventListener('dragover', (e) => {
    e.preventDefault()
    drop.classList.add('over')
  })
  drop.addEventListener('dragleave', () => drop.classList.remove('over'))
  drop.addEventListener('drop', (e) => {
    e.preventDefault()
    e.stopPropagation()
    drop.classList.remove('over')
    const f = e.dataTransfer?.files[0]
    if (f) hooks.loadImage(layer, f)
  })

  const hint = document.createElement('p')
  hint.className = 'hint'
  hint.textContent = 'Non-square images are cropped to a centred square.'

  const blendControl = rangeControl({
    label: 'Blend width', min: 1, max: 50, step: 1, value: layer.blend, reset: 25, suffix: '%',
    onInput: (v) => {
      layer.blend = v
      hooks.changed()
    },
  })
  blendControl.hidden = !layer.tileImage
  el.append(
    drop,
    hint,
    checkControl('Make tileable', layer.tileImage, (v) => {
      layer.tileImage = v
      blendControl.hidden = !v
      hooks.changed()
    }),
    blendControl,
  )
}
