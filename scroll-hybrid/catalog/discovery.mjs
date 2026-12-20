import {withoutDuplicates} from './model.mjs';

const site = 'https://vanokregular.com';
const author = {'@type':'Person', '@id':site+'/#designer', name:'Vanök Regular',
  url:site+'/', jobTitle:'Graphic Designer and Art Director'};
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const json = value => JSON.stringify(value).replaceAll('<','\\u003c');

export function discover(data) {
  const cases = new Map();
  for (const work of withoutDuplicates(data.works)) {
    if (!work.caseId || work.status !== 'published' || work.trashed || !work.media?.length) continue;
    if (!cases.has(work.caseId)) cases.set(work.caseId, []);
    cases.get(work.caseId).push(work);
  }
  const projects = [];
  for (const project of data.cases) {
    const works = cases.get(project.id);
    if (!works || !/^[a-z0-9-]+$/i.test(project.id)) continue;
    const types = [...new Set(works.flatMap(w => w.types))];
    const description = project.indexDescription?.trim() || [project.title, types.join(', '), project.date].filter(Boolean).join(' — ');
    const url = site + '/work/' + project.id;
    const examples = [];
    for (const work of works) {
      const file = work.media[work.previewIndex || 0];
      if (!file || !['image','video'].includes(file.kind)) continue;
      const source = new URL(file.src, site+'/scroll-hybrid/');
      if (source.protocol !== 'https:') continue;
      const video = file.kind === 'video';
      const preview = file.preview && new URL(file.preview,site+'/scroll-hybrid/');
      examples.push({'@type':video ? 'VideoObject' : 'ImageObject', name:work.title || project.title,
        contentUrl:source.href, ...(preview?.protocol === 'https:' ? {thumbnailUrl:preview.href} : {})});
      if (examples.length === 4) break;
    }
    const image = examples[0]?.thumbnailUrl || examples.find(m=>m['@type']==='ImageObject')?.contentUrl;
    const schema = {'@type':'CreativeWork',name:project.title, url, description, creator:author,
      keywords:types, image, associatedMedia:examples};
    projects.push({id:project.id, first:works[0].id, schema, project});
  }
  const collection = {'@context':'https://schema.org','@type':'CollectionPage',name:'Vanök Regular — Selected work',
    author, hasPart:projects.map(({schema:{name,url,description,image}})=>({
      '@type':'CreativeWork',name,url,description,image,creator:{'@id':author['@id']},
    }))};
  const urls = [site+'/',site+'/main',site+'/index',...projects.map(p=>p.schema.url)];
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(url=>'  <url><loc>'+escape(url)+'</loc></url>').join('\n')+'\n</urlset>\n';
  return {projects,collection,sitemap};
}

export function renderPage(html, discovery, selected) {
  const {projects,collection} = discovery;
  const schema = selected ? {'@context':'https://schema.org',...selected.schema} : collection;
  const description = schema.description || 'Selected work by Vanök Regular, a graphic designer and art director based in Belgrade. Explore album identities, typefaces, lettering, posters and music video titles.';
  const title = selected ? schema.name+' — Vanök Regular' : collection.name;
  const image = schema.image || site+'/scroll-hybrid/design/case-covers/scroll/euphoria.1600.webp';
  const canonical = selected ? `<link rel="canonical" href="${schema.url}">
<meta property="og:url" content="${schema.url}">
<meta name="initial-work" content="${escape(selected.first)}">` : '';
  const head = `<!-- portfolio-discovery -->
${canonical}
<meta name="description" content="${escape(description)}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:type" content="${selected?'article':'website'}">
<meta property="og:image" content="${escape(image)}">
<meta property="og:description" content="${escape(description)}">
<link rel="alternate" type="application/ld+json" href="/portfolio.jsonld">
<script type="application/ld+json">${json(schema)}</script>
<!-- /portfolio-discovery -->`;
  const articles = (selected ? [selected] : projects).map(({schema:s,project}) => {
    const details = [project.client,project.services,project.team,project.date].filter(Boolean).map(value=>escape(value.trim().replace(/\s+/g,' '))).join(' · ');
    return `<article><h2><a href="/work/${project.id}">${escape(s.name)}</a></h2><p>${escape(s.description)}</p><p>${details}</p></article>`;
  }).join('\n');
  const links = projects.filter(p=>p!==selected).map(p=>`<a href="/work/${p.id}">${escape(p.schema.name)}</a>`).join(' · ');
  const fallback = `<!-- portfolio-fallback -->
<noscript><style>body>*:not(noscript){display:none!important}html,body{overflow:auto!important;height:auto!important}article{margin:2em 0}</style>
<main style="max-width:60ch;margin:2em auto;padding:1em"><h1>${escape(title)}</h1>
<p>Graphic designer and art director based in Belgrade. <a href="mailto:vanokregular@gmail.com">vanokregular@gmail.com</a></p>
<nav><a href="/main">Portfolio</a> · <a href="/index">Index</a></nav>
${articles}
${selected ? '<nav>'+links+'</nav>' : ''}</main></noscript>
<!-- /portfolio-fallback -->`;
  if (selected) html = html.replace('<base href="../scroll-hybrid/">','<base href="../../scroll-hybrid/">').replace(/<title>[^<]*<\/title>/,()=>'<title>'+escape(title)+'</title>');
  return html.replace(/<!-- portfolio-discovery -->[\s\S]*?<!-- \/portfolio-discovery -->/,()=>head)
    .replace(/<!-- portfolio-fallback -->[\s\S]*?<!-- \/portfolio-fallback -->/,()=>fallback);
}
