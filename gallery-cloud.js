const cloud=(()=>{
 let password=''
 async function call(op,data={}){
  const res=await fetch('/api/site?op='+op,{method:'POST',headers:{'Content-Type':'application/json',...(password?{Authorization:'Bearer '+password}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw Error(({403:'Kontrollera lösenordet.',429:'Vänta en liten stund och försök igen.'})[res.status]||'Kunde inte nå lagringen ('+res.status+'). Försök igen.')
  return res.json()
 }
 async function login(p){password=p.trim();await call('login')}
 async function upload(file,path,progress){
  await window.uploadMedia(path,file,{access:'private',handleUploadUrl:'/api/site?op=upload',headers:{Authorization:'Bearer '+password},multipart:file.size>5000000,onUploadProgress:e=>progress(Math.round(e.percentage))})
 }
 return {call,login,upload}
})()
