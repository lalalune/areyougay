import {createHash,randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdir,link,readFile,unlink,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import sharp from 'sharp'

import {model,version,questions,input as ratingInput,summarize,PhotoError} from '../src/ai.js'
export {model,version,questions,summarize,PhotoError}
export async function normalize(input,mono=false){
  try {
    const image=sharp(input,{limitInputPixels:24_000_000,failOn:'error'})
    const {format,width,height,pages}=await image.metadata()
    if(!['jpeg','png','webp'].includes(format)||pages>1||Math.min(width,height)<256||width*height>24_000_000)throw Error()
    image.rotate().flatten({background:'#fffaf0'}).resize(768,768,{fit:'inside',withoutEnlargement:true})
    if(mono)image.grayscale()
    return await image.jpeg({quality:90,mozjpeg:false}).toBuffer()
  }catch{throw new PhotoError('Use one JPG, PNG or WebP. Minimum 256 px, maximum 24 MP.')}
}
async function credential(){
  if(process.env.CLOUDFLARE_API_TOKEN)return process.env.CLOUDFLARE_API_TOKEN
  try{
    const {stdout}=await promisify(execFile)(process.env.WRANGLER_BIN||'wrangler',['auth','token','--json'],{
      env:{...process.env,HOME:process.env.WRANGLER_HOME||process.env.HOME,WRANGLER_HIDE_BANNER:'true'},timeout:12000})
    const {token}=JSON.parse(stdout)
    if(token)return token
  }catch{ /* Keep credential tool output out of logs and the browser. */ }
  throw new PhotoError('Sign in to Wrangler or configure the local API token.',503)
}
let tokenPromise
export async function askClef(jpeg){
  const account=process.env.CLOUDFLARE_ACCOUNT_ID
  if(!account||!/^[a-f0-9]{32}$/i.test(account))throw new PhotoError('Configure the local Cloudflare account.',503)
  tokenPromise??=credential().finally(()=>{tokenPromise=null})
  const token=await tokenPromise
  const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+model,{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',
    body:JSON.stringify(ratingInput(jpeg.toString('base64'))),
    signal:AbortSignal.timeout(30000)})
  if(response.status===429)throw new PhotoError('Clef is busy. Try again shortly.',429)
  if(!response.ok)throw new PhotoError('Cloudflare returned '+response.status+'. Try again.',502)
  const out=await response.json()
  if(!out.success||!['clef-2',model].includes(out.result?.model))throw new PhotoError('Missing Clef 2 result.',502)
  return out.result.answers
}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const rubric=digest(JSON.stringify([model,version,questions]))
export function createStore(directory,run=askClef){
  const inFlight=new Map()
  async function read(path){
    try{return JSON.parse(await readFile(path,'utf8'))}
    catch(e){if(e.code!=='ENOENT')throw e}
  }
  return async function lookup(jpeg,allowRun=false){
    const id=digest(Buffer.concat([Buffer.from(rubric),jpeg]))
    const path=join(directory,id+'.json')
    const saved=await read(path)
    if(saved){
      const answers=Object.fromEntries(Object.entries(saved.evidence).map(([k,v])=>[k,{type:'score',score:v.index,probabilities:v.probabilities}]))
      return {...summarize(answers),cached:true}
    }
    if(!allowRun)return null
    if(!inFlight.has(id)){
      const task=(async()=>{
        const data=summarize(await run(jpeg))
        await mkdir(directory,{mode:0o700,recursive:true})
        const tmp=join(directory,randomUUID()+'.tmp')
        await writeFile(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'})
        try{await link(tmp,path)}
        catch(e){if(e.code!=='EEXIST')throw e;return {...await read(path),cached:true}}
        finally{await unlink(tmp)}
        return {...data,cached:false}
      })().finally(()=>inFlight.delete(id))
      inFlight.set(id,task)
    }
    return inFlight.get(id)
  }
}
