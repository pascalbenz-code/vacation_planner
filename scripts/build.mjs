import { cp,copyFile,readFile,writeFile,readdir } from 'node:fs/promises'
import {createHash} from 'node:crypto'
await cp('docs/reference','dist/design',{recursive:true})
await copyFile('src/tokens.css','dist/design/tokens.css')
await copyFile('docs/UI_UX_DESIGN_GUIDELINES.md','dist/design/UI_UX_DESIGN_GUIDELINES.md')
const assets=['/','/index.html','/mark.svg','/wordmark.svg','/alpen.webp','/icon-192.png','/icon-512.png','/manifest.webmanifest',...(await readdir('dist/assets')).map(n=>'/assets/'+n)]
const hash=createHash('sha256')
for(const a of assets.slice(1))hash.update(await readFile('dist'+a))
const sw=await readFile('scripts/sw.js','utf8')
hash.update(sw)
await writeFile('dist/sw.js','const files='+JSON.stringify(assets)+', version="travel-'+hash.digest('hex').slice(0,12)+'";\n'+sw)
