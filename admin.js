const $=id=>document.getElementById(id),feedback=$('feedback')
if('serviceWorker' in navigator)navigator.serviceWorker.register('/studio-sw.js')
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();$('install').hidden=false
 $('install').onclick=async()=>{await e.prompt();$('install').hidden=true}
})
async function run(button,fn){
 button.disabled=true;feedback.textContent=''
 try{await fn()}catch(error){feedback.textContent=error.message;feedback.scrollIntoView()}
 finally{button.disabled=false}
}
function line(label,text,fn){
 const p=document.createElement('p'),btn=document.createElement('button')
 btn.textContent=text;btn.onclick=()=>run(btn,async()=>{await fn();await refresh()})
 p.append(label,' ',btn);return p
}
async function refresh(){
 const {items,hidden,views={}}=await cloud.call('list')
 $('bands').replaceChildren(...[...new Set([...portfolioCatalog.map(a=>a.title),...items.map(r=>r.album)])].map(t=>new Option(t,t)))
 $('library').replaceChildren(...items.map(row=>{
  const link=document.createElement('a')
  link.href=row.url;link.target='_blank';link.textContent=row.album+' · '+row.path.split('.').pop()+(/\.(mp4|webm|mov)$/.test(row.path)?' · '+(views[row.id]||0)+' visningar':'')
  const p=line(link,row.visible?'Dölj':'Visa',()=>cloud.call('toggle',{id:row.id}))
  const rename=document.createElement('button');rename.textContent='Byt namn'
  rename.onclick=()=>run(rename,async()=>{const album=prompt('Album eller titel',row.album)?.trim();if(album){await cloud.call('toggle',{id:row.id,album});await refresh()}})
  p.append(rename);return p
 }))
 if(!items.length)$('library').textContent='Inga mobiluppladdningar ännu.'
 const select=$('albumSelect'),selected=select.value
 const albums=portfolioCatalog.filter(a=>a.images.length)
 select.replaceChildren(...albums.map(a=>new Option(a.title,a.id)))
 if(selected)select.value=selected
 select.onchange=()=>{
  const a=albums.find(a=>a.id===select.value)
  if(!a)return
  const toggle=(id,label)=>line(label,hidden.includes(id)?'Visa':'Dölj',()=>cloud.call('toggle',{id}))
  const grid=document.createElement('div');grid.className='photoAdmin'
  for(const image of a.images){
   const img=new Image();img.src=image.preview;img.alt=image.src;img.loading='lazy'
   grid.append(toggle(image.preview,img))
  }
  $('photos').replaceChildren(toggle(a.id,'Hela albumet'),grid)
 }
 select.onchange()

 $('local').replaceChildren(...portfolioCatalog.flatMap(a=>(a.videos||[]).map(id=>line(a.title+' · '+(views[id]||0)+' visningar',hidden.includes(id)?'Visa':'Dölj',()=>cloud.call('toggle',{id})))))
 const rows=await cloud.call('comments')
 $('moderate').replaceChildren(...rows.map(row=>line(row.author+' · '+(items.find(m=>m.id===row.film)?.album||row.film)+' — '+row.message,'Ta bort',async()=>{
  if(confirm('Ta bort kommentaren permanent?'))await cloud.call('remove',{id:row.id})
 })))
 if(!rows.length)$('moderate').textContent='Inga kommentarer ännu.'
}
$('login').onsubmit=e=>{
 e.preventDefault()
 run(e.submitter,async()=>{
  await cloud.login(e.target.password.value);e.target.reset()
  $('welcome').hidden=true;$('dashboard').hidden=false
  await refresh()
 })
}
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'}
$('upload').onsubmit=e=>{
 e.preventDefault()
 run(e.submitter,async()=>{
  const f=e.target,album=f.album.value.trim()
  if(!album)throw Error('Ange en titel.')
  let count=0
  for(const file of f.media.files){
   try{
    if(!types[file.type]||file.size>250000000)throw Error('Välj JPG, PNG, WebP, MP4, MOV eller WebM upp till 250 MB.')
    const path='media/'+crypto.randomUUID()+'.'+types[file.type]
    await cloud.upload(file,path,p=>feedback.textContent=file.name+' · '+p+' %')
    await cloud.call('publish',{path,album});count++
   }catch(error){throw Error(count+' publicerade. Stopp vid '+file.name+'. '+error.message)}
  }
  f.reset();feedback.textContent=count+' publicerade.';await refresh()
 })
}
const preview=$('preview')
function showPage(){preview.src=$('page').value+'?redigera'}
$('page').onchange=showPage
for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>{
 feedback.textContent=''
 for(const tab of document.querySelectorAll('[data-tab]')){
  $(tab.dataset.tab).hidden=button!==tab;tab.setAttribute('aria-pressed',String(tab===button))
 }
 if(button.dataset.tab==='pages')showPage()
 if(['comments','media'].includes(button.dataset.tab))run(button,refresh)
}
document.querySelector('[data-tab]').click()
let selection
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==preview.contentWindow)return
 if(e.data.error){feedback.textContent='Kunde inte läsa sidan.';return}
 selection=e.data;$('error').textContent=''
 $('field').textContent=selection.attr==='href'?'Länkadress':selection.attr?'Bildadress (https)':'Text'
 $('value').value=selection.value;$('edit').showModal()
})
$('cancel').onclick=()=>$('edit').close()
async function save(text){
 try{
  const {page,key,attr}=selection
  if(text&&attr&&!(attr==='src'?/^https:\/\//i:/^(https?:\/\/|mailto:|tel:|\/|#)/i).test(text))throw Error('Kontrollera adressen.')
  await cloud.call('edit',{page,key,text});$('edit').close();showPage();feedback.textContent='Sparat.'
 }catch(e){$('error').textContent=e.message}
}
$('reset').onclick=()=>save('')
$('change').onsubmit=e=>{e.preventDefault();run(e.submitter,()=>save($('value').value))}
