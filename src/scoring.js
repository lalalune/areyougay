// Clef 2 returns ten ordered levels; these are their integer-tenth equivalents.
export const labels = ['Femininity','Masculinity','Gayness','Bisexualness','Queerness','Transness','Straightness']
export const samples = [
  [24,76,63,38,49,22,63],
  [78,19,58,43,65,28,30],
  [51,27,45,32,53,35,37],
  [33,62,61,50,58,32,42]
]
export function combine(stats) {
  return Math.round((stats[2]+stats[4]+110-stats[6])/3)
}
// Ratings are stored in tenths. Each cutoff starts the next stamp.
export function stampLabel(score) {
  if(score<30)return 'STRAIGHT'
  if(score<50)return 'CURIOUS'
  if(score<60)return 'BISEXUAL'
  if(score<80)return 'GAY'
  return 'GAY AF'
}

