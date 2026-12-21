import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {page as original} from '../build.js'

const origin='http://127.0.0.1:'+(process.env.LOCAL_PORT||47642)
const html=await (await fetch(origin)).text()
assert.equal(html===original(origin,null),true,'Local page must use the original AI game template.')
const values=[10,20,30,40,50,60,70]
const browser=await chromium.launch({channel:'chrome'})
try{
 const tab=await browser.newPage({reducedMotion:'reduce'})
 const errors=[],scores=[]
 tab.on('pageerror',e=>errors.push(e.message))
 await tab.route(origin+'/api/score',async route=>{
  scores.push((await route.request().postDataBuffer()).length)
  await route.fulfill({contentType:'application/json',body:JSON.stringify({values:values,overall:40})})
 })
 await tab.goto(origin)
 assert.equal(await tab.locator('#help, #labelBtn').count(),0)
 assert.ok(await tab.isVisible('#shareSite'))
 for(const width of [390,1280]){
  await tab.setViewportSize({width,height:width===390?844:760})
  await tab.evaluate(()=>document.fonts.ready)
  assert.match(await tab.innerText('#headline'),/ARE YOU\s*GAY\?/)
  assert.equal(await tab.locator('button.polaroid').count(),4)
  await tab.click('.a')
  assert.equal(await tab.textContent('#score'),'5.3/10')
  assert.ok(await tab.isVisible('#sampleCaption'))
  await tab.click('#shareScore')
  await tab.waitForSelector('#save')
  await tab.keyboard.press('Escape')
  await tab.click('#again')
  assert.ok(await tab.isVisible('#snap'))
 }
 await tab.setInputFiles('#file','assets/sample-0.webp')
 await tab.waitForSelector('#result')
 assert.equal(await tab.innerText('#score'),'4.0/10')
 await tab.click('#statsBtn')
 assert.deepEqual(await tab.locator('.stats input').evaluateAll(list=>list.map(el=>el.valueAsNumber)),values)
 await tab.keyboard.press('Escape')
 await tab.click('#shareScore')
 assert.equal(new URL(await tab.getAttribute('#tweet','href')).searchParams.get('url'),origin+'/?r=40')
 await tab.keyboard.press('Escape')
 await tab.click('#again')
 await tab.setInputFiles('#file','assets/sample-3.webp')
 await tab.waitForSelector('#result')
 assert.equal(await tab.innerText('#score'),'4.0/10')
 assert.equal(scores.length,2)
 assert.ok(scores.every(size=>size>0))
 assert.equal(await tab.evaluate(()=>localStorage.length+sessionStorage.length),0)
 assert.deepEqual(await tab.evaluate(()=>indexedDB.databases()),[])
 await tab.goto(origin+'/r/40')
 assert.equal(await tab.innerText('#score'),'4.0/10')
 assert.ok(await tab.isHidden('#portrait'))
 await tab.goto(origin+'/r/87')
 assert.equal(await tab.textContent('#score'),'8.7/10')
 assert.deepEqual(errors,[])
 console.log('Original template, AI uploads, samples, sharing, retry and result links passed.')
}finally{await browser.close()}
