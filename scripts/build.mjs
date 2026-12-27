import { cp, copyFile } from 'node:fs/promises'
await cp('docs/reference', 'dist', { recursive: true })
await copyFile('src/tokens.css', 'dist/tokens.css')
await copyFile('docs/UI_UX_DESIGN_GUIDELINES.md', 'dist/UI_UX_DESIGN_GUIDELINES.md')
