import {readFile} from 'node:fs/promises'
import {createStore,normalize} from './clef.js'
import {fileURLToPath} from 'node:url'
const lookup=createStore(fileURLToPath(new URL('./.scores',import.meta.url)))
for(let i=0;i<4;i++){
  const photo=await normalize(await readFile(new URL('../assets/sample-'+i+'.webp',import.meta.url)))
  const {overall,scores,cached}=await lookup(photo,true)
  console.log(i,overall,scores,cached)
}
