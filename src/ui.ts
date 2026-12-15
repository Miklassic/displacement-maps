// Small DOM builders shared by every panel.

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

/** Hooks the keyframe diamonds call. Set once by main.ts. */
export interface KeyRange {
  step: number
  min: number
  max: number
}

export interface AnimHooks {
  status: (path: string) => 'none' | 'track' | 'key'
  /** Track colour, or null when the setting has no track. */
  color: (path: string) => string | null
  toggle: (path: string, value: number, range: KeyRange) => void
  edited: (path: string, value: number, range: KeyRange) => void
  register: (path: string, ctl: { el: HTMLElement; setValue: (v: number) => void; refresh: () => void }) => void
}

let animHooks: AnimHooks | null = null

export function setAnimHooks(h: AnimHooks) {
  animHooks = h
}

export function rangeControl(opts: {
  label: string
  min: number
  max: number
  step: number
  value: number
  reset: number
  suffix?: string
  /** Setting path for keyframes. Adds a keyframe diamond. */
  anim?: string
  onInput: (v: number) => void
}): HTMLElement {
  const wrap = document.createElement('div')
  wrap.className = 'control'
  const head = document.createElement('div')
  head.className = 'control-head'
  const label = document.createElement('label')
  label.textContent = opts.label
  label.title = 'Double-click to reset'
  const num = document.createElement('input')
  num.type = 'number'
  num.className = 'num'
  const range = document.createElement('input')
  range.type = 'range'
  for (const el of [num, range]) {
    el.min = String(opts.min)
    el.max = String(opts.max)
    el.step = String(opts.step)
    el.value = String(opts.value)
  }
  const id = `c${Math.random().toString(36).slice(2, 8)}`
  range.id = id
  label.htmlFor = id
  num.setAttribute('aria-label', opts.label)
  const suffix = document.createElement('span')
  suffix.className = 'suffix'
  suffix.textContent = opts.suffix ?? ''

  const path = opts.anim
  const keyRange: KeyRange = { step: opts.step, min: opts.min, max: opts.max }
  const hooks = path ? animHooks : null
  let diamond: HTMLButtonElement | null = null
  const refresh = () => {
    if (!diamond || !hooks || !path) return
    const s = hooks.status(path)
    diamond.dataset.state = s
    const c = hooks.color(path)
    if (c) diamond.style.setProperty('--key', c)
    else diamond.style.removeProperty('--key')
    diamond.title = s === 'key' ? 'Remove keyframe at this frame' : 'Add keyframe at this frame'
    diamond.setAttribute('aria-pressed', String(s === 'key'))
  }

  const set = (v: number, from?: HTMLInputElement) => {
    if (!Number.isFinite(v)) return
    v = Math.min(opts.max, Math.max(opts.min, v))
    if (from !== range) range.value = String(v)
    if (from !== num) num.value = String(v)
    opts.onInput(v)
    if (hooks && path) {
      hooks.edited(path, v, keyRange)
      refresh()
    }
  }
  range.addEventListener('input', () => set(Number(range.value), range))
  num.addEventListener('change', () => set(Number(num.value), num))
  label.addEventListener('dblclick', () => set(opts.reset))

  const value = document.createElement('div')
  value.className = 'value'
  value.append(num, suffix)
  if (hooks && path) {
    diamond = document.createElement('button')
    diamond.type = 'button'
    diamond.className = 'key'
    diamond.setAttribute('aria-label', `Keyframe ${opts.label}`)
    diamond.addEventListener('click', () => {
      hooks.toggle(path, Number(range.value), keyRange)
      refresh()
    })
    value.prepend(diamond)
    refresh()
    hooks.register(path, {
      el: wrap,
      setValue: (v) => {
        range.value = String(v)
        num.value = String(v)
      },
      refresh,
    })
  }
  head.append(label, value)
  wrap.append(head, range)
  return wrap
}

export function selectControl(
  label: string,
  options: [string, string][],
  value: string,
  onChange: (v: string) => void,
): HTMLElement {
  const wrap = document.createElement('label')
  wrap.className = 'control select'
  const span = document.createElement('span')
  span.textContent = label
  const sel = document.createElement('select')
  for (const [v, text] of options) sel.add(new Option(text, v, false, v === value))
  sel.addEventListener('change', () => onChange(sel.value))
  wrap.append(span, sel)
  return wrap
}

export function checkControl(label: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const wrap = document.createElement('label')
  wrap.className = 'control check'
  const box = document.createElement('input')
  box.type = 'checkbox'
  box.checked = value
  box.addEventListener('change', () => onChange(box.checked))
  const span = document.createElement('span')
  span.textContent = label
  wrap.append(box, span)
  return wrap
}

export function segmented<T extends string>(
  label: string,
  options: [T, string][],
  value: T,
  onChange: (v: T) => void,
): HTMLElement {
  const group = document.createElement('div')
  group.className = 'segmented'
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', label)
  for (const [v, text] of options) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    b.setAttribute('aria-pressed', String(v === value))
    b.addEventListener('click', () => {
      for (const other of group.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b))
      onChange(v)
    })
    group.append(b)
  }
  return group
}

const ICONS = {
  chevron: '<path d="M6 4l4 4-4 4"/>',
  eye: '<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
  eyeOff: '<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><path d="M2.5 13.5l11-11"/>',
  up: '<path d="M8 13V3M4 7l4-4 4 4"/>',
  down: '<path d="M8 3v10M4 9l4 4 4-4"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  play: '<path d="M5 3.5v9l7-4.5z" fill="currentColor"/>',
  pause: '<path d="M5.5 3.5v9M10.5 3.5v9" stroke-width="2.2"/>',
  first: '<path d="M4 3.5v9M12 3.5v9L6 8z"/>',
  shuffle: '<path d="M2 4.5h2.5l7 7H14M2 11.5h2.5l7-7H14M12 2.5l2 2-2 2M12 9.5l2 2-2 2"/>',
  dice: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/><circle cx="5.5" cy="5.5" r=".6" fill="currentColor"/><circle cx="10.5" cy="10.5" r=".6" fill="currentColor"/><circle cx="8" cy="8" r=".6" fill="currentColor"/><circle cx="10.5" cy="5.5" r=".6" fill="currentColor"/><circle cx="5.5" cy="10.5" r=".6" fill="currentColor"/>',
}

export type IconName = keyof typeof ICONS

export function icon(name: IconName): string {
  return `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`
}

export function iconButton(name: IconName, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'icon'
  b.innerHTML = icon(name)
  b.title = label
  b.setAttribute('aria-label', label)
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick()
  })
  return b
}
