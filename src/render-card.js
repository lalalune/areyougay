import {fileURLToPath} from 'node:url'
import {Resvg} from '@resvg/resvg-js'
import sharp from 'sharp'
import {card} from './shared.js'

const fontFiles=['dmsans','anton','permanentmarker'].map(name=>fileURLToPath(new URL('../assets/'+name+'.ttf',import.meta.url)))
export function renderPng(n){
  return new Resvg(card(n),{font:{fontFiles,loadSystemFonts:false}}).render().asPng()
}
export const toJpeg=png=>sharp(png).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer()
