import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({reducedMotion:'reduce'})
page.on('pageerror',error=>console.log(error))
page.on('console',msg=>msg.type()==='error'&&console.log(msg.text()))
await page.goto(pathToFileURL('index.html').href)
for(const [width,height] of [[1440,900],[390,844],[1024,768],[320,640],[1280,720]]){
 await page.setViewportSize({width,height})
 await page.mouse.move(0,0)
 await page.evaluate(()=>document.fonts.ready)
 await page.screenshot({path:'previews/home-'+width+'.png',fullPage:true})
 await page.click('.a',{timeout:2000})
 await page.screenshot({path:'previews/score-'+width+'.png',fullPage:true})
 if(width===390) {
  await page.click('#shareScore',{timeout:2000})
  await page.waitForSelector('#save',{timeout:2000})
  await page.screenshot({path:'previews/share.png'})
  const png=await page.getAttribute('#save','href')
  writeFileSync('previews/share-card.png',Buffer.from(png.split(',')[1],'base64'))
  await page.keyboard.press('Escape')
 }
 await page.click('#again',{timeout:2000})
}
await browser.close()
