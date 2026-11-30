import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const output = fileURLToPath(new URL('../.output/public/', import.meta.url))
const template = new URL('./service-worker.txt', import.meta.url)

async function allFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? allFiles(path) : path
  }))
  return files.flat()
}

function isShellAsset(path) {
  return path === 'index.html'
    || path === 'icon.svg'
    || /^icon-(192|512)\.png$/.test(path)
    || path === 'manifest.webmanifest'
    || /^fonts\/.*\.(woff2?|ttf|otf)$/i.test(path)
    || (/^_nuxt\//.test(path) && !path.endsWith('.map'))
    || /^content\/(quran|hadith)\/(.*\/)?index\.json$/.test(path)
}

export async function buildOffline(directory = output) {
  const source = await readFile(template, 'utf8')
  const assets = (await allFiles(directory))
    .map(path => relative(directory, path).split(sep).join('/'))
    .filter(isShellAsset)
    .sort()

  if (!assets.includes('index.html') || !assets.some(path => /^_nuxt\/.+\.js$/.test(path))) {
    throw new Error('Generate the Nuxt static site before building the offline shell.')
  }

  const digest = createHash('sha256').update(source)
  for (const asset of assets) {
    digest.update(asset).update(await readFile(join(directory, asset)))
  }
  const revision = digest.digest('hex').slice(0, 20)
  const urls = assets.map(path => path === 'index.html' ? '/' : `/${path.split('/').map(encodeURIComponent).join('/')}`)
  const variables = `const SHELL_REVISION = ${JSON.stringify(revision)}\nconst SHELL_URLS = ${JSON.stringify(urls)}\n`
  await writeFile(join(directory, 'sw.js'), variables + source)
  console.log(`Generated sw.js for ${urls.length} offline shell assets (${revision}).`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await buildOffline(process.argv[2] ? resolve(process.argv[2]) : output)
}
