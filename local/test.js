import assert from 'node:assert/strict'
import {createStore,normalize,questions,summarize} from './clef.js'
import {chromium} from 'playwright'
import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
const temp=await mkdtemp(join(tmpdir(),'gayness-test-'))
const image=await readFile('assets/sample-0.webp')
const jpeg=await normalize(image)
const fixture=Object.fromEntries(Object.keys(questions).map(key=>[key,{type:'score',score:6}]))
try{
  assert.deepEqual(await normalize(image),jpeg)
  assert.notDeepEqual(await normalize(image,true),jpeg)
  assert.equal((await sharp(jpeg).metadata()).exif,undefined)
  await assert.rejects(normalize(Buffer.from('invalid')))
  assert.equal(summarize(fixture).overall,60)
  assert.throws(()=>summarize({}))
  let calls=0
  const store=createStore(temp,async()=>{calls++;return fixture})
  assert.equal(await store(jpeg),null)
  const results=await Promise.all(Array.from({length:6},()=>store(jpeg,true)))
  assert.equal(calls,1)
  assert.ok(results.every(r=>r.overall===60))
  const reread=await createStore(temp,()=>assert.fail('Unexpected second inference'))(jpeg,true)
  assert.equal(reread.cached,true)
  assert.equal(reread.overall,60)
  assert.equal((await readdir(temp)).length,1)
  const failed=createStore(temp,async()=>({}))
  await assert.rejects(failed(await normalize(image,true),true))
  assert.equal((await readdir(temp)).length,1)
}finally{await rm(temp,{recursive:true,force:true})}
console.log('Normalization, cache persistence, concurrent uploads and failure handling passed.')
const host='http://127.0.0.1:'+(process.env.STUDIO_PORT||47643)
const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
  const page=await browser.newPage({permissions:['camera'],reducedMotion:'reduce'})
  page.setDefaultTimeout(7000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const requests=[]
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
  await page.goto(host)
  await page.click('#snap')
  await page.waitForSelector('#snapNow:enabled')
  const track=await page.evaluateHandle(()=>document.querySelector('video').srcObject.getVideoTracks()[0])
  await page.keyboard.press('Escape')
  assert.equal(await track.evaluate(t=>t.readyState),'ended')
  await page.click('#snap')
  await page.click('#snapNow')
  await page.waitForSelector('#go')
  await page.click('#cancel')
  assert.ok(!requests.includes(host+'/score'))
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:840})
    await page.setInputFiles('#file','assets/sample-0.webp')
    await page.waitForSelector('#one h2')
    const first=await page.textContent('#one h2')
    await page.click('#compare')
    await page.click('#same')
    await page.waitForSelector('#two h2')
    assert.equal(first,await page.textContent('#two h2'))
    const diffs=await page.locator('.pair .line b:last-child').allTextContents()
    assert.deepEqual(diffs.slice(1),Array(8).fill('0.0'))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.click('#reset')
  }
  await page.click('.a')
  await page.click('#compare')
  await page.click('#mono')
  await page.waitForSelector('#go, #two h2')
  if(await page.isVisible('#go')){
    if(process.env.LIVE!=='1')throw Error('First monochrome test requires LIVE=1 for one synthetic image.')
    await page.click('#go')
  }
  await page.waitForSelector('#two h2',{timeout:45000})
  const report=await page.locator('#rows').innerText()
  console.log('Live sample / B&W',report.replaceAll('\n',' '))
  for(const id of ['save','evidence']){
    const download=page.waitForEvent('download')
    await page.click('#'+id)
    const payload=await readFile(await (await download).path())
    if(id==='evidence'){
      const rows=JSON.parse(payload)
      assert.equal(rows.length,2)
      assert.equal(rows[0].model,'@cf/cloudflare/clef-2')
      assert.ok(!payload.includes('data:image'))
    }else assert.equal((await sharp(payload).metadata()).width,1200)
  }
  assert.ok(requests.every(url=>url.startsWith(host+'/')))
  assert.deepEqual(errors,[])
  console.log('Camera, preview consent, repeat results, comparison and exports passed.')
}finally{await browser.close()}
