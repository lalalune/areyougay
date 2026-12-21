import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {page} from '../build.js'
import {meter,star} from '../src/shared.js'
import {createStore,normalize,PhotoError} from './clef.js'

const port=Number(process.env.STUDIO_PORT||47643)
const host='127.0.0.1:'+port
const origin='http://'+host
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const lookup=createStore(fileURLToPath(new URL('./.scores',import.meta.url)))
const dial=n=>meter(n,n===null)
const preview=await Promise.all([0,1,2,3].map(async i=>{
  const image=await normalize(readFileSync(new URL('../assets/sample-'+i+'.webp',import.meta.url)))
  return (await lookup(image))?.overall??null
}))
// Reuse the poster, typefaces and samples for optional two-photo AI comparisons.
const shell=page(origin).split('<section id="result"')[0]
  .replace(/<title>[\s\S]*?<link rel="icon"/,'<title>AI gayness · Local studio</title><link rel="icon"')
  .replace(/<button id="shareSite"[\s\S]*?<\/button>/,'')
  .replace('ARE YOU <span>GAY?</span>','ARE YOU <span>GAY?</span>')
  .replace('<div id="dial"></div>','<div id="dial">'+dial(null)+'</div>')
  .replace('</style>',read('style.css')+'</style>')
const html=shell+read('studio.html').replace('%%samples%%',JSON.stringify(preview))
  .replace('%%stars%%',star(37,48,42)+star(79,93,24))
const js=read('studio.js')
const cap=12*1024*1024
createServer(async (req,res)=>{
  const send=(status,body,type='application/json')=>{
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'X-Content-Type-Options':'nosniff','Permissions-Policy':'camera=(self),microphone=(),geolocation=()',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; font-src data:; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
    res.end(typeof body==='string'?body:JSON.stringify(body))
  }
  if(req.headers.host!==host)return send(403,{})
  if(req.method==='GET'&&req.url==='/')return send(200,html,'text/html; charset=utf-8')
  if(req.method==='GET'&&req.url==='/studio.js')return send(200,js,'text/javascript; charset=utf-8')
  if(req.method!=='POST'||!['/preview','/score'].includes(req.url))return send(404,{})
  if(req.headers.origin!==origin||req.headers['x-local-studio']!=='1')return send(403,{})
  const scoring=req.url==='/score'
  const max=scoring?2*1024*1024:cap
  if(!Number(req.headers['content-length'])||+req.headers['content-length']>max)return send(413,{error:'That file is too big.'})
  try{
    const chunks=[]
    let size=0
    for await(const chunk of req){
      size+=chunk.length
      if(size>max)throw new PhotoError('That file is too big.',413)
      chunks.push(chunk)
    }
    const input=Buffer.concat(chunks)
    let jpg
    if(scoring){
      // Only a normalized preview created by this server can be evaluated.
      const token=req.headers['x-preview']
      if(!token||token!==sign(input))return send(400,{error:'Pick the photo again.'})
      jpg=input
    }else jpg=await normalize(input,req.headers['x-monochrome']==='1')
    const rating=await lookup(jpg,scoring)
    send(200,{...(!scoring?{preview:'data:image/jpeg;base64,'+jpg.toString('base64'),token:sign(jpg)}:{}),
      rating,dial:rating?dial(rating.overall):null})
  }catch(e){
    if(e instanceof PhotoError)return send(e.status,{error:e.message})
    send(502,{error:'Couldn’t finish the rating. Try again.'})
  }
}).listen(port,'127.0.0.1',()=>console.log('Local studio '+origin))
import {createHmac,randomBytes} from 'node:crypto'
const secret=randomBytes(32)
function sign(input){return createHmac('sha256',secret).update(input).digest('hex')}
