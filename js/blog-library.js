(() => {
  const root = document.querySelector('#blog-library')
  if (!root) return
  const get = selector => root.querySelector(selector)
  const all = selector => [...root.querySelectorAll(selector)]
  const search = get('#bl-search'), list = get('#bl-list'), more = get('#bl-more')
  const picks = get('.bl-picks'), featured = [...picks.children]
  const rows = all('article').sort((a,b) => a.dataset.order - b.dataset.order)
  const filters = all('[data-filter]'), guides = all('[data-guide]')
  const extra = get('#bl-extra')
  const summary = extra.querySelector('summary')
  const reset = get('#bl-reset')
  const normalize = s => s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim()
  const terms = rows.map(row => normalize([row.textContent, row.querySelector('a').pathname,
    ...filters.filter(f=>row.dataset.tags.split(' ').includes(f.dataset.filter)).map(f=>f.textContent)].join(' ')))
  let topic = '', limit = 10, archive = false
  function render() {
    const words = normalize(search.value).split(' ').filter(Boolean)
    const active = Boolean(topic || words.length || archive)
    const matches = rows.filter((row,i) => (!topic || row.dataset.tags.split(' ').includes(topic))
      && words.every(word=>terms[i].includes(word)))
    const shown = active ? matches : matches.filter(row=>!featured.includes(row))
    get('#featured-articles').hidden = active
    if (!active) picks.replaceChildren(...featured)
    list.replaceChildren(...rows.filter(row=>active || !featured.includes(row)))
    const visible = new Set(shown.slice(0,limit))
    rows.forEach(row => row.hidden = !visible.has(row) && (active || !featured.includes(row)))
    filters.forEach(f=>f.setAttribute('aria-current',String(topic===f.dataset.filter)))
    const secondary = extra.querySelector('[aria-current="true"]')
    summary.textContent = secondary?.textContent || 'More topics'
    summary.classList.toggle('selected', Boolean(secondary))
    guides.forEach(g=>g.hidden=g.dataset.guide!==topic)
    get('#full-archive h2').textContent = words.length ? 'Search results' : archive ? 'Complete articles archive' : topic ? 'Articles' : 'Latest articles'
    get('#bl-count').textContent = matches.length ? matches.length+(matches.length===1?' article':' articles') : 'No matches. Try another topic or search.'
    reset.hidden = !active
    more.hidden = shown.length<=limit
  }
  function select(hash,scroll,keepQuery=false) {
    const selected=filters.find(f=>f.hash===hash)
    if(extra.open){
      extra.open=false
      if(selected && extra.contains(selected)) summary.focus()
    }
    topic=selected?.dataset.filter || ''
    archive=hash==='#full-archive'
    limit=archive ? rows.length : 10
    if(!keepQuery) search.value=''
    render()
    if(scroll) (hash==='#featured-articles'?get(hash):get('#topic-browsing')).scrollIntoView()
  }
  function clearHash(){
    if(location.hash) history.replaceState(null,'',location.pathname+location.search)
  }
  root.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]')
    if(!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    const hash=a.dataset.filter==='' ? '#topic-browsing' : a.hash
    if(location.hash!==hash) history.pushState(null,'',hash)
    select(hash,a.closest('.bl-end'),Boolean(a.dataset.filter))
  })
  document.addEventListener('click',e=>{if(!extra.contains(e.target)) extra.open=false})
  extra.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ extra.open=false; summary.focus() }
  })
  search.addEventListener('input',()=>{archive=false;limit=10;render()})
  reset.onclick=()=>{clearHash();select('',false);search.focus()}
  more.onclick=()=>{
    const old=limit
    limit+=10
    render()
    list.querySelectorAll('article:not([hidden])')[old]?.querySelector('a').focus()
  }
  window.addEventListener('hashchange',()=>select(location.hash,true))
  search.parentElement.hidden=false
  select(location.hash,!!location.hash)
})()
