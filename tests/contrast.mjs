import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const css = readFileSync('src/tokens.css','utf8')
const colors = Object.fromEntries([...css.matchAll(/--(\w+): #(\w{6})/g)].map(([,name,v]) => [name,
  v.match(/../g).reduce((a,c,i) => {
    const b = parseInt(c,16) / 255
    return a + [.2126,.7152,.0722][i] * (b <= .04045 ? b/12.92 : ((b+.055)/1.055)**2.4)
  },.05)
]))
let count = 0
function check(a,b,min=4.5) {
  const ratio = Math.max(colors[a],colors[b])/Math.min(colors[a],colors[b])
  assert.ok(ratio >= min, [a,b,ratio].join(' '))
  count++
}
for (const bg of ['bg','surface','raised','hover']) {
  for (const fg of ['text','muted','active','primary','success','error','warning']) check(fg,bg)
  check('control',bg,3)
  if (bg !== 'hover') check('steel',bg,3)
}
check('ink','primary')
check('ink','active')
console.log(count, 'contrast checks passed')
