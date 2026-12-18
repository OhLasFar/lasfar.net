import { particles } from './aura.js'
import { soundtrack } from './sound.js'

const $ = selector => document.querySelector(selector)
const all = selector => document.querySelectorAll(selector)
const root = document.documentElement
const dictionaries = JSON.parse($('#messages').textContent)
const t = key => dictionaries[root.lang][key]
const isHome = root.dataset.page === 'home'
const isApp = !!$('.simulator')
const page = () => 'https://lasfar.net/' + root.lang + (isHome ? '' : '/' + root.dataset.page)
const scenes = ['moon', 'dragon', 'tree']
const sound = soundtrack()
let scene = 0
let motion = true
try { motion = localStorage.lfMotion !== 'off' } catch {}

function controls() {
  $('#audio').dataset.label = sound.playing ? 'mute' : 'audio'
  $('#audio').setAttribute('aria-pressed', sound.playing)
  $('#motion').setAttribute('aria-pressed', motion)
  $('#motion [data-t]').dataset.t = motion ? 'pause' : 'play'
  if (isHome) $('#scene-name span').dataset.t = scenes[scene]
  for (const node of all('[data-t]')) {
    const value = isHome || ['pause','play'].includes(node.dataset.t) ? t(node.dataset.t) : null
    if (!value) continue
    if (node.textContent !== value) node.textContent = value
  }
  for (const node of all('[data-label]')) {
    const label = t(node.dataset.label)
    node.setAttribute('aria-label', label)
    if (node.matches('button')) node.title = label
  }
  for (const a of all('.languages a')) {
    if (a.lang === root.lang) a.setAttribute('aria-current', 'true')
    else a.removeAttribute('aria-current')
  }
}

function language(lang) {
  root.lang = lang
  for (const link of all('a[data-target]')) link.setAttribute('href', '#' + t(link.dataset.target))
  for (const a of all('a[data-route]')) a.href = '/' + lang + '/' + a.dataset.route
  document.title = t('title')
  $('meta[name=description]').content = t('desc')
  $('meta[property="og:title"]').content = t('title')
  $('meta[property="og:description"]').content = t('desc')
  $('meta[property="og:locale"]').content = lang === 'fr' ? 'fr_CA' : 'en_CA'
  $('meta[property="og:url"]').content = page()
  $('link[rel=canonical]').href = page()
  $('#share-dialog input').value = page()
  $('#notice').textContent = ''
  document.cookie = 'lf_lang=' + lang + '; Max-Age=31536000; Path=/; SameSite=Lax'
  controls()
}
for (const link of all('.languages a')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!isHome) {
      document.cookie = 'lf_lang=' + link.lang + '; Max-Age=31536000; Path=/; SameSite=Lax'
      link.hash = location.hash
      return
    }
    event.preventDefault()
    if (link.lang !== root.lang) {
      const target = Array.from(all('a[data-target]')).find(a => a.hash === location.hash)
      const hash = target ? '#' + dictionaries[link.lang][target.dataset.target] : location.hash
      history.pushState({}, '', link.pathname + hash)
    }
    language(link.lang)
  })
}
window.addEventListener('popstate', () => {
  const lang = location.pathname.slice(1)
  if (isHome && lang !== root.lang && Object.hasOwn(dictionaries, lang)) language(lang)
})

const header = $('header')
function menu(open) {
  header.classList.toggle('open', open)
  $('#menu').setAttribute('aria-expanded', open)
}
$('#menu').onclick = () => menu(!header.classList.contains('open'))
document.addEventListener('click', event => {
  if (!event.target.closest('#menu')) menu(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    menu(false)
    $('#menu').focus()
  }
})
const links = Array.from(all('nav a[data-target]'))
const sections = links.map(link => $(link.hash).closest('.landing, section'))
function scrollState() {
  header.classList.toggle('solid', window.scrollY > 20)
  const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3
  const index = bottom ? links.length - 1 : sections.findLastIndex(node => node.getBoundingClientRect().top < innerHeight * .37)
  links.forEach((a, i) => {
    if (index === i) a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  })
}
addEventListener('scroll', scrollState, {passive: true})
addEventListener('resize', scrollState)
scrollState()

const dialog = $('#share-dialog')
$('#share').onclick = async () => {
  const shareData = {title: document.title, url: page()}
  if (navigator.share) {
    try { await navigator.share(shareData); return }
    catch (error) { if (error.name === 'AbortError') return }
  }
  $('#feedback').textContent = ''
  dialog.showModal()
}
$('#close').onclick = () => dialog.close()
dialog.addEventListener('click', event => {
  if (event.target === dialog && !dialog.matches(':hover')) dialog.close()
})
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(page())
    $('#feedback').textContent = t('copied')
  } catch {
    $('#share-dialog input').select()
    $('#feedback').textContent = t('manual')
  }
}
$('#audio').onclick = async () => {
  try { await sound.toggle() }
  catch { $('#notice').textContent = t('audioFail') }
  controls()
}

const effect = isHome ? particles($('#sparks'), $('.landing')) : null
function setMotion() {
  root.dataset.motion = motion ? 'on' : 'off'
  effect?.run(motion)
  positionArt()
  controls()
}
$('#motion').onclick = () => {
  motion = !motion
  try { localStorage.lfMotion = motion ? 'on' : 'off' } catch {}
  setMotion()
}
setMotion()

if (isHome) {
  const pictures = [$('.landscape')]
  function loadScene(index) {
    if (pictures[index]) return pictures[index]
    const image = new Image()
    image.className = 'landscape'
    image.alt = ''
    image.src = '/' + scenes[index] + '.webp'
    $('#sparks').before(image)
    pictures[index] = image
    return image
  }
  let requested = 0
  async function changeScene(step) {
    const target = requested = (requested + step + scenes.length) % scenes.length
    const image = loadScene(target)
    try { await image.decode() }
    catch {
      if (target === requested) requested = scene
      image.remove()
      pictures[target] = null
      return
    }
    if (target !== requested || target === scene) return
    pictures[scene].classList.remove('on')
    image.classList.add('on')
    scene = target
    root.dataset.scene = scenes[scene]
    $('.counter b').textContent = '0' + (scene + 1)
    effect.theme(scene)
    sound.theme(scene)
    controls()
  }
  $('#next').onclick = () => changeScene(1)
  $('#prev').onclick = () => changeScene(-1)
  const scenePicker = $('.scenes')
  scenePicker.onkeydown = event => {
    if (event.key === 'ArrowLeft') changeScene(-1)
    if (event.key === 'ArrowRight') changeScene(1)
  }
  let swipe
  $('.landing').addEventListener('touchstart', event => {
    swipe = event.target.closest('a, button') || event.touches.length !== 1 ? null : event.touches[0]
  }, {passive:true})
  $('.landing').addEventListener('touchend', event => {
    if (!swipe) return
    const dx = event.changedTouches[0].clientX - swipe.clientX
    const dy = event.changedTouches[0].clientY - swipe.clientY
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) changeScene(dx < 0 ? 1 : -1)
    swipe = null
  })

  const showcase = $('.showcase')
  const exhibit = $('.exhibit')
  for (const a of all('.entry')) {
    const select = () => {
      showcase.dataset.active = a.dataset.item
      exhibit.href = a.href
      exhibit.setAttribute('aria-label', a.querySelector('h3').textContent)
      if (a.dataset.route) exhibit.dataset.route = a.dataset.route
      else delete exhibit.dataset.route
      exhibit.target = a.target
      exhibit.rel = a.rel
    }
    a.addEventListener('pointerenter', select)
    a.addEventListener('focus', select)
  }
} else {
  if (isApp) import('./product.js').then(module => module.activate())
  if (root.dataset.page === 'dispattern') import('./dispattern.js')
}

// Use transforms, keeping the canvas, artwork, type and navigation on independent planes.
function positionArt() {
  const y = motion ? Math.max(0, scrollY) : 0
  if (isHome) {
    const distance = Math.min(y,innerHeight)
    $('.sky').style.setProperty('--drift', distance * .19 + 'px')
    const studio = $('.studio')
    const center = studio.getBoundingClientRect().top + studio.offsetHeight/2
    const offset = motion ? Math.max(-1, Math.min(1, (center - innerHeight/2)/innerHeight)) : 0
    studio.style.setProperty('--parallax', -offset*8 + '%')
  } else if (isApp) {
    $('.simulator').style.setProperty('--lift', Math.min(y*.064,40) + 'px')
  }
}
let pending = false
function requestPosition() {
  if (pending) return
  pending = true
  requestAnimationFrame(() => {positionArt(); pending = false})
}
addEventListener('scroll',requestPosition,{passive:true})
addEventListener('resize',requestPosition)
function depth(element, strength) {
  element.addEventListener('pointermove', e => {
    if (!motion || e.pointerType !== 'mouse') return
    const r = element.getBoundingClientRect()
    const x = (e.clientX - r.left)/r.width - .5
    const y = (e.clientY - r.top)/r.height - .5
    element.style.setProperty('--mx', String(x*strength))
    element.style.setProperty('--my', String(y*strength))
  })
  element.addEventListener('pointerleave', () => {
    element.style.removeProperty('--mx')
    element.style.removeProperty('--my')
  })
}
if (isHome) {
  depth($('.landing'),1)
  depth($('.showcase'),1)
} else if (isApp) depth($('.product-intro'),.65)
else if ($('.dp-hero')) depth($('.dp-hero'),1)

const observer = new IntersectionObserver(entries=>{
  for (const entry of entries) if (entry.isIntersecting) {
    entry.target.classList.add('seen')
    observer.unobserve(entry.target)
  }
},{rootMargin:'0px 0px 8% 0px'})
for (const item of all('.reveal')) observer.observe(item)
