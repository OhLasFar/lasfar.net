'use strict'
const {projects} = require('./releases')
const icon = id => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`
const out = icon('out')
const label = key => '[[' + key + ']]'
const heading = key => `<h2><span class="slashes"></span>${label(key)}</h2>`

function demo(pix) {
  const states = pix ? ['frame','mark','handoff'] : ['split','full','whole']
  const content = pix ? `
    <div class="picture">
      <img width="1672" height="941" src="/gate.webp" fetchpriority="high" alt="{{demoAlt}}">
      <div class="selection" tabindex="0" role="group" aria-label="{{frameHelp}}"><i></i><i></i><i></i><i></i></div>
      <div class="pinpoint"><b>1</b>[[note]]</div>
      <div class="file-path"><img src="/pixtray.svg" width="16" height="16" alt="">@…/torii.png</div>
    </div>` : `
    <div class="desktop">
      <div class="player">
        <div class="window-bar"><i></i><i></i><i></i> [[mix]]</div>
        <img width="1672" height="941" src="/drive.webp" fetchpriority="high" alt="{{demoAlt}}">
        <div class="progress"></div>
      </div>
      <div class="chat">
        <strong># [[chat]]</strong>
        <div><b>Mika</b>[[song]]</div><div><b>Alex</b>[[sound]]</div><div><b>LasFar</b>[[reply]]</div>
        <span>···</span>
      </div>
    </div>`
  return `<div class="simulator" data-mode="0" role="group" aria-label="{{demo}}">
    <div class="monitor">${content}</div>
    <div class="modes">${states.map((s,i)=>`<button aria-pressed="${i===0}" data-mode-button="${i}">${label(s)}</button>`).join('')}</div>
    <div class="explain" aria-live="polite">${states.map((s,i)=>`<p ${i?'hidden':''}>${label(s+'Help')}</p>`).join('')}</div>
  </div>`
}

function gallery(pix,lang) {
  const files = pix ? ['gallery','editor','profile','agents'] : ['displays','plans','shortcuts','fullscreen']
  return `<section class="tour wrap block reveal" id="tour">
    <div>${heading('inside')}
      <div class="chapters">${files.map((name,i)=>`
        <button aria-pressed="${i===0}" data-shot="${i}">
          <b>0${i+1}</b><span>${label(name)}<small>${label(name+'Detail')}</small></span>${icon('right')}
        </button>`).join('')}
      </div>
    </div>
    <div class="gallery">${files.map((name,i)=>`
      <a href="/${pix?'p-'+name+'-'+lang:'z-'+name}.webp" class="shot" ${i?'hidden':''}>
        <img loading="lazy" src="/${pix?'p-'+name+'-'+lang:'z-'+name}.webp" alt="{{${name}Alt}}">
        <span>[[enlarge]] ${out}</span>
      </a>`).join('')}
    </div>
    <dialog class="viewer" aria-label="{{enlarge}}">
      <button class="circle" aria-label="{{close}}">${icon('close')}</button>
      <img alt="">
    </dialog>
  </section>`
}

function guide(pix) {
  const keys = pix ? ['Print Screen','Ctrl + Print Screen','Ctrl + Alt + Shift + K'] :
    ['Shift + ↔','Win + Ctrl + Alt + ← / →','Win + Ctrl + Alt + ↑','Win + Alt + E','Ctrl + Alt + Shift + 1–9','Alt + Shift + 1–9','Win + Alt + H','Win + Alt + Z']
  return `<section class="wrap block guide reveal" id="how">
    <div>${heading('quick')}
      <ol>${[1,2,3].map(n=>`<li><b>${label('step'+n)}</b><p>${label('do'+n)}</p></li>`).join('')}</ol>
    </div>
    <div class="keyboard">
      <h3>[[shortcutsTitle]]</h3>
      <dl>${keys.map((key,i)=>`<div><dt><kbd>${key}</kbd></dt><dd>${label('key'+i)}</dd></div>`).join('')}</dl>
      <p>[[shortcutNote]]</p>
    </div>
  </section>`
}

function agents(lang,repo) {
  return `<section class="wrap block feature reveal" id="agents">
    <img width="900" height="620" loading="lazy" src="/p-agent-annotated-${lang}.webp" alt="{{annotatedAlt}}">
    <div><small class="kicker">MCP</small>
      <h2>[[agentTitle]]</h2><p>[[agentExample]]</p><p>[[agentsSetup]]</p>
      <a href="${repo}/blob/main/docs/clients/README.md">[[clients]] ${out}</a>
      <a href="${repo}/blob/main/docs/reference/mcp-tools.md">[[reference]] ${out}</a>
    </div>
  </section>
  <section class="wrap block privacy reveal" id="privacy">
    ${heading('privateTitle')}
    <div>${[1,2,3].map(n=>`<article><h3>${label('rule'+n)}</h3><p>${label('privacy'+n)}</p></article>`).join('')}</div>
  </section>
  <section class="wrap block compare reveal" id="compare">
    ${heading('compare')}
    <table>
      <thead><tr><th>[[task]]</th><th>[[tool]]</th><th>[[result]]</th></tr></thead>
      <tbody>${[1,2,3,4].map(n=>`<tr><th scope="row">${label('task'+n)}</th><td>${label('tool'+n)}</td><td>${label('result'+n)}</td></tr>`).join('')}</tbody>
    </table>
  </section>`
}

function recordings() {
  return `<section class="wrap block reveal" id="demos">
    ${heading('videos')}
    <div class="recordings">${['demo','plans'].map((id,i)=>`
      <figure>
        <video controls playsinline muted preload="none" poster="/poster-${id}.webp" aria-label="{{film${i}}}" src="/z-${id}.webm"></video>
        <figcaption><h3>${label('film'+i)}</h3><p>${label('filmDetail'+i)}</p></figcaption>
      </figure>`).join('')}
    </div>
  </section>`
}

module.exports = function productPage(slug, lang, latest, activity='') {
  const {name} = projects[slug]
  const pix = slug === 'pixtray'
  const next = pix ? 'zonelock' : 'pixtray'
  const {repo,version,notes,setup,bytes,zip,extra,sums} = latest
  const size = bytes ? ' · ' + (bytes/1048576).toLocaleString(lang,{maximumFractionDigits:1}) + ' ' + label('mb') : ''
  const guideURL = pix ? repo + '/blob/main/docs/guide.md' : repo + '#readme'
  const nav = pix ? ['how','tour','agents','privacy','compare','download','faq'] : ['how','tour','demos','download','faq']
  if(activity) nav.splice(nav.length-1,0,'updates')
  return `<main class="product">
    <section class="product-intro wrap" id="intro">
      <div class="pitch">
        <a class="version" href="${notes}"><i></i>v${version} · [[notes]] ${out}</a>
        <h1><img src="/${slug}.svg" width="86" height="86" alt="">${name}</h1>
        <h2>[[headline]]</h2>
        <p>[[lead]]</p>
        <div class="product-actions">
          <a class="btn primary" href="${setup}">${icon('down')} [[get]]</a>
          <a class="btn glass" href="${repo}"><img width="19" height="19" src="/github.svg" alt=""> GitHub</a>
        </div>
        <div class="system">[[platform]]${size} · GPL-3.0+<br><a href="#download">[[options]] ↓</a></div>
      </div>
      ${demo(pix)}
    </section>
    <div role="navigation" aria-label="{{contents}}" class="chapternav wrap">
      ${nav.map(n=>`<a href="#${n}">${label('nav'+n)}</a>`).join('')}
    </div>
    ${guide(pix)}
    ${gallery(pix,lang)}
    ${pix?agents(lang,repo):recordings()}
    <section class="wrap block installs reveal" id="download">
      <div><small class="kicker">${name} v${version}</small><h2>[[downloads]]</h2>
        <p>[[requirements]]</p>
        <a href="${sums}">SHA256SUMS.txt ${out}</a><a href="${notes}">[[allFiles]] ${out}</a>
      </div>
      <div class="file-list">${[setup,zip,extra].map((href,i)=>`
        <a href="${href}"><div><strong>${label('file'+i)}</strong><small>${label('package'+i)}</small></div>${icon('down')}</a>`).join('')}
      </div>
    </section>
    ${activity}
    <section class="wrap block faq reveal" id="faq">
      <div>${heading('questions')}
        <a href="${guideURL}">[[guide]] ${out}</a>
        <a href="${repo}/issues">[[bug]] ${out}</a>
        <a href="${repo}/blob/main/LICENSE">[[license]] ${out}</a>
      </div>
      <div>${[1,2,3,4,5,6].map(i=>`
        <details><summary>${label('q'+i)}</summary><p>${label('a'+i)}</p></details>`).join('')}
      </div>
    </section>
    <div class="explore-more">
      <div class="wrap">
        <a class="next-product" href="/${lang}/${next}"><small class="kicker">[[nextProject]]</small><strong><img src="/${next}.svg" alt="">${projects[next].name} ${out}</strong></a>
        <a class="byline" href="/${lang}#{{aboutId}}">[[by]] <b>LasFar</b> ${out}</a>
      </div>
    </div>
  </main>`
}
