import {metadata} from './src/metadata.js'
export {metadata}
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {colors,ink} from './src/shared.js'

const read = (path,encoding='utf8')=>readFileSync(new URL(path,import.meta.url),encoding)
const data=(path,type)=>`data:${type};base64,${read('assets/'+path,null).toString('base64')}`
const logo=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 54" aria-hidden="true">
<defs><path id="shape" d="M28 49C22 44 3 32 3 18C3 3 20 -1 28 12C36 -1 53 3 53 18C53 32 34 44 28 49Z"/><clipPath id="clip"><use href="#shape"/></clipPath></defs>
<g clip-path="url(#clip)" transform="rotate(0)">${colors.filter((_,i)=>i!==4&&i!==7).map((c,i)=>`<path d="M-5 ${i*8-4}l67 9v9l-67 -9Z" fill="${c}"/>`).join('')}</g>
<use href="#shape" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/></svg>`
const fonts = ['Anton','DM Sans','Permanent Marker'].map(name=>`@font-face{font-family:'${name}';src:url('${data(name.toLowerCase().replace(' ','')+'.ttf','font/ttf')}') format('truetype');font-weight:${name==='DM Sans'?700:400}}`).join('\n')
const template=read('src/page.html').replace('%%logo%%',logo).replace('%%icon%%',encodeURIComponent(logo))
 .replace('%%css%%',()=>fonts+read('src/style.css'))
 .replace(/%%sample(\d)%%/g,(_,i)=>data('sample-'+i+'.webp','image/webp'))
const shared=['shared','scoring'].map(name=>read('src/'+name+'.js')
 .replace("import {stampLabel} from './scoring.js'\n",'').replace(/^export /gm,'')).join('\n')
const sharing=read('src/share.js')
function compile(client){
  const script=[shared,read(client),sharing].join('\n')
  return template.replace('%%script%%',()=>script)
}
const app=compile('src/app.js')
export const page=(origin,n,landing=false,id=null)=>app.replace('<!--meta-->',metadata(origin,n,landing,id).html)
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)writeFileSync('index.html',page('https://areyougay.fun'))
