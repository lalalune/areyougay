import {mkdirSync,writeFileSync} from 'node:fs'
import {page} from './build.js'
import {renderPng,toJpeg} from './src/render-card.js'
mkdirSync('dist/og',{recursive:true})
const html=page('https://areyougay.fun')
writeFileSync('index.html',html)
writeFileSync('dist/index.html',page('https://areyougay.fun',null,false,false))
for(const n of [null,...Array.from({length:91},(_,i)=>i+10)]) {
 const png=renderPng(n)
 writeFileSync('dist/og/'+(n||'home')+'.png',png)
 if(n)mkdirSync('dist/media/'+n,{recursive:true})
 writeFileSync(n?'dist/media/'+n+'/card.jpg':'dist/social.jpg',await toJpeg(png))
}
