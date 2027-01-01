const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const installer = 'Little-Big-Snake-of-Yomisana-Installer.exe'
const bytes = 64351528

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'LBS 下載 '))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.mkdirSync(path.join(dir, 'tools'))
  fs.copyFileSync(require.resolve('../tools/recover.cjs'), path.join(dir, 'tools/recover.cjs'))
  return dir
}

function resultPath(dir) {
  const root = path.join(dir, 'recovered')
  const runs = fs.readdirSync(root)
  assert.equal(runs.length, 1)
  return path.join(root, runs[0], installer)
}

test('verified installer is saved even if no 7-Zip is installed', t => {
  const cwd = workspace(t)
  const preload = path.join(cwd, 'fake-release.cjs')
  fs.writeFileSync(preload, `
    const blob = new ArrayBuffer(${bytes})
    const sha = require('node:crypto').createHash('sha512').update(Buffer.from(blob)).digest('base64')
    global.fetch = async () => ({
      ok: true, text: async () => 'sha512: ' + sha, arrayBuffer: async () => blob
    })
    require('node:child_process').execFileSync = () => { throw new Error('7z missing') }
  `)
  const log = path.join(cwd, 'output.log')
  const fd = fs.openSync(log, 'wx')
  let result
  try {
    result = spawnSync(process.execPath, ['--require', preload, 'tools/recover.cjs'],
      { cwd, stdio: ['ignore', fd, fd], env: { ...process.env, LBS_7ZIP: '' } })
  } finally {
    fs.closeSync(fd)
  }
  const output = fs.readFileSync(log, 'utf8')
  assert.ifError(result.error)
  assert.equal(result.status, 0, output)
  assert.match(output, /尚未解包/)
  assert.equal(fs.statSync(resultPath(cwd)).size, bytes)
})

test('Mac downloader verifies a simulated release before promoting it to EXE', {
  skip: process.platform === 'win32'
}, t => {
  const cwd = workspace(t)
  fs.copyFileSync(path.resolve(__dirname, '../Recover.command'), path.join(cwd, 'Recover.command'))
  // Substitute only the transport. The script still uses real SHA-512 and size checks.
  fs.writeFileSync(path.join(cwd, 'curl'), `#!/bin/bash
set -eu
while [ "$1" != --output ]; do shift; done
case "$3" in
  */latest.yml) printf 'version: 1.0.2\\r\\nsha512: %s\\r\\n' "$TEST_HASH" > "$2" ;;
  */${installer}) cp "$TEST_DATA" "$2" ;;
  *) exit 1 ;;
esac
`, { mode: 0o755 })
  fs.writeFileSync(path.join(cwd, 'open'), '#!/bin/bash\nexit 0\n', { mode: 0o755 })
  const data = path.join(cwd, 'fixture')
  fs.writeFileSync(data, '')
  fs.truncateSync(data, bytes)
  const hash = require('node:crypto').createHash('sha512').update(fs.readFileSync(data)).digest('base64')
  const run = value => spawnSync('/bin/bash', ['Recover.command'], {
    cwd, encoding: 'utf8',
    env: { ...process.env, PATH: cwd + ':/usr/bin:/bin', TEST_DATA: data, TEST_HASH: value }
  })
  // No Node tools are required for standalone use.
  fs.renameSync(path.join(cwd, 'tools'), path.join(cwd, 'unused'))
  const bad = run('wrong')
  assert.equal(bad.status, 1, bad.stderr)
  assert.match(bad.stderr, /SHA-512/)
  assert.equal(fs.existsSync(resultPath(cwd)), false)
  fs.renameSync(path.join(cwd, 'recovered'), path.join(cwd, 'rejected'))
  const good = run(hash)
  assert.equal(good.status, 0, good.stderr)
  assert.match(good.stdout, /驗證通過/)
  assert.equal(fs.statSync(resultPath(cwd)).size, bytes)
})
