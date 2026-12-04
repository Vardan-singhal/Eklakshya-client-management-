import fs from 'node:fs/promises';
import path from 'node:path';
import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';

Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
const input = process.argv[2];
const output = process.argv[3] || 'tmp/pdfs';
await fs.mkdir(output, { recursive: true });
const document = await getDocument({ data: new Uint8Array(await fs.readFile(input)), useSystemFonts: true })
  .promise;
let text = '';
for (let number = 1; number <= document.numPages; number++) {
  const page = await document.getPage(number);
  const content = await page.getTextContent();
  text += `\nPAGE ${number}\n` + content.items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('');
  const viewport = page.getViewport({ scale: 1.35 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  await fs.writeFile(path.join(output, `page-${number}.png`), canvas.toBuffer('image/png'));
}
await fs.writeFile(path.join(output, 'content.txt'), text);
console.log(text);
console.log(`Pages: ${document.numPages}`);
