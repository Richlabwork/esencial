import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { crearEdicion, adaptar, slotAt } from './actualizar.mjs';
const previous=JSON.parse(await readFile(new URL('../data/edition.json',import.meta.url),'utf8'));
const D=86400000, ahora=Date.parse(previous.edition.date+'T12:00:00Z')+2*D;
const fuentes=['a','b','c'].map(id=>({id,nombre:'Medio '+id,ritmo:'pausado',tema:'sociedad'}));
const salud=fuentes.map(f=>({nombre:f.nombre,estado:'ok',leidos:3}));
const rows=[['a','Hospital de Osorno inaugura nuevo centro de salud rural'],['b','Observatorio astronómico revela su nueva cámara científica'],['c','Universidad publica investigación sobre biodiversidad marina'],['a','Museo inaugura exposición de fotografía histórica'],['b','Congreso aprueba nueva ley de agua potable rural'],['c','Equipo desarrolla nuevo material para energía renovable']];
const items=rows.map(([fuente,titulo],i)=>({fuente,titulo,url:'https://'+fuente+'.example/'+i,fecha:ahora-D,resumen:'Este extracto de ejemplo existe únicamente para verificar la construcción del resultado sin acceder a la red.',categorias:[]}));
const result=crearEdicion({items,fuentes,salud,ahora,previous,state:{}});
assert.equal(result.data.mode,'rss');assert.ok(result.data.edition.stories.length>=3&&result.data.edition.stories.length<=7);assert.ok(result.data.audit.scanned>=items.length);assert.ok(result.data.archive.some(x=>x.editionDate===previous.edition.date));assert.ok(result.data.editions.some(x=>x.date===previous.edition.date));assert.ok(result.data.edition.stories.every(s=>s.rss&&s.sources.length>0));
assert.throws(()=>crearEdicion({items,fuentes,salud:salud.slice(0,2),ahora,previous,state:{}}),/conserva la edición anterior/);
assert.throws(()=>crearEdicion({items:[],fuentes,salud,ahora,previous,state:{}}),/Selección insuficiente/);
const item=adaptar({id:'t',titulo:'<img src=x onerror=alert(1)>',url:'https://example.org/x',fecha:ahora,fuente:'a',tema:'ciencia',seccion:'descubre',razones:[]},'2027-01-02',{a:'Medio A'},0);assert.ok(item.title.includes('&lt;img'));assert.equal(adaptar({id:'bad',titulo:'x',url:'javascript:alert(1)',fecha:ahora,fuente:'a'},'2027-01-02',{},0),null);
console.log('Integración: edición finita, historial, fuentes, escape HTML y conservación ante fallos: OK');

// Same-day editions: test independent publication keys and retention of the morning edition.
const morning=Date.parse('2027-01-05T10:00:00Z'), afternoon=Date.parse('2027-01-05T17:00:00Z');
assert.equal(slotAt(morning),'am');assert.equal(slotAt(afternoon),'pm');
assert.equal(slotAt(Date.parse('2027-07-05T11:00:00Z')),'am');assert.equal(slotAt(Date.parse('2027-07-05T18:00:00Z')),'pm');
const rowsMorning=items.map(x=>({...x,fecha:morning-D}));
const am=crearEdicion({items:rowsMorning,fuentes,salud,ahora:morning,previous:null,state:{}});
const pm=crearEdicion({items:rowsMorning,fuentes,salud,ahora:afternoon,previous:am.data,state:{}});
assert.equal(am.data.edition.key,'2027-01-05-am');assert.equal(pm.data.edition.key,'2027-01-05-pm');
assert.ok(pm.data.editions.some(e=>e.key===am.data.edition.key));
assert.ok(pm.data.archive.some(x=>x.editionKey===am.data.edition.key));
assert.ok(pm.data.edition.stories.every(x=>!am.data.edition.stories.some(y=>y.id===x.id)));
assert.ok(pm.data.edition.stories.every(x=>typeof x.section==='string'));
console.log('Integración: dos ediciones locales, IDs independientes, archivo de mañana y secciones: OK');
