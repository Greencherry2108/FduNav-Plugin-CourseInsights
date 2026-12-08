import {build} from 'vite'
import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises'
import {resolve, relative, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {deflateRawSync} from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = resolve(root, 'release/course-insights-market')
const built = await build({
    configFile: resolve(root, 'plugins/course-insights/vite.config.mjs'),
    mode: 'market',
})
await copyFile(resolve(root, 'plugin.json'), resolve(output, 'plugin.json'))
await copyFile(resolve(root, 'LICENSE'), resolve(output, 'LICENSE'))
await copyFile(resolve(root, 'README.md'), resolve(output, 'README.md'))

const emitted = (Array.isArray(built) ? built : [built]).flatMap(result => result.output.map(file => file.fileName))
const packageFiles = [...new Set([...emitted, 'plugin.json', 'LICENSE', 'README.md'])].sort()

function crc32(bytes) {
    let crc = 0xffffffff
    for (const byte of bytes) {
        crc ^= byte
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
    return (crc ^ 0xffffffff) >>> 0
}

// A portable ZIP writer keeps the release build independent of PowerShell/zip executables.
const locals = [], central = []
let offset = 0
for (const file of packageFiles) {
    const path = resolve(output, file)
    const name = Buffer.from(relative(output, path).replaceAll('\\', '/'))
    const plain = await readFile(path), compressed = deflateRawSync(plain), crc = crc32(plain)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x800, 6)
    header.writeUInt16LE(8, 8); header.writeUInt16LE(33, 12); header.writeUInt32LE(crc, 14)
    header.writeUInt32LE(compressed.length, 18); header.writeUInt32LE(plain.length, 22); header.writeUInt16LE(name.length, 26)
    locals.push(header, name, compressed)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50); record.writeUInt16LE(20, 4); record.writeUInt16LE(20, 6)
    record.writeUInt16LE(0x800, 8); record.writeUInt16LE(8, 10); record.writeUInt16LE(33, 14)
    record.writeUInt32LE(crc, 16); record.writeUInt32LE(compressed.length, 20); record.writeUInt32LE(plain.length, 24)
    record.writeUInt16LE(name.length, 28); record.writeUInt32LE(offset, 42)
    central.push(record, name)
    offset += header.length + name.length + compressed.length
}
const directory = Buffer.concat(central), end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10)
end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16)
const archive = resolve(root, 'release/package.zip')
await mkdir(dirname(archive), {recursive: true})
await writeFile(archive, Buffer.concat([...locals, directory, end]))
console.log(`Plugin package: ${archive}`)
