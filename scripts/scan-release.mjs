#!/usr/bin/env node
/** Deterministic source/private-data, dependency-integrity and artwork provenance checks. */
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,readFileSync,readdirSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=process.argv[2]?resolve(process.argv[2]):resolve(dirname(fileURLToPath(import.meta.url)),'..');
const errors=[],sha=b=>createHash('sha256').update(b).digest('hex');
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>{if(['node_modules','dist','.git'].includes(e.name))return[];const p=join(d,e.name);if(e.isSymbolicLink()){errors.push('Symbolic link: '+relative(root,p));return[]}return e.isDirectory()?walk(p):[p]});
const files=walk(root);const textExtensions=/\.(?:mjs|js|html|css|json|md|csv|svg|txt)$|(?:^|\/)LICENSE$/;
const secrets=[/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/\bgh[pousr]_[A-Za-z0-9]{30,}\b/,/\bgithub_pat_[A-Za-z0-9_]{40,}\b/,/\bAKIA[0-9A-Z]{16}\b/,/\bsk-(?:proj-)?[A-Za-z0-9_-]{35,}\b/,/\b(?:api[_-]?key|client[_-]?secret|password)\s*[:=]\s*["'][A-Za-z0-9_\/-]{24,}["']/i];
for(const p of files){const rel=relative(root,p).replaceAll('\\','/');if(lstatSync(p).isDirectory())continue;
  if(/(^|\/)(?:\.env(?:\..*)?|\.npmrc|\.mcp\.json|\.claude|\.codex|\.orca|\.vscode|\.idea|PROJECT-BRIEF\.md)$|(?:PRIVATE|INTERNAL|KINETIC)-.*\.md$/i.test(rel))errors.push('Local/private configuration: '+rel);
  if(!textExtensions.test(rel))continue;const s=readFileSync(p,'utf8');for(let i=0;i<secrets.length;i++)if(secrets[i].test(s))errors.push('Credential pattern '+(i+1)+': '+rel);
  if(rel!=='scripts/scan-release.mjs'&&/C:[\\/]Users[\\/]|\/Users\/[^/]+\/|\/home\/[^/]+\/|refs\/heads\/backup|orca_session_id:|term_[a-z0-9]{12,}|sdk-installer-evidence\.json/i.test(s))errors.push('Local path/history marker: '+rel);
}
const provenance=JSON.parse(readFileSync(join(root,'docs/asset-provenance.json'),'utf8'));
for(const a of [...provenance.artwork,...(provenance.derivatives??[])]){if(!existsSync(join(root,a.path))||sha(readFileSync(join(root,a.path)))!==a.sha256)errors.push('Artwork hash mismatch: '+a.path)}
if(provenance.artwork.length!==9)errors.push('Expected provenance for nine original artworks');
const fonts=JSON.parse(readFileSync(join(root,'fonts/fonts.json'),'utf8'));for(const f of fonts.faces)if(sha(readFileSync(join(root,'fonts',f.file)))!==f.sha256)errors.push('Font hash mismatch: '+f.file);
if(existsSync(join(root,'PUBLIC_RELEASE.json'))){const release=JSON.parse(readFileSync(join(root,'PUBLIC_RELEASE.json'),'utf8'));for(const f of release.files)if(!existsSync(join(root,f.path))||sha(readFileSync(join(root,f.path)))!==f.sha256)errors.push('Export source drift: '+f.path);if(release.kind !== 'repository-source' && existsSync(join(root,'.git')))errors.push('Git metadata in public export');}
console.log(JSON.stringify({sourceFiles:files.length,artworks:provenance.artwork.length,fontSubsets:fonts.faces.length,errors},null,2));
process.exitCode=errors.length?1:0;
