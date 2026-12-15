import fs from 'node:fs'
import sharp from 'sharp'
import {build} from 'esbuild'
const frontend=process.env.DANSMEDIA_FRONTEND_ONLY==='1'
const stage=frontend?'':'.vercel/stage-films/', out=stage+'public/'
if(!frontend)fs.mkdirSync(stage+'.vercel',{recursive:true})
if(!frontend)fs.copyFileSync('.vercel/project.json',stage+'.vercel/project.json')
const read=p=>fs.readFileSync(p,'utf8')
function copy(p,d=out+p){
 fs.mkdirSync(d.slice(0,d.lastIndexOf('/')),{recursive:true})
 fs.copyFileSync(p,d)
}
const catalog=Function(read('assets/portfolio/gallery-data.js')+';return portfolioCatalog')()
// Publish the curated film selection independently of the photo albums.
for(const album of catalog)delete album.videos
const filmId='sagnernas-hus-avslutning-2026'
const video='assets/Sägnernas Hus Avslutning 2026 (1).mp4'
const pointer=fs.statSync(video).size<1024 && read(video).startsWith('version https://git-lfs')
if(pointer&&!frontend)throw Error('Hämta filmen med git lfs pull före publicering.')
if(!pointer)copy(video,out+'assets/'+filmId+'.mp4')
copy('assets/Sägnernas Hus Avslutning 2026.png',out+'assets/'+filmId+'.png')
catalog.push({id:'film-'+filmId,title:'Sägnernas Hus avslutning 2026',images:[],videos:[filmId],poster:'/assets/'+filmId+'.png',filmSrc:(pointer?'https://simons-dansmedia.vercel.app':'')+'/assets/'+filmId+'.mp4'})
const bands=Function(read('assets/portfolio/home-data.js')+';return homepageBands')()
const photos=new Map()
for(const album of catalog){
 for(const photo of album.images){
  photos.set(photo.src,photo.display)
  for(const path of [photo.preview,photo.display]) if(!fs.existsSync(out+path))copy(path)
 }

}
for(const b of bands)b.images=b.images.map(i=>photos.get(i)).filter(Boolean)
fs.mkdirSync(out+'assets/portfolio',{recursive:true})
fs.writeFileSync(out+'assets/portfolio/gallery-data.js','const portfolioCatalog = '+JSON.stringify(catalog)+';')
fs.writeFileSync(out+'assets/portfolio/home-data.js','const homepageBands='+JSON.stringify(bands))
if(!frontend)fs.writeFileSync(stage+'catalog-mobile.json',JSON.stringify(catalog))
for(const f of fs.readdirSync('assets',{withFileTypes:true}))if(f.isFile()&&/\.(png|jpg)$/i.test(f.name))copy('assets/'+f.name)
for(const size of [192,512])await sharp('assets/logo.png').resize(size,size,{fit:'contain',background:'#18120d'}).png().toFile(out+'icon-'+size+'.png')
for(const f of fs.readdirSync('.').filter(f=>/\.(html|css|js|webmanifest)$/.test(f)||['robots.txt','sitemap.xml'].includes(f))){
 let s=read(f)
 if(f==='home.js')s=s.replace(/const imageUrl = .*;/,'const imageUrl = path => path;')
 if(f.endsWith('.html')&&f!=='admin.html')s=s.replace('</body>','<script src="/site-editor.js"></script></body>')
 if(f.endsWith('.html')||f.endsWith('.css'))s=s.replace(/assets\/portfolio\/[^"']*?\.(?:jpg|jpeg|png)/gi,p=>{
 const src=decodeURIComponent(p.slice(17))
 if(photos.has(src))return photos.get(src)
 if(fs.existsSync(decodeURIComponent(p)))copy(decodeURIComponent(p))
 return p
 })
 fs.writeFileSync(out+f,s)
}
if(!frontend){
copy('server/site.mjs',stage+'api/site.mjs')
for(const f of ['package.json','package-lock.json'])if(fs.existsSync(f))copy(f,stage+f)
const config=JSON.parse(read('vercel.json'))
config.rewrites=config.rewrites.filter(r=>r.source!=='/api/site')
config.buildCommand='echo Ready'
config.headers=[{source:'/admin.html',headers:[{key:'X-Frame-Options',value:'DENY'},{key:'Cache-Control',value:'no-store'}]}]
config.regions=['arn1']
fs.writeFileSync(stage+'vercel.json',JSON.stringify(config))
}
await build({stdin:{contents:"import {upload} from '@vercel/blob/client';window.uploadMedia=upload",resolveDir:process.cwd()},bundle:true,minify:true,outfile:out+'upload.js'})
console.log(photos.size,bands.filter(b=>b.images.length).length)

fs.mkdirSync(out+'assets/favicon',{recursive:true})
for(const size of [16,32,180])await sharp('assets/logo.png').resize(size,size,{fit:'contain',background:'#18120d'}).png().toFile(out+'assets/favicon/'+(size===180?'apple-touch-icon':'favicon-'+size+'x'+size)+'.png')
for(const f of fs.readdirSync(out).filter(f=>f.endsWith('.html')))fs.writeFileSync(out+f,read(out+f).replace('/assets/favicon/favicon.ico','/icon-192.png'))
