// Inspect the Windows payload as data. Never execute the installer during this check.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { extractAsar, find7zip, unpackInstaller } = require('./recover.cjs')
const pkg = require('../package.json')

const dist = path.resolve(__dirname, '../dist')
const app = path.join(dist, 'win-unpacked')
const installer = path.join(dist, 'LBS-Desktop-' + pkg.version + '-Setup.exe')
// An interrupted build can leave only the small NSIS uninstaller stub.
assert.ok(fs.statSync(installer).size > 1024 * 1024, 'Missing installer payload')
for (const filename of [installer, path.join(app, pkg.productName + '.exe')]) {
  const fd = fs.openSync(filename, 'r')
  const signature = Buffer.alloc(2)
  fs.readSync(fd, signature)
  fs.closeSync(fd)
  assert.equal(signature.toString(), 'MZ', filename)
}
for (const notice of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  assert.deepEqual(fs.readFileSync(path.join(app, notice)), fs.readFileSync(path.join(__dirname, '..', notice)))
}
for (const notice of ['LICENSE.electron.txt', 'LICENSES.chromium.html']) {
  assert.ok(fs.statSync(path.join(app, notice)).size > 0, notice)
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lbs-package-'))
try {
  const source = path.join(tmp, 'source')
  const archive = path.join(app, 'resources', 'app.asar')
  const sevenZip = find7zip()
  if (sevenZip) {
    const embedded = unpackInstaller(installer, tmp, sevenZip)
    assert.deepEqual(fs.readFileSync(embedded), fs.readFileSync(archive))
    console.log('Installer payload matches the unpacked app')
  } else {
    console.warn('7-Zip unavailable. Checking the unpacked app only.')
  }
  const report = extractAsar(archive, source)
  assert.equal(report.version, pkg.version)
  assert.equal(report.main, pkg.main)
  assert.deepEqual(report.skipped, [])
  const expected = [
    'index.js', 'src/core/app.js', 'src/core/windows.js', 'src/core/policy.js',
    'src/resource/html/splash.html', 'src/resource/css/splash.css', 'src/resource/icon.svg'
  ]
  assert.equal(report.count, expected.length + 1) // plus package.json
  for (const file of expected) {
    assert.deepEqual(fs.readFileSync(path.join(source, file)), fs.readFileSync(path.join(__dirname, '..', file)), file)
  }
  assert.equal(JSON.parse(fs.readFileSync(path.join(source, 'package.json'))).license, 'MIT')
  assert.equal(fs.existsSync(path.join(app, 'resources/app.asar.unpacked')), false)
  assert.equal(fs.existsSync(path.join(app, 'resources/app-update.yml')), false)
  console.log('Windows package verified', report)
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
