import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const lessons=JSON.parse(read('data/history-lessons.json'));
const cards=new Set([...JSON.parse(read('data/epochs.json')),...JSON.parse(read('data/civilizations.json')).items].map(item=>item.id));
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
