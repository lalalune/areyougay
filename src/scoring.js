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

