import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { leerFuentes } from './robot.mjs';
import { armar } from './filtro.mjs';

const ROOT=new URL('../',import.meta.url), json=async(p,f)=>{try{return JSON.parse(await readFile(new URL(p,ROOT),'utf8'))}catch(e){if(e.code==='ENOENT')return f;throw e}};
const save=async(p,v)=>{const dst=new URL(p,ROOT),tmp=new URL(p+'.tmp',ROOT);await writeFile(tmp,JSON.stringify(v));await rename(tmp,dst)};
const localDate=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const labels={'política':'Política','economía':'Economía','sociedad':'Sociedad','mundo':'Mundo','medioambiente':'Medioambiente','ciencia':'Ciencia','tecnología':'Tecnología','educación':'Sociedad','salud':'Ciencia','cultura':'Cultura','videojuegos':'Videojuegos','deportes':'Deportes'};
function safeURL(s){try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
function short(s){let w=String(s??'').trim().split(/\s+/);return w.length>18?w.slice(0,18).join(' ')+'…':w.join(' ')}
export function adaptar(n,date,medios,i,extra=false){
 const source=medios[n.fuente]||n.fuente,cat=labels[n.tema]||'Mundo';
 const versions=[{fuente:n.fuente,titulo:n.titulo,url:n.url,fecha:n.fecha},...(n.versiones||[]),...(n.antes||[])];
 const seen=new Set(),sources=[];for(const v of versions){let u=safeURL(v.url);if(!u||seen.has(u))continue;seen.add(u);sources.push([esc(medios[v.fuente]||v.fuente),esc(v.titulo),esc('Titular original del '+localDate(v.fecha)),esc(u)]);if(sources.length===5)break;}
 if(!sources.length)return null;
 const reasons=(n.razones||[]).map(x=>x.replace(/la confirma/gi,'la cubre').replace(/toca algo que afecta la vida de mucha gente/i,'Coincide con términos de interés público').replace(/cuenta algo que está funcionando/i,'Coincide con términos de mejora'));
 const horizon=['Ciencia','Tecnología','Medioambiente','Cultura'].includes(cat)&&n.seccion!=='cambia'?'Largo plazo':'Inmediato';
 const summary=n.resumen?'Extracto RSS de '+source+': '+short(n.resumen):'Titular publicado por '+source+'. Consulta la noticia original.';
 const follow=n.sigue?'La heurística detectó una publicación más reciente en un grupo previamente seleccionado. Lee los enlaces para comprobar qué cambió.':n.antes?.length?'Se encontraron posibles antecedentes por coincidencia de titulares; no se confirma que describan el mismo hecho.':'Sin antecedentes identificados por el filtro.';
 return {id:date+'-'+(extra?'extra-':'rss-')+i,threadId:n.id,cat,region:/\b(chile|chileno|chilena|santiago|codelco|valparaíso|biobío)\b/i.test(n.titulo)?'Chile':'Mundo',horizon,time:1,date:localDate(n.fecha),word:cat,title:esc(n.titulo),summary:esc(summary),happened:esc('Según '+source+': '+n.titulo),why:esc(reasons.length?reasons.join('. ')+'. Criterios automáticos de selección, no verificación factual.':'Seleccionada por reglas de actualidad y diversidad temática.'),next:esc(n.pregunta||'Consulta la fuente original y busca corroboración independiente.'),follow:esc(follow),sources,rss:true};
}
export function crearEdicion({items,fuentes,salud,ahora,previous,state}){
 const date=localDate(ahora),medios=Object.fromEntries(fuentes.map(f=>[f.id,f.nombre]));
 if(salud.filter(x=>x.estado==='ok').length<3)throw Error('Menos de tres feeds activos; se conserva la edición anterior.');
 const filtered=items.filter(x=>safeURL(x.url));
 const r=armar({items:filtered,fuentes,ahora,estado:state||{},maximo:7,reservas:8});
 const stories=r.noticias.map((n,i)=>adaptar(n,date,medios,i)).filter(Boolean);
 if(stories.length<3)throw Error('Selección insuficiente; se conserva la edición anterior.');
 const extras=r.reservas.map((n,i)=>adaptar(n,date,medios,i,true)).filter(Boolean);
 const archives=[...(previous?.archive||[]),...(previous?.edition&&previous.edition.date!==date?previous.edition.stories.map(x=>({...x,editionDate:previous.edition.date})):[])];
 const dates=[{date,count:stories.length},...(previous?.editions||[]).filter(x=>x.date!==date)].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,90);
 const keep=new Set(dates.map(x=>x.date));const archive=archives.filter((x,i,a)=>x.editionDate!==date&&keep.has(x.editionDate)&&a.findIndex(y=>y.id===x.id)===i);
 const audit={scanned:r.campo.length,selected:stories.length,observing:r.enObservacion,status:salud.map(x=>({name:x.nombre,status:x.estado,count:x.leidos})),items:r.campo.map(x=>({title:x.t,source:medios[x.f]||x.f,reason:x.m,url:safeURL(x.u)})).filter(x=>x.url)};
 return {data:{edition:{date,stories},archive,editions:dates,mode:'rss',checkedAt:new Date(ahora).toISOString(),audit,extras},state:r.estado};
}
async function run(){
 const now=Date.now(),date=localDate(now),previous=await json('data/edition.json',null);
 if(previous?.edition.date>date)throw Error('La edición guardada tiene una fecha futura; no se sobrescribe.');
 if(previous?.edition.date===date&&!process.argv.includes('--forzar')&&previous.mode==='rss'){console.log('La edición de hoy ya está publicada.');return;}
 const fuentes=await json('robot/fuentes.json',[]),state=await json('robot/estado.json',{});
 const {items,salud}=await leerFuentes(fuentes,now);
 const next=crearEdicion({items,fuentes,salud,ahora:now,previous,state});
 await save('data/edition.json',next.data);await save('robot/estado.json',next.state);
 console.log('Edición '+date+': '+next.data.edition.stories.length+' noticias; '+next.data.audit.scanned+' titulares analizados.');
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])run().catch(e=>{console.error(e.message);process.exitCode=1});
