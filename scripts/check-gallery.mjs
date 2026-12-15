import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const catalog=vm.runInNewContext(fs.readFileSync('public/assets/portfolio/gallery-data.js','utf8')+';portfolioCatalog');
const videos=catalog.flatMap(a=>a.videos||[]);
const images=catalog.flatMap(a=>a.images);
for(const file of [...videos.map(v=>'assets/portfolio/'+v),...images.flatMap(i=>[i.preview,i.display])]){
  assert(fs.statSync('public/'+file).size>0,file);
}
assert.equal(new Set(videos).size,videos.length);
const html=fs.readFileSync('public/portfolio.html','utf8');
for(const script of ['films.js','portfolio.js']){
  const code=fs.readFileSync('public/'+script,'utf8');
  for(const [,id] of code.matchAll(/\b(?:el|get)\(["']([^"']+)["']\)/g))assert(html.includes('id="'+id+'"'),id);
}
console.log(images.length,'bilder',videos.length,'filmer');
