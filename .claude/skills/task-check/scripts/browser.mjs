import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const programs = [process.env.CHROME_PATH, '/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser']

// Talks to Chromium directly, so the project needs no browser package.
export const openBrowser = async () => {
  const program = programs.find((path) => path && existsSync(path))
  if (!program) throw new Error('Chromium was not found. Set CHROME_PATH to its location.')
  const profile = mkdtempSync(join(tmpdir(), 'task-check-'))
  const child = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
  const exited = new Promise((done) => child.once('exit', done))
  const close = async () => {
    child.kill()
    await exited
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  }

  const portFile = join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 100 && !(existsSync(portFile) && readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100)
  if (!existsSync(portFile)) {
    await close()
    throw new Error('Chromium did not start.')
  }
  const [port, path] = readFileSync(portFile, 'utf8').split('\n')
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`)
  await new Promise((done, fail) => {
    socket.onopen = done
    socket.onerror = () => fail(new Error('Could not connect to Chromium.'))
  })

  let lastId = 0
  const waiting = new Map()
  const listeners = new Map()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.id) {
      const { done, fail } = waiting.get(message.id)
      waiting.delete(message.id)
      return message.error ? fail(new Error(message.error.message)) : done(message.result)
    }
    listeners.get(message.sessionId)?.(message.method, message.params)
  }
  const send = (method, params = {}, sessionId) =>
    new Promise((done, fail) => {
      const id = ++lastId
      waiting.set(id, { done, fail })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })

  const openTab = async (onEvent) => {
    const { browserContextId } = await send('Target.createBrowserContext')
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const call = (method, params) => send(method, params, sessionId)
    listeners.set(sessionId, (method, params) => onEvent(method, params, call))
    const run = async (fn, ...args) => {
      const { result, exceptionDetails } = await call('Runtime.evaluate', {
        expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
      })
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      return result.value
    }
    return { call, run, close: () => send('Target.disposeBrowserContext', { browserContextId }) }
  }
  return { openTab, close }
}
