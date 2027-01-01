const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { download, extractAsar } = require('../tools/recover.cjs')

function fixture(t, files, bytes = '') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lbs-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const archive = path.join(dir, 'app.asar')
  const output = path.join(dir, 'source')
  const json = Buffer.from(JSON.stringify({ files }))
  const header = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4)
  header.writeUInt32LE(4)
  header.writeUInt32LE(header.length - 8, 4)
  header.writeUInt32LE(header.length - 12, 8)
  header.writeUInt32LE(json.length, 12)
  json.copy(header, 16)
  fs.writeFileSync(archive, Buffer.concat([header, Buffer.from(bytes)]))
  return { archive, output, dir }
}

test('extracts code, metadata and sidecar files as data, never overwrites a previous run', t => {
  const code = 'throw Error("do not execute")'
  const manifest = JSON.stringify({ main: 'src/main.js', version: '1.0.2' })
  const { archive, output } = fixture(t, {
    'package.json': { size: manifest.length, offset: '0' },
    src: { files: { 'main.js': { size: code.length, offset: String(manifest.length),
      integrity: { algorithm: 'SHA256', hash: createHash('sha256').update(code).digest('hex') } } } },
    '圖示.ico': { size: 3, unpacked: true },
    'lost.node': { size: 20, unpacked: true },
    shortcut: { link: 'src/main.js' }
  }, manifest + code)
  fs.mkdirSync(archive + '.unpacked')
  fs.writeFileSync(path.join(archive + '.unpacked', '圖示.ico'), Buffer.from([0, 127, 255]))
  const report = extractAsar(archive, output)
  assert.equal(report.count, 3)
  assert.equal(report.main, 'src/main.js')
  assert.equal(report.version, '1.0.2')
  assert.deepEqual(report.skipped, ['lost.node', 'shortcut'])
  assert.equal(fs.readFileSync(path.join(output, report.main), 'utf8'), code)
  assert.deepEqual(fs.readFileSync(path.join(output, '圖示.ico')), Buffer.from([0, 127, 255]))
  assert.throws(() => extractAsar(archive, output), { code: 'EEXIST' })
})

test('rejects unsafe path components on both Windows and Unix', t => {
  for (const name of ['..', '.', '../bad', '..\\bad', 'a/b', 'C:', 'NUL.txt', 'x.']) {
    const { archive, output } = fixture(t, { [name]: { size: 0, offset: '0' } })
    assert.throws(() => extractAsar(archive, output), /不安全/)
  }
})

test('rejects truncated or tampered data', t => {
  for (const entry of [{ offset: '99', size: 4 }, { offset: '-1', size: 1 },
    { offset: '0', size: 1, integrity: { algorithm: 'SHA256', hash: 'invalid' } }]) {
    const { archive, output } = fixture(t, { file: entry }, 'a')
    assert.throws(() => extractAsar(archive, output), /錯誤|失敗/)
  }
})

test('never passes an incomplete download to the extractor', async t => {
  const { dir } = fixture(t, {})
  const urls = []
  await assert.rejects(download('1.0.2', dir, async url => {
    urls.push(url)
    return new Response(url.endsWith('latest.yml') ? 'sha512: abcd==' : 'small')
  }), /大小/)
  assert.equal(urls[1], 'https://github.com/Yomisana/LBS-Desktop/releases/download/v1.0.2/Little-Big-Snake-of-Yomisana-Installer.exe')
  assert.deepEqual(fs.readdirSync(dir), ['app.asar'])
})

test('locates the x64 payload in a simulated NSIS layout with spaces', t => {
  const { unpackInstaller } = require('../tools/recover.cjs')
  const { dir, archive } = fixture(t, { 'index.js': { size: 0, offset: '0' } })
  const file = path.join(dir, 'Setup (old).exe')
  const calls = []
  const found = unpackInstaller(file, dir, '7z', (cmd, args) => {
    assert.equal(cmd, '7z')
    const dest = args.find(arg => arg.startsWith('-o')).slice(2)
    calls.push(args[4])
    if (args[4] === file) {
      fs.mkdirSync(path.join(dest, '$PLUGINSDIR'))
      for (const name of ['app-32.7z', 'app-64.7z']) {
        fs.writeFileSync(path.join(dest, '$PLUGINSDIR', name), '')
      }
    } else {
      fs.mkdirSync(path.join(dest, 'resources'))
      fs.copyFileSync(archive, path.join(dest, 'resources/app.asar'))
    }
  })
  assert.deepEqual(calls, [file, path.join(dir, 'installer', '$PLUGINSDIR', 'app-64.7z')])
  assert.equal(extractAsar(found, path.join(dir, 'out')).main, 'index.js')
})

test('checks SHA-512 and saves a complete simulated release without running it', async t => {
  const { dir } = fixture(t, {})
  const data = new ArrayBuffer(64351528)
  const digest = createHash('sha512').update(Buffer.from(data)).digest('base64')
  const manifest = 'version: 1.0.2\r\nfiles:\r\n  - url: some.exe\r\n    sha512: invalid\r\nsha512: ' + digest + '\r\n'
  const request = async url => ({
    ok: true,
    text: async () => manifest,
    arrayBuffer: async () => data
  })
  const filename = await download('1.0.2', dir, request)
  assert.equal(fs.statSync(filename).size, data.byteLength)
  assert.equal(fs.readFileSync(path.join(dir, 'latest.yml'), 'utf8'), manifest)
  new Uint8Array(data)[0] = 1
  await assert.rejects(download('1.0.2', dir, request), /SHA-512/)
})

test('skips symbolic links in unpacked files', { skip: process.platform === 'win32' }, t => {
  const { archive, output } = fixture(t, { file: { size: 1, unpacked: true } })
  fs.mkdirSync(archive + '.unpacked')
  fs.symlinkSync(archive, path.join(archive + '.unpacked', 'file'))
  assert.deepEqual(extractAsar(archive, output).skipped, ['file'])
})
