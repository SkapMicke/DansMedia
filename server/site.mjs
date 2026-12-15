import {get,put,issueSignedToken,presignUrl,head,BlobPreconditionFailedError} from '@vercel/blob'
import {handleUpload} from '@vercel/blob/client'
import {randomUUID,createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
const catalog=JSON.parse(readFileSync(process.cwd()+'/catalog-mobile.json','utf8'))
const movies=catalog.flatMap(a=>a.videos||[])
const local=new Set([...movies,...catalog.flatMap(a=>[a.id,...a.images.map(i=>i.preview)])])
const path='state/v1.json',access='private'
const media=/^media\/[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm|mov)$/
const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n
const sign=s=>createHmac('sha256',process.env.ADMIN_PASSWORD.trim()).update(s).digest('hex')
async function load(){
 const item=await get(path,{access,useCache:false})
 if(!item)return [{media:[],comments:[],likes:{},pages:{},hidden:[],limits:{}},null]
 return [await new Response(item.stream).json(),item.blob.etag]
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const deny=(code=400)=>res.status(code).json({error:code})
 try{
 const b=req.body||{},op=req.query.op
 const admin=!!process.env.ADMIN_PASSWORD&&req.headers.authorization==='Bearer '+process.env.ADMIN_PASSWORD.trim()
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return deny(405)
 if(op==='login')return admin?res.json(true):deny(403)
 if(op==='upload'){
  if(!admin)return deny(403)
  return res.json(await handleUpload({request:req,body:b,onBeforeGenerateToken:async p=>{
   if(!media.test(p))throw Error('path')
   return {allowedContentTypes:['image/jpeg','image/webp','image/png','video/mp4','video/webm','video/quicktime'],maximumSizeInBytes:250000000,addRandomSuffix:false,allowOverwrite:false}
  }}))
 }
 const ip=sign(req.headers['x-real-ip']||req.socket.remoteAddress||'unknown')
 for(let attempt=0;attempt<5;attempt++){
  const [s,etag]=await load()
  const visible=s.media.filter(m=>m.visible)
  if(op==='site')return res.json(s.pages[b.page]||{})
  if(op==='list'){
   const rows=admin?s.media:visible
   const token=rows.length?await issueSignedToken({operations:['get']}):null
   const items=await Promise.all(rows.map(async m=>({...m,url:(await presignUrl(token,{access,operation:'get',pathname:m.path})).presignedUrl})))
   return res.json({items,hidden:s.hidden,views:s.views||{}})
  }
  let result=true
  if(['comments','like','post','view'].includes(op)){
   const id=b.movie
   if(op==='comments'&&admin&&!id)return res.json(s.comments.slice(0,200))
   if(!(movies.includes(id)&&!s.hidden.includes(id))&&!visible.some(m=>m.id===id&&/\.(mp4|webm|mov)$/.test(m.path)))return deny(404)
   if(op==='comments')return res.json(s.comments.filter(c=>c.film===id).slice(0,100))
   if(op==='view'){
    if(typeof b.browser_id!=='string'||!/^[a-f0-9-]{36}$/.test(b.browser_id))return deny()
    const key='view:'+sign(id+':'+b.browser_id)
    s.views??={}
    if(s.limits[key]>Date.now())return res.json({total:s.views[id]||0})
    s.limits[key]=Date.now()+30000
    result={total:s.views[id]=(s.views[id]||0)+1}
   }else if(op==='like'){
    if(!/^[a-f0-9-]{36}$/.test(b.browser_id))return deny()
    const visitor=sign(b.browser_id), likes=new Set(s.likes[id]||[])
    const before=likes.has(visitor)
    if(typeof b.liked==='boolean')b.liked?likes.add(visitor):likes.delete(visitor)
    result={mine:likes.has(visitor),total:likes.size}
    if(result.mine===before)return res.json(result)
    s.likes[id]=[...likes]
   }else{
    if(!valid(b.nickname,40)||!valid(b.body,500))return deny()
    s.comments.unshift({id:randomUUID(),film:id,author:b.nickname.trim(),message:b.body.trim(),created:Date.now()})
   }
   const now=Date.now()
   for(const k in s.limits)if(s.limits[k]<=now)delete s.limits[k]
   if(op!=='view'&&s.limits[ip+op])return deny(429)
   s.limits[ip+op]=now+(op==='post'?15000:600)
  }else{
   if(!admin)return deny(403)
   if(op==='publish'&&media.test(b.path)&&valid(b.album,80)){
    await head(b.path)
    if(!s.media.some(m=>m.path===b.path))s.media.unshift({path:b.path,album:b.album,id:randomUUID(),visible:true})
   }else if(op==='edit'&&valid(b.page,80)&&/^\/[a-z-]*$/.test(b.page)&&/^[a-z0-9-]{1,60}$/.test(b.key)&&typeof b.text==='string'&&b.text.length<=5000){
    const page=s.pages[b.page]??={}
    if(b.text)page[b.key]=b.text
    else delete page[b.key]
   }else if(op==='remove')s.comments=s.comments.filter(c=>c.id!==b.id)
   else if(op==='toggle'){
    if(local.has(b.id))s.hidden=s.hidden.includes(b.id)?s.hidden.filter(x=>x!==b.id):[...s.hidden,b.id]
    else{
     const row=s.media.find(m=>m.id===b.id)
     if(!row)return deny()
     if(valid(b.album,80))row.album=b.album
     else row.visible=!row.visible
    }
   }else if(op!=='init')return deny()
  }
  try{
   if(etag&&op!=='init'&&s.snapshot!==new Date().toISOString().slice(0,10)){
    const day=new Date().toISOString().slice(0,10)
    const previous=await get(path,{access,useCache:false})
    if(previous.blob.etag!==etag)continue
    try{await put('backups/'+day+'.json',await new Response(previous.stream).text(),{access,contentType:'application/json',ttlDays:30})}
    catch(e){if(!/already exists/.test(e.message))throw e}
    s.snapshot=day
   }

   await put(path,JSON.stringify(s),{access,contentType:'application/json',...(etag?{ifMatch:etag}:{})})
   return res.json(result)
  }catch(e){if(!(e instanceof BlobPreconditionFailedError))throw e}
 }
 return deny(409)
 }catch(e){console.error(e.name,e.message?.slice(0,120));return deny(503)}
}
