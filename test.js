import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import sharp from 'sharp'
import worker from './worker.js'
import {labels,samples,combine,stampLabel} from './src/scoring.js'
import {model,input as ratingInput} from './src/ai.js'
import {card,joke,quips,tagline,number} from './src/shared.js'
import {metadata} from './src/metadata.js'
const host='https://areyougay.fun'
const asset=readFileSync('dist/index.html')
const mockValues=[10,20,30,40,50,60,70]
let scoringCalls=0,failNext=false
const media=new Map()
const env={
 ASSETS:{fetch:async req=>new Response(typeof req==='string'?asset:readFileSync('dist'+new URL(req.url).pathname))},
 AI:{run:async (name,input)=>{
  scoringCalls++
  assert.equal(name,model)
  assert.equal(input.model,'clef-2')
  assert.deepEqual(Object.keys(input.questions),labels)
  assert.match(input.images[0],/^data:image\/jpeg;base64,/)
  if(failNext){failNext=false;return {answers:{}}}
  return {answers:Object.fromEntries(labels.map((key,i)=>[key,{type:'score',score:i,probabilities:{[i]:1}}]))}
 }},
 MEDIA:{
  put:async(key,bytes)=>media.set(key,Buffer.from(bytes)),
  head:async key=>media.has(key)?{httpEtag:'test-'+key,size:media.get(key).length}:null,
  get:async key=>media.has(key)?{body:media.get(key),httpEtag:'test-'+key,size:media.get(key).length}:null
 }
}
const edge=input=>worker.fetch(typeof input==='string'?new Request(host+input):input,env)
assert.deepEqual(samples.map(combine),[53,68,57,62])
assert.equal(combine(mockValues),40)
assert.equal(combine([10,10,10,10,10,10,100]),10)
assert.equal(combine([100,100,100,100,100,100,10]),100)
for(const [low,high,label] of [[10,29,'STRAIGHT'],[30,49,'CURIOUS'],[50,59,'BISEXUAL'],[60,79,'GAY'],[80,100,'GAY AF']]){
 for(let n=low;n<=high;n++)assert.equal(stampLabel(n),label)
 for(const photo of ['','data:image/jpeg;base64,abc']){
  const svg=card(low,'',photo)
  assert.ok(svg.includes('>'+label+'</text>'))
  assert.equal(svg.includes('fill="url(#rainbowInk)"'),label==='GAY AF')
 }
}
assert.ok(!card(null).includes('stampWear'))
assert.equal(ratingInput('abc').images[0],'data:image/jpeg;base64,abc')
for(const path of ['/r/9','/r/101','/r/33.5','/og/01.png','/api/oembed?url=https://example.com/','/api/oembed?url=no'])assert.equal((await edge(path)).status,404)
for(const n of [null,...Array.from({length:91},(_,i)=>10+i)]){
 const path=n?'/r/'+n:'/'
 const html=await (await edge(path)).text()
 const md=metadata(host,n)
 assert.ok(html.includes(md.html))
 assert.equal(md.desc,n?quips[Math.floor(n/10)-1]:tagline)
 const data=await (await edge('/api/oembed?url='+encodeURIComponent(host+path))).json()
 assert.equal(data.url,md.image)
 const image=await sharp(Buffer.from(await (await edge(new URL(md.image).pathname)).arrayBuffer())).metadata()
 assert.equal(image.width,1200)
 assert.equal(image.height,630)
}
console.log('Verified 92 pages, social cards, oEmbed and AI score mapping.')
async function assertFullCard(bytes){
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 assert.deepEqual([info.width,info.height],[1200,630])
 // A phone-sized drawing on a transparent canvas still encodes as a
 // 1200 × 630 JPEG, with everything outside the drawing filled black.
 for(const [x,y,color] of [[1180,500,[255,250,236]],[1180,614,[21,18,15]]]){
  const offset=4*(y*info.width+x)
  const pixel=data.subarray(offset,offset+4)
  assert.ok(pixel[3]===255&&color.every((c,i)=>Math.abs(c-pixel[i])<=12),
   `Card missing at ${x},${y}: got ${[...pixel]}`)
 }
}
const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
 const live=process.env.LIVE==='1'
 const ctx=await browser.newContext({reducedMotion:'reduce',permissions:['camera']})
 if(!live)await ctx.route(host+'/**',async route=>{
  const req=route.request()
  const body=req.method()==='POST'?req.postDataBuffer():undefined
  const res=await edge(new Request(req.url(),{method:req.method(),headers:req.headers(),body}))
  await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())})
 })
 const p=await ctx.newPage()
 p.setDefaultTimeout(8000)
 const errors=[],requests=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('request',r=>{if(!r.url().startsWith('data:'))requests.push(r.url())})
 async function assertAI(){
  if(live)return
  assert.equal(await p.textContent('#score'),'4.0/10')
  assert.equal(await p.textContent('#stamp'),'CURIOUS')
  assert.equal(await p.textContent('#punch'),joke(40))
  assert.deepEqual(await p.locator('#result button').allTextContents(),['Share result','Try again'])
 }
 await p.goto(host+'/')
 assert.equal(await p.locator('meta[property="og:description"]').getAttribute('content'),tagline)
 for(const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1280,720],[1440,900]]){
  await p.setViewportSize({width,height})
  await p.mouse.move(0,0)
  await p.evaluate(()=>document.fonts.ready)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#snap').getBoundingClientRect().bottom<=innerHeight))
  for(let i=0;i<4;i++){
   await p.click('[data-index="'+i+'"]')
   const score=combine(samples[i])
   assert.equal(await p.textContent('#score'),number(score)+'/10')
   assert.equal(await p.textContent('#stamp'),stampLabel(score))
   assert.equal(await p.textContent('#punch'),joke(score))
   assert.deepEqual(await p.locator('#result button').allTextContents(),['Share result','Try again'])
   if(!i&&!live){
    if(width===390)await p.evaluate(()=>{
     // Simulate an SVG decoded at phone preview size with its full viewBox.
     const original=window.card
     window.card=(...args)=>{
      window.card=original
      return original(...args).replace('width="1200" height="630"','width="320" height="168"')
     }
    })
    await p.click('#shareScore')
    await p.waitForSelector('#save')
    const png=await p.getAttribute('#save','href')
    assert.match(png,/^data:image\/png/)
    await assertFullCard(Buffer.from(png.split(',')[1],'base64'))
    await p.waitForSelector('#tweet[href]:not([aria-disabled])')
    const shareUrl=new URL(await p.getAttribute('#tweet','href')).searchParams.get('url')
    const shareId=new URL(shareUrl).searchParams.get('r')
    assert.match(shareId,new RegExp('^'+score+'-[a-f0-9-]{36}$'))
    assert.ok((await (await edge('/?r='+shareId)).text()).includes(metadata(host,score,true,shareId).html))
    const sharedCard=await edge('/media/'+shareId+'/card.jpg')
    assert.equal(sharedCard.status,200)
    assert.equal(sharedCard.headers.get('content-type'),'image/jpeg')
    await assertFullCard(Buffer.from(await sharedCard.arrayBuffer()))
    const embed=await (await edge('/api/oembed?url='+encodeURIComponent(shareUrl))).json()
    assert.equal(embed.url,host+'/media/'+shareId+'/card.jpg')
    assert.equal(new URL(await p.getAttribute('#tweet','href')).searchParams.get('text'),`${number(score)}/10. ${joke(score)}\n\nAre you gay?`)
    await p.keyboard.press('Escape')
   }
   await p.click('#again')
  }
 }
 await p.click('#shareSite')
 await p.waitForSelector('#save')
 assert.ok(new URL(await p.getAttribute('#tweet','href')).searchParams.get('text').endsWith(tagline))
 await p.keyboard.press('Escape')
 await p.setInputFiles('#file',{name:'test.png',mimeType:'image/png',buffer:Buffer.from('no')})
 await p.waitForSelector('#notice:not(:empty)')
 if(!live){
  failNext=true
  await p.setInputFiles('#file','assets/sample-1.webp')
  await p.waitForSelector('#retryRating')
  assert.match(await p.textContent('#ratingError'),/incomplete/i)
  await p.click('#retryRating')
 }else await p.setInputFiles('#file','assets/sample-1.webp')
 await p.waitForSelector('#result')
 await assertAI()
 if(!live){
  // An incomplete draw must never produce a publishable link. Retry should
  // render again, without sending a second rating request.
  const before=media.size
  const calls=scoringCalls
  await p.evaluate(()=>{
   const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage
   proto.drawImage=function(image){
    proto.drawImage=draw
    draw.call(this,image,0,0,320,168)
   }
  })
  await p.click('#shareScore')
  await p.waitForSelector('#retryShare')
  assert.equal(media.size,before)
  assert.equal(await p.getAttribute('#tweet','href'),null)
  assert.ok(await p.isHidden('#save'))
  await p.click('#retryShare')
  await p.waitForFunction(()=>document.querySelector('#tweet')?.getAttribute('href'))
  assert.equal(media.size,before+1)
  assert.equal(scoringCalls,calls)
  assert.ok(!(await p.getAttribute('#tweet','href')).includes('Trans'))
  assert.match(new URL(new URL(await p.getAttribute('#tweet','href')).searchParams.get('url')).searchParams.get('r'),/^40-[a-f0-9-]{36}$/)
  await p.keyboard.press('Escape')
 }
 await p.click('#again')
 assert.equal(await p.getAttribute('#selfie','src'),null)
 for(const type of ['drop','paste']){
  await p.evaluate(async type=>{
   const data=new DataTransfer()
   const bytes=Uint8Array.from(atob(document.querySelector('.a img').src.split(',')[1]),c=>c.charCodeAt(0))
   data.items.add(new File([bytes],'pic.webp',{type:'image/webp'}))
   const ev=new Event(type,{cancelable:true})
   Object.defineProperty(ev,type==='drop'?'dataTransfer':'clipboardData',{value:data})
   document.dispatchEvent(ev)
  },type)
  await p.waitForSelector('#result')
  await assertAI()
  await p.click('#again')
 }
 await p.click('#snap')
 await p.waitForSelector('#shoot:enabled')
 const track=await p.evaluateHandle(()=>document.querySelector('video').srcObject.getVideoTracks()[0])
 await p.click('#shoot')
 await p.waitForSelector('#result')
 await assertAI()
 assert.equal(await track.evaluate(t=>t.readyState),'ended')
 await p.click('#again')
 await p.evaluate(()=>{
  navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{
   window.finishGrant=()=>resolve({getTracks:()=>[{stop:()=>{window.lateStopped=true}}]})
  })
 })
 await p.click('#snap')
 await p.keyboard.press('Escape')
 await p.evaluate(()=>window.finishGrant())
 await p.waitForFunction(()=>window.lateStopped)
 await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('denied')}})
 await p.click('#snap')
 await p.waitForSelector('#fallback')
 await p.keyboard.press('Escape')
 if(!live){
  assert.ok(scoringCalls>=5)
  assert.equal(requests.filter(url=>url===host+'/api/score').length,scoringCalls)
 }
 assert.ok(requests.every(url=>url.startsWith(host+'/')))
 await p.goto(host+'/r/87')
 assert.equal(await p.textContent('#score'),'8.7/10')
 assert.equal(await p.textContent('#stamp'),'GAY AF')
 assert.equal(await p.locator('meta[property="og:image"]').getAttribute('content'),host+'/media/87/card.jpg')
 assert.ok(await p.isHidden('#portrait'))
 await p.click('#again')
 assert.equal(p.url(),host+'/')
 await p.goto(host+'/?r=87')
 assert.equal(await p.locator('meta[property="og:image"]').getAttribute('content'),host+'/media/87/card.jpg')
 assert.ok(await p.isVisible('#home'))
 assert.deepEqual(errors.filter(message=>!message.includes('status of 502')),[])
 console.log('Passed '+(live?'live':'mocked-AI')+' Chrome tests for layouts, samples, sharing, AI failure/retry, upload, drop, paste and camera.')
}finally{await browser.close()}
