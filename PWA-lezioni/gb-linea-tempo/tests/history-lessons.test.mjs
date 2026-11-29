import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const lessons=JSON.parse(read('data/history-lessons.json'));
const cards=new Set([...JSON.parse(read('data/epochs.json')),...JSON.parse(read('data/civilizations.json')).items,...JSON.parse(read('data/moments.json'))].map(item=>item.id));
const roots={I:'/I-anno/Storia/',II:'/II-anno/Storia/',III:'/III-anno/storia/',IV:'/IV-anno/Storia/',V:'/V-anno/Storia/'};
test('Direct school links are unique, chronological, public paths with existing card IDs',()=>{
 const canonical=new Set();
 assert.ok(lessons.length);
 for(const [i,l] of lessons.entries()){
  const u=new URL(l.url);
  assert.equal(u.origin,'https://gbprof.it');
  assert.ok(roots[l.year]&&u.pathname.startsWith(roots[l.year]));
  assert.notEqual(u.pathname,roots[l.year]);
  assert.equal(u.search,'');assert.equal(u.hash,'');
  const key=u.pathname.replace(/\/index\.html$/,'/').replace(/\/$/,'');
  assert.ok(!canonical.has(key),l.url);canonical.add(key);
  assert.ok(l.title.trim());assert.ok(Number.isInteger(l.order)&&l.order!==0);
  assert.ok(!i||lessons[i-1].order<=l.order,l.title);
  assert.ok(l.cards.length&&new Set(l.cards).size===l.cards.length&&l.cards.every(id=>cards.has(id)),l.title);
 }
});
test('Each detail renders only its relevant links and still offers the five indexes',()=>{
 const js=read('app.mjs');
 const escape=js.split('\n').find(l=>l.includes(' esc=')||l.startsWith('function esc('));
 assert.ok(escape);
 const schoolLinks=vm.runInNewContext(escape+'\n'+js.slice(js.indexOf('const HISTORY_LINKS='),js.indexOf('function selectItem'))+';schoolLinks',{lessons});
 const rome=schoolLinks({id:'impero-romano'});
 assert.match(rome,/cesare-e-augusto/);assert.doesNotMatch(rome,/Rivoluzione-francese/);
 const noMatch=schoolLinks({id:'habilis'});
 assert.equal((noMatch.match(/<a /g)||[]).length,5);
 assert.match(js,/\$\{schoolLinks\(item\)\}/);
 assert.match(read('sw.js'),/"\.\/data\/history-lessons\.json"/);
});
test('Five distinct moments show in the close-up, honor area and open their own IV-year links',async()=>{
 const {coordinate}=await import('../chronology.mjs');
 const js=read('app.mjs'), raw=JSON.parse(read('data/moments.json'));
 const moments=raw.map(item=>({...item,a:coordinate(item.start),b:coordinate(item.end)}));
 const originals=['rivoluzione-francese','eta-napoleonica','restaurazione','moti-1820-1831','rivoluzioni-1848'];
 const originalMoments=originals.map(id=>raw.find(item=>item.id===id));
 assert.deepEqual(originalMoments.map(x=>[x.start.year,x.end.year]),[[1789,1799],[1799,1815],[1814,1830],[1820,1831],[1848,1849]]);
 assert.equal(new Set(raw.map(x=>x.id)).size,raw.length);
 for(const [i,topic] of [/rivoluzione francese/i,/napoleonic/i,/restaurazione/i,/moti.*1820/i,/rivoluzioni.*1848/i].entries()){
  const matching=lessons.filter(x=>x.cards.includes(originals[i]));
  assert.equal(matching.length,1);
  assert.equal(matching[0].year,'IV');
  assert.match(matching[0].title,topic);
 }
 const state={center:coordinate({year:1818,era:'CE'}),span:100,mode:'subjects',region:'Europa e Mediterraneo'};
 const $=()=>({value:''}),scroller={};
 const vmContext={state,moments,epochs:[],subjects:[],coordinate,$,scroller,stop(){},closeDetail(){},setMode(mode){state.mode=mode},announce(){}};
 const api=vm.runInNewContext(js.split('\n').find(l=>l.startsWith('const MOMENT_TYPE'))+'\n'+js.slice(js.indexOf('function focusRevolutions'),js.indexOf('function rebuild'))+';({activeItems,focusRevolutions})',vmContext);
 const checkOriginals=()=>assert.deepEqual(originals.filter(id=>api.activeItems().some(item=>item.id===id)),originals);
 checkOriginals();state.span=4000;assert.equal(api.activeItems().length,0);
 state.span=100;state.region='Asia orientale';assert.equal(api.activeItems().length,0);
 state.mode='epochs';api.focusRevolutions();checkOriginals();
 assert.match(js,/location.hash==='#1789-1849'/);
 assert.match(read('index.html'),/id="revolutions"/);
});

test('Every named moment is available at its dates and opens its linked school lesson',async()=>{
 const {coordinate}=await import('../chronology.mjs');
 const js=read('app.mjs');
 const moments=JSON.parse(read('data/moments.json')).map(item=>({...item,a:coordinate(item.start),b:coordinate(item.end)}));
 const state={span:30,mode:'subjects',region:'all'};
 const escape=js.split('\n').find(l=>l.includes(' esc=')||l.startsWith('function esc('));
 const api=vm.runInNewContext(js.split('\n').find(l=>l.startsWith('const MOMENT_TYPE'))+'\n'+escape+'\n'+js.slice(js.indexOf('function activeItems'),js.indexOf('function rebuild'))+js.slice(js.indexOf('const HISTORY_LINKS='),js.indexOf('function selectItem'))+';({activeItems,schoolLinks})',{state,moments,epochs:[],subjects:[],lessons});
 for(const item of moments){
  assert.ok(item.name.trim()&&Number.isFinite(item.a)&&Number.isFinite(item.b)&&item.a<=item.b,item.id);
  state.center=(item.a+item.b)/2;
  assert.ok(api.activeItems().some(i=>i.id===item.id),item.id);
  const matching=lessons.filter(l=>l.cards.includes(item.id));
  assert.ok(matching.length,item.id);
  for(const l of matching) assert.ok(api.schoolLinks(item).includes('href="'+l.url+'"'),item.id);
 }
});
