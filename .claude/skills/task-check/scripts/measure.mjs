// These functions run inside the page, so each one must stand alone.

export const overflow = () => document.documentElement.scrollWidth - innerWidth

export const cutOff = () =>
  [...document.querySelectorAll('a, button, input, h1, h2, h3')]
    .filter((el) => {
      const box = el.getBoundingClientRect()
      if (box.width < 2 || (box.left >= -1 && box.right <= innerWidth + 1)) return false
      for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return false
      return true
    })
    .map((el) => (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40))

export const inspect = () => {
  const seen = (el) => el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 1
  const describe = (el) => el.outerHTML.replace(/\s*class="[^"]*"/g, '').slice(0, 90)
  const nameOf = (el) =>
    (el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim() ||
      [...(el.labels ?? [])].map((label) => label.textContent).join(' ') || el.textContent || el.getAttribute('title') || '').trim()
  const controls = [...document.querySelectorAll('a[href], button, input, select, textarea, [role=switch], [role=button]')].filter((el) => seen(el) && !el.closest('[aria-hidden=true]'))

  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = (color) => {
    pen.clearRect(0, 0, 1, 1)
    pen.fillStyle = color
    pen.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const mix = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const light = (color) => {
    const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  // The faint drawings don't change how readable text is.
  const pictures = [...document.querySelectorAll('img, video')].filter((el) => seen(el) && Number(getComputedStyle(el).opacity) > 0.3)
  const touches = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  // Undefined when a picture is behind the text: that needs eyes.
  const background = (el) => {
    const layers = []
    const box = el.getBoundingClientRect()
    const near = pictures.filter((picture) => touches(picture.getBoundingClientRect(), box))
    for (let p = el; p; p = p.parentElement) {
      const style = getComputedStyle(p)
      if (style.backgroundImage !== 'none') return undefined
      const color = rgba(style.backgroundColor)
      if (color[3] > 0) layers.push(color)
      if (color[3] === 1) break
      if (near.some((picture) => p.contains(picture))) return undefined
    }
    return layers.reduceRight((under, top) => mix(top, under), [255, 255, 255, 1])
  }
  const lowContrast = new Map()
  let overPictures = 0
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode.data.trim()
    const el = walker.currentNode.parentElement
    if (!text || !seen(el) || el.closest('script, style, svg, [disabled], .sr-only')) continue
    const under = background(el)
    if (!under) {
      overPictures++
      continue
    }
    const style = getComputedStyle(el)
    const [a, b] = [light(mix(rgba(style.color), under)), light(under)].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    const size = parseFloat(style.fontSize)
    const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    if (ratio < (isLarge ? 3 : 4.5)) lowContrast.set(`${ratio.toFixed(1)}:1 "${text.slice(0, 40)}"`, true)
  }

  return {
    'control without a name': controls.filter((el) => !nameOf(el)).map(describe),
    'target under 24px': controls
      .filter((el) => {
        const box = el.getBoundingClientRect()
        const isInline = el.tagName === 'A' && [...el.parentElement.childNodes].some((node) => node.nodeType === 3 && node.data.trim())
        const covers = getComputedStyle(el, '::after').position === 'absolute'
        return Math.min(box.width, box.height) < 23.5 && !isInline && !covers
      })
      .map((el) => `${nameOf(el).slice(0, 40)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`),
    'low contrast': [...lowContrast.keys()],
    'image without alt': [...document.querySelectorAll('img:not([alt])')].map(describe),
    'page title is not one h1': document.querySelectorAll('h1').length === 1 ? [] : [`${document.querySelectorAll('h1').length} found`],
    overPictures,
  }
}

export const looks = () => {
  const styleOf = (el) => {
    const parts = []
    for (let p = el, i = 0; p && i < 6; p = p.parentElement, i++) {
      const s = getComputedStyle(p)
      parts.push(s.boxShadow, s.outlineStyle === 'none' ? '' : `${s.outlineWidth} ${s.outlineColor}`, s.borderColor, s.textDecorationLine)
    }
    return parts.join('|')
  }
  window.styleOf = styleOf
  window.atRest = new Map([...document.querySelectorAll('a, button, input, select, textarea, [tabindex]')].map((el) => [el, styleOf(el)]))
}

export const focused = () => {
  const el = document.activeElement
  if (!el || el === document.body) return null
  const isRepeat = window.visited?.has(el)
  window.visited = (window.visited ?? new Set()).add(el)
  return {
    isRepeat,
    isShown: window.styleOf(el) !== window.atRest.get(el),
    name: (el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.textContent || el.tagName).trim().slice(0, 40),
  }
}

export const message = () => {
  const root = document.querySelector('main') ?? document.body
  const alert = root.querySelector('[role=alert]')
  const actions = [...(alert ?? root).querySelectorAll('a[href], button')].map((el) => (el.getAttribute('aria-label') || el.textContent).trim())
  return { hasAlert: Boolean(alert), text: (alert ?? root).innerText.replace(/\s+/g, ' ').slice(0, 160), actions: actions.slice(0, 6) }
}
