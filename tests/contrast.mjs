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
for (const bg of ['primary','surface','raised','hover']) {
  for (const fg of ['text','muted','secondary','highlight','success','error','warning']) check(fg,bg)
  check('control',bg,3)
}
for (const name of ['mark', 'wordmark']) {
  const svg = readFileSync('docs/reference/' + name + '.svg', 'utf8')
  for (const token of ['secondary', 'highlight']) {
    const hex = css.match(new RegExp('--' + token + ': (#[0-9a-f]{6})', 'i'))[1]
    assert.ok(svg.toLowerCase().includes(hex.toLowerCase()), name + ' missing ' + token)
  }
}
console.log(count, 'contrast checks passed')
