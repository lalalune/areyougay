// Clef 2 returns ten ordered levels; these are their integer-tenth equivalents.
export const labels = ['Femininity','Masculinity','Gayness','Bisexualness','Queerness','Transness','Straightness']
export const samples = [
  [24,76,63,38,49,22,63],
  [78,19,58,43,65,28,30],
  [51,27,45,32,53,35,37],
  [33,62,61,50,58,32,42]
]
// Spread scores around 5, with tapered ends that stay within 0 and 10.
export function spread(score) {
  const value=Math.max(0,Math.min(100,score))
  const anchors=value<=30?[0,30,0,15]:value<=50?[30,50,15,50]:value<=80?[50,80,50,95]:[80,100,95,100]
  const [from,to,low,high]=anchors
  return Math.round(low+(value-from)*(high-low)/(to-from))
}
export function combine(stats) {
  return spread(Math.round((stats[2]+stats[4]+110-stats[6])/3))
}
// Ratings are stored in tenths. Each cutoff starts the next stamp.
export function stampLabel(score) {
  if(score<30)return 'STRAIGHT'
  if(score<50)return 'CURIOUS'
  if(score<60)return 'BISEXUAL'
  if(score<80)return 'GAY'
  return 'GAY AF'
}

