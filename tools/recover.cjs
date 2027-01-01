// Read the released application as data. Never launch an installer or import recovered JS.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { parseArgs } = require('node:util')

const installer = 'Little-Big-Snake-of-Yomisana-Installer.exe'
const sizes = { '1.0.2': 64351528, '1.0.1': 64329662, '1.0.0': 64329655 }
const releaseBase = 'https://github.com/Yomisana/LBS-Desktop/releases/download/v'
const hash = (data, algorithm) => createHash(algorithm).update(data)

async function download(version, directory, request = fetch) {
  const base = releaseBase + version + '/'
  async function get(name) {
    const response = await request(base + name, { signal: AbortSignal.timeout(180000) })
    if (!response.ok) throw new Error(name + ' HTTP ' + response.status)
    return response
  }
  const manifest = await (await get('latest.yml')).text()
  const expected = /^sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?\s*$/m.exec(manifest)?.[1]
  if (!expected) throw new Error('latest.yml 缺少 SHA-512')
  const data = Buffer.from(await (await get(installer)).arrayBuffer())
  if (data.length !== sizes[version] || hash(data, 'sha512').digest('base64') !== expected) {
    throw new Error('安裝檔大小或 SHA-512 不符，停止解包。')
  }
  const filename = path.join(directory, installer)
  fs.writeFileSync(filename, data, { flag: 'wx' })
  fs.writeFileSync(path.join(directory, 'latest.yml'), manifest, { flag: 'wx' })
  return filename
}

function find7zip() {
  if (process.env.LBS_7ZIP) return process.env.LBS_7ZIP
  const candidates = process.platform === 'win32'
    ? [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)']]
        .filter(Boolean).map(dir => path.join(dir, '7-Zip', '7z.exe')).concat('7z.exe')
    : ['7zz', '7z']
  for (const command of candidates) {
    try {
      execFileSync(command, ['i'], { stdio: 'ignore' })
      return command
    } catch {}
  }
  return null
}

function unpackInstaller(file, directory, sevenZip, run = execFileSync) {
  // The electron-builder NSIS installer normally embeds $PLUGINSDIR/app-64.7z.
  function extract(source, destination, names) {
    fs.mkdirSync(destination)
    run(sevenZip, ['x', '-y', '-r', '-o' + destination, source, ...names],
      { stdio: ['ignore', 'ignore', 'inherit'] })
  }
  const outer = path.join(directory, 'installer')
  const inner = path.join(directory, 'resources')
  const resources = ['app.asar', 'app.asar.unpacked']
  extract(file, outer, ['app-*.7z', ...resources])
  function find(dir, pattern) {
    return fs.readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter(item => item.isFile() && pattern.test(item.name))
      .map(item => path.join(item.parentPath, item.name))
  }
  const direct = find(outer, /^app\.asar$/i)[0]
  if (direct) return direct
  const packages = find(outer, /^app-.*\.7z$/i)
  const payload = packages.find(p => /app-(64|x64)\.7z$/i.test(p)) || packages[0]
  if (!payload) throw new Error('找不到 app-*.7z 或 app.asar，請檢查 ' + outer)
  extract(payload, inner, resources)
  const asar = find(inner, /^app\.asar$/i)[0]
  if (!asar) throw new Error('封裝內沒有 app.asar，請用 7-Zip 檢查 ' + payload)
  return asar
}

// ASAR stores two Chromium Pickles (size, JSON directory), then file bytes.
function extractAsar(filename, output) {
  const data = fs.readFileSync(filename)
  if (data.length < 16) throw new Error('ASAR 標頭不完整')
  const headerSize = data.readUInt32LE(4)
  const start = 8 + headerSize
  const jsonSize = data.readUInt32LE(12)
  if (data.readUInt32LE(0) !== 4 || start > data.length || 16 + jsonSize > start) {
    throw new Error('ASAR 標頭不完整')
  }
  const root = JSON.parse(data.toString('utf8', 16, 16 + jsonSize))
  if (!root.files || typeof root.files !== 'object') throw new Error('找不到 ASAR 檔案清單')
  fs.mkdirSync(output)
  let count = 0
  const skipped = []

  function visit(entries, parent) {
    for (const [name, entry] of Object.entries(entries)) {
      if (/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name) || !name ||
          /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name)) {
        throw new Error('不安全的檔案名稱 ' + JSON.stringify(name))
      }
      const relative = path.join(parent, name)
      const target = path.join(output, relative)
      if (entry.files) {
        fs.mkdirSync(target)
        visit(entry.files, relative)
        continue
      }
      if ('link' in entry) {
        skipped.push(relative)
        continue
      }
      const { size, offset } = entry
      if (!Number.isSafeInteger(size) || size < 0) throw new Error('檔案大小錯誤 ' + relative)
      let content
      if (entry.unpacked) {
        const source = path.join(filename + '.unpacked', relative)
        const stat = fs.lstatSync(source, { throwIfNoEntry: false })
        // Skip links, including a link in an ancestor of the sidecar file.
        if (!stat?.isFile() || fs.realpathSync(source) !==
            path.join(fs.realpathSync(path.dirname(filename)), path.basename(filename) + '.unpacked', relative)) {
          skipped.push(relative)
          continue
        }
        content = fs.readFileSync(source)
      } else {
        const at = start + Number(offset)
        if (!Number.isSafeInteger(at) || at < start || at + size > data.length) {
          throw new Error('ASAR 位移錯誤 ' + relative)
        }
        content = data.subarray(at, at + size)
      }
      if (content.length !== size || (entry.integrity?.algorithm === 'SHA256' &&
          hash(content, 'sha256').digest('hex') !== entry.integrity.hash)) {
        throw new Error('檔案驗證失敗 ' + relative)
      }
      fs.writeFileSync(target, content, { flag: 'wx' })
      count++
    }
  }
  visit(root.files, '')
  const manifest = path.join(output, 'package.json')
  const pkg = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : {}
  return {
    version: pkg.version,
    main: pkg.main || (fs.existsSync(path.join(output, 'index.js')) ? 'index.js' : null),
    count,
    skipped,
    sha256: hash(data, 'sha256').digest('hex')
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      version: { type: 'string', default: '1.0.2' },
      'download-only': { type: 'boolean' }
    },
    allowPositionals: true
  })
  const version = values.version
  const input = positionals[0] && path.resolve(positionals[0])
  if (positionals.length > 1 || (input && values['download-only']) || !Object.hasOwn(sizes, version) ||
      (input && !/\.(exe|asar)$/i.test(input))) {
    throw new Error('node tools/recover.cjs [--version 1.0.2] [--download-only | Installer.exe | app.asar]')
  }
  const isAsar = input && /\.asar$/i.test(input)
  const base = path.resolve(__dirname, '../recovered')
  fs.mkdirSync(base, { recursive: true })
  const directory = fs.mkdtempSync(path.join(base, input ? 'local-' : 'v' + version + '-'))
  console.log('輸出目錄', directory)
  if (!input) console.log('正在下載並檢查 GitHub Release v' + version)
  const source = input || await download(version, directory)
  if (!input) console.log('大小與 SHA-512 驗證通過，安裝檔已儲存於', source)
  if (values['download-only']) return
  const sevenZip = isAsar ? null : find7zip()
  if (!isAsar && !sevenZip) {
    const message = '尚未解包。請安裝完整的 7-Zip 後指定已下載的 EXE，或直接指定 resources/app.asar。'
    if (input) throw new Error(message)
    console.warn(message)
    return
  }
  const archive = isAsar ? source : unpackInstaller(source, directory, sevenZip)
  const target = path.join(directory, 'source')
  const report = extractAsar(archive, target)
  fs.writeFileSync(path.join(directory, 'report.json'), JSON.stringify(report, null, 2))
  console.log('解包完成', target, report)
}

if (require.main === module) main().catch(error => {
  console.error(error.message, error.cause?.message || '')
  process.exitCode = 1
})

module.exports = { download, extractAsar, find7zip, unpackInstaller }
