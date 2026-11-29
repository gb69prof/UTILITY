import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {packLanes,normalize,dateLabel} from '../core.js';
const load=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f+'.json',import.meta.url),'utf8'));
const authors=load('authors'),movements=load('movements'),links=load('pwa-links');
test('84 unique authors and 43 unique cultural areas',()=>{assert.equal(authors.length,84);assert.equal(new Set(authors.map(a=>a.id)).size,84);assert.equal(movements.filter(m=>m.kind!=='percorso').length,43);assert.equal(new Set([...authors,...movements].map(m=>m.id)).size,authors.length+movements.length);});
test('biographical intervals preserve actual lifespan across centuries',()=>{for(const a of authors){assert.ok(a.timelineEnd>a.timelineStart);if(a.tipoIntervallo==='vita'){assert.equal(a.timelineStart,a.annoNascita);assert.equal(a.timelineEnd,a.annoMorte||2026);}}assert.deepEqual(authors.filter(a=>a.id==='dante').map(a=>[a.annoNascita,a.annoMorte]),[[1265,1321]]);});
test('Ferrante uses activity only, Benni death is current',()=>{const f=authors.find(a=>a.id==='ferrante');assert.equal(f.annoNascita,null);assert.equal(f.immagine,null);assert.equal(f.tipoIntervallo,'attivita');assert.match(dateLabel(f),/Attività/);assert.equal(authors.find(a=>a.id==='benni').annoMorte,2025);});
test('all movement and PWA references resolve',()=>{for(const a of authors){assert.ok(a.vitaBreve.length>60);assert.ok(a.operePrincipali.length);for(const m of a.correnti)assert.ok(movements.some(x=>x.id===m));}for(const entity of [...authors,...movements])for(const id of entity.pwaLinks)assert.ok(links.some(l=>l.id===id));});
test('All lesson links have verified inventory evidence and one canonical URL',()=>{
 const inventory=load('existing-pwa-map'), urls=new Set();
 assert.ok(links.length>=40);
 for(const l of links){
  const u=new URL(l.url);
  assert.equal(u.origin,'https://gbprof.it');assert.ok(u.pathname.startsWith('/'+l.repository+'/'));
  const key=decodeURI(u.pathname).replace(/\/index\.html$/,'/').replace(/\/$/,'')+u.hash;
  assert.ok(!urls.has(key),l.url);urls.add(key);
  const found=inventory.find(i=>i.id===l.id);
  assert.equal(found.status,200,l.url);assert.ok(found.titleMatches&&found.publicTitle,l.url);
  if(l.formato!=='web')assert.ok(found.manifestVerified,l.url);
  if(l.fragment)assert.equal(found.fragmentVerified,l.fragment);
  assert.ok([...authors,...movements].find(e=>e.id===l.entity)?.pwaLinks.includes(l.id),l.id);
 }
});
test('Dated paths stay separate from currents; Leopardi and the datable poem share verified lessons',()=>{
 const paths=movements.filter(m=>m.kind==='percorso');
 for(const m of paths){
  assert.ok(Number.isInteger(m.annoInizio)&&Number.isInteger(m.annoFine)&&m.annoFine>=m.annoInizio,m.id);
  assert.ok(m.notaDate&&m.pwaLinks.length,m.id);
  for(const id of m.autoriAssociati)assert.ok(authors.some(a=>a.id===id),id);
 }
 const poem=paths.find(m=>m.id==='l-infinito'),leopardi=authors.find(a=>a.id==='leopardi');
 assert.deepEqual([poem.annoInizio,poem.annoFine],[1819,1819]);
 assert.ok(poem.pwaLinks.filter(id=>id.startsWith('ii-anno-poesia-')).length>=4);
 assert.ok(poem.pwaLinks.every(id=>leopardi.pwaLinks.includes(id)));
 const ui=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(ui,/details\|\|isTopic\(m\)\|\|overview/);
 assert.match(ui,/openPanel\(requested\?\.id\|\|'leopardi'/);
 assert.match(ui,/PERCORSO O OPERA/);
});
test('lane packing never overlaps even when importance changes input order',()=>{for(const scale of [2,5,16]){const packed=packLanes([...authors].sort((a,b)=>b.livelloImportanza-a.livelloImportanza).map(a=>({left:(a.timelineStart-1180)*scale,width:(a.timelineEnd-a.timelineStart)*scale})),8);for(const a of packed.items)for(const b of packed.items)if(a!==b&&a.lane===b.lane)assert.ok(a.left+a.width+8<=b.left||b.left+b.width+8<=a.left);}});
test('search normalizes accents and apostrophes',()=>{assert.equal(normalize('D’Annunzio'),normalize("D'Annunzio"));assert.equal(normalize('Niccolò'),'niccolo');});
test('local portraits and mandatory offline assets exist',()=>{for(const a of authors)if(a.immagine)assert.ok(fs.existsSync(new URL('../'+a.immagine,import.meta.url)));for(const file of ['assets/icon-192.png','assets/icon-512.png','assets/icon-maskable.png','assets/hero.webp','manifest.json','service-worker.js'])assert.ok(fs.existsSync(new URL('../'+file,import.meta.url)));});
