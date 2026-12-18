export function activate() {
  const example = document.querySelector('.simulator')
  const select = (container, selector, index) => {
    container.querySelectorAll(selector).forEach((el,i) => el.setAttribute('aria-pressed',i===index))
  }
  const setMode = index => {
    example.dataset.mode = index
    select(example,'[data-mode-button]',index)
    example.querySelectorAll('.explain p').forEach((el,i)=>{el.hidden = i!==index})
  }
  example.querySelectorAll('[data-mode-button]').forEach((el,i)=>el.addEventListener('click',()=>setMode(i)))
  const selection = example.querySelector('.selection')
  if (selection) {
    const picture = selection.parentElement
    let grab
    selection.onkeydown = event => {
      if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) return
      event.preventDefault()
      const x = selection.offsetLeft / picture.clientWidth
      const y = selection.offsetTop / picture.clientHeight
      const dx = (event.key === 'ArrowRight') - (event.key === 'ArrowLeft')
      const dy = (event.key === 'ArrowDown') - (event.key === 'ArrowUp')
      picture.style.setProperty('--x', Math.max(0,Math.min(.46,x + .025*dx))*100+'%')
      picture.style.setProperty('--y', Math.max(0,Math.min(.34,y + .025*dy))*100+'%')
    }
    selection.onpointerdown = event => {
      const rect = selection.getBoundingClientRect()
      grab = {x:event.clientX - rect.left,y:event.clientY - rect.top}
      selection.setPointerCapture(event.pointerId)
    }
    selection.onpointermove = event => {
      if (!selection.hasPointerCapture(event.pointerId)) return
      const rect = picture.getBoundingClientRect()
      const limit = (v, bound) => Math.max(0,Math.min(bound,v))
      const x = limit((event.clientX - rect.left - grab.x)/rect.width, .46)
      const y = limit((event.clientY - rect.top - grab.y)/rect.height, .34)
      picture.style.setProperty('--x', x*100+'%')
      picture.style.setProperty('--y', y*100+'%')
    }
  } else setMode(1)

  const tour = document.querySelector('.tour')
  const viewer = tour.querySelector('.viewer')
  const shots = tour.querySelectorAll('.shot')
  const caption = document.createElement('p')
  caption.className = 'tour-caption'
  caption.textContent = tour.querySelector('[data-shot] small').textContent
  tour.querySelector('.chapters').after(caption)
  tour.querySelectorAll('[data-shot]').forEach((button,i)=>{
    button.addEventListener('click',()=>{
      shots.forEach((shot,n)=>{shot.hidden=i!==n})
      select(tour,'[data-shot]',i)
      caption.textContent = button.querySelector('small').textContent
    })
  })
  for (const shot of shots) shot.addEventListener('click',event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    const source = shot.querySelector('img')
    const image = viewer.querySelector('img')
    image.src = source.src
    image.alt = source.alt
    viewer.showModal()
  })
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target.closest('button')) viewer.close()
  })
}
