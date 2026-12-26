export const projects = [
  ['euphoria','Euphoria','#943531','#64fff2'],
  ['wild-east','Wild East','#4C4C4C','#FF3D16'],
  ['kaik','Kaik','#173de7','#edff79'],
  ['beach-rock-hotel','Beach Rock Hotel','#FFA911','#BE1E2D'],
  ['karnaval-records','Carnival Records','#171717','#efeeea'],
  ['glukoza','Glukoza','#fcd6ed','#62153b'],
  ['supermetal','Super Metal','#d8dfe1','#17242b'],
  ['feduk','Feduk','#52269d','#feea96'],
  ['ooes','OOES','#accad9','#192639'],
  ['sub-urban','Sub Urban','#241a18','#ff9368'],
];

const copy = [
  "Euphoria is the fourth Saluki album I worked on, an electronic record from 2026",
  "I developed its visual language around the mood of a rave, college aesthetics, oblivion and total release, which is where the snake, the stars, the night field and the checkerboard floor come from",
  "I designed the display font letter by letter, each one an object, so a single word can carry many effects, meanings and moods at once",
  "I also made the lettering, the vinyl, including a zoetrope disc, the merch and the posters for three tours in 2025 and 2026. The album came out on Carnival Records."
];

// Each block starts a new grid. Tiles use 12 columns, with optional art direction.
function art(id, span, ratio, style = '') {
  return {id:String(id), span, ratio, style, src:'design/euphoria/'+id+'.webp', kind:'image'};
}
export function euphoria() {
  return {lead:copy[0], blocks:[
    {text:copy[1], tiles:[art(2435,5,'583/781'),art('2435-1',7,'821/1100','opacity:.2')]},
    {text:copy[2],space:'20.83vw', tiles:[art(2434,12,'1416/1102'),art('2434-2',9,'1059/857','background:white;padding:1vw 2.2vw'),art('2434-1',3,'345/385','background:white;padding:3vw')]},
    {text:copy[3],space:'20.83vw',tiles:[...Array.from({length:9},(_,i)=>art('1652-'+i,4,'472/413'))]},
    // Fixed editorial sequence, packed continuously like Index / All.
    {packed:true, tiles:[
      art(3205,5,'819/663'), art(1727,3,'583/824'),
      art(1777,5,1), art(1776,3,1), art(1779,2,1), art(1778,1,1),
      art(2438,8,4), art(2426,4,1), art(2440,4,'702/877'),
      art(2443,2,1), art(2445,2,1), art(2451,2,1), art(2463,2,1),
      ...Array.from({length:8},(_,i)=>art(3207+i,[4,4,2,2,2,2,4,4][i],'3/4')),
      art(3215,2,'3/4'), art(3216,2,'481/661'), art(3217,2,'463/661'),
      art(3224,2,'850/1139'),
      ...Array.from({length:6},(_,i)=>art(3218+i,[4,2,2,2,2,4][i],'360/482')),
    ]},
  ]};
}

export function fromCatalog(data, id) {
  const project = data.cases.find(p=>p.id===id);
  const tiles = [];
  for (const work of data.works) {
    if (work.caseId !== id || work.status !== 'published') continue;
    work.media.forEach((file,i)=>{
      if (!['image','video'].includes(file.kind)) return;
      const local = file.src.replace('https://vanokregular.com/scroll-hybrid/', '');
      tiles.push({...file,src:local,original:file.src,id:work.id+'-'+i,
        span:[7,5,4,4,4,6,6,12][tiles.length%8],label:work.title});
    });
  }
  return {lead:project?.indexDescription || project?.title || projects.find(p=>p[0]===id)[1],blocks:[{tiles}]};
}
