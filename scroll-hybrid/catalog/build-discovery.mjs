import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {discover,renderPage} from './discovery.mjs';
const root = new URL('../../',import.meta.url);
const data = JSON.parse(readFileSync(process.argv[2] || new URL('./published.json',import.meta.url)));
const discovery = discover(data);
const page = new URL('scroll-hybrid/index.html',root);
const template = readFileSync(page,'utf8');
writeFileSync(page,renderPage(template,discovery));
writeFileSync(new URL('portfolio.jsonld',root),JSON.stringify(discovery.collection,null,2)+'\n');
writeFileSync(new URL('sitemap.xml',root),discovery.sitemap);
for (const project of discovery.projects) {
  const dir = new URL('work/'+project.id+'/',root);
  mkdirSync(dir,{recursive:true});
  writeFileSync(new URL('index.html',dir),renderPage(template,discovery,project));
}
