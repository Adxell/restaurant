import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openBrowser, sleep } from './browser.mjs'
import { answer, cart } from './fake-api.mjs'
import { cutOff, focused, inspect, looks, message, overflow } from './measure.mjs'

const usage = 'usage: node probe.mjs [/path ...] [--as guest|customer|admin] [--shots folder] [--url http://localhost:5173]'
const pages = [
  ['/', 'guest'], ['/menu', 'guest'], ['/menu/2', 'guest'], ['/login', 'guest'], ['/register', 'guest'],
  ['/', 'customer'], ['/cart', 'customer'], ['/orders', 'customer'], ['/orders/1006', 'customer'],
  ['/admin/orders', 'admin'], ['/admin/menu', 'admin'], ['/admin/combos', 'admin'], ['/admin/promotions', 'admin'],
]
const widths = [320, 390, 640, 820, 1440]
const withoutData = ['/login', '/register']

const options = { url: 'http://localhost:5173' }
const paths = []
const args = process.argv.slice(2)
while (args.length > 0) {
  const arg = args.shift()
  if (['--as', '--shots', '--url'].includes(arg) && args.length > 0) options[arg.slice(2)] = args.shift()
  else if (arg.startsWith('/')) paths.push(arg)
  else {
    console.error(usage)
    process.exit(1)
  }
}
const roleFor = (path) => (path.startsWith('/admin') ? 'admin' : /^\/(cart|orders)/.test(path) ? 'customer' : 'guest')
const chosen = paths.length > 0 ? paths.map((path) => [path, options.as ?? roleFor(path)]) : pages
if (options.shots) mkdirSync(options.shots, { recursive: true })

const reachable = await fetch(options.url).then((res) => res.ok, () => false)
if (!reachable) {
  console.error(`Nothing answers at ${options.url}. Start the app with: docker compose up`)
  process.exit(1)
}

const browser = await openBrowser()

const open = async (path, role, state) => {
  const errors = []
  const tab = await browser.openTab(async (event, params, call) => {
    if (event === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description?.split('\n')[0] ?? params.exceptionDetails.text)
    if (event !== 'Fetch.requestPaused') return
    const { pathname } = new URL(params.request.url)
    const reply = /^\/api\/v1\/(images|videos)\//.test(pathname)
      ? call('Fetch.continueRequest', { requestId: params.requestId })
      : (() => {
          const { status, body } = answer(params.request.method, pathname.replace('/api/v1', ''), { role, state })
          return call('Fetch.fulfillRequest', {
            requestId: params.requestId, responseCode: status,
            responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(body)).toString('base64'),
          })
        })()
    // The page can close while an answer is on its way.
    await reply.catch(() => {})
  })
  await Promise.all([tab.call('Page.enable'), tab.call('Runtime.enable'), tab.call('Fetch.enable', { patterns: [{ urlPattern: '*/api/v1/*' }] })])
  await tab.call('Emulation.setFocusEmulationEnabled', { enabled: true })
  await tab.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  if (state !== 'empty') {
    await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('cart', ${JSON.stringify(JSON.stringify(cart))})` })
  }
  const resize = (width) => tab.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
  await resize(1440)
  await tab.call('Page.navigate', { url: options.url + path })
  const isReady = (state) => document.readyState === 'complete' && Boolean(document.querySelector('main')?.innerText.trim()) && !/Loading/.test(document.querySelector('main').innerText) && (state !== 'error' || Boolean(document.querySelector('main [role=alert]')))
  let ready = false
  for (let i = 0; i < 150 && !ready; i++) {
    await sleep(100)
    ready = await tab.run(isReady, state).catch(() => false)
  }
  if (!ready && state !== 'error') errors.push('still loading after 15 seconds')
  await sleep(300)
  await tab.run(() => {
    document.head.append(Object.assign(document.createElement('style'), { textContent: '*{transition:none!important;animation:none!important}' }))
  })
  return { ...tab, resize, errors }
}

const checkNormal = async (path, role) => {
  const tab = await open(path, role, 'normal')
  const problems = {}
  const add = (name, list) => list.length > 0 && (problems[name] = [...new Set([...(problems[name] ?? []), ...list])])
  const { overPictures, ...found } = await tab.run(inspect)
  for (const [name, list] of Object.entries(found)) add(name, list)

  await tab.run(looks)
  let stops = 0
  for (; stops < 150; stops++) {
    const key = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }
    await tab.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
    await tab.call('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
    const at = await tab.run(focused)
    if (!at || at.isRepeat) break
    if (!at.isShown) add('focus is invisible', [at.name])
  }

  for (const width of widths) {
    await tab.resize(width)
    await sleep(150)
    const extra = await tab.run(overflow)
    if (extra > 0) add('scrolls sideways', [`${extra}px at ${width}`])
    add('cut off at the edge', (await tab.run(cutOff)).map((text) => `${text} at ${width}`))
    if (options.shots && [390, 1440].includes(width)) {
      const { data } = await tab.call('Page.captureScreenshot', { captureBeyondViewport: true })
      writeFileSync(join(options.shots, `${role}${path.replaceAll('/', '-')}-${width}.png`), Buffer.from(data, 'base64'))
    }
  }
  add('page error', tab.errors)
  await tab.close()
  return { problems, notes: [`${stops} keyboard stops`, overPictures > 0 && `${overPictures} texts over pictures: check their contrast by eye`].filter(Boolean) }
}

const checkState = async (path, role, state) => {
  const tab = await open(path, role, state)
  const { hasAlert, text, actions } = await tab.run(message)
  const problems = {}
  if (state === 'error' && !hasAlert) problems['failed load has no alert'] = [text]
  if (state === 'error' && hasAlert && actions.length === 0) problems['error without a way out'] = [text]
  if (tab.errors.length > 0) problems['page error'] = tab.errors
  await tab.close()
  return { problems, notes: [`${text}${actions.length > 0 ? ` [${actions.join(' | ')}]` : ' [no action]'}`] }
}

const otherStates = (path) => (withoutData.includes(path) ? [] : /\/\d+$/.test(path) ? ['error'] : ['empty', 'error'])
const jobs = chosen.flatMap(([path, role]) => [
  { path, role, state: 'normal', run: () => checkNormal(path, role) },
  ...otherStates(path).map((state) => ({ path, role, state, run: () => checkState(path, role, state) })),
])
const results = new Map()
const queue = [...jobs]
const worker = async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    results.set(job, await job.run().catch((error) => ({ problems: { 'check failed': [error.message] }, notes: [] })))
  }
}

try {
  await Promise.all(Array.from({ length: 6 }, worker))
} finally {
  await browser.close()
}

let count = 0
for (const job of jobs) {
  const { problems, notes } = results.get(job)
  console.log(`\n${job.path} (${job.role}, ${job.state})`)
  for (const note of notes) console.log(`  ${note}`)
  for (const [name, list] of Object.entries(problems)) {
    count += list.length
    console.log(`  ! ${name}: ${list.slice(0, 6).join('; ')}${list.length > 6 ? ` and ${list.length - 6} more` : ''}`)
  }
}
console.log(`\n${count} places to look at`)
