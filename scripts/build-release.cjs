'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public'),hash=crypto.createHash('sha256');
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){if(e.name.startsWith('.')||e.name==='release.json'||e.isSymbolicLink())continue;const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(e.isFile()){hash.update(path.relative(root,p));hash.update('\0');hash.update(fs.readFileSync(p));hash.update('\0');}}}
walk(out);fs.writeFileSync(path.join(out,'release.json'),JSON.stringify({version:hash.digest('hex')})+'\n');
