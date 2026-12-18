const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const app = require('../server')
const en = require('../locales/en.json')
const fr = require('../locales/fr.json')

let origin
before(async () => {
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  origin = 'http://127.0.0.1:' + app.address().port
})
after(() => app.close())

test('locales have identical, nonempty keys', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(fr).sort())
  for (const dict of [fr, en]) {
    for (const value of Object.values(dict)) assert.ok(value.trim())
  }
})

test('language preference, browser priority and legacy bookmarks', async () => {
  for (const [path, accept, cookie, expected] of [
    ['/', 'fr-CA,en;q=0.8', '', '/fr'],
    ['/', 'es,fr;q=0.3,en-US;q=0.9', '', '/en'],
    ['/', 'fr;q=0', '', '/en'],
    ['/', 'fr', 'lf_lang=en', '/en'],
    ['/about', 'en', 'lf_lang=fr', '/fr#profil'],
    ['/projects', 'fr-CA', '', '/fr#projets'],
    ['/links', 'en', '', '/en#links'],
    ['/social', 'en', '', '/en#links'],
    ['/Front', 'en', '', '/en'],
    ['/home', 'fr-CA', '', '/fr'],
    ['/index.html', 'en', '', '/en'],
    ['/login', 'en', '', '/en'],
    ['/cs2dropclock', 'fr-CA', '', '/fr'],
    ['/en/', 'fr', '', '/en'],
    ['/EN', 'fr', '', '/en'],
    ['/EN/', 'fr', '', '/en'],
    ['/pixtray/?from=pages', 'fr-CA', '', '/fr/pixtray?from=pages']
  ]) {
    const response = await fetch(origin + path, {redirect: 'manual', headers: {'Accept-Language':accept, cookie}})
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), expected)
    assert.match(response.headers.get('cache-control'), /no-store/)
  }
})

test('prefixed legacy paths, sections and deep links permanently redirect', async () => {
  for (const [path, expected] of [
    ['/en/Front', '/en'],
    ['/fr/Front', '/fr'],
    ['/en/front', '/en'],
    ['/en/home', '/en'],
    ['/fr/accueil', '/fr'],
    ['/en/index.html', '/en'],
    ['/en/about', '/en#about'],
    ['/fr/about', '/fr#profil'],
    ['/en/links', '/en#links'],
    ['/fr/liens', '/fr#liens'],
    ['/en/social', '/en#links'],
    ['/en/projets', '/en#projects'],
    ['/fr/projects', '/fr#projets'],
    ['/en/affiliations', '/en#links'],
    ['/en/login', '/en'],
    ['/en/cs2stall', '/en'],
    ['/en/PixTray', '/en/pixtray'],
    ['/FR/Dispattern', '/fr/dispattern'],
    ['/en/pixtray.html', '/en/pixtray'],
    ['/en/dispattern/', '/en/dispattern'],
    ['/en/zonelock/index.html', '/en/zonelock'],
    ['/en/pixtray/some/deep/path', '/en/pixtray'],
    ['/dispattern/extra', '/en/dispattern'],
    ['/projects/zonelock', '/en/zonelock'],
    ['/en/projets/pixtray', '/en/pixtray'],
    ['/auth/steam', '/en']
  ]) {
    const response = await fetch(origin + path, {redirect: 'manual', headers: {'Accept-Language':'en'}})
    const status = /^\/(en|fr)\//i.test(path) ? 308 : 302
    assert.equal(response.status, status, path)
    assert.equal(response.headers.get('location'), expected, path)
  }
  for (const path of ['/en/missing', '/fr/fake-page', '/en/pixtrayx', '/unknown/deep/path']) {
    const response = await fetch(origin + path, {redirect: 'manual'})
    assert.equal(response.status, 404, path)
  }
})

for (const [lang, dict] of Object.entries({en, fr})) {
  test('server renders all content and metadata in ' + lang, async () => {
    const result = await fetch(origin + '/' + lang, {headers:{cookie:'lf_lang=' + (lang === 'fr' ? 'en' : 'fr')}})
    const html = await result.text()
    assert.equal(result.status, 200)
    assert.equal(result.headers.get('content-language'), lang)
    assert.ok(html.includes('<html lang="' + lang + '"'))
    assert.ok(html.includes('<title>' + dict.title.replace('&','&amp;') + '</title>'))
    assert.ok(html.includes('rel="canonical" href="https://lasfar.net/' + lang + '"'))
    assert.ok(html.includes('https://github.com/OhLasFar'))
    assert.doesNotMatch(html, /{{\w+}}|\[\[\w+\]\]/)
    const visible = html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'')
    for (const key of ['intro','bio1','dev','projects','prev','share','zone','pix','dis']) {
      assert.ok(visible.includes(dict[key]), key)
    }
    const missing = await fetch(origin + '/' + lang + '/missing')
    assert.equal(missing.status,404)
    assert.ok((await missing.text()).includes(dict.notFound))
  })
}

test('all site assets and alternate pages are served', async () => {
  const html = await (await fetch(origin + '/fr')).text()
  const files = new Set([...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(m=>m[1]))
  for (const file of [...files, '/aura.js', '/sound.js', '/dragon.webp', '/space-grotesk.woff2', '/sitemap.xml', '/robots.txt']) {
    const result = await fetch(origin + file)
    assert.equal(result.status, 200, file)
    assert.ok((await result.arrayBuffer()).byteLength > 0)
    const cached = await fetch(origin + file, { headers:{'If-None-Match':result.headers.get('etag')} })
    assert.equal(cached.status,304)
  }
})

test('eight canonical URLs with both translations and a default', async () => {
  const xml = await (await fetch(origin+'/sitemap.xml')).text()
  assert.equal(xml.match(/<loc>/g).length,8)
  assert.equal(xml.match(/<xhtml:link /g).length,24)
  for (const page of ['', '/pixtray', '/zonelock', '/dispattern']) {
    for (const lang of ['fr','en']) {
      assert.ok(xml.includes('<loc>https://lasfar.net/'+lang+page+'</loc>'))
      const html = await (await fetch(origin+'/'+lang+page)).text()
      assert.ok(html.includes('rel="canonical" href="https://lasfar.net/'+lang+page+'"'))
      for (const locale of ['fr','en']) assert.ok(html.includes('hreflang="'+locale+'" href="https://lasfar.net/'+locale+page+'"'))
      assert.ok(!html.includes('x.com/OhLasFar'))
      assert.doesNotMatch(html,/[\u2014\u2015]|&(?:mdash|#8212|#x2014);/i)
      assert.doesNotMatch(html,/\[\[\w+\]\]|{{\w+}}/)
      if (!page) {
        assert.ok(html.includes('https://x.com/LasFar'))
        assert.ok(html.includes('href="/'+lang+'/pixtray"'))
        assert.ok(html.includes('href="/'+lang+'/dispattern"'))
        assert.ok(html.includes('href="/'+lang+'/zonelock"'))
      }
    }
  }
})

const {release} = require('../releases')
for (const slug of ['pixtray','zonelock']) {
  test(slug + ' has language negotiation, matching translations, demos and links', async()=>{
    const en = require('../locales/'+slug+'.en.json')
    const fr = require('../locales/'+slug+'.fr.json')
    assert.deepEqual(Object.keys(en).sort(),Object.keys(fr).sort())
    for (const lang of ['en','fr']) {
      const preferred = await fetch(origin+'/'+slug+'/', {redirect:'manual',headers:{'Accept-Language':lang+'-CA'}})
      assert.equal(preferred.headers.get('location'),'/'+lang+'/'+slug)
      const result = await fetch(origin+'/'+lang+'/'+slug)
      const html = await result.text()
      assert.equal(result.headers.get('content-language'),lang)
      assert.doesNotMatch(html,/\[\[\w+\]\]|{{\w+}}|undefined/)
      assert.ok(html.includes((lang==='en'?en:fr).headline))
      assert.ok(html.includes('href="/'+lang+'/'+(slug==='pixtray'?'zonelock':'pixtray')+'"'))
      const json = JSON.parse(html.match(/application\/ld\+json">([^<]+)</)[1])
      assert.equal(json['@type'],'SoftwareApplication')
      assert.equal(json.downloadUrl,release(slug).setup)
      assert.equal(json.url,'https://lasfar.net/'+lang+'/'+slug)
      for (const link of html.matchAll(/(?:src|href|poster)="(\/[^"]+)"/g)) {
        const r = await fetch(origin+link[1], {method:'HEAD'})
        assert.equal(r.status,200,link[1])
      }
    }
  })
}
test('only stable releases with the expected installer become direct downloads', () => {
  const data = {tag_name:'v1.2.3',assets:[{name:'pixtray-setup-v1.2.3.exe',size:1234}]}
  assert.equal(release('pixtray',data).setup,'https://github.com/OhLasFar/pixtray/releases/download/v1.2.3/pixtray-setup-v1.2.3.exe')
  assert.equal(release('pixtray',data).zip,release('pixtray',data).notes)
  assert.equal(release('pixtray',{...data,draft:true}),null)
  assert.equal(release('pixtray',{...data,prerelease:true}),null)
  assert.equal(release('zonelock',data),null)
})
test('video playback supports seeking',async()=>{
  const response = await fetch(origin+'/z-demo.webm',{headers:{Range:'bytes=2-11'}})
  assert.equal(response.status,206)
  assert.equal((await response.arrayBuffer()).byteLength,10)
  const invalid = await fetch(origin+'/z-plans.webm',{headers:{Range:'bytes=9999999999-'}})
  assert.equal(invalid.status,416)
})

test('Dispattern has its desk and collector, a working destination and three patterns per language',async()=>{
  assert.deepEqual(Object.keys(require('../locales/dispattern.fr.json')).sort(),Object.keys(require('../locales/dispattern.en.json')).sort())
  for(const lang of ['fr','en']){
    const res=await fetch(origin+'/dispattern/',{headers:{'Accept-Language':lang}})
    assert.equal(res.url,origin+'/'+lang+'/dispattern')
    assert.equal(res.headers.get('content-language'),lang)
    const body=await res.text()
    assert.match(body,/class="dp-art">\s*<img src="\/dispattern-bg.webp"[^>]*>\s*<img src="\/dispattern.webp"/)
    assert.ok(body.includes('href="https://dispattern.com/"'))
    assert.ok(body.includes(lang==='fr'?'Visiter le site':'Visit the site'))
    assert.ok(body.includes('property="og:image" content="https://lasfar.net/dispattern-share.png"'))
    const card=await fetch(origin+'/dispattern-share.png')
    assert.equal(card.headers.get('content-type'),'image/png')
    const png=Buffer.from(await card.arrayBuffer())
    assert.equal(png.readUInt32BE(16),1200)
    assert.equal(png.readUInt32BE(20),630)
    assert.match(body,/<table>/)
    for(const id of [293,490,80]) {
      assert.ok(body.includes('<tr data-seed="'+id+'">'))
      assert.ok(body.includes('src="/finish-'+id+'.webp"'))
    }
    for (const link of body.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
      const r = await fetch(origin+link[1], {method:'HEAD'})
      assert.equal(r.status,200,link[1])
    }
  }
})

const {eligible,syncOne,fallback} = require('../repository')
const repo={owner:{login:'OhLasFar'},name:'Future-App',topics:['lasfar-net'],default_branch:'main',language:'Rust'}
test('selection only publishes curated or explicitly tagged public repositories',()=>{
  assert.ok(eligible(repo))
  for(const name of ['pixtray','ZoneLock']) assert.ok(eligible({...repo,name,topics:[]}))
  for(const override of [{owner:{login:'another'}},{private:true},{disabled:true},{topics:[]},
    {name:'dispattern'},{name:'sitemap.xml'},{name:'index.html'},{name:'../x'},{name:'fr'},
    {name:'front'},{name:'social'},{name:'contact'},{name:'login'}]){
    assert.ok(!eligible({...repo,...override}))
  }
})

const mockApi=(letter,version='1.2.3')=>async url=>url.endsWith('/latest')?{
  tag_name:'v'+version,assets:[{name:'pixtray-setup-v'+version+'.exe',size:215474}],
  published_at:'2026-11-13T00:00:00Z',body:'- **Updates to '+letter+'**: extra notes'
}:[{sha:letter.repeat(40),commit:{
  message:'New '+letter+' \u2014 <b>title</b> [[test]]',committer:{date:'2026-11-12T00:00:00Z'}
}}]
const mockDocs=async url=>{
  if (url.endsWith('lasfar.json')) return Buffer.from(JSON.stringify({
    en:{lead:'New introduction <img> {{home}}',updates:'Details of changes'},
    fr:{lead:'Présentation revue',updates:'Résumé des changements'}
  }))
  if(url.endsWith('README.fr.md')) return Buffer.from('## Montage\nTout ce qu’il faut pour démarrer.')
  if(url.endsWith('README.md')) return Buffer.from('## How to start\nA new project from the repository.')
  if(url.endsWith('/gallery.png')) return Buffer.from('89504e470d0a1a0a','hex')
  return null
}

test('GitHub changes propagate to pages, navigation, images and sitemap without restarts',async t=>{
  const original=fallback()
  t.after(()=>app.publish(original))
  const state=fallback()
  const pix={...repo,name:'pixtray'}
  state.pixtray=await syncOne(pix,state.pixtray,mockApi('a'),mockDocs)
  state['future-app']=await syncOne(repo,undefined,mockApi('c'),mockDocs)
  app.publish(state)
  const initial=await fetch(origin+'/en/pixtray')
  const etag=initial.headers.get('etag')
  const html=await initial.text()
  assert.match(html,/New introduction &lt;img> &#123;&#123;home}}/)
  assert.match(html,/Details of changes/)
  assert.match(html,/\/commit\/a{40}/)
  assert.match(html,/src="\/screens\/p-gallery-en.png"/)
  assert.match(html,/pixtray-setup-v1.2.3.exe/)
  assert.doesNotMatch(html,/\u2014|<b>title|<img> {{home}}/)
  assert.equal((await fetch(origin+'/screens/p-gallery-en.png')).headers.get('content-type'),'image/png')
  const xml=await (await fetch(origin+'/sitemap.xml')).text()
  assert.equal(xml.match(/<loc>/g).length,10)
  for(const lang of ['fr','en']){
    const route='/'+lang+'/future-app'
    assert.ok(xml.includes(route+'</loc><lastmod>2026-11-13'))
    assert.ok((await (await fetch(origin+'/'+lang)).text()).includes('href="'+route+'"'))
    const response=await fetch(origin+'/Future-App/',{headers:{'Accept-Language':lang}})
    assert.equal(response.url,origin+route)
    const page=await response.text()
    assert.match(page,/SoftwareSourceCode/)
    assert.match(page,/\/commit\/c{40}/)
    assert.doesNotMatch(page,/\u2014|\[\[\w+\]\]|{{\w+}}|undefined/)
    assert.ok(page.includes(lang==='fr'?'Résumé des changements':'Details of changes'))
    assert.ok(page.includes(lang==='fr'?'README.fr.md#montage':'README.md#how-to-start'))
  }
  const same=await syncOne(pix,state.pixtray,mockApi('a','1.2.4'),async()=>{throw Error('No reload needed')})
  assert.equal(same.docs,state.pixtray.docs)
  assert.equal(same.latest.version,'1.2.4')
  state.pixtray=await syncOne(pix,same,mockApi('b','1.3.0'),mockDocs)
  delete state['future-app']
  app.publish(state)
  const updated=await fetch(origin+'/en/pixtray',{headers:{'If-None-Match':etag}})
  assert.equal(updated.status,200)
  const page=await updated.text()
  assert.match(page,/\/commit\/b{40}/)
  assert.match(page,/pixtray-setup-v1.3.0.exe/)
  assert.equal((await fetch(origin+'/en/future-app')).status,404)
  assert.doesNotMatch(await (await fetch(origin+'/sitemap.xml')).text(),/future-app/)
})

test('incomplete releases and GitHub errors preserve the last working content',async t=>{
  t.mock.method(console,'warn',()=>{})
  const pix={...repo,name:'pixtray'}
  const first=await syncOne(pix,fallback().pixtray,mockApi('a'),mockDocs)
  const offline=async()=>{throw Error('offline')}
  assert.deepEqual(await syncOne(pix,first,offline,offline),first)
  const invalid=async url=>url.endsWith('/latest')?{tag_name:'v2.0.0',assets:[]}:mockApi('b')(url)
  const second=await syncOne(pix,first,invalid,offline)
  assert.deepEqual(second.latest,first.latest)
  assert.deepEqual(second.docs,first.docs)
  assert.notEqual(second.commits[0].sha,first.commits[0].sha)
  const repaired=await syncOne(pix,second,invalid,mockDocs)
  assert.equal(repaired.docs.sha,repaired.commits[0].sha)
})
