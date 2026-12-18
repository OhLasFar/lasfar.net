'use strict'

// External fields never become template directives, markup or client script.
function text(value) {
  return String(value ?? '').replace(/[\u2014\u2015]/g,' · ').replaceAll('&','&amp;')
    .replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
    .replaceAll('[','&#91;').replaceAll('{','&#123;')
}
function date(value,lang) {
  if (!value) return ''
  return '<time datetime="'+text(value)+'">'+new Date(value).toLocaleDateString(lang+'-CA',
    {year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})+'</time>'
}
const out='<svg class="icon" aria-hidden="true"><use href="#i-out"/></svg>'
const base = repo=>'https://github.com/OhLasFar/'+repo
const titles = {
  'Window and Screen capture from the overlay.':'Correction de la capture d’une fenêtre ou d’un écran depuis la barre de sélection.',
  'Agents keep working after an update.':'Reconnexion des agents après une mise à jour.',
  'Clearer errors in strict MCP clients.':'Messages d’erreur plus clairs dans les clients MCP stricts.',
  'All screens at once.':'Affichage simultané des zones sur tous les écrans.',
  'Faster zones.':'Affichage plus rapide des zones pendant le déplacement.',
  "ZoneLock's own windows draw about twice as fast":'Affichage des fenêtres de ZoneLock environ deux fois plus rapide.'
}
function guideLinks(doc,lang,repo) {
  const file=lang==='fr'?'README.fr.md':'README.md'
  const headings=doc?.[lang]?.headings || []
  const guide=doc?.[lang]?.intro || headings.length ? base(repo)+'/blob/'+doc.sha+'/'+file : base(repo)+'#readme'
  const seen=new Set()
  const links=headings.map(title=>{
    const fragment=title.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replaceAll(' ','-')
    if (!fragment || seen.has(fragment)) return ''
    seen.add(fragment)
    return '<a href="'+guide+'#'+encodeURIComponent(fragment)+'">'+text(title)+'</a>'
  }).filter(Boolean)
  return '<a href="'+guide+'">[[readDocs]] '+out+'</a>'+(links.length?'<p class="topics">'+links.join(' · ')+'</p>':'')
}

function feed(data,lang,compact=false) {
  const {repo,latest,commits=[],docs}=data
  const url=base(repo)
  const fr=lang==='fr'
  const bullets = (latest?.highlights||[]).map(line=>fr?titles[line]:line).filter(Boolean)
  const native = docs?.[lang]
  const original=fr && !bullets.length && latest?.highlights?.length ? latest.highlights : []
  const custom=docs?.copy?.[lang]?.updates
  return `<section class="wrap block repo-feed reveal" id="updates">
    <div>
      <small class="kicker">GitHub · ${text(data.language || repo)}</small>
      <h2>[[activity]]</h2>
      ${latest?`<a class="release-link" href="${latest.notes}">[[stable]] v${text(latest.version)} ${out}</a>${date(latest.published,lang)}`:''}
      ${custom?`<p>${text(custom)}</p>`:bullets.length?`<ul>${bullets.map(l=>'<li>'+text(l)+'</li>').join('')}</ul>`:''}
      ${!custom && original.length?`<details><summary>[[sourceNotes]]</summary><ul>${original.map(l=>'<li>'+text(l)+'</li>').join('')}</ul></details>`:''}
      ${!compact && native?.intro?`<p>${text(native.intro)}</p>`:''}
      ${guideLinks(docs,lang,repo)}
    </div>
    <div>
      <h3>[[branchUpdates]]</h3>
      <div class="branch-meta"><span>${text(data.branch)}</span> <span>[[githubSource]]</span></div>
      <ol>${commits.map(c=>`<li><a href="${url}/commit/${c.sha}">
        <span dir="auto">${text(c.subject)}</span>
        <small><code>${c.sha.slice(0,7)}</code> · ${date(c.date,lang)}</small>
      </a></li>`).join('')}</ol>
      <a href="${url}/commits">[[history]] ${out}</a>
    </div>
  </section>`
}

function extraProjects(extras,lang) {
  if (!extras.length) return ''
  return `<div class="extras"><h3>[[moreProjects]]</h3>${extras.map(([slug,item])=>`
    <a href="/${lang}/${slug}" data-route="${slug}"><b>${text(item.name)}</b><span>${text(item.language)} ${item.latest?'· v'+text(item.latest.version):''}</span>${out}</a>`).join('')}</div>`
}

function generic(slug,item,lang) {
  const {name,repo,latest,docs}=item
  const url=base(repo)
  const summary=docs?.copy?.[lang]?.lead || docs?.[lang]?.intro || (lang==='en'?item.description:'')
  return `<main class="product generic">
    <section class="wrap repo-intro" id="intro">
      <small class="kicker">OhLasFar / ${text(repo)}</small>
      <h1>${text(name)}</h1>
      <p>${summary?text(summary):'[[repoPitch]]'}</p>
      <div class="product-actions">
        <a class="btn primary" href="${url}">[[github]] ${out}</a>
        ${latest?`<a class="btn glass" href="${latest.notes}">[[stable]] v${text(latest.version)} ${out}</a>`:''}
      </div>
    </section>
    ${feed(item,lang,true)}
    <div class="explore-more"><div class="wrap"><a class="byline" href="/${lang}#{{projectsId}}">[[moreProjects]] ${out}</a><a class="byline" href="/${lang}#{{aboutId}}">[[behind]] ${out}</a></div></div>
  </main>`
}
module.exports={generic,feed,text,extraProjects}
