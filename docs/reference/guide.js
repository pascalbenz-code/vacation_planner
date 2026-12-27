const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const icons = {
  palette: 'M12 3a9 9 0 1 0 0 18c2 0 2.5-2 1.5-3.5S13 14 15 14h2a4 4 0 0 0 4-4c0-4-4-7-9-7ZM7 12h.2M9 8h.2M14 7h.2M17 10h.2',
  type: 'M3 8V5h13v3M9.5 5v14M6 19h7m1-6v-2h8v2m-4-2v8m-2 0h4',
  layout: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 10h18M10 10v11',
  layers: 'm2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
  access: 'M14 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM3 8q9 3 18 0m-9 2v4l-5 8m5-8 5 8',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2Zm5-4q0-1-2-1H5Q3 3 3 5v8q0 2 1 2',
  plus: 'M4 12h16M12 4v16',
  eye: 'M2 12q10-16 20 0-10 16-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  bin: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  check: 'm4 12 5 5 11-11',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
  alert: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v6m0 3v.2'
}
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
}
all('i[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon))

function chapter() {
  if (location.hash === '#inhalt') return
  const links = all('nav a')
  const active = links.find(a => a.hash === location.hash) || links[0]
  links.forEach(a => a.removeAttribute('aria-current'))
  active.setAttribute('aria-current', 'location')
  all('section').forEach(section => section.hidden = '#' + section.id !== active.hash)
}
window.addEventListener('hashchange', chapter)
$('.skip').onclick = event => {
  event.preventDefault()
  $('#inhalt').focus()
}
chapter()

let timer
function notice(text) {
  clearTimeout(timer)
  $('#notice').textContent = text
  timer = setTimeout(() => $('#notice').textContent = '', 2400)
}

const styles = getComputedStyle(document.documentElement)
const token = key => styles.getPropertyValue('--' + key).trim()
const groups = {
  base: { primary: 'Primärfarbe', secondary: 'Sekundärfarbe', highlight: 'Highlight' },
  status: { success: 'Erfolg', warning: 'Warnung', error: 'Fehler', info: 'Information' },
  surface: { text: 'Text', muted: 'Zusatztext', surface: 'Fläche', raised: 'Erhöht', hover: 'Hover', line: 'Trennlinie', control: 'Feldrahmen' }
}
const rgb = key => token(key).match(/[0-9a-f]{2}/gi).map(s => parseInt(s, 16))
function swatches(format) {
  for (const [group, colors] of Object.entries(groups)) {
    const grid = $('#' + group)
    grid.replaceChildren()
    for (const [key, name] of Object.entries(colors)) {
      const value = format === 'CSS' ? `var(--${key})`
        : format === 'RGB' ? `rgb(${rgb(key).join(', ')})` : token(key).toUpperCase()
      const button = document.createElement('button')
      button.setAttribute('aria-label', name + ' kopieren, ' + value)
      button.innerHTML = `<span class="paint" style="background:var(--${key})"></span>
        <span class="caption"><span><b>${name}</b><code>${value}</code></span><i>${icon('copy')}</i></span>`
      button.onclick = async () => {
        try {
          await navigator.clipboard.writeText(value)
          notice(value + ' kopiert')
        } catch {
          const range = document.createRange()
          range.selectNodeContents(button.querySelector('code'))
          const selection = window.getSelection()
          selection.removeAllRanges()
          selection.addRange(range)
          notice('Wert markiert. Bitte manuell kopieren.')
        }
      }
      grid.append(button)
    }
  }
}
swatches('HEX')
all('.switch button').forEach(button => button.onclick = () => {
  all('.switch button').forEach(b => b.setAttribute('aria-pressed', b === button))
  swatches(button.textContent)
})

for (const n of [1, 2, 3, 4, 6, 8, 12, 16]) {
  const space = token('s' + n)
  $('#spacing').insertAdjacentHTML('beforeend', `<div><span>${space}</span><b style="width:${space}"></b><code>--s${n}</code></div>`)
}
for (const [key, name] of Object.entries({small:'Badge',field:'Eingabe',radius:'Karte',sheet:'Dialog'})) {
  $('#radii').insertAdjacentHTML('beforeend', `<div class="radius-sample"><div style="border-radius:var(--${key})"></div>${name} · ${token(key)}</div>`)
}
function luminance(key) {
  return rgb(key).reduce((sum, byte, i) => {
    const v = byte / 255
    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  }, 0)
}
for (const [fg, bg, name] of [
  ['text', 'bg', 'Text auf Primärfarbe'], ['muted', 'surface', 'Zusatztext auf Karten'],
  ['active', 'bg', 'Aktive Navigation'], ['ink', 'secondary', 'Beschriftung der Hauptaktion'],
  ['highlight', 'bg', 'Highlight auf Primärfarbe']
]) {
  const [light, dark] = [luminance(fg), luminance(bg)].sort((a,b) => b-a)
  const ratio = ((light + .05) / (dark + .05)).toFixed(2).replace('.', ',')
  $('#ratios').insertAdjacentHTML('beforeend', `<div><span>${name}</span><b>${ratio} zu 1</b></div>`)
}

const dialog = $('dialog')
const plan = $('#plan')
function valid() {
  const empty = !plan.value.trim()
  $('#hint').textContent = empty ? 'Gib einen Titel für den Plan ein.' : ''
  plan.setAttribute('aria-invalid', empty)
  if (empty) plan.focus()
  return !empty
}
plan.oninput = () => { if (plan.value.trim()) valid() }
$('#save').onclick = () => { if (valid()) notice('Beispiel erfolgreich geprüft') }
function openExample(remove) {
  if (!remove && !valid()) return
  $('#subject').textContent = remove ? 'Beispiel löschen?' : plan.value
  $('#details').textContent = remove ? 'Titel, Sichtbarkeit und Status werden zurückgesetzt.'
    : $('#visibility').value + ' · ' + ($('#done').checked ? 'Erledigt' : 'Offen')
  $('dialog .danger').hidden = !remove
  dialog.returnValue = ''
  dialog.showModal()
}
$('#preview').onclick = () => openExample(false)
$('#delete').onclick = () => openExample(true)
dialog.onclose = () => {
  if (dialog.returnValue === 'confirm') {
    plan.value = ''
    plan.removeAttribute('aria-invalid')
    $('#hint').textContent = ''
    $('#visibility').selectedIndex = 1
    $('#done').checked = false
    notice('Beispiel zurückgesetzt')
  }
}
