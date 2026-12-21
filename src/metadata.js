import {joke,number,tagline} from './shared.js'

const uuid='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}'
const shared=new RegExp(`^([1-9]\\d|100)-(${uuid})$`)

// A shared link advertises a score to crawlers but starts a fresh game for visitors.
// Selfie links add an unguessable ID; the original score-only links remain valid.
export function socialRoute(target) {
  const ids=target.searchParams.getAll('r')
  if(target.pathname==='/'){
    if(!ids.length)return {n:null,landing:false}
    if(ids.length===1&&/^(?:[1-9]\d|100)$/.test(ids[0]))return {n:Number(ids[0]),landing:true}
    const match=ids.length===1&&ids[0].match(shared)
    if(match)return {n:Number(match[1]),landing:true,id:ids[0]}
    return null
  }
  const match=target.pathname.match(/^\/(?:p|r)\/([1-9]\d|100)$/)
  return match&&!ids.length?{n:Number(match[1]),landing:false}:null
}

export function metadata(origin,n,landing=false,id=null) {
  const url=origin+(id?'/?r='+id:n?(landing?'/?r=':'/r/')+n:'/')
  const image=origin+(id?'/media/'+id+'/card.jpg':n?'/media/'+n+'/card.jpg':'/social.jpg')
  const title=n?`${number(n)}/10 on the gay meter | areyougay.fun`:'Are you gay? | areyougay.fun'
  const desc=n?joke(n):tagline
  const alt=(id?'Selfie rated '+number(n)+' out of 10. ':title+'. ')+desc
  return {url,title,desc,image,html:`<title>${title}</title>
<meta name="description" content="${desc}">
${n?'<meta name="robots" content="noindex">':''}
<link rel="canonical" href="${url}">
<link rel="alternate" type="application/json+oembed" href="${origin}/api/oembed?url=${encodeURIComponent(url)}" title="${title}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="areyougay.fun">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">`}
}

export function oEmbed(origin,params) {
  const fail=(status,error)=>({status,body:{error}})
  if((params.get('format')||'json')!=='json')return fail(501,'JSON only.')
  let target
  try{target=new URL(params.get('url'))}catch{return fail(404,'Invalid URL.')}
  const route=socialRoute(target)
  if(target.origin!==origin||target.username||target.password||!route)return fail(404,'Not found.')
  const {title,image}=metadata(origin,route.n,route.landing,route.id)
  const info={version:'1.0',provider_name:'areyougay.fun',provider_url:origin+'/',title}
  if(Number(params.get('maxwidth')??1200)<1200||Number(params.get('maxheight')??630)<630)
    return {status:200,body:{...info,type:'link'}}
  return {status:200,body:{...info,type:'photo',url:image,width:1200,height:630,
    thumbnail_url:image,thumbnail_width:1200,thumbnail_height:630}}
}

export function cardRoute(path){
  if(path==='/social.jpg')return {n:null,jpeg:true}
  const sharedJpg=path.match(new RegExp(`^\\/media\\/((?:[1-9]\\d|100)-${uuid})\\/card\\.jpg$`))
  if(sharedJpg)return {n:Number(sharedJpg[1].split('-')[0]),id:sharedJpg[1],jpeg:true}
  const jpg=path.match(/^\/media\/([1-9]\d|100)\/card\.jpg$/)
  if(jpg)return {n:Number(jpg[1]),jpeg:true}
  const png=path.match(/^\/og\/(home|[1-9]\d|100)\.png$/)
  return png?{n:Number(png[1])||null,jpeg:false}:null
}
