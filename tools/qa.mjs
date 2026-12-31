// QA helper:  node tools/qa.mjs <out.jpg> <url> <width> [height] [--full] [--mobile] [--js="code to run first"] [--wait=ms]
import fs from 'node:fs';
import { openBrowser } from './art/core.mjs';
const args = process.argv.slice(2), flag = (k) => args.find((a) => a.startsWith(`--${k}`));
const [out, url, w, h] = args.filter((a) => !a.startsWith('--'));
const b = await openBrowser();
try {
  await b.goto(url, { width: +w, height: +(h || 800), mobile: !!flag('mobile'), dpr: 1 });
  await new Promise((r) => setTimeout(r, +((flag('wait') || '=1600').split('=')[1])));
  const js = flag('js'); if (js) { const r = await b.eval(js.slice(5)); if (r !== undefined) console.log(JSON.stringify(r)); await new Promise((r2) => setTimeout(r2, 900)); }
  fs.writeFileSync(out, await b.capture({ fullPage: !!flag('full') }));
  console.log('saved', out);
} finally { await b.close(); }
