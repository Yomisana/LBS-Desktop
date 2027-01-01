// Exercise the actual windows without contacting the game or using a player's profile.
const { app, BrowserWindow, Menu, session } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { once } = require('node:events')
const { start } = require('../src/core/app')
const { HOME } = require('../src/core/policy')

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lbs-smoke-'))
app.setPath('userData', profile)
app.once('quit', () => {
  // Windows may still have a Chromium profile file open until the process exits.
  try { fs.rmSync(profile, { recursive: true, force: true }) } catch {}
})
const timeout = setTimeout(() => {
  console.error('Electron test timed out')
  app.exit(1)
}, 30000)

app.whenReady().then(async () => {
  const gate = Promise.withResolvers()
  const urls = []
  session.defaultSession.protocol.handle('https', async request => {
    urls.push(request.url)
    if (request.url !== HOME) return new Response('', { status: 404 })
    await gate.promise
    return new Response('<!doctype html><title>Offline test</title>', {
      headers: { 'content-type': 'text/html' }
    })
  })
  const dialog = {
    async showMessageBox(_win, options) { throw new Error(options.detail) }
  }
  const { main, splash } = await start({ app, BrowserWindow, Menu, session, dialog })
  const shown = once(main, 'show')
  const loaded = once(main.webContents, 'did-finish-load')
  await once(splash.webContents, 'did-finish-load')
  const inspect = code => splash.webContents.executeJavaScript(code)
  assert.equal(await inspect('document.querySelector("h1").textContent'), 'LBS Desktop')
  assert.ok(await inspect('document.images[0].naturalWidth > 0'))
  assert.equal(await inspect('document.scripts.length'), 0)
  const visible = await inspect('Array.from(document.querySelectorAll("[role=status] span")).filter(s => s.getClientRects().length).map(s => s.id)')
  assert.deepEqual(visible, [/^zh\b/i.test(app.getLocale()) ? 'zh' : 'en'])
  gate.resolve()
  await Promise.all([shown, loaded])
  assert.equal(splash.isDestroyed(), true)
  assert.equal(main.webContents.getURL(), HOME)
  assert.equal(main.isFullScreen(), true)
  const evaluate = code => main.webContents.executeJavaScript(code)
  assert.equal(await evaluate('document.title'), 'Offline test')
  assert.equal(await evaluate('typeof require'), 'undefined')
  assert.equal(await evaluate('typeof process'), 'undefined')
  assert.equal(await evaluate('typeof window.api'), 'undefined')
  assert.equal(await evaluate('window.open("https://example.org/") === null'), true)
  assert.ok(urls.every(url => url.startsWith(HOME)))
  clearTimeout(timeout)
  console.log('Desktop smoke test passed')
  app.exit(0)
}).catch(error => {
  console.error(error)
  app.exit(1)
})
