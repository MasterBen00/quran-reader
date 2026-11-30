const packIndexName = 'quran-reader-pack-index-v1'
const packCachePrefix = 'quran-reader-pack:'
const downloadHeader = 'x-quran-pack-download'
const downloadBatchSize = 6

interface SavedPack {
  id: string
  cacheName: string
  fileCount: number
}

const pendingWrites = new Map<string, Promise<void>>()

export async function registerOffline(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || typeof caches === 'undefined') return false

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    const worker = registration.active ?? registration.installing ?? registration.waiting
    if (!worker) return false

    return await new Promise<boolean>((resolve) => {
      const checkState = () => {
        if (worker.state !== 'activated' && worker.state !== 'redundant') return
        worker.removeEventListener('statechange', checkState)
        resolve(worker.state === 'activated')
      }
      worker.addEventListener('statechange', checkState)
      checkState()
    })
  } catch {
    return Boolean(navigator.serviceWorker.controller)
  }
}

function packKey(id: string): string {
  const key = new URL('/_offline/pack', location.origin)
  key.searchParams.set('id', id)
  return key.href
}

async function readPack(cache: Cache, key: Request | string): Promise<SavedPack | undefined> {
  const response = await cache.match(key)
  return response?.json().catch(() => undefined)
}

async function withPackWrite(id: string, write: () => Promise<void>): Promise<void> {
  if (navigator.locks) {
    await navigator.locks.request(`${packCachePrefix}${id}`, write)
    return
  }

  const previous = pendingWrites.get(id) ?? Promise.resolve()
  const current = previous.catch(() => {}).then(write)
  pendingWrites.set(id, current)
  try {
    await current
  } finally {
    if (pendingWrites.get(id) === current) pendingWrites.delete(id)
  }
}

function localContentUrl(path: string): string {
  const url = new URL(path, location.origin)
  if (url.origin !== location.origin || !/^\/content\/(quran|hadith)\/.+\.json$/.test(url.pathname)) {
    throw new Error('Offline downloads require local Quran or Hadith JSON files.')
  }
  url.hash = ''
  return url.href
}

async function downloadFile(cache: Cache, url: string): Promise<void> {
  try {
    const response = await fetch(url, { cache: 'no-store', headers: { [downloadHeader]: '1' } })
    const contentType = response.headers.get('content-type') ?? ''
    if (response.status !== 200 || !/^application\/(?:[\w.+-]+\+)?json\b/i.test(contentType)) {
      throw new Error(`Unexpected response (${response.status}, ${contentType || 'no content type'})`)
    }
    await response.clone().json()
    await cache.put(url, response)
  } catch (cause) {
    throw new Error(`Could not save ${new URL(url).pathname}.`, { cause })
  }
}

export async function savePack(
  id: string,
  urls: readonly string[],
  onProgress: (loaded: number, total: number) => void,
): Promise<void> {
  const files = [...new Set(urls.map(localContentUrl))]
  if (files.length === 0) throw new Error('This download has no files.')

  await withPackWrite(id, async () => {
    const index = await caches.open(packIndexName)
    const key = packKey(id)
    const previous = await readPack(index, key)
    const cacheName = `${packCachePrefix}${crypto.randomUUID()}`

    let loaded = 0
    onProgress(loaded, files.length)
    try {
      const staging = await caches.open(cacheName)
      for (let offset = 0; offset < files.length; offset += downloadBatchSize) {
        const batch = files.slice(offset, offset + downloadBatchSize)
        const results = await Promise.allSettled(batch.map(async (url) => {
          await downloadFile(staging, url)
          loaded += 1
          if (loaded < files.length) onProgress(loaded, files.length)
        }))
        const failure = results.find(result => result.status === 'rejected')
        if (failure) throw failure.reason
      }

      const pack: SavedPack = { id, cacheName, fileCount: files.length }
      // Publishing the pointer makes the entire new download visible to the service worker.
      await index.put(key, new Response(JSON.stringify(pack)))
    } catch (error) {
      await caches.delete(cacheName).catch(() => {})
      throw error
    }

    if (previous) await caches.delete(previous.cacheName).catch(() => {})
    onProgress(loaded, files.length)
  })
}

export async function removePack(id: string): Promise<void> {
  await withPackWrite(id, async () => {
    const index = await caches.open(packIndexName)
    const key = packKey(id)
    const pack = await readPack(index, key)
    await index.delete(key)
    if (pack) await caches.delete(pack.cacheName)
  })
}

export async function getSavedPacks(): Promise<string[]> {
  if (typeof caches === 'undefined') return []

  const index = await caches.open(packIndexName)
  const cacheNames = new Set(await caches.keys())
  const saved = await Promise.all((await index.keys()).map(async (key) => {
    const pack = await readPack(index, key)
    if (!pack || !cacheNames.has(pack.cacheName)) return undefined
    const cache = await caches.open(pack.cacheName)
    if ((await cache.keys()).length === pack.fileCount) return pack.id
  }))
  return saved.filter(id => id !== undefined).sort()
}
