// The request form of the industrial line as one page, made from fields.mjs, so the form and the film never disagree about an answer.
//   node scripts/industrial/form.mjs [out.html] [address the page sends itself to]   (form.built.html is the one the bot opens)
//      form.html + the same director and words the film uses: beside the form it shows live
// which scenes would be made, what would be said and what is missing, and gives the filled form as text for the request
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const from = (f, what) => `export {${what}} from './scripts/${f}';`;
const lib = execFileSync('npx', ['esbuild', '--bundle', '--format=iife', '--global-name=AQO', '--charset=utf8', '--log-level=error', '--loader=js'], {encoding: 'utf8', input: "export * from './scripts/industrial/fields.mjs';" + from('industrial/director.mjs', 'direct') + from('industrial/words.mjs', 'autoScript, ownScript, fitScenes, ENDING') + from('voice-fit.mjs', 'spokenSeconds')});
fs.writeFileSync(process.argv[2] || 'out/industrial-form.html', fs.readFileSync(new URL('form.html', import.meta.url), 'utf8').replace("/*SEND*/''", () => JSON.stringify(process.argv[3] || '')).replace('/*LIB*/', () => lib.replace(/<\/script/g, '<\\/script')));
