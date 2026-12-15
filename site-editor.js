(async()=>{
 const page=location.pathname.replace(/\.html$/,'').replace(/^\/index$/,'/')
 const editing=parent!==window&&location.search==='?redigera'
 const nodes=[...document.querySelectorAll('main h1,main h2,main h3,main h4,main p,main li,main figcaption,main a,footer p,footer a,header nav a,main img,main strong,main span,main label,main small')]
 const fields=[]
 nodes.forEach((node,i)=>{
  if(node.closest('#films,#pictures,form,script,.home-album')||node.id==='cloud-status')return
  Array.from(node.childNodes).forEach((n,j)=>{
   if(n.nodeType===3&&n.textContent.trim())fields.push({node,n,key:'t-'+i+'-'+j})
  })
  if(node.matches('a')&&node.hasAttribute('href'))fields.push({node,key:'link-'+i,attr:'href'})
  if(node.matches('img')&&node.src)fields.push({node,key:'img-'+i,attr:'src'})
 })
 let values
 try{
  const res=await fetch('/api/site?op=site',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page})})
  if(!res.ok)throw Error()
  values=await res.json()
 }catch{if(editing)parent.postMessage({error:true},location.origin);return}
 for(const f of fields){
  const {node,n,key,attr}=f
  const original=attr?node.getAttribute(attr):n.textContent
  const value=values[key]??original
  if(attr){
   if(/^(https?:|mailto:|tel:|\/|#)/i.test(value))node.setAttribute(attr,value)
  }else n.textContent=value
  if(editing){
   let target=node
   if(n){target=document.createElement('span');n.replaceWith(target);target.append(n)}
   target.style.outline='1px dashed #e2a04b'
   target.style.cursor='pointer'
   target.addEventListener('click',e=>{
    e.stopPropagation();e.preventDefault()
    parent.postMessage({page,key,value,attr,original},location.origin)
   })
  }
 }
 if(editing)document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true)
})()
