import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import postcss from 'postcss';
const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'..'),dest=resolve(root,'public/vendor');
const upstream=resolve(dir,'.upstream/bklit'),bklitCommit='76299da6981e2494836be5ce842720a7fb057891';
const run=(cmd,args,cwd=dir)=>execFileSync(cmd,args,{cwd,stdio:'inherit'});
mkdirSync(upstream,{recursive:true});mkdirSync(dest,{recursive:true});
if(!existsSync(resolve(upstream,'.git'))){run('git',['init','-q'],upstream);run('git',['remote','add','origin','https://github.com/bklit/bklit-ui.git'],upstream);}
run('git',['fetch','--depth=1','origin',bklitCommit],upstream);run('git',['checkout','--detach','FETCH_HEAD'],upstream);
if(execFileSync('git',['rev-parse','HEAD'],{cwd:upstream,encoding:'utf8'}).trim()!==bklitCommit)throw Error('Bklit source revision mismatch');
const bsrc=resolve(upstream,'packages/ui/src');
const aliases={name:'bklit-alias',setup(b){b.onResolve({filter:/^@\//},args=>b.resolve(resolve(bsrc,args.path.slice(2)),{kind:args.kind,resolveDir:bsrc}));}};
const common={bundle:true,jsx:'automatic',nodePaths:[resolve(dir,'node_modules')],define:{'process.env.NODE_ENV':'"production"'},legalComments:'inline'};
await build({...common,entryPoints:[resolve(dir,'watermelon/render.tsx')],platform:'node',format:'cjs',outfile:resolve(dir,'.watermelon-render.cjs')});
const html=execFileSync(process.execPath,[resolve(dir,'.watermelon-render.cjs')],{encoding:'utf8'}).trim();
if(!html.includes('data-watermelon-component="feature-1"'))throw Error('Watermelon render missing');
await build({...common,entryPoints:[resolve(dir,'bklit.tsx')],platform:'browser',format:'esm',target:'es2022',minify:true,plugins:[aliases],outfile:resolve(dest,'bklit.mjs')});
run(resolve(dir,'node_modules/.bin/tailwindcss'),['-i','theme.css','-o','.utilities.css','--minify']);
const css=postcss.parse(readFileSync(resolve(dir,'.utilities.css'),'utf8'));
// Isolate all utility selectors; no global preflight. Keyframes and @property retain their syntax.
css.walkRules(rule=>{
 if(rule.parent?.type==='rule'||rule.parent?.name?.endsWith('keyframes'))return;
 rule.selectors=rule.selectors.map(sel=>sel===':root'||sel===':host'?'.ta-ui-island':':where(.ta-ui-island) '+sel);
});
writeFileSync(resolve(dest,'ui.css'),css.toString());
copyFileSync(resolve(upstream,'LICENSE'),resolve(dest,'BKLIT-LICENSE.txt'));
copyFileSync(resolve(dir,'watermelon/LICENSE'),resolve(dest,'WATERMELON-LICENSE.txt'));
function updatePage(name,change){const path=resolve(root,'public',name);let s=readFileSync(path,'utf8');if(s.includes('data-built-ui="1"'))throw Error('Run UI build on a clean public source tree');s=change(s).replace('<html lang="en">','<html lang="en" data-built-ui="1">');s=s.replace('</head>','<link rel="stylesheet" href="./vendor/ui.css?v=1"></head>');writeFileSync(path,s);}
updatePage('index.html',s=>{
 const start=s.indexOf('<div class="v33-feature-grid">'),end=s.indexOf('</div></section><section class="section shell bottom-cta">',start);
 if(start<0||end<0)throw Error('Feature fallback marker not found');
 return s.slice(0,start)+html+s.slice(end+'</div>'.length);
});
updatePage('admin.html',s=>s);
console.log('Built original Watermelon feature block and Bklit chart bundle.');
