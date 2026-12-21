// Keep the result URL out of the caption. X should see just one link to preview.
const localShare=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const shareOrigin=localShare?location.origin:'https://areyougay.fun'
function share(n) {
  const photo=n?$('#selfie').getAttribute('src'):null
  const publishPhoto=Boolean(photo&&location.protocol!=='file:')
  const text=n?`${number(n)}/10. ${joke(n)}\n\nAre you gay?`:`Are you gay? ${tagline}`
  dialog(n?'Share the roast':'Share the game',`<img id="preview" alt="Share card">
    <input id="shareLink" aria-label="Share link" readonly>
    <div class="sharebar"><button class="btn" id="copy">${icon('link')}Copy link</button><a id="tweet" class="btn primary" target="_blank" rel="noopener noreferrer">${icon('x')}Post on X</a></div>
    <a class="btn" id="save" hidden download="areyougay-${n||'fun'}.png">Save image</a>
    <button id="nativeShare" class="under" hidden>More ways to share</button>
    <button id="retryShare" class="under" hidden>Retry publishing</button>
    <p class="fine" id="shareStatus" role="status"></p>
    <p class="fine">${localShare?'Local preview. Links work on this device.':location.protocol==='file:'?'Preview links use areyougay.fun.':''}</p>`)
  const id=loadId,link=$('#shareLink'),copy=$('#copy'),native=$('#nativeShare'),tweet=$('#tweet'),status=$('#shareStatus'),retry=$('#retryShare')
  let url=shareOrigin+(n?'/?r='+n:'/'),jpeg=null
  function setUrl(value){
    url=value
    link.value=url
    tweet.href='https://x.com/intent/post?text='+encodeURIComponent(text)+'&url='+encodeURIComponent(url)
    tweet.removeAttribute('aria-disabled')
    copy.disabled=false
    native.disabled=false
  }
  link.onclick=()=>link.select()
  tweet.onclick=e=>{if(!tweet.getAttribute('href'))e.preventDefault()}
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(url);copy.textContent='Copied!'}
    catch{link.focus();link.select();copy.textContent='Select & copy'}
  }
  if(typeof navigator.share==='function'){
    native.hidden=false
    native.onclick=async()=>{
      try{await navigator.share({title:'Are you gay?',text,url})}
      catch(e){if(e.name!=='AbortError'){link.focus();link.select()}}
    }
  }
  if(publishPhoto){
    copy.disabled=native.disabled=true
    tweet.setAttribute('aria-disabled','true')
    status.textContent='Publishing your selfie and meter card…'
  }else{
    setUrl(url)
    copy.focus({preventScroll:true})
  }
  async function publish(){
    if(!jpeg||id!==loadId)return
    retry.hidden=true
    copy.disabled=native.disabled=true
    tweet.setAttribute('aria-disabled','true')
    status.textContent='Publishing your selfie and meter card…'
    try{
      const response=await fetch('/api/share?score='+n,{method:'POST',headers:{'Content-Type':'image/jpeg'},body:jpeg})
      const data=await response.json()
      if(!response.ok||typeof data.id!=='string')throw Error(data.error||'Couldn’t publish the card.')
      if(id!==loadId)return
      setUrl(shareOrigin+'/?r='+data.id)
      status.textContent='Your selfie and meter are included in the X preview.'
      copy.focus({preventScroll:true})
    }catch(error){
      if(id!==loadId)return
      status.textContent=error.message||'Couldn’t publish the card. Try again.'
      retry.textContent='Retry publishing'
      retry.hidden=false
      retry.focus({preventScroll:true})
    }
  }
  const preview=$('#preview'),save=$('#save')
  async function renderCard(){
    retry.hidden=true
    status.textContent='Preparing your card…'
    try{
      // Keep the responsive dialog out of the SVG's rasterization. The preview,
      // saved PNG and published JPEG should all come from the same bitmap.
      const canvas=document.createElement('canvas')
      canvas.width=1200;canvas.height=630
      const artwork=new Image(canvas.width,canvas.height)
      artwork.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(card(n,$('style').textContent.split(':root')[0],photo))
      await artwork.decode()
      if(id!==loadId)return
      const ctx=canvas.getContext('2d')
      ctx.drawImage(artwork,0,0,canvas.width,canvas.height)
      // An undrawn transparent margin turns black when encoded as JPEG.
      if(ctx.getImageData(canvas.width-1,canvas.height-1,1,1).data[3]!==255)throw Error('Incomplete card')
      preview.src=save.href=canvas.toDataURL('image/png')
      save.hidden=false
      if(publishPhoto){
        jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92))
        if(!jpeg)throw Error('JPEG encoding failed')
        await publish()
      }else status.textContent=photo?'The X link shares the score. Save the image to include your selfie and meter.':''
    }catch{
      if(id!==loadId)return
      status.textContent='Couldn’t prepare the card. Try again.'
      retry.textContent='Retry preview'
      retry.hidden=false
    }
  }
  retry.onclick=()=>jpeg?publish():renderCard()
  renderCard()
}
$('#shareScore').onclick=()=>share(score)
$('#shareSite').onclick=()=>share(null)
// Bots read the initial HTML. People following an X link get a clean start.
if(location.pathname==='/'&&new URLSearchParams(location.search).has('r')){
  history.replaceState(null,'','/')
  document.title='Are you gay? | areyougay.fun'
}
const shared=(location.protocol==='file:'?location.hash.slice(1):location.pathname).match(/^\/(?:r|p)\/([1-9]\d|100)$/)
if(shared)reveal(null,null,false,+shared[1])
