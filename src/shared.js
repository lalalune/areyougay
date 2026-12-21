import {stampLabel} from './scoring.js'

export const tagline = "Powered by AI, so it can't be wrong."
export const quips = [
  "Straighter than the receipt for your khakis.",
  "You said “nice ass” and added “bro.”",
  "That was a very long hug.",
  "One tequila away from a plot twist.",
  "Even the needle is playing both sides.",
  "“Just friends” with a joint lease.",
  "Your crush’s ex is also your ex.",
  "Babe, the closet is a walk-in.",
  "You put the G in the group chat.",
  "The rainbow asked for your autograph."
]
export const joke = n => quips[Math.floor(n/10)-1]
export const number = n => (n/10).toFixed(1)
export const ink = '#15120f', pink = '#ff4496', ivory = '#fffaec'
export const colors = ['#ff484b','#ff942d','#ffdf33','#83df41','#31d9c7','#419afb','#9855ff','#ff52ac']
export const star = (x,y,r,fill='#ffdf33',angle=0) => `<path transform="translate(${x} ${y}) rotate(${angle}) scale(${r/30})" d="M0 -32 Q4 -6 25 0 Q4 4 0 32 Q-5 5 -25 0 Q-5 -5 0 -32Z" stroke="${ink}" fill="${fill}" stroke-width="4" stroke-linejoin="round"/>`
export function meter(n, home=false) {
  const pos = (step,r) => [210-r*Math.cos(Math.PI*step),207-r*Math.sin(Math.PI*step)].map(x=>x.toFixed(2)).join(' ')
  const path = (i,c) => `<path d="M210 207 L${pos(i/8,198)} A198 198 0 0 1 ${pos((i+1)/8,198)}Z" fill="${c}" stroke="${ink}" stroke-width="3.6"/>`
  const ticks = Array.from({length:25},(_,i)=>`<path d="M${pos(i/24,145)} L${pos(i/24,i%3?136:127)}" stroke-width="${i%3?3.2:5}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 252" aria-hidden="true">
  <g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">
   <path fill="${ink}" stroke-width="7" d="M14 212 A198 198 0 0 1 410 212Z"/>
   ${colors.map((c,i)=>path(i,c)).join('')}
   <path fill="none" stroke-width="6" d="M12 207 A198 198 0 0 1 408 207Z"/>
   <path fill="#fffdf3" stroke-width="4.5" d="M59 207 A151 151 0 0 1 361 207Z"/>
   ${ticks}
   <g transform="rotate(${home?27:((n-10)/90*164-82)} 210 201)"><g class="needle">
    <path fill="${ink}" stroke-width="5" d="M198 201 L210 39 L222 201 Z"/>
    <path d="M211 80L216 181" stroke="#fff" stroke-width="2.2"/>
   </g></g>
   <circle cx="210" cy="201" r="24" fill="#fffdf3" stroke-width="5.5"/>
   <circle cx="210" cy="201" r="12" fill="${ink}" stroke="none"/>
  </g>
  <g font-family="Permanent Marker" font-size="20" fill="${ink}">
    <text x="12" y="242">Straight</text><text text-anchor="end" x="408" y="242">Gay AF</text>
  </g></svg>`
}

// Both the browser's selfie JPEG and the static OG images render this SVG.
function cardStamp(n,x,y,scale=1) {
  const label=stampLabel(n)
  // Half-widths include room for the stars beside the Anton lettering.
  const [half,paint]={
    STRAIGHT:[192,'#008348'],CURIOUS:[180,'#d51e27'],BISEXUAL:[192,'#195be5'],
    GAY:[123,'#ec147d'],'GAY AF':[162,'url(#rainbowInk)']
  }[label]
  const stars=[44-half,half-44].map(cx=>`<path d="M${cx} -18l5 12 14 1-11 9 4 14-12-8-12 8 4-14-11-9 14-1Z"/>`).join('')
  return `<defs>
    <linearGradient id="rainbowInk" gradientUnits="userSpaceOnUse" x1="-150" y1="-40" x2="150" y2="40">
      <stop stop-color="#e31432"/><stop offset=".25" stop-color="#fa6000"/><stop offset=".38" stop-color="#e7a300"/>
      <stop offset=".51" stop-color="#00a151"/><stop offset=".65" stop-color="#1165ef"/>
      <stop offset=".81" stop-color="#8629e7"/><stop offset="1" stop-color="#e31487"/>
    </linearGradient>
    <filter id="stampWear">
      <feTurbulence type="fractalNoise" baseFrequency=".38" numOctaves="3"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 9 -2.48"/>
      <feComposite in="SourceGraphic" operator="in"/>
    </filter>
  </defs>
  <g transform="translate(${x} ${y}) rotate(5) scale(${scale})" fill="${paint}" filter="url(#stampWear)">
    <g fill="none" stroke="${paint}">
      <rect x="-${half}" y="-46" width="${2*half}" height="92" rx="9" stroke-width="6"/>
      <rect x="-${half-8}" y="-38" width="${2*half-16}" height="76" rx="3" stroke-width="2"/>
    </g>
    ${stars}
    <text y="26" text-anchor="middle" font-family="Anton" font-size="60" letter-spacing="3">${label}</text>
  </g>`
}

export function card(n, fonts='', photo='') {
  const big = n ? number(n) : 'GAY?'
  const artwork = photo ? `
    <defs><clipPath id="selfieCrop"><rect width="420" height="420"/></clipPath></defs>
    <g transform="translate(64 26) rotate(-4 228 239)">
      <rect width="456" height="478" fill="#fffdf3" stroke="${ink}" stroke-width="4"/>
      <g transform="translate(18 18)" clip-path="url(#selfieCrop)"><image href="${photo}" width="420" height="420" preserveAspectRatio="xMidYMid slice"/></g>
      <text x="228" y="462" text-anchor="middle" font-family="Permanent Marker" font-size="25" fill="${ink}">My gay reading</text>
    </g>
    <g text-anchor="middle" font-family="Anton">
      <text x="850" y="47" font-size="37" fill="${ink}">GAY METER  /  10</text>
      <text x="850" y="180" font-size="132" fill="${ink}" stroke="${ink}" stroke-linejoin="round" stroke-width="10">${big}</text>
      <text x="850" y="174" font-size="132" fill="${pink}" stroke="${ink}" stroke-linejoin="round" stroke-width="4">${big}</text>
    </g>
    ${cardStamp(n,850,243,.8)}
    <g transform="translate(669 293) scale(.86)">${meter(n).replace('<svg ','<svg width="420" height="252" ')}</g>
    ${star(552,83,34)}${star(1110,94,40)}${star(1141,143,22,pink)}` : `
    <g transform="${n?'translate(310 175) scale(.93)':'translate(310 282)'} rotate(-6) skewX(-6)" text-anchor="middle" font-family="Anton" fill="${ink}">
      <text y="-64" font-size="${n?66:125}">${n?'GAY METER  /  10':'ARE YOU'}</text>
      <text y="167" font-size="236" stroke="${ink}" stroke-linejoin="round" stroke-width="12">${big}</text>
      <text y="160" font-size="236" fill="${pink}" stroke="${ink}" stroke-linejoin="round" stroke-width="5">${big}</text>
    </g>
    ${n?cardStamp(n,310,428):''}
    <g transform="translate(602 106) scale(1.28)">${meter(n,!n).replace('<svg ','<svg width="420" height="252" ')}</g>
    ${star(560,93,42)}${star(1086,129,46)}${star(1134,168,24,pink)}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <style>${fonts}</style>
    <defs><pattern id="dot" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.3" fill="#eadfc8"/></pattern></defs>
    <rect width="1200" height="630" fill="${ivory}"/><rect width="1200" height="630" fill="url(#dot)"/>
    ${artwork}
    <rect y="520" width="1200" height="110" fill="${ink}"/>
    <text x="45" y="590" font-family="DM Sans" font-weight="700" font-size="36" fill="#fff">${n?joke(n):tagline}</text>
    <text x="1150" y="590" text-anchor="end" font-family="Anton" font-size="42" fill="${pink}">areyougay.fun</text>
    </svg>`
}
