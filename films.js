async function setupFilms() {
  const el=id=>document.getElementById(id);
  const films=new Map();
  let views=null;
  const panel=el('films'), list=el('film-list'), player=el('player');
  const notice=el('cloud-status');
  try {
    const {items,hidden,views:counts}=await cloud.call("list");
    views=counts||{};
    for(const a of portfolioCatalog){a.videos=a.videos?.filter(id=>!hidden.includes(id));a.images=hidden.includes(a.id)?[]:a.images.filter(i=>!hidden.includes(i.preview))}
    for(const row of items){
      const src=row.url;
      if(/\.(mp4|webm|mov)$/.test(row.path)){
        films.set(row.id,{src,title:row.album});
      } else {
        let album=portfolioCatalog.find(a=>a.title===row.album);
        if(!album){
          album={title:row.album,id:'mobil-'+row.album,images:[]};
          portfolioCatalog.push(album);
        }
        album.images.push({src,preview:src,display:src});
      }
    }
  } catch(error){notice.textContent='Molninnehåll, gilla och kommentarer är inte tillgängliga. '+error.message}
  for(const album of portfolioCatalog){
    album.videos?.forEach((path,i)=>films.set(path,{
      poster:album.poster,src:album.filmSrc||'assets/portfolio/'+path.split('/').map(encodeURIComponent).join('/'),
      title:album.filmSrc?album.title:album.title+' · '+path.split('/').pop().replace(/\.mp4$/i,'')
    }));
  }
  function viewText(id){
    if(!views)return 'Visningar ej tillgängliga';
    const n=views[id]||0;
    return n.toLocaleString('sv-SE')+(n===1?' visning':' visningar');
  }
  for(const [id,film] of films){
    const link=document.createElement('a');
    link.href='#film/'+encodeURIComponent(id);
    link.textContent='▷  '+film.title;
    film.counter=document.createElement('small');
    film.counter.textContent=viewText(id);
    link.append(film.counter);
    list.append(link);
    film.link=link;
  }
  let current, visitor;
  try {
    visitor=localStorage.getItem('galleryVisitor') || crypto.randomUUID();
    localStorage.setItem('galleryVisitor',visitor);
  } catch { visitor=crypto.randomUUID(); }
  const like=el('heart'), form=el('comment'), status=el('film-status');
  async function hearts(movie,liked){
    like.disabled=true;
    const value=await cloud.call('like',{movie,browser_id:visitor,liked});
    if(movie!==current)return;
    like.textContent=(value.mine?'♥ Gillat · ':'♡ Gilla · ')+value.total;
    like.setAttribute('aria-pressed',String(value.mine));
    like.disabled=false;
  }
  async function comments(movie){
    const rows=await cloud.call('comments',{movie});
    if(movie!==current)return;
    el('responses').replaceChildren(...rows.map(row=>{
      const p=document.createElement('p'), b=document.createElement('strong');
      b.textContent=row.author;
      p.append(b,'  '+row.message);
      return p;
    }));
    form.hidden=false;
  }
  function failed(error){status.textContent=error.message}
  like.onclick=()=>hearts(current,like.getAttribute('aria-pressed')!=='true').catch(error=>{
    like.disabled=false;failed(error);
  });
  form.onsubmit=async event=>{
    event.preventDefault();
    const movie=current;
    form.send.disabled=true;
    try {
      await cloud.call('post',{movie,nickname:form.nickname.value.trim(),body:form.body.value.trim()});
      if(movie===current){
        form.body.value='';
        status.textContent='Kommentaren sparades.';
        await comments(movie);
      }
    } catch(error){failed(error)}
    finally {form.send.disabled=false}
  };
  el('share').onclick=async()=>{
    const url=new URL('/portfolio'+films.get(current).link.hash,location.origin).href;
    try {
      if(navigator.share) await navigator.share({url,title:films.get(current).title});
      else {await navigator.clipboard.writeText(url); status.textContent='Länken kopierades.'}
    } catch(error){if(error.name!=='AbortError')window.prompt('Kopiera länken',url)}
  };
  return function route(){
    const hash=location.hash;
    const opened=hash==='#filmer'||hash.startsWith('#film/');
    panel.hidden=!opened;
    el('pictures').hidden=opened;
    el('film-tab').setAttribute('aria-current',String(opened));
    el('image-tab').setAttribute('aria-current',String(!opened));
    player.onplaying=null;
    player.pause();
    player.removeAttribute('src');
    player.load();
    current=null;
    if(!opened)return false;
    try {current=hash==='#filmer'?films.keys().next().value:decodeURIComponent(hash.slice(6))} catch {}
    // Retired local film links should open the current feature.
    if(!films.has(current)&&(/^(albums\/sounders\/videos\/[1-9]|ovrigt\/dansfest)\.mp4$/i).test(current)){
      current='sagnernas-hus-avslutning-2026';
    }
    const film=films.get(current);
    el('screen').hidden=!film;
    el('missing').hidden=!!film;
    for(const item of films.values()) item.link.setAttribute('aria-current',String(item===film));
    if(film){
      history.replaceState(null,'',film.link.hash);
      if(film.poster)player.poster=film.poster;else player.removeAttribute('poster');
      el('film-views').textContent=viewText(current);
      const movie=current;
      player.onplaying=async()=>{
        player.onplaying=null;
        try{
          const {total}=await cloud.call('view',{movie,browser_id:visitor});
          views??={};views[movie]=total;
          film.counter.textContent=viewText(movie);
          if(current===movie)el('film-views').textContent=viewText(movie);
        }catch{if(current===movie)el('film-views').textContent='Kunde inte uppdatera antalet visningar.'}
      };
      player.src=film.src;
      el('film-title').textContent=film.title;
      form.hidden=true;
      form.body.value='';
      el('responses').replaceChildren();
      status.textContent='';
      like.textContent='♡ Gilla';
      if(!notice.textContent) {
        hearts(current).catch(failed);
        comments(current).catch(failed);
      } else like.disabled=true;
    }
    el('categories').scrollIntoView();
    return true;
  };
}
