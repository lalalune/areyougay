const $=s=>document.querySelector(s)
const overlay=$('#overlay'),content=$('#content'),file=$('#file')
const mockups=JSON.parse(document.currentScript.dataset.samples)
const fmt=n=>(n/10).toFixed(1)
const colors=['#ff484b','#ff942d','#ffdf33','#83df41','#31d9c7','#419afb','#ff52ac']
const roasts=['Straighter than the receipt for your khakis.','You said “nice ass” and added “bro.”','That was a very long hug.','One tequila away from a plot twist.','Even the needle is playing both sides.','“Just friends” with a joint lease.','Your crush’s ex is also your ex.','Babe, the closet is a walk-in.','You put the G in the group chat.','The rainbow asked for your autograph.']
const quip=n=>roasts[Math.floor(n/10)-1]
const shots=[]
let generation=0,stream,noticeTimeout,controller
function toast(text) {
  clearTimeout(noticeTimeout)
  $('#notice').textContent=text
  noticeTimeout=setTimeout(()=>$('#notice').textContent='',3400)
}
function stopCamera(){
  stream?.getTracks().forEach(track=>track.stop())
  stream=null
}
function close(){
  ++generation
  controller?.abort()
  controller=null
  stopCamera()
  overlay.close()
  content.replaceChildren()
}
function dialog(title,body){
  $('#dialogTitle').textContent=title
  content.innerHTML=body
  if(!overlay.open)overlay.showModal()
}
overlay.oncancel=e=>{e.preventDefault();close()}
overlay.onclick=e=>{
  const box=overlay.getBoundingClientRect()
  if(e.target===overlay&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))close()
}
$('#dismiss').onclick=close
function reset(){
  close()
  shots.length=0
  for(const id of ['#one','#two','#rows'])$(id).replaceChildren()
  $('#studio').hidden=true
  $('#home').hidden=false
  $('#headline').focus({preventScroll:true})
  window.scrollTo(0,0)
}
$('.logo').onclick=$('#reset').onclick=reset
function bytes(url){
  return Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
}
async function send(path,body,headers={}){
  controller=new AbortController()
  const response=await fetch(path,{method:'POST',body,signal:controller.signal,headers:{'X-Local-Studio':'1',...headers}})
  const data=await response.json()
  if(!response.ok)throw Error(data.error||'Couldn’t open that photo.')
  return data
}
function choose(){close();file.click()}
$('#uploadBtn').onclick=choose
file.onchange=()=>{const image=file.files[0];file.value='';if(image)prepare(image)}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length&&!$('video'))prepare(e.dataTransfer.files[0])}
document.onpaste=e=>{if(e.clipboardData?.files.length&&!$('video'))prepare(e.clipboardData.files[0])}
async function prepare(input,mono=false){
  close()
  if(input.size>12*1024*1024)return toast('12 MB max.')
  const id=generation
  dialog('Checking the shot…','<p>Making a local preview.</p>')
  try{
    const data=await send('/preview',input,{'X-Monochrome':mono?'1':'0'})
    if(id!==generation)return
    if(data.rating)return finish(input,mono,data)
    function confirm(message='Send this preview to Cloudflare Clef 2 for seven gayness scores?'){
      dialog(mono?'Monochrome':'Ready for Clef 2?',`<img src="${data.preview}" alt="Photo to send"><p class="hinttext" id="prompt"></p><button id="go" class="btn primary">Send to Clef 2</button><button class="under" id="cancel">Cancel</button>`)
      $('#prompt').textContent=message
      $('#cancel').onclick=close
      $('#go').onclick=async()=>{
        $('#go').disabled=true
        $('#go').textContent='Scoring…'
        try{
          const result=await send('/score',bytes(data.preview),{'X-Preview':data.token})
          if(id===generation)finish(input,mono,{...result,preview:data.preview})
        }catch(error){if(id===generation)confirm(error.message)}
      }
    }
    confirm()
  }catch(error){if(id===generation){close();toast(error.message)}}
}
function finish(input,mono,{preview,dial,rating}){
  close()
  shots[shots.length?1:0]={input,mono,preview,dial,rating}
  $('#home').hidden=true
  $('#studio').hidden=false
  $('#sheet').classList.toggle('pair',shots.length===2)
  $('#two').hidden=shots.length===1
  $('#compare').textContent=shots.length===2?'Replace B':'Compare a take'
  shots.forEach(({preview,rating,dial,mono},i)=>{
    const el=$(i?'#two':'#one')
    el.innerHTML=`<div class="top"><div class="polaroid"><img src="${preview}" alt="Take ${i?'B':'A'}"><span>Take ${i?'B':'A'}</span></div>
      <div><h2>${fmt(rating.overall)}<small>/10</small></h2><span class="badge">Clef 2 · ${rating.cached?'saved':'new'}${mono?' · B&W':''}</span></div></div>
      <div class="mini">${dial}</div><p>${quip(rating.overall)}</p>`
  })
  const [a,b]=shots.map(s=>s.rating)
  const parts=Object.entries(a.scores)
  if(b) {
    const delta=n=>(n>0?'+':'')+fmt(n)
    $('#rows').innerHTML='<div class="line"><span></span><b>A</b><b>B</b><b>Δ</b></div>'+
    [...parts,['Total',a.overall]].map(([k,v])=>{
      const next=k==='Total'?b.overall:b.scores[k]
      return `<div class="line"><span>${k}</span><b>${fmt(v)}</b><b>${fmt(next)}</b><b>${delta(next-v)}</b></div>`
    }).join('')
  }else $('#rows').innerHTML=parts.map(([k,v],i)=>`<div class="line"><span>${k}</span><div class="track"><i style="width:${v}%;background:${colors[i]}"></i></div><b>${fmt(v)}</b></div>`).join('')
  $('#sheet').focus({preventScroll:true})
  window.scrollTo(0,0)
}
async function camera(){
  close()
  const id=generation
  dialog('Strike a pose','<video playsinline autoplay muted></video><button id="snapNow" class="btn primary" disabled>Snap!</button>')
  try{
    const active=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false})
    if(generation!==id||document.hidden){active.getTracks().forEach(t=>t.stop());return}
    stream=active
    const video=$('video')
    video.srcObject=stream
    await video.play()
    if(generation!==id)return
    $('#snapNow').disabled=false
    $('#snapNow').onclick=()=>{
      const canvas=document.createElement('canvas')
      canvas.width=video.videoWidth
      canvas.height=video.videoHeight
      const ctx=canvas.getContext('2d')
      ctx.translate(canvas.width,0);ctx.scale(-1,1);ctx.drawImage(video,0,0)
      stopCamera()
      canvas.toBlob(blob=>{if(id===generation&&blob)prepare(blob)},'image/jpeg',.94)
    }
  }catch{
    if(id!==generation)return
    stopCamera()
    dialog('Camera shy?',`<p>Allow camera access or pick a photo.</p><button class="btn primary" id="fallback">Upload photo</button>`)
    $('#fallback').onclick=choose
  }
}
$('#snap').onclick=camera
document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('video'))close()})
window.addEventListener('pagehide',reset)
$('#compare').onclick=()=>{
  dialog('Take B',`<button class="btn primary" id="takeB">Take a selfie</button><button class="btn" id="pickB">Upload photo</button>
   <button class="btn" id="mono">Try A in black &amp; white</button><button class="under" id="same">Repeat A unchanged</button>`)
  $('#takeB').onclick=camera
  $('#pickB').onclick=choose
  $('#mono').onclick=()=>prepare(shots[0].input,true)
  $('#same').onclick=()=>prepare(shots[0].input)
}
const stars=$('#stars').content.firstElementChild.innerHTML
for(const el of document.querySelectorAll('.sparks,.decor'))el.innerHTML=stars
for(const el of document.querySelectorAll('button.polaroid')){
  const i=Number(el.dataset.index)
  el.querySelector('span').innerHTML=mockups[i]?fmt(mockups[i])+'<small>/10</small>':'Try me!'
  el.onclick=()=>prepare(new Blob([bytes(el.querySelector('img').src)],{type:'image/webp'}))
}
function download(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('#evidence').onclick=()=>{
  const data=shots.map(({rating,mono},i)=>({take:i?'B':'A',monochrome:mono,units:'tenths',...rating}))
  download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'clef-2-comparison.json')
}
$('#save').onclick=async()=>{
  await document.fonts.ready
  const canvas=document.createElement('canvas')
  canvas.width=1200;canvas.height=630
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fffaec';ctx.fillRect(0,0,1200,630)
  colors.forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(i*172,0,172,20)})
  ctx.fillStyle='#15120f';ctx.font='74px Anton';ctx.fillText('GAY METER',50,121)
  ctx.textAlign='right';ctx.font='44px Anton';ctx.fillText('areyougay.fun',1150,117)
  ctx.textAlign='center'
  shots.forEach(({rating},i)=>{
    const x=shots.length===1?600:300+600*i
    const label=fmt(rating.overall)+'/10'
    ctx.save();ctx.translate(x,315);ctx.rotate(-0.07)
    ctx.font='148px Anton';ctx.lineWidth=10;ctx.strokeStyle='#15120f'
    ctx.strokeText(label,0,0);ctx.fillStyle='#ff4496';ctx.fillText(label,0,0)
    ctx.restore();ctx.font='40px "Permanent Marker"';ctx.fillText('Take '+(i?'B':'A'),x,410)
    ctx.font='700 30px "DM Sans"';ctx.fillText(quip(rating.overall),x,475,shots.length===1?1100:548)
  })
  ctx.fillStyle='#15120f';ctx.fillRect(0,530,1200,100)
  ctx.fillStyle='white';ctx.font='700 40px "DM Sans"';ctx.fillText("Powered by AI, so it can't be wrong.",600,592)
  canvas.toBlob(blob=>download(blob,'gay-meter.png'))
}
