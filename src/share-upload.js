export const shareKey = id => 'cards/'+id+'.jpg'
export function shareScore(value) {
  const score=Number(value)
  return Number.isInteger(score)&&score>=10&&score<=100?score:null
}
export function validShareCard(bytes) {
  if(bytes.length<4||bytes.length>2*1024*1024||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return false
  let offset=2
  const markers=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207])
  while(offset+9<bytes.length){
    if(bytes[offset++]!==255)return false
    while(bytes[offset]===255)offset++
    const marker=bytes[offset++]
    if(marker===1||marker===216||(marker>=208&&marker<=215))continue
    if(marker===218||marker===217)return false
    const length=bytes[offset]*256+bytes[offset+1]
    if(length<2||offset+length>bytes.length)return false
    if(markers.has(marker)){
      const height=bytes[offset+3]*256+bytes[offset+4]
      const width=bytes[offset+5]*256+bytes[offset+6]
      return width===1200&&height===630
    }
    offset+=length
  }
  return false
}
