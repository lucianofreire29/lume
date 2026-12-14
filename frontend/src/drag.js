import { flushSync } from 'react-dom'

const translate = (x, y) => 'translate3d(' + x + 'px,' + y + 'px,0)'
const bounds = (element) => element.getBoundingClientRect()

// Anima a diferença entre as posições visíveis e a nova grade, sem animar o layout.
function rearrange(cards, change) {
  const before = cards.map(bounds)
  for (const card of cards) card.getAnimations().forEach((animation) => animation.cancel())
  change()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const after = cards.map(bounds)
  cards.forEach((card, i) => {
    const x = before[i].left - after[i].left
    const y = before[i].top - after[i].top
    if (x || y)
      card.animate([{ transform: translate(x, y) }, { transform: 'none' }], {
        duration: 180,
        easing: 'cubic-bezier(.2,.75,.25,1)',
      })
  })
}

// A prévia usa apenas a ordem visual do CSS. Só a soltura muda o histórico do editor.
export function startDrag(event, grid, from, move) {
  if (!event.isPrimary || event.button !== 0 || grid.classList.contains('sorting')) return
  const handle = event.currentTarget
  const { pointerId, clientX: startX, clientY: startY } = event
  const cards = Array.from(grid.children)
  const card = cards[from]
  const others = cards.filter((c) => c !== card)
  const pane = grid.parentElement
  const scroller = matchMedia('(max-width: 800px)').matches ? document.scrollingElement : pane
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  let frame,
    slots,
    origin,
    active = false,
    to = from,
    x = startX,
    y = startY

  function begin() {
    active = true
    cards.forEach((c) => c.getAnimations().forEach((a) => a.cancel()))
    // Referência estável para que os cartões em movimento não disputem o destino.
    origin = bounds(grid)
    slots = cards.map(bounds)
    const rect = slots[from]
    const style = getComputedStyle(card)
    grid.style.setProperty('--slot-column', style.gridColumn)
    grid.style.setProperty('--slot-row', style.gridRow)
    grid.style.setProperty('--slot-order', 2 * from)
    cards.forEach((c, i) => (c.style.order = 2 * i))
    Object.assign(card.style, {
      left: rect.left + 'px',
      top: rect.top + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px',
    })
    grid.classList.add('sorting')
    card.classList.add('movingTile')
  }
  function inside(box) {
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
  }
  function paint(scroll = true) {
    frame = 0
    const box = bounds(pane)
    if (scroll && inside(box)) {
      const top = Math.max(0, box.top),
        bottom = Math.min(innerHeight, box.bottom)
      const speed =
        Math.ceil(Math.max(0, y - bottom + 48) / 4) - Math.ceil(Math.max(0, top + 48 - y) / 4)
      if (speed) {
        const old = scroller.scrollTop
        scroller.scrollTop += speed
        if (old !== scroller.scrollTop) queue()
      }
    }
    const rect = bounds(grid)
    const px = x - rect.left + origin.left,
      py = y - rect.top + origin.top
    const next = slots.findIndex(
      (r) => px >= r.left && px <= r.right && py >= r.top && py <= r.bottom,
    )
    if (next >= 0 && next !== to && inside(box)) {
      to = next
      rearrange(others, () => grid.style.setProperty('--slot-order', 2 * to + Math.sign(to - from)))
    }
    card.style.transform = translate(x - startX, y - startY)
  }
  function queue() {
    if (active && !frame) frame = requestAnimationFrame(() => paint())
  }
  function track(e) {
    if (e.pointerId !== pointerId) return
    x = e.clientX
    y = e.clientY
    if (!active && Math.hypot(x - startX, y - startY) >= 5) begin()
    queue()
  }
  function finish(e) {
    if (e.pointerId != null && e.pointerId !== pointerId) return
    listeners.abort()
    cancelAnimationFrame(frame)
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId)
    if (!active) return
    const commit = e.type === 'pointerup'
    if (commit) {
      x = e.clientX
      y = e.clientY
      paint(false)
    }
    const moved = commit && inside(bounds(pane)) && to !== from
    rearrange(cards, () => {
      grid.classList.remove('sorting')
      card.classList.remove('movingTile')
      for (const prop of ['--slot-column', '--slot-row', '--slot-order'])
        grid.style.removeProperty(prop)
      for (const c of cards) c.style.removeProperty('order')
      for (const prop of ['left', 'top', 'width', 'height', 'transform'])
        card.style.removeProperty(prop)
      if (moved) flushSync(() => move(from, to))
    })
  }

  handle.setPointerCapture(pointerId)
  handle.addEventListener('pointermove', track, options)
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    handle.addEventListener(type, finish, options)
  window.addEventListener('scroll', queue, { ...options, capture: true })
  window.addEventListener('blur', finish, options)
  window.addEventListener('resize', finish, options)
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault()
        e.stopPropagation()
        finish(e)
      }
    },
    { ...options, capture: true },
  )
}
