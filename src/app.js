const $ = selector => document.querySelector(selector)
const overlay = $('#overlay'), content = $('#content'), file = $('#file')
let stats, score, stream, timer, ratingController, cameraId=0, loadId=0
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
function message(text) {
  clearTimeout(timer)
  $('#notice').textContent=text
  timer=setTimeout(()=>$('#notice').textContent='',3800)
}
function stop() {
  ++cameraId
  stream?.getTracks().forEach(t=>t.stop())
  stream=null
}
function closeModal() {
  ++loadId
  ratingController?.abort()
  ratingController=null
  stop()
  overlay.close()
  content.replaceChildren()
}
function dialog(title, html) {
  ++loadId
  $('#dialogTitle').textContent=title
  content.innerHTML=html
  if(!overlay.open) overlay.showModal()
}
$('#dismiss').onclick=closeModal
overlay.oncancel=e=>{e.preventDefault();closeModal()}
overlay.onclick=e=>{
  if(e.target===overlay) {
    const r=overlay.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) closeModal()
  }
}
function renderScore() {
  $('#score').innerHTML=`${number(score)}<small>/10</small>`
  $('#score').setAttribute('aria-label',`Gay meter ${number(score)} out of ten`)
  $('#reading').innerHTML=meter(score)
  $('#reading').style.setProperty('--start',`${-(score-10)*164/90}deg`)
  $('#punch').textContent=joke(score)
}
function reveal(values, photo, sample=false, shared=null) {
  ++loadId
  closeModal()
  stats=values
  score=shared??combine(values)
  $('#portrait').hidden=!photo
  if(photo) {
    $('#selfie').src=photo
    $('#selfie').alt=sample?'Sample selfie':'Your selfie'
    $('#sampleCaption').hidden=!sample
  }
  $('#statsBtn').hidden=!values
  $('#again').innerHTML=icon('retry')+(values?'Try again':'Play now')
  $('#home').hidden=true
  $('#result').hidden=false
  renderScore()
  $('#score').focus({preventScroll:true})
  window.scrollTo(0,0)
}
function home() {
  ++loadId
  closeModal()
  if(location.protocol==='file:') {
    if(location.hash) history.replaceState(null,'',location.pathname)
  } else history.replaceState(null,'','/')
  stats=null
  score=null
  $('#selfie').removeAttribute('src')
  $('#result').hidden=true
  $('#home').hidden=false
  $('#headline').focus({preventScroll:true})
  window.scrollTo(0,0)
}
$('.logo').onclick=$('#again').onclick=home
$('#statsBtn').onclick=()=>{
  const draft=stats.slice()
  dialog('Rig the meter',`<div class="stats">${labels.map((l,i)=>`<label>${l}<input type="range" min="10" max="100" value="${stats[i]}" aria-label="${l}"><output></output></label>`).join('')}</div>
  <p class="fine">Gay + queer + reversed straight, averaged.</p>
  <button class="btn primary" id="apply"></button>`)
  const apply=$('#apply')
  content.querySelectorAll('input').forEach((input,i)=>{
    input.oninput=()=>{
      draft[i]=Number(input.value)
      input.nextElementSibling.value=number(draft[i])
      input.setAttribute('aria-valuetext',number(draft[i])+' out of 10')
      apply.textContent='Set to '+number(combine(draft))+' / 10'
    }
    input.oninput()
  })
  apply.onclick=()=>{stats=draft;score=combine(stats);closeModal();renderScore();$('#score').focus({preventScroll:true})}
}
$('#dial').innerHTML=meter(null,true)
$('.sparks').innerHTML=star(37,48,42,'#ffdd30',9)+star(79,93,24,'#ffdd30',9)
$('.bling').innerHTML=$('.sparks').innerHTML
$('.left').innerHTML=star(49,41,34,'#ffda37',-9)+star(83,88,20,ink)
$('.right').innerHTML=star(64,33,22,ink)+star(33,80,36,'#ffde27',10)
for (const el of document.querySelectorAll('button.polaroid')) {
  const index=Number(el.dataset.index)
  const value=number(combine(samples[index]))
  el.querySelector('span').innerHTML=value+'<small>/10</small>'
  el.setAttribute('aria-label','Try sample '+(index+1)+', '+value+' out of ten')
  const sample=el.querySelector('img')
  el.onclick=()=>reveal(samples[index].slice(),sample.src,true)
}
function frame(source,w,h,mirror=false) {
  const scale=Math.min(1,1280/Math.max(w,h))
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(w*scale)
  canvas.height=Math.round(h*scale)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=ivory
  ctx.fillRect(0,0,canvas.width,canvas.height)
  if(mirror){ctx.translate(canvas.width,0);ctx.scale(-1,1)}
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',.9)
}
async function analyze(photo) {
  stop()
  if(location.protocol==='file:') {
    dialog('AI needs the web app','<p>Open the localhost or deployed game to rate your own photo. The four samples still work in this standalone copy.</p><button class="btn primary" id="gotIt">Got it</button>')
    $('#gotIt').onclick=closeModal
    return
  }
  dialog('Reading your vibe…','<p>Clef 2 is rating all seven scores.</p><p class="fine">The photo is used for this AI rating, not saved by the game.</p>')
  const id=loadId
  ratingController=new AbortController()
  const timeout=setTimeout(()=>ratingController?.abort(),45000)
  try {
    const bytes=Uint8Array.from(atob(photo.split(',')[1]),c=>c.charCodeAt(0))
    const response=await fetch('/api/score',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:bytes,signal:ratingController.signal})
    const data=await response.json()
    if(!response.ok)throw Error(data.error||'The AI couldn’t rate that photo.')
    if(!Array.isArray(data.values)||data.values.length!==7||data.values.some(n=>!Number.isInteger(n)||n<10||n>100))throw Error('The AI returned an incomplete rating. Try again.')
    if(id===loadId)reveal(data.values,photo)
  } catch(error) {
    if(id!==loadId)return
    const reason=error.name==='AbortError'?'The AI took too long. Try again.':error.message
    dialog('AI needs another take','<p id="ratingError"></p><button class="btn primary" id="retryRating">Retry this photo</button><button class="under" id="anotherPhoto">Choose another photo</button>')
    $('#ratingError').textContent=reason
    $('#retryRating').onclick=()=>analyze(photo)
    $('#anotherPhoto').onclick=()=>{closeModal();file.click()}
  } finally {
    clearTimeout(timeout)
    if(id===loadId)ratingController=null
  }
}
async function loadPhoto(f) {
  if(!f||overlay.open||$('#home').hidden) return
  const id=++loadId
  if(!['image/jpeg','image/png','image/webp'].includes(f.type))return message('Try a JPG, PNG or WebP.')
  if(f.size>12*1024**2)return message('Keep it under 12 MB.')
  let bitmap
  try{
    bitmap=await createImageBitmap(f,{imageOrientation:'from-image'})
    if(id!==loadId)return
    const {width:w,height:h}=bitmap
    if(w*h>24000000)return message('Try a smaller photo. 24 MP max.')
    if(Math.min(w,h)<256)return message('Try a bigger photo. 256 px minimum.')
    await analyze(frame(bitmap,w,h))
  } catch {if(id===loadId) message('Can’t read that photo. Try another.')}
  finally{bitmap?.close()}
}
$('#uploadBtn').onclick=()=>file.click()
file.onchange=()=>{loadPhoto(file.files[0]);file.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();loadPhoto(e.dataTransfer.files[0])}
document.onpaste=e=>loadPhoto(e.clipboardData?.files[0])
$('#snap').onclick=async()=>{
  ++loadId
  const id=++cameraId
  dialog('Strike a pose',`<video muted playsinline autoplay></video><button class="btn primary" id="shoot" disabled>${icon('camera')}Snap!</button>`)
  const video=$('video'), shoot=$('#shoot')
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false})
    if(id!==cameraId||document.hidden){s.getTracks().forEach(t=>t.stop());return}
    stream=s
    video.srcObject=s
    await video.play()
    if(id!==cameraId)return
    shoot.disabled=false
    shoot.onclick=()=>{
      if(!video.videoWidth)return
      analyze(frame(video,video.videoWidth,video.videoHeight,true))
    }
  }catch{
    if(id!==cameraId)return
    stop()
    dialog('Camera shy?',`<p>Allow camera access or pick a photo.</p><button id="fallback" class="btn primary">${icon('upload')}Upload photo</button>`)
    $('#fallback').onclick=()=>{closeModal();file.click()}
  }
}
window.addEventListener('pagehide',()=>{++loadId;closeModal();$('#selfie').removeAttribute('src')})
window.addEventListener('pageshow',e=>{if(e.persisted&&stats)home()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('video'))closeModal()})

