#!/usr/bin/env node
/** Export the committed public source allowlist; never includes Git history or local configuration. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dest=process.argv[2]&&resolve(process.argv[2]);
if(!dest||!isAbsolute(dest)||dest===root||!relative(root,dest).startsWith('..'+sep))throw new Error('Pass an absolute export directory outside the source checkout.');
if(existsSync(dest)&&readdirSync(dest).length)throw new Error('Export directory must be new or empty.');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
if(git('status','--porcelain'))throw new Error('Commit the reviewed release source before exporting.');
const sourceCommit=git('rev-parse','HEAD');
const top=new Set(['README.md','AGENTS.md','CHANGELOG.md','THIRD_PARTY_NOTICES.md','package.json','package-lock.json','LICENSE']);
const dirs=new Set(['components','docs','examples','fonts','gallery','icons','installer','mcp','scripts','tokens']);
const files=git('ls-files').split(/\r?\n/).filter(p=>top.has(p)||dirs.has(p.split('/')[0]));
mkdirSync(dest,{recursive:true});const inventory=[];
for(const p of files){
  if(p.split('/').some(n=>n.startsWith('.'))||/\.(?:log|pem|key|pfx|p12)$/i.test(p))throw new Error('Unexpected private/configuration path: '+p);
  const src=join(root,p);if(!lstatSync(src).isFile())throw new Error('Only regular source files may be exported: '+p);
  const bytes=readFileSync(src);mkdirSync(dirname(join(dest,p)),{recursive:true});writeFileSync(join(dest,p),bytes);
  inventory.push({path:p,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const components=files.filter(p=>/^components\/[^/]+\/manifest.json$/.test(p)).length;
const patterns=files.filter(p=>/^examples\/[^/]+\.json$/.test(p)).length;
writeFileSync(join(dest,'PUBLIC_RELEASE.json'),JSON.stringify({version:pkg.version,sourceCommit,repository:'https://github.com/nottherealnemo/kinetic',kind:'source-export',license:pkg.license,components,patterns,files:inventory},null,2)+'\n');
console.log(JSON.stringify({exportPath:dest,sourceCommit,components,patterns,files:inventory.length},null,2));
