'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { projects, release } = require('./releases')

const owner = 'OhLasFar'
const api = 'https://api.github.com'
const topic = 'lasfar-net'
const reserved = new Set(['en','fr','home','about','projects','projets','links','index.html','robots.txt','sitemap.xml','dispattern','constructor','prototype'])
const cacheDir = process.env.LASFAR_CACHE || path.join(os.homedir(),'.cache','lasfar-net')
const cacheFile = path.join(cacheDir,'projects-v1.json')
const supported = /^[a-z0-9][a-z0-9._-]{0,99}$/i
const iso = value => Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : ''
const plain = (value,n=200) => String(value || '').replace(/[\u2014\u2015]/g,' · ').replace(/\s+/g,' ').trim().slice(0,n)
const md = (line,n) => plain(line.replace(/<[^>]*>/g,'').replace(/!?\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/[*_`]/g,''),n)
const fallback = () => Object.fromEntries(Object.keys(projects).map(slug=>[slug,{
  name:projects[slug].name, repo:projects[slug].repo, latest:release(slug)
}]))

function eligible(repo) {
  if (typeof repo?.name !== 'string') return false
  const slug = repo.name.toLowerCase()
  return repo.owner?.login?.toLowerCase() === owner.toLowerCase() && !repo.private && !repo.disabled &&
    supported.test(repo.name) && !reserved.has(slug) &&
    (Object.hasOwn(projects,slug) || Boolean(repo.topics?.includes(topic)))
}

// Never insert repository HTML. Only plain text, validated identifiers and known image formats are used.
function highlights(body) {
  const lines = String(body || '').split(/\r?\n/)
  const bullets = lines.filter(line=>/^[-*] /.test(line)).map(line=>{
    const title = line.match(/^[-*] \*\*(.+?)\*\*/)?.[1]
    const summary = (title || line.slice(2)).split(/: | \(/)[0]
    return md(summary,150)
  }).filter(Boolean)
  return bullets.length ? bullets.slice(0,3) : lines.filter(l=>/^[\p{L}]/u.test(l)).slice(0,1).map(l=>md(l,180))
}

function readme(text) {
  const lines = text.replace(/```[\s\S]*?```/g,'').split(/\r?\n/)
  const intro = lines.filter(line=>/^[*\p{L}]/u.test(line) && !line.includes('README.') && line.length>24)[0]
  const headings = lines.filter(l=>l.startsWith('## ')).map(l=>md(l.slice(3),70)).filter(Boolean).slice(0,14)
  return {intro:intro?md(intro,240):'', headings}
}

function screenshots(slug) {
  const files = {}
  if (slug==='pixtray') for (const lang of ['en','fr']) {
    for(const key of ['gallery','editor','profile','agents','agent-annotated']) {
      files['p-'+key+'-'+lang] = 'docs/images/'+(lang==='fr'?'fr/':'')+key+'.png'
    }
  }
  if (slug==='zonelock') for(const key of ['displays','plans','shortcuts','fullscreen']) {
    files['z-'+key] = 'docs/assets/settings-'+key+'.png'
  }
  return files
}

async function get(url, optional=false, max=3_000_000) {
  const response = await fetch(url, {headers:{'User-Agent':'lasfar.net-projects'}, signal:AbortSignal.timeout(12000)})
  if (optional && response.status===404) return null
  if (!response.ok) throw Error('GitHub HTTP ' + response.status)
  const parts = []
  let size = 0
  for await(const chunk of response.body) {
    size += chunk.length
    if(size>max) throw Error('GitHub file too large')
    parts.push(chunk)
  }
  return Buffer.concat(parts)
}
const json = async (url,optional)=> {
  const body = await get(url,optional)
  return body && JSON.parse(body.toString())
}

async function listRepositories() {
  const rows=[]
  for(let page=1;page<=20;page++) {
    const items=await json(api+'/users/'+owner+'/repos?type=owner&per_page=100&page='+page)
    if (!Array.isArray(items)) throw Error('Invalid project list')
    rows.push(...items.filter(eligible))
    if(items.length<100) return rows
  }
  throw Error('Incomplete project list')
}

async function docs(repo,sha,slug,previous,read) {
  const base = 'https://raw.githubusercontent.com/'+owner+'/'+repo+'/'+sha+'/'
  const load = name => read(base+name,true,500_000)
  const [english,french,metadata] = await Promise.all([load('README.md'),load('README.fr.md'),load('lasfar.json')])
  let copy = {}
  if(metadata) {
    try {
      const data = JSON.parse(metadata.toString())
      for (const lang of ['en','fr']) {
        copy[lang] = {}
        for (const [key,val] of Object.entries(data?.[lang] || {})) {
          if (/^[a-z][a-zA-Z0-9]{0,50}$/.test(key) && typeof val==='string' && val.trim()) copy[lang][key] = plain(val,1300)
        }
      }
    } catch { copy = previous?.copy || {} }
  }
  const images = {}
  const files = Object.entries(screenshots(slug))
  for(let i=0;i<files.length;i+=3){
    await Promise.all(files.slice(i,i+3).map(async ([key,file])=>{
      const image=await read(base+file,true,2_500_000)
      if(image && image.subarray(0,8).toString('hex')==='89504e470d0a1a0a') images[key]=image.toString('base64')
    }))
  }
  return {sha, images, copy, en:readme(english?.toString() || ''),fr:readme(french?.toString() || '')}
}

async function syncOne(info,previous={},request=json,read=get) {
  const repo=info.name
  const slug=repo.toLowerCase()
  const base=api+'/repos/'+owner+'/'+repo
  const result={
    ...previous, repo, name:projects[slug]?.name || repo, branch:plain(info.default_branch),
    language:plain(info.language,36), stars:Number(info.stargazers_count || 0),
    description:plain(info.description,270),license:plain(info.license?.spdx_id,40), pushed:iso(info.pushed_at)
  }
  // A draft, a prerelease or an incomplete upload must never replace a working stable download.
  try {
    const stable=await request(base+'/releases/latest',true)
    if(stable && !stable.draft && !stable.prerelease && typeof stable.tag_name==='string') {
      const tag=stable.tag_name
      if(!tag.trim() || tag.length>120 || /[\u2014\u2015]/.test(tag)) throw Error('Unexpected release tag')
      const home='https://github.com/'+owner+'/'+repo
      const latest=Object.hasOwn(projects,slug) ? release(slug,stable) : {
        version:plain(tag.replace(/^v(?=\d)/,'')), notes:home+'/releases/tag/'+encodeURIComponent(tag),repo:home
      }
      if(latest) result.latest={...latest, published:iso(stable.published_at),highlights:highlights(stable.body)}
    } else if(!stable && !Object.hasOwn(projects,slug)) delete result.latest
  } catch(err) {console.warn('Keeping release for',repo,err.message)}
  try {
    const items=await request(base+'/commits?per_page=4')
    const commits=items.filter(item=>/^[0-9a-f]{40}$/.test(item.sha)).map(item=>({
      sha:item.sha, date:iso(item.commit.committer.date), subject:plain(item.commit.message.split('\n')[0],145)
    }))
    if(commits.length) result.commits=commits
  } catch(err) {console.warn('Keeping history for',repo,err.message)}
  const sha=result.commits?.[0]?.sha
  if(sha && result.docs?.sha!==sha) {
    try {result.docs=await docs(repo,sha,slug,previous.docs,read)}
    catch(err) {console.warn('Keeping documentation for',repo,err.message)}
  }
  return result
}

async function cached() {
  try {
    const data=JSON.parse(await fs.readFile(cacheFile,'utf8'))
    return {...fallback(),...data}
  } catch { return fallback() }
}

async function storeCache(state) {
  await fs.mkdir(cacheDir,{recursive:true,mode:0o700})
  const tmp = cacheFile + '.' + process.pid
  await fs.writeFile(tmp,JSON.stringify(state),{mode:0o600})
  await fs.rename(tmp,cacheFile)
}

// Leave room under GitHub's unauthenticated limit. All visitors share a single scheduled refresh.
function start(publish) {
  let state=fallback()
  async function run(){
    try {
      const repos=await listRepositories()
      const next=fallback()
      for(const info of repos) {
        const slug=info.name.toLowerCase()
        next[slug]=await syncOne(info,state[slug] || next[slug])
      }
      for(const slug of Object.keys(projects)){
        if (!next[slug].commits && state[slug]?.commits) next[slug]=state[slug]
      }
      publish(next)
      state=next
      await storeCache(state)
    } catch(err) {console.warn('Keeping LasFar project snapshot:',err.message)}
    const minutes=Math.max(10, Math.ceil((1+Object.keys(state).length*2)*1.4))
    setTimeout(run,minutes*60_000).unref()
  }
  cached().then(saved=>{
    try {publish(saved); state=saved} catch(err) {console.warn('Invalid cached projects:',err.message)}
    return run()
  })
}
module.exports={eligible, syncOne, fallback, start, screenshots, highlights, readme, reserved}
