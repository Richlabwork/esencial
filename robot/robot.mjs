// Esencial: arma la edición del día. Lo ejecuta GitHub cada mañana (ver .github/workflows/edicion.yml).
//   node robot/robot.mjs            arma la edición si hoy no existe
//   node robot/robot.mjs --forzar   la arma de nuevo
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { leerFeed, limpiar, armar } from './filtro.mjs';

const raiz = new URL('../', import.meta.url), ruta = p => new URL(p, raiz);
const json = async (p, def) => { try { return JSON.parse(await readFile(ruta(p), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return def; throw e; } };
const guarda = (p, d) => writeFile(ruta(p), JSON.stringify(d));
const ZONA = 'America/Santiago', D = 24 * 3600e3;
const AGENTE = `Esencial/1.0 (lector personal de RSS; ${process.env.GITHUB_REPOSITORY ? 'https://github.com/' + process.env.GITHUB_REPOSITORY : 'uso local'})`;

const pedir = async (url, intentos = 2) => {
  for (let k = 1; ; k++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': AGENTE, accept: 'application/rss+xml, application/atom+xml, application/xml, */*' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error('respondió ' + r.status);
      return r;
    } catch (e) { if (k >= intentos) throw e; await new Promise(s => setTimeout(s, 3000)); }
  }
};
const texto = async r => {
  const b = await r.arrayBuffer(), ini = new TextDecoder('latin1').decode(b.slice(0, 200));
  const cod = ini.match(/encoding=["']([\w-]+)/i)?.[1] ?? r.headers.get('content-type')?.match(/charset=([\w-]+)/i)?.[1] ?? 'utf-8';
  try { return new TextDecoder(cod).decode(b); } catch { return new TextDecoder().decode(b); }
};

export async function leerFuentes(fuentes, ahora) {
  const salud = [], items = [];
  await Promise.all(fuentes.map(async f => {
    const s = { id: f.id, nombre: f.nombre, ritmo: f.ritmo, estado: 'ok', leidos: 0, ultima: 0 };
    salud.push(s);
    try {
      const xs = leerFeed(await texto(await pedir(f.url)));
      if (!xs.length) throw new Error('no trae noticias');
      s.leidos = xs.length; s.ultima = Math.max(...xs.map(x => x.fecha));
      // Un RSS abandonado sigue respondiendo con noticias viejas: se detecta y no se usa.
      if (s.ultima < ahora - 5 * D) { s.estado = 'dormida'; return; }
      items.push(...xs.slice(0, 60).map(x => ({ ...x, fuente: f.id })));
    } catch (e) { s.estado = 'caida'; s.detalle = String(e.message).slice(0, 80); }
  }));
  salud.sort((a, b) => fuentes.findIndex(f => f.id === a.id) - fuentes.findIndex(f => f.id === b.id));
  return { items, salud };
}

// Una foto de paisaje por día, de una lista revisada a mano, y solo si su licencia permite reutilizarla.
async function foto(dia) {
  const lista = await json('robot/fotos.json', []);
  for (let k = 0; k < Math.min(4, lista.length); k++) {
    const nombre = lista[(dia + k) % lista.length];
    try {
      const q = new URLSearchParams({ action: 'query', titles: 'File:' + nombre, prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription', iiextmetadatalanguage: 'es', format: 'json', formatversion: '2' });
      const i = (await (await pedir('https://commons.wikimedia.org/w/api.php?' + q)).json()).query.pages[0].imageinfo[0], m = i.extmetadata;
      const licencia = limpiar(m.LicenseShortName?.value);
      if (!/^(CC0|CC BY(-SA)? \d|Public domain)/i.test(licencia) || i.mime !== 'image/jpeg') continue;
      const archivo = `datos/fotos/${nombre.normalize('NFD').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 50)}.jpg`;
      try { await access(ruta(archivo)); } catch { await writeFile(ruta(archivo), Buffer.from(await (await pedir(i.thumburl)).arrayBuffer())); }
      const d = limpiar(m.ImageDescription?.value).split(/(?<=[a-záéíóú)])\. /)[0].replace(/\.$/, '');
      return { archivo, texto: d.slice(0, 180), autor: limpiar(m.Artist?.value), licencia, urlLicencia: m.LicenseUrl?.value ?? '', pagina: i.descriptionurl };
    } catch (e) { console.warn('Foto no disponible:', nombre, e.message); }
  }
  return null;
}

export async function publicar({ items, salud, fuentes, ahora, muestra = false, imagen }) {
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(ahora);
  const estado = await json('robot/estado.json', {});
  const e = armar({ items, fuentes, ahora, estado: estado.muestra ? {} : estado });
  if (!e.noticias.length) throw new Error('Ninguna noticia pasó el filtro: no se reemplaza la edición anterior.');
  const nombres = Object.fromEntries(fuentes.map(f => [f.id, f.nombre]));
  const ed = { fecha, armada: ahora, ...(muestra ? { muestra: true } : {}), leidos: e.campo.length, enObservacion: e.enObservacion, medios: nombres, noticias: e.noticias, reservas: e.reservas, foto: imagen === undefined ? await foto(Math.floor(ahora / D)) : imagen };
  await mkdir(ruta('datos/ediciones/'), { recursive: true }); await mkdir(ruta('datos/fotos/'), { recursive: true });
  const { reservas, ...archivo } = ed;
  await guarda(`datos/ediciones/${fecha}.json`, archivo);
  await guarda('datos/hoy.json', { ...ed, salud, campo: e.campo });
  const previo = (await json('datos/indice.json', [])).filter(x => x.fecha !== fecha && !(x.muestra && !muestra));
  await guarda('datos/indice.json', [{ fecha, n: ed.noticias.length, leidos: ed.leidos, titulo: ed.noticias[0].titulo, ...(muestra ? { muestra: true } : {}) }, ...previo].slice(0, 400));
  await guarda('robot/estado.json', { ...e.estado, ...(muestra ? { muestra: true } : {}) });
  return ed;
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const ahora = Date.now(), fuentes = await json('robot/fuentes.json', []), hoy = await json('datos/hoy.json', null);
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(ahora);
  if (hoy?.fecha === fecha && !hoy.muestra && !process.argv.includes('--forzar')) { console.log('La edición de hoy ya está lista.'); process.exit(0); }
  const { items, salud } = await leerFuentes(fuentes, ahora);
  for (const s of salud) console.log(s.estado.padEnd(8), String(s.leidos).padStart(3), s.nombre, s.detalle ?? '');
  const vivas = salud.filter(s => s.estado === 'ok').length;
  if (vivas < 3) { console.error(`Solo respondieron ${vivas} medios. Se mantiene la edición anterior.`); process.exit(1); }
  const ed = await publicar({ items, salud, fuentes, ahora });
  console.log(`Edición ${ed.fecha}: ${ed.noticias.length} de ${ed.leidos} titulares.`);
  for (const n of ed.noticias) console.log(` - [${n.seccion}] ${n.titulo} (${n.fuente})`);
}
