'use strict'

const HOME = 'https://littlebigsnake.com/'

function isGameUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      (url.hostname === 'littlebigsnake.com' || url.hostname.endsWith('.littlebigsnake.com'))
  } catch {
    return false
  }
}

function configureSession(session) {
  session.setPermissionCheckHandler((_page, permission, origin) =>
    permission === 'fullscreen' && isGameUrl(origin))
  session.setPermissionRequestHandler((_page, permission, respond, details) => {
    respond(permission === 'fullscreen' && details.isMainFrame && isGameUrl(details.requestingUrl))
  })
  session.on('will-download', event => event.preventDefault())
}

function restrictNavigation(page, allowed) {
  page.setWindowOpenHandler(() => ({ action: 'deny' }))
  page.on('will-navigate', event => {
    if (!allowed(event.url)) event.preventDefault()
  })
  page.on('will-redirect', event => {
    if (event.isMainFrame && !allowed(event.url)) event.preventDefault()
  })
}

module.exports = { HOME, configureSession, isGameUrl, restrictNavigation }
