const preview = document.querySelector('#specimen')
const link = preview.querySelector('a')
const rows = document.querySelectorAll('.dp-lab tbody tr')
const images = preview.querySelectorAll('img')
for (const [index,row] of rows.entries()) {
  row.addEventListener('click', () => {
    const id = row.dataset.seed
    for (const item of rows) item.querySelector('button').setAttribute('aria-pressed', item === row)
    images.forEach((image,i) => { image.hidden = i !== index })
    preview.dataset.seed = id
    preview.querySelector('b').textContent = '#' + id
    const url = new URL(link.href)
    url.searchParams.set('pattern', id)
    link.href = url.href
    if (matchMedia('(max-width:900px)').matches && preview.getBoundingClientRect().bottom > innerHeight) {
      preview.scrollIntoView({block:'end',behavior:document.documentElement.dataset.motion==='on'?'smooth':'instant'})
    }
  })
}
