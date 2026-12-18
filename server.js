'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { gzipSync } = require('node:zlib')

const dictionaries = { en: require('./locales/en.json'), fr: require('./locales/fr.json') }
const languages = Object.keys(dictionaries)
const folder = path.join(__dirname, 'site')
const { projects } = require('./releases')
const repositories = require('./repository')
const {feed, extraProjects, generic} = require('./project-feed')
const productPage = require('./product')
const html = name => fs.readFileSync(path.join(folder, name + '.html'), 'utf8')
const layout = html('layout')
const home = html('index')
const homeNav = html('nav')
const dispattern = html('dispattern')
let dynamicRoutes = new Map()
const types = { png: 'image/png', webm: 'video/webm', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', txt: 'text/plain' }
const origin = 'https://lasfar.net'
const routes = new Map()

function register(url, mime, buffer, target=routes) {
  const binary = mime === 'video/webm' || mime === 'image/webp' || mime === 'image/png' || mime === 'font/woff2'
  const raw = Buffer.from(buffer)
  const gzip = !binary && raw.length > 1000 ? gzipSync(raw) : null
  const tag = 'W/"' + createHash('sha256').update(raw).digest('hex').slice(0, 16) + '"'
  target.set(url, { type: mime + (binary ? '' : '; charset=utf-8'), cache:'no-cache', raw, gzip, tag })
}

function preference(req) {
  const choice = req.headers.cookie?.match(/(?:^|;\s*)lf_lang=(en|fr)(?:;|$)/)
  if (choice) return choice[1]
  const accepted = (req.headers['accept-language'] || '').toLowerCase().split(',')
    .map(part => {
      const [tag, weight = '1'] = part.trim().split(/;\s*q=/)
      return { lang: tag.split('-')[0], q: Number(weight) }
    })
    .filter(item => languages.includes(item.lang) && item.q > 0)
    .sort((a, b) => b.q - a.q)
  return accepted[0]?.lang || 'en'
}

function render(lang, slug, state, extras) {
  const project = state[slug]
  const route = slug ? '/' + slug : ''
  const app = Object.hasOwn(projects,slug)
  const dp = slug === 'dispattern'
  const dict = { ...dictionaries[lang], slug: slug || 'home', path: route, fallback: route || '/',
    art: dp ? 'dispattern' : projects[slug]?.art || 'moon', front: slug ? '/' + lang : '', lang,
    ogLocale: lang === 'fr' ? 'fr_CA' : 'en_CA', year:String(new Date().getFullYear()) }
  dict.shareImage = dp ? 'dispattern-share.png' : dict.art + '.webp'
  let main = home.replace('<!--extra-projects-->',()=>extraProjects(extras,lang)), nav = homeNav, meta = ''
  if (slug) {
    const info = app || dp ? require('./locales/' + slug + '.' + lang + '.json') : {
      title:project.name + ' · LasFar', desc:project.docs?.[lang]?.intro || (lang==='en' && project.description) || dict.repoPitch
    }
    Object.assign(dict, info)
    // An optional lasfar.json in the repository can update the curated translations too.
    for (const [key,value] of Object.entries(project?.docs?.copy?.[lang] || {})) {
      if (Object.hasOwn(info,key)) dict[key]=value
    }
    const navItems=[['pixtray','PixTray'],['zonelock','ZoneLock'],['dispattern','Dispattern']]
    nav = `<a href="/${lang}">[[home]]</a>
      ${navItems.map(([s,name])=>`<a href="/${lang}/${s}" ${slug===s?'aria-current="page"':''}>${name}</a>`).join('')}
      <a href="/${lang}#{{aboutId}}">[[about]]</a>`
    const schema = {
      '@context':'https://schema.org', '@type':app?'SoftwareApplication':dp?'WebPage':'SoftwareSourceCode',
      name: dp ? 'Dispattern' : project.name, description:dict.desc, inLanguage:lang, url:origin + '/' + lang + route,
      author:{'@type':'Person', name:'Nicolas', alternateName:'LasFar', url:origin + '/' + lang},
      image:origin + '/' + dict.shareImage
    }
    if (dp) {
      for(const [seed,value] of [[293,42.479],[490,41.169],[80,9.941]]) {
        dict['score'+seed]=(value/100).toLocaleString(lang+'-CA',{style:'percent',minimumFractionDigits:3})
      }
      main=dispattern
      schema.about={'@type':'WebSite',name:'Dispattern',url:'https://dispattern.com/'}
      meta='<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{{heroAlt}}"><link rel="preload" as="image" href="/dispattern-bg.webp"><link rel="stylesheet" href="/dispattern.css">'
    } else {
      const {latest,docs,commits}=project
      if (commits?.length) schema.dateModified=commits[0].date
      if (app) {
        main=productPage(slug, lang, latest, commits?.length ? feed(project,lang) : '')
        for (const key of Object.keys(docs?.images || {})) {
          main=main.replaceAll('/'+key+'.webp','/screens/'+key+'.png')
        }
        Object.assign(schema,{operatingSystem:dict.platform, applicationCategory:'UtilitiesApplication',
          softwareVersion:latest.version, license:latest.repo + '/blob/'+encodeURIComponent(project.branch || 'main')+'/LICENSE',
          downloadUrl:latest.setup, offers:{'@type':'Offer', price:'0', priceCurrency:'CAD'}})
      } else {
        main=generic(slug,project,lang)
        schema.codeRepository='https://github.com/OhLasFar/'+project.repo
      }
      meta='<link rel="stylesheet" href="/product.css">'
    }
    meta+='<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c').replaceAll('[[','\\u005b\\u005b').replaceAll('{{','\\u007b\\u007b')+'</script>'
  }
  const escape = str => str.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;').replaceAll('{', '&#123;')
  const message = key => {
    if (!Object.hasOwn(dict, key)) throw Error('Missing ' + lang + ' translation for ' + key)
    return escape(dict[key])
  }
  const template = layout.replace('<!--main-->', () => main).replace('<!--nav-->', nav)
    .replace('<!--meta-->', () => meta).replace('content="profile"', slug ? 'content="website"' : 'content="profile"')
  return template.replace(/\[\[(\w+)\]\]/g, (_, key) => '<span data-t="' + key + '">' + message(key) + '</span>')
    .replace(/{{(\w+)}}/g, (_, key) => message(key))
    .replace('/*dictionaries*/', () => JSON.stringify(dictionaries).replaceAll('<', '\\u003c'))
    .replace(/[\u2014\u2015]/g,' · ')
}

function publish(state) {
  const next=new Map()
  const extras=Object.entries(state).filter(([slug])=>!Object.hasOwn(projects,slug))
  const pages=['',...Object.keys(state),'dispattern']
  for (const slug of pages) {
    for (const lang of languages) {
      const route='/'+lang+(slug?'/'+slug:'')
      register(route,'text/html',render(lang,slug,state,extras),next)
    }
    for(const [key,data] of Object.entries(state[slug]?.docs?.images || {})) {
      register('/screens/'+key+'.png','image/png',Buffer.from(data,'base64'),next)
    }
  }
  register('/sitemap.xml', 'application/xml', '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
    pages.map(slug=>sitemapGroup(slug,state[slug])).join('') + '</urlset>', next)
  dynamicRoutes=next
}
publish(repositories.fallback())
for (const file of fs.readdirSync(folder)) {
  const type = types[path.extname(file).slice(1)]
  if (type) register('/' + file, type, fs.readFileSync(path.join(folder, file)))
}
register('/robots.txt', 'text/plain', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n')
register('/favicon.ico', 'image/svg+xml', fs.readFileSync(path.join(folder, 'lf.svg')))
function sitemapGroup(slug,item) {
  const modified=[item?.commits?.[0]?.date,item?.latest?.published].filter(Boolean).sort().at(-1)
  const lastmod = modified ? '<lastmod>'+modified+'</lastmod>' : ''
  const path = slug ? '/' + slug : ''
  const alternates = [...languages,'x-default'].map(lang => {
    const href = origin + (lang === 'x-default' ? path || '/' : '/' + lang + path)
    return `<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`
  }).join('')
  return languages.map(lang => `<url><loc>${origin}/${lang}${path}</loc>${lastmod}${alternates}</url>`).join('')
}
// Addresses carried over from earlier versions of the site, short aliases and
// common guesses resolve to the matching localized section instead of a 404.
const anchors = new Map([
  ['links','linksId'],['liens','linksId'],['social','linksId'],['affiliations','linksId'],['affiliation','linksId'],['contact','linksId'],
  ['projects','projectsId'],['project','projectsId'],['projets','projectsId'],['projet','projectsId'],
  ['about','aboutId'],['bio','aboutId'],['profil','aboutId'],['apropos','aboutId'],['a-propos','aboutId'],
  ['front',''],['home',''],['index',''],['accueil',''],['welcome',''],
  ['login',''],['analytics',''],['auth',''],['cs2stall',''],['stall',''],['cs2dropclock',''],['dropclock',''],['skinswarehouse',''],['search-items','']
])
for (const name of anchors.keys()) repositories.reserved.add(name)
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0]
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
  const redirect = (status, location) => {
    res.writeHead(status, { Location:location, Vary:'Cookie, Accept-Language', 'Cache-Control':'private, no-store' })
    return res.end()
  }
  const query = new URL(req.url,origin).search
  if (url === '/') return redirect(302, '/' + preference(req) + query)
  const bare = url.match(/^\/(en|fr)\/?$/i)
  if (bare && url !== '/' + bare[1].toLowerCase()) return redirect(302, '/' + bare[1].toLowerCase())
  const match = url.match(/^\/(?:(en|fr)\/)?(?:(?:projects|projets)\/)?([a-z0-9][a-z0-9._-]{0,99})(?:\/index\.html?|\/)?$/i)
    || url.match(/^\/(?:(en|fr)\/)?([a-z0-9][a-z0-9._-]{0,99})\/.+$/i)
  if (match && !routes.has(url) && !dynamicRoutes.has(url)) {
    const lang = match[1]?.toLowerCase()
    const slug = match[2].toLowerCase().replace(/\.html?$/,'')
    const pref = lang || preference(req)
    if (dynamicRoutes.has('/en/' + slug)) return redirect(lang ? 308 : 302, '/' + pref + '/' + slug + query)
    if (anchors.has(slug)) {
      const id = anchors.get(slug)
      return redirect(lang ? 308 : 302, '/' + pref + query + (id ? '#' + dictionaries[pref][id] : ''))
    }
  }
  const entry = dynamicRoutes.get(url) || routes.get(url)
  if (!entry) {
    const lang = url.match(/^\/(en|fr)\//)?.[1] || preference(req)
    const t = dictionaries[lang]
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    return res.end(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404 · LasFar</title><link rel="stylesheet" href="/style.css"><main class="missing"><h1>404</h1><p>${t.notFound}</p><a href="/${lang}">← ${t.home}</a></main></html>`)
  }
  if (entry.type.startsWith('text/html')) res.setHeader('Content-Language', url.slice(1,3))
  if (entry.gzip) res.setHeader('Vary', 'Accept-Encoding')
  res.setHeader('Cache-Control', entry.cache)
  res.setHeader('ETag', entry.tag)
  if (req.headers['if-none-match'] === entry.tag) {
    res.writeHead(304)
    return res.end()
  }
  if (entry.type === 'video/webm') {
    res.setHeader('Accept-Ranges', 'bytes')
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    if (range) {
      const size = entry.raw.length
      const start = Number(range[1]), end = Math.min(Number(range[2] || size-1), size-1)
      if (start > end) {
        res.writeHead(416, {'Content-Range': 'bytes */' + size})
        return res.end()
      }
      res.writeHead(206, {'Content-Type':entry.type, 'Content-Range':`bytes ${start}-${end}/${size}`, 'Content-Length':end-start+1})
      return res.end(entry.raw.subarray(start,end+1))
    }
  }
  const zipped = entry.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  if (zipped) res.setHeader('Content-Encoding', 'gzip')
  const body = zipped ? entry.gzip : entry.raw
  res.writeHead(200, { 'Content-Type': entry.type, 'Content-Length': body.length })
  res.end(body)
})

if (require.main === module) {
  server.listen(Number(process.env.PORT || 3000), 'localhost')
  repositories.start(publish)
}
module.exports = server
module.exports.publish = publish
