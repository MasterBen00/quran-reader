import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const origin = 'https://reader.test'
const quran = '/content/quran/surah-1.json'
const secondSurah = '/content/quran/surah-2.json'
const hadith = '/content/hadith/bukhari/book-1.json'

function memoryCaches(fetchFromNetwork) {
  const caches = new Map()
  const urlOf = request => new URL(request instanceof Request ? request.url : request, origin)

  return {
    async keys() { return [...caches.keys()] },
    async delete(name) { return caches.delete(name) },
    async open(name) {
      if (caches.has(name)) return caches.get(name)
      const files = new Map()
      const cache = {
        async keys() { return [...files.keys()].map(url => new Request(url)) },
        async put(request, response) { files.set(urlOf(request).href, response.clone()) },
        async delete(request) { return files.delete(urlOf(request).href) },
        async match(request, { ignoreSearch } = {}) {
          const url = urlOf(request)
          if (ignoreSearch) {
            for (const [key, response] of files) {
              if (new URL(key).pathname === url.pathname) return response.clone()
            }
          }
          return files.get(url.href)?.clone()
        },
        async addAll(urls) {
          for (const url of urls) {
            const response = await fetchFromNetwork(url)
            assert.ok(response.ok)
            await cache.put(url, response)
          }
        },
      }
      caches.set(name, cache)
      return cache
    },
    async match(request, { cacheName, ...options } = {}) {
      return caches.get(cacheName)?.match(request, options)
    },
  }
}

async function setup(t) {
  const shell = '<!doctype html><main>Reader shell</main>'
  const files = new Map([
    ['/', new Response(shell, { headers: { 'content-type': 'text/html' } })],
    ['/_nuxt/app.js', new Response('window.reader = true')],
    ['/fonts/reader.woff2', new Response('font bytes')],
    ['/content/quran/index.json', Response.json({ version: 1 })],
    ['/content/hadith/index.json', Response.json({ version: 1 })],
    [quran, Response.json({ ayahs: ['verse'] })],
    [secondSurah, Response.json({ ayahs: ['second verse'] })],
    [hadith, Response.json({ hadiths: ['narration'] })],
  ])
  const browser = { online: true, files }
  const onlineFetch = async (request) => {
    if (!browser.online) throw new TypeError('Disconnected')
    const url = new URL(typeof request === 'string' ? request : request.url, origin)
    return files.get(url.pathname)?.clone() ?? files.get('/').clone()
  }
  const cacheStorage = memoryCaches(onlineFetch)
  globalThis.caches = cacheStorage
  globalThis.location = new URL(origin)
  t.after(() => {
    delete globalThis.caches
    delete globalThis.location
  })

  const root = await mkdtemp(join(tmpdir(), 'quran-offline-'))
  t.after(() => rm(root, { force: true, recursive: true }))
  for (const path of ['_nuxt', 'fonts', 'content/quran', 'content/hadith/bukhari']) {
    await mkdir(join(root, path), { recursive: true })
  }
  await writeFile(join(root, 'index.html'), shell)
  for (const path of ['/_nuxt/app.js', '/fonts/reader.woff2', '/content/quran/index.json', '/content/hadith/index.json', quran, secondSurah, hadith]) {
    await writeFile(join(root, path), await files.get(path).clone().text())
  }

  const { buildOffline } = await import('../scripts/build-offline.mjs')
  await buildOffline(root)
  const code = await readFile(join(root, 'sw.js'), 'utf8')
  const listeners = new Map()
  runInNewContext(code, {
    URL, Request, Response, caches: cacheStorage, fetch: onlineFetch,
    self: {
      location: new URL(origin),
      clients: { async claim() {} },
      addEventListener(type, listener) { listeners.set(type, listener) },
    },
  })
  for (const type of ['install', 'activate']) {
    let completion
    listeners.get(type)({ waitUntil(promise) { completion = promise } })
    await completion
  }

  const dispatchFetch = (request) => {
    let response
    listeners.get('fetch')({ request, respondWith(promise) { response = promise } })
    return response ?? onlineFetch(request)
  }
  t.mock.method(globalThis, 'fetch', (input, init) => dispatchFetch(new Request(input, init)))

  return {
    ...await import('../app/utils/offline.ts'),
    browser,
    workerFetch(path, navigation = false) {
      const request = new Request(new URL(path, origin))
      if (navigation) Object.defineProperty(request, 'mode', { value: 'navigate' })
      return dispatchFetch(request)
    },
  }
}

test('an offline deep link loads the shell, chunks, fonts, and text indexes', async (t) => {
  const { browser, workerFetch } = await setup(t)
  browser.online = false

  assert.match(await (await workerFetch('/quran/2?focus=255#ayah-255', true)).text(), /Reader shell/)
  assert.match(await (await workerFetch('/hadith/bukhari/1', true)).text(), /Reader shell/)
  assert.match(await (await workerFetch('/_nuxt/app.js')).text(), /window.reader/)
  assert.equal(await (await workerFetch('/fonts/reader.woff2')).text(), 'font bytes')
  assert.deepEqual(await (await workerFetch('/content/quran/index.json')).json(), { version: 1 })
})

test('committing downloads publishes each pack independently with progress', async (t) => {
  const { browser, workerFetch, savePack, removePack, getSavedPacks } = await setup(t)
  const progress = []
  await savePack('quran', [`${quran}?v=1`, `${quran}?v=1`, `${secondSurah}?v=1`], (...entries) => progress.push(entries))
  await savePack('bukhari', [hadith], () => {})
  assert.deepEqual(progress, [[0, 2], [1, 2], [2, 2]])
  assert.deepEqual(await getSavedPacks(), ['bukhari', 'quran'])

  browser.online = false
  assert.deepEqual(await (await workerFetch(`${quran}?v=1`)).json(), { ayahs: ['verse'] })
  await removePack('quran')
  assert.equal((await workerFetch(`${quran}?v=1`)).status, 503)
  assert.deepEqual(await (await workerFetch(hadith)).json(), { hadiths: ['narration'] })
  assert.deepEqual(await getSavedPacks(), ['bukhari'])
})

test('a failed replacement keeps the previous copy readable after a change in version', async (t) => {
  const { browser, workerFetch, savePack, getSavedPacks } = await setup(t)
  await savePack('quran', [`${quran}?v=1`, `${secondSurah}?v=1`], () => {})
  browser.files.set(quran, Response.json({ ayahs: ['revised edition'] }))
  browser.files.delete(secondSurah)
  await assert.rejects(savePack('quran', [`${quran}?v=2`, `${secondSurah}?v=2`], () => {}), /surah-2\.json/)

  browser.online = false
  assert.deepEqual(await getSavedPacks(), ['quran'])
  assert.deepEqual(await (await workerFetch(`${quran}?v=2`)).json(), { ayahs: ['verse'] })
})

test('a first-time download backed by SPA HTML does not publish the pack', async (t) => {
  const { getSavedPacks, savePack, workerFetch } = await setup(t)
  const missing = '/content/quran/surah-115.json'

  await assert.rejects(savePack('quran', [quran, missing], () => {}), /surah-115\.json/)
  assert.deepEqual(await getSavedPacks(), [])
  const response = await workerFetch(missing)
  assert.equal(response.status, 404)
  assert.match(response.headers.get('content-type'), /application\/json/)
})
