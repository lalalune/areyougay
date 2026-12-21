import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {page} from './build.js'
import {socialRoute,oEmbed,cardRoute} from './src/metadata.js'
import {renderPng,toJpeg} from './src/render-card.js'
import {createStore,normalize,PhotoError} from './local/clef.js'
import {shareScore,validShareCard} from './src/share-upload.js'
const args=process.argv.slice(2)
const argument=name=>{const index=args.indexOf(name);return index>=0?args[index+1]:undefined}
const port=Number(argument('--port')||process.env.PORT||47361)
const host=argument('--host')||process.env.HOST||'127.0.0.1'
const origin=new URL(process.env.PUBLIC_ORIGIN||'http://localhost:'+port).origin
const previews=new Map()
const sharedDirectory=fileURLToPath(new URL('./local/.shared',import.meta.url))
const lookup=createStore(fileURLToPath(new URL('./local/.scores',import.meta.url)))
async function storedCard(id){
 try{return await readFile(join(sharedDirectory,id+'.jpg'))}
 catch(e){if(e.code==='ENOENT')return null;throw e}
}
createServer(async (req,res)=>{
 const send=(type,body,status=200)=>{
  res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':status===200&&type.startsWith('image/')?'public, max-age=3600':'no-store'})
  res.end(req.method==='HEAD'?null:body)
 }
 const json=(body,status=200)=>send('application/json',JSON.stringify(body),status)
 const error=()=>send('text/plain','Not found',404)
 let url
 try{url=new URL(req.url,origin)}catch{return error()}
 if(req.method==='POST'&&url.pathname==='/api/share'){
  if(req.headers.origin&&req.headers.origin!==origin)return json({error:'Use the game origin.'},403)
  const score=shareScore(url.searchParams.get('score'))
  if(!score)return json({error:'Invalid score.'},400)
  if(req.headers['content-type']?.split(';')[0]!=='image/jpeg')return json({error:'Send the rendered JPEG card.'},415)
  try{
   const chunks=[]
   let size=0
   for await(const chunk of req){
    size+=chunk.length
    if(size>2*1024*1024)return json({error:'The card is too large.'},413)
    chunks.push(chunk)
   }
   const bytes=Buffer.concat(chunks)
   if(!validShareCard(bytes))return json({error:'Send a 1200 × 630 JPEG card under 2 MB.'},422)
   const id=score+'-'+crypto.randomUUID()
   await mkdir(sharedDirectory,{recursive:true,mode:0o700})
   await writeFile(join(sharedDirectory,id+'.jpg'),bytes,{flag:'wx',mode:0o600})
   return json({id})
  }catch{return json({error:'Couldn’t publish the card. Try again.'},502)}
 }
 if(req.method==='POST'&&url.pathname==='/api/score'){
  if(req.headers.origin&&req.headers.origin!==origin)return json({error:'Use the game origin.'},403)
  if(req.headers['content-type']?.split(';')[0]!=='image/jpeg')return json({error:'Send the normalized JPEG preview.'},415)
  try{
   const chunks=[]
   let size=0
   for await(const chunk of req){
    size+=chunk.length
    if(size>4*1024*1024)throw new PhotoError('The normalized photo is too large.',413)
    chunks.push(chunk)
   }
   const jpeg=await normalize(Buffer.concat(chunks))
   const rating=await lookup(jpeg,true)
   return json({values:rating.values,overall:rating.overall,model:rating.model,version:rating.version})
  }catch(e){
   return json({error:e instanceof PhotoError?e.message:'Clef 2 couldn’t finish the rating. Try again.'},e instanceof PhotoError?e.status:502)
  }
 }
 if(!['GET','HEAD'].includes(req.method))return send('text/plain','Method not allowed',405)
 if(url.pathname==='/api/oembed'||url.pathname==='/oembed'){
  try{
   const route=socialRoute(new URL(url.searchParams.get('url')))
   if(route?.id&&!await storedCard(route.id))return json({error:'Not found.'},404)
  }catch{/* oEmbed handles invalid URLs below. */}
  const result=oEmbed(origin,url.searchParams)
  return json(result.body,result.status)
 }
 const card=cardRoute(url.pathname)
 if(card?.id){
  const bytes=await storedCard(card.id)
  return bytes?send('image/jpeg',bytes):error()
 }
 if(card){
  const key=(card.n??'home')+(card.jpeg?'jpg':'png')
  if(!previews.has(key))previews.set(key,renderPng(card.n))
  const png=previews.get(key)
  return send(card.jpeg?'image/jpeg':'image/png',card.jpeg?await toJpeg(png):png)
 }
 const route=socialRoute(url)
 if(route?.id&&!await storedCard(route.id))return error()
 if(route)return send('text/html; charset=utf-8',page(origin,route.n,route.landing,route.id))
 return error()
}).listen(port,host,()=>console.log('Preview ready at '+origin))
