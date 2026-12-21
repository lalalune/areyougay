import {metadata,socialRoute,oEmbed,cardRoute} from './src/metadata.js'
import {model,input as ratingInput,summarize,PhotoError} from './src/ai.js'
import {shareKey,shareScore,validShareCard} from './src/share-upload.js'

const origin='https://areyougay.fun'
const notFound=()=>new Response('Not found',{status:404})
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'public, no-transform, max-age=300'}
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
function base64(bytes){
  let binary=''
  for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return btoa(binary)
}
async function score(req,env){
  if(req.headers.get('Origin')&&req.headers.get('Origin')!==origin)return json({error:'Use the game origin.'},403)
  if(req.headers.get('Content-Type')?.split(';')[0]!=='image/jpeg')return json({error:'Send the normalized JPEG preview.'},415)
  if(!env.AI)return json({error:'AI scoring is not configured.'},503)
  const bytes=new Uint8Array(await req.arrayBuffer())
  if(!bytes.length||bytes.length>4*1024*1024)return json({error:'The normalized photo is too large.'},413)
  try{
    const out=await env.AI.run(model,ratingInput(base64(bytes)))
    const rating=summarize(out.answers??out.result?.answers)
    return json({values:rating.values,overall:rating.overall,model:rating.model,version:rating.version})
  }catch(error){
    if(error instanceof PhotoError)return json({error:error.message},error.status)
    return json({error:'Clef 2 couldn’t finish the rating. Try again.'},502)
  }
}
async function publish(req,env,url){
  if(req.headers.get('Origin')&&req.headers.get('Origin')!==origin)return json({error:'Use the game origin.'},403)
  const score=shareScore(url.searchParams.get('score'))
  if(!score)return json({error:'Invalid score.'},400)
  if(req.headers.get('Content-Type')?.split(';')[0]!=='image/jpeg')return json({error:'Send the rendered JPEG card.'},415)
  if(!env.MEDIA)return json({error:'Sharing is not configured.'},503)
  const bytes=new Uint8Array(await req.arrayBuffer())
  if(!validShareCard(bytes))return json({error:'Send a 1200 × 630 JPEG card under 2 MB.'},422)
  const id=score+'-'+crypto.randomUUID()
  await env.MEDIA.put(shareKey(id),bytes,{httpMetadata:{contentType:'image/jpeg',cacheControl:'public, max-age=3600'}})
  return json({id})
}
async function sharedImage(req,env,id){
  if(!env.MEDIA)return notFound()
  const object=await (req.method==='HEAD'?env.MEDIA.head(shareKey(id)):env.MEDIA.get(shareKey(id)))
  if(!object)return notFound()
  return new Response(req.method==='HEAD'?null:object.body,{headers:{
    'Content-Type':'image/jpeg','Cache-Control':'public, no-transform, max-age=3600','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',ETag:object.httpEtag||object.etag||''
  }})
}
export default {
  async fetch(req,env){
    const url=new URL(req.url)
    if(req.method==='POST'&&url.pathname==='/api/score')return score(req,env)
    if(req.method==='POST'&&url.pathname==='/api/share')return publish(req,env,url)
    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405})
    if(url.protocol==='http:'&&url.hostname==='areyougay.fun')return Response.redirect(origin+url.pathname+url.search,308)
    const card=cardRoute(url.pathname)
    if(card?.id)return sharedImage(req,env,card.id)
    if(url.pathname==='/api/oembed'||url.pathname==='/oembed'){
      try{
        const route=socialRoute(new URL(url.searchParams.get('url')))
        if(route?.id&&(!env.MEDIA||!await env.MEDIA.head(shareKey(route.id))))return json({error:'Not found.'},404)
      }catch{/* oEmbed returns the consistent invalid-URL response below. */}
      const {status,body}=oEmbed(origin,url.searchParams)
      return new Response(req.method==='HEAD'?null:JSON.stringify(body),{status,headers:{
        ...headers,'Content-Type':'application/json','Cache-Control':'no-store'
      }})
    }
    if(card)return env.ASSETS.fetch(req)
    const route=socialRoute(url)
    if(!route)return notFound()
    if(route.id&&(!env.MEDIA||!await env.MEDIA.head(shareKey(route.id))))return notFound()
    const shell=await env.ASSETS.fetch(new URL('/index.html',url).href)
    if(!shell.ok)return new Response('Unavailable',{status:503})
    const html=await shell.text()
    const out=route.n?html.replace(metadata(origin,null).html,metadata(origin,route.n,route.landing,route.id).html):html
    return new Response(req.method==='HEAD'?null:out,{headers:{
      ...headers,...(route.n?{'Cache-Control':'no-store, no-transform'}:{}),'Content-Type':'text/html; charset=utf-8',
      'Permissions-Policy':'camera=(self), microphone=(), geolocation=()',
      'Content-Security-Policy':"default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; connect-src 'self'; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    }})
  }
}
