import fs from 'node:fs';
import sharp from 'sharp';
const root = 'assets/portfolio/';
for (const name of fs.readdirSync(root,{recursive:true}).filter(n=>/\.arw$/i.test(n))) {
  const dst = root + name.replace(/\.arw$/i,'.JPG');
  if (fs.existsSync(dst)) continue;
  const raw = fs.readFileSync(root + name);
  let best;
  for(let i=raw.indexOf(Buffer.from([255,216,255])); i>=0; i=raw.indexOf(Buffer.from([255,216,255]),i+3)) {
    const end=raw.indexOf(Buffer.from([255,217]),i);
    if(end-i<50000) continue;
    const jpeg=raw.subarray(i,end+2);
    try {
      const {width,height}=await sharp(jpeg).metadata();
      await sharp(jpeg).resize(10).toBuffer();
      if(!best || width*height>best.area) best={jpeg,area:width*height,width,height};
    } catch {}
  }
  if(best){fs.writeFileSync(dst,best.jpeg);console.log(dst,best.width,best.height)}
}
