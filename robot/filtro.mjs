// Esencial: las reglas que deciden qué entra en la edición.
// Sin inteligencia artificial y sin dependencias: todo lo que decide se puede leer aquí.

const H = 3600e3, D = 24 * H;

/* ---------- 1. Leer RSS y Atom ---------- */

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ntilde: 'ñ', Ntilde: 'Ñ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', uuml: 'ü', iquest: '¿', iexcl: '¡', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', hellip: '…', ndash: '–', mdash: '—', deg: '°', euro: '€' };
const punto = n => { try { return String.fromCodePoint(n); } catch { return ''; } };
const entidades = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? punto(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);

// Texto plano: saca CDATA, etiquetas y entidades (dos pasadas, porque muchos feeds las codifican dos veces).
export const limpiar = s => {
  let t = String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let i = 0; i < 2; i++) t = entidades(t).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z!][^>]*>/gi, ' ');
  return t.replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
};
const campo = (x, ...n) => { for (const k of n) { const m = x.match(new RegExp(`<${k}(?:\\s[^>]*)?>([\\s\\S]*?)</${k}>`, 'i')); if (m) return m[1]; } return ''; };

export const urlLimpia = u => {
  try {
    const x = new URL(limpiar(u));
    if (!/^https?:$/.test(x.protocol)) return '';
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|at_|maca)/i.test(k)) x.searchParams.delete(k);
    x.hash = ''; return x.href;
  } catch { return ''; }
};

export const resumir = (s, max = 240) => {
  const t = limpiar(s).replace(/(La entrada .* se publicó primero en .*|The post .* appeared first on .*|Leer más.*|\[…\]|\[\.\.\.\])$/i, '').trim();
  if (t.length < 40) return '';
  if (t.length <= max) return t;
  const c = t.slice(0, max), p = c.lastIndexOf('. ');
  return p > 90 ? c.slice(0, p + 1) : c.slice(0, c.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
};

export function leerFeed(xml) {
  const trozos = xml.match(/<(item|entry)(\s[^>]*)?>[\s\S]*?<\/\1>/gi) ?? [];
  return trozos.map(x => {
    const enlace = campo(x, 'link').trim()
      || (x.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)/i) ?? x.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i) ?? x.match(/<link[^>]*href=["']([^"']+)/i))?.[1] || '';
    const f = Date.parse(limpiar(campo(x, 'pubDate', 'published', 'dc:date', 'updated')));
    const cats = [...x.matchAll(/<category[^>]*?(?:term=["']([^"']+)["'][^>]*\/?>|>([\s\S]*?)<\/category>)/gi)].map(m => limpiar(m[1] ?? m[2]));
    return { titulo: limpiar(campo(x, 'title')), url: urlLimpia(enlace), fecha: Number.isFinite(f) ? f : 0, resumen: resumir(campo(x, 'description', 'summary', 'content')), categorias: cats.slice(0, 6) };
  }).filter(i => i.titulo && i.url && i.fecha);
}

/* ---------- 2. Palabras ---------- */

export const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VACIAS = new Set('a al algo alli ante antes asi aun aunque bajo bien cada casi como con contra cual cuando cuya cuyo de del desde donde dos durante e el ella ellos en entre era eran es esa ese eso esta estan este esto estos estas fue fueron ha hace hacia hacer han hasta hay la las le les lo los mas me mi mientras muy ni no nos o otra otro otros para pero poco por porque pues que quien se sea segun ser si sido sin sobre solo son su sus tambien tan tanto te tener tiene tienen toda todo todos tras tres tu un una uno unos unas va van ya y dice tres seis hoy ano anos dia dias nuevo nueva nuevos nuevas gran primer primera lunes martes miercoles jueves viernes sabado domingo'.split(' '));
const COMUNES = new Set('chile chileno santiago gobierno presidente ministro region pais mundo personas espana'.split(' '));
// Nombres tan amplios que compartirlos no significa hablar de lo mismo.
const AMPLIOS = new Set('eeuu trump china rusia argentina brasil mexico europa israel kast boric peru colombia ucrania latinoamerica google apple openai microsoft nacional ia inteligencia artificial'.split(' '));
const SINON = [[/\b(ee\.? ?uu\.?|estados unidos|estadounidenses?|washington)/g, ' eeuu '], [/\bcuban[oa]s?\b/g, ' cuba '], [/\bhabana\b/g, ' cuba '], [/\batac(o|a|an|ado|ada|aron|ando)\b/g, ' ataque '], [/\binteligencia artificial\b/g, ' ia '], [/\bargentin[oa]s?\b/g, ' argentina '], [/\bchin[oa]s?\b/g, ' china '], [/\brus[oa]s?\b/g, ' rusia '], [/\bisraelies?\b/g, ' israel ']];
const raiz = w => w.length > 5 ? w.replace(/ciones$/, 'cion').replace(/(es|s|e)$/, '') : w.length > 4 ? w.replace(/s$/, '') : w;
export const fichas = s => {
  let t = plano(s).replace(/ee\. ?uu\.?/g, 'eeuu');
  for (const [r, v] of SINON) t = t.replace(r, v);
  return new Set(t.split(/[^a-z0-9ñ]+/).filter(w => (w.length > 2 || w === 'ia') && !VACIAS.has(w) && !/^\d{1,2}$/.test(w)).map(raiz));
};

const RE = {
  vivo: /\b(minuto a minuto|en vivo|en directo|ultima hora|lo ultimo|sigue aqui)\b/,
  servicio: /\b(horoscopo|temblor hoy|sismo hoy|a que hora|donde ver|resultados? (de )?(loto|kino)|loteria|pronostico del tiempo|restriccion vehicular|feriados?|precio del dolar hoy|como postular|consulta (epicentro|aqui))\b/,
  venta: /\b(oferta|descuento|rebajad[oa]|chollo|al mejor precio|black friday|cyber|amazon|mercado libre|aliexpress|minimo historico de precio)\b/,
  suceso: /\b(murio|muere|muertos? en|mato|chocó|choco|accidente|incendio en|femicidio|homicidio|asesin\w+|balacera|robo|asalt\w+|portonazo|banda delictual|ebrio|cuchillo|apuñal\w*|internad[oa] grave|estampida|drogas? de sumision|violacion|abuso sexual|detenid[oa]s?)\b/,
  gancho: /\b(no vas a creer|no creeras|increible|impactante|insolito|esto es lo que|esta es la razon|la razon por|el motivo|lo que nadie|te sorprendera|viral|el truco|se vuelve loc\w+|arrasa|la historia de como)\b/,
  alarma: /\b(abrumadora|catastrof\w+|apocal\w+|terror|panico|colapso|infierno|brutal|demoledor\w*|escalofriante|bomba|estalla|explota|alerta maxima|caos|furia|arremete|destroza|humilla|letal|devastador\w*|aterrador\w*|exterminio|amenaza para la humanidad|sin precedentes|crisis total)\b/g,
  dicho: /["“«].{12,}["”»]|: ?["“«]|\b(dice|dijo|advierte|critico|critica|acusa|acuso|condena|condeno|defiende|denuncia|afirma|asegura|respalda|tacha|niega|responde|llama a|pide)\b/,
  estudio: /\b(estudio|investigador\w*|cientific\w+|ensayo clinico|segun una investigacion|universidad)\b/,
  futuro: /\b(podria|podrian|en 20(2[7-9]|[3-9]\d)|20[3-9]\d|2100|sera|seran|tendran?|habra|prevé|preve|proyecta|en riesgo)\b/,
  mejora: /\b(logra|logran|logro|recupera\w*|restaura\w*|protege|protegen|protegid[oa]s?|reduce|reducen|cura|vacuna|especies? nuevas?|nuevas? especies?|descubiert\w+|si es posible|cumplan|solucion\w*|gratuit\w+|rescat\w+|reintroduc\w+|acuerdo historico|baja la pobreza|devuelve\w*)\b/,
  publico: /\b(ley|leyes|reforma|agua|salud|educacion|colegios?|alumnos|vivienda|trabaj\w+|horas|pension\w*|contaminacion|sancion|investiga\w*|energia|clima\w*|impuestos?|hospital\w*|refugiados|politicas? publicas?|economia|desvinculaciones|contratas|medicamentos|vacuna\w*|derechos)\b/,
};
export const alarmas = t => [...new Set([...plano(t).matchAll(RE.alarma)].map(m => m[0]))];

const RUTA = [[/\/(el-deportivo|deportes?|futbol)\//, 'deportes'], [/\/(pulso|economia|negocios)\//, 'economía'], [/\/(culto|cultura|libros|cine|musica)\//, 'cultura'], [/\/(mundo|internacional|magnet)\//, 'mundo'], [/\/(medioambiente|medio-ambiente)\//, 'medioambiente'], [/\/(politica|gobierno)\//, 'política'], [/\/(videojuegos|juegos)\//, 'videojuegos'], [/\/(espacio|ciencia|que-pasa|medicina-y-salud)\//, 'ciencia'], [/\/(tecnologia|robotica-e-ia|inteligencia-artificial|seguridad)\//, 'tecnología'], [/\/(nacional|pais)\//, 'sociedad']];
const TEMA = [[/\b(climatic\w+|biodiversidad|especies|rio|minera?|mineria|contaminacion|madre naturaleza|incendios forestales|glaciar\w*)\b/, 'medioambiente'], [/\b(letras|novela|poeta|rilke|literatura|cine|musica|arte|museo|teatro|pintor\w*)\b/, 'cultura'], [/\b(ia|algoritmo\w*|software|ciberataque|deepfakes?)\b/, 'tecnología'], [/\b(millones|acciones|mercado|empleo|inflacion|pib|trabajar)\b/, 'economía'], [/\b(aprender|clase|escuela|alumnos)\b/, 'educación']];
export const temaDe = (i, f) => {
  const u = plano(i.url), t = plano(i.titulo);
  if (f.ritmo === 'pausado') return TEMA.find(([r]) => r.test(t))?.[1] ?? f.tema;
  return RUTA.find(([r]) => r.test(u))?.[1] ?? f.tema;
};
const SECCION = { política: 'cambia', economía: 'cambia', sociedad: 'cambia', mundo: 'cambia', medioambiente: 'cambia', ciencia: 'descubre', tecnología: 'descubre', educación: 'descubre', salud: 'descubre', cultura: 'crea', videojuegos: 'crea', deportes: 'crea' };

// Por qué un titular ni siquiera compite.
export function motivo(i) {
  const t = plano(i.titulo), u = plano(i.url), c = plano(i.categorias?.join(' ') ?? '');
  if (/\/(opinion|columnas?|editorial|cartas|blogs?)\//.test(u) || /\b(opinion|columna|cartas al director)\b/.test(c)) return 'opinion';
  if (RE.vivo.test(t)) return 'vivo';
  if (RE.servicio.test(t) || /\/servicios\//.test(u)) return 'servicio';
  if (/\/videos?\//.test(u)) return 'video';
  if (RE.venta.test(t)) return 'venta';
  if (RE.gancho.test(t)) return 'gancho';
  if (RE.suceso.test(t) || /\/policial\//.test(u)) return 'suceso';
  return '';
}

/* ---------- 3. Agrupar titulares que cuentan lo mismo ---------- */

export function agrupar(items) {
  const n = items.length, df = new Map();
  for (const i of items) { i.f = fichas(i.titulo); for (const w of i.f) df.set(w, (df.get(w) ?? 0) + 1); }
  const peso = w => (COMUNES.has(w) ? .25 : 1) * Math.log(1 + n / df.get(w));
  const suma = s => { let r = 0; for (const w of s) r += peso(w); return r; };
  const nombres = i => new Set([...i.titulo.matchAll(/(?<=[^.¿¡"“:]\s)[A-ZÁÉÍÓÚÑ][\wáéíóúñÁÉÍÓÚÑ]+/g)].flatMap(m => [...fichas(m[0])]));
  for (const i of items) { i.s = suma(i.f); i.n = nombres(i); }
  const par = (a, b) => {
    const c = [...a.f].filter(w => b.f.has(w));
    // Un nombre propio que hoy repiten varios titulares (un río, una ciudad, una empresa) une la historia.
    const eje = c.some(w => df.get(w) >= 3 && !COMUNES.has(w) && !AMPLIOS.has(w) && a.n.has(w) && b.n.has(w)) && Math.abs(a.fecha - b.fecha) < 5 * D;
    if (c.length < 2) return eje ? .32 : 0;
    const propio = c.some(w => !COMUNES.has(w) && (a.n.has(w) || b.n.has(w)));
    return Math.max(eje ? .36 : 0, suma(c) / Math.min(a.s, b.s) * (propio ? 1 : .6));
  };
  const grupos = [];
  for (const i of [...items].sort((a, b) => a.fecha - b.fecha)) {
    let mejor = null, v = 0;
    for (const g of grupos) {
      const p = g.map(j => par(i, j)), mx = Math.max(...p), md = p.reduce((a, b) => a + b, 0) / p.length;
      if (mx >= .3 && md >= .15 && mx + md > v) { v = mx + md; mejor = g; }
    }
    mejor ? mejor.push(i) : grupos.push([i]);
  }
  return grupos;
}

/* ---------- 4. Puntuar, explicar y elegir ---------- */

const PREGUNTA = {
  desarrollo: 'Esta historia todavía se mueve. ¿Qué parte es un hecho y qué parte es un anuncio?',
  dicho: 'Esto es lo que alguien afirma, no un hecho comprobado. ¿Quién lo dice y qué gana con eso?',
  estudio: '¿En quiénes se hizo el estudio y cuántos eran? No es lo mismo ratones, moscas o personas.',
  futuro: 'Es una proyección. ¿Qué tendría que pasar para que no se cumpla?',
  cifra: '¿Comparado con qué? Una cifra sola dice poco.',
  mejora: '¿Por qué funcionó ahí? ¿Serviría en otro lugar?',
  solo: 'Por ahora lo cuenta un solo medio. ¿Quién más podría confirmarlo?',
};
const preguntaDe = (t, g) => {
  const p = plano(t);
  if (g.estado === 'desarrollo') return PREGUNTA.desarrollo;
  if (g.seccion === 'mejora') return PREGUNTA.mejora;
  if (RE.dicho.test(p)) return PREGUNTA.dicho;
  if (RE.estudio.test(p)) return PREGUNTA.estudio;
  if (RE.futuro.test(p)) return PREGUNTA.futuro;
  if (/\d{2,}|\d+ ?%/.test(p)) return PREGUNTA.cifra;
  return PREGUNTA.solo;
};

// Marca las palabras en que coincide más de un medio. El resto lo puso cada uno.
export function contraste(versiones) {
  const fs = versiones.map(v => fichas(v.titulo));
  return versiones.map((v, k) => ({ ...v, partes: v.titulo.split(/(\s+)/).map(p => {
    const f = [...fichas(p)];
    return [p, f.some(w => fs.some((o, j) => j !== k && o.has(w))) ? 1 : 0];
  }).reduce((a, [t, m]) => { const u = a.at(-1); if (u && (u[1] === m || !t.trim())) u[0] += t; else a.push([t, m]); return a; }, []) }));
}

const huella = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

export function armar({ items, fuentes, ahora, estado = {}, maximo = 7, reservas = 8 }) {
  const F = new Map(fuentes.map(f => [f.id, f]));
  const vistos = new Set();
  const todos = [];
  // Los que ayer quedaron en observación vuelven a competir, aunque ya hayan salido del RSS.
  for (const i of [...items, ...(estado.memoria ?? []).map(m => ({ ...m, viejo: true }))]) {
    const k = i.url;
    if (vistos.has(k) || !F.has(i.fuente) || i.fecha > ahora + H || i.fecha < ahora - 6 * D) continue;
    vistos.add(k); todos.push({ ...i, m: motivo(i), tema: temaDe(i, F.get(i.fuente)) });
  }
  const publicadas = estado.publicadas ?? {}, hiloDe = estado.hilos ?? {};
  const compiten = todos.filter(i => !i.m || i.m === 'suceso' || i.m === 'vivo');
  const grupos = agrupar(compiten).map(g => {
    const medios = [...new Set(g.map(i => i.fuente))];
    const aptos = g.filter(i => !i.m);
    // El titular que representa la historia: sereno, reciente y parecido al resto.
    const centro = i => g.length < 3 ? 0 : 3 * g.filter(j => j !== i).reduce((a, j) => a + [...i.f].filter(w => j.f.has(w)).length / i.f.size, 0) / (g.length - 1);
    const nota = i => centro(i) + (alarmas(i.titulo).length ? -3 : 0) + (RE.dicho.test(plano(i.titulo)) ? -2 : 0) + (/[?¿]/.test(i.titulo) ? -1 : 0) + (i.titulo.endsWith('…') ? -1 : 0) + (i.fecha > ahora - 2 * D ? 2 : 0) + i.fecha / ahora;
    const lider = (aptos.length ? aptos : g).slice().sort((a, b) => nota(b) - nota(a))[0];
    const primera = Math.min(...g.map(i => i.fecha)), ultima = Math.max(...g.map(i => i.fecha));
    const dias = Math.floor((ultima - primera) / D) + 1, pausado = F.get(lider.fuente).ritmo === 'pausado';
    const id = g.map(i => hiloDe[i.url]).find(Boolean) ?? huella([...g].sort((a, b) => a.fecha - b.fecha)[0].url);
    const t = plano(lider.titulo), mejora = RE.mejora.test(t) && !RE.suceso.test(t) && !/crisis|asesinad|muert|tragedia|robo/.test(t);
    const r = { id, g, lider, medios, primera, ultima, dias, tema: lider.tema, seccion: mejora && lider.tema !== 'deportes' ? 'mejora' : SECCION[lider.tema] ?? 'cambia', razones: [], puntos: 0 };
    r.estado = dias >= 2 ? 'decantada' : ahora - primera < D && medios.length > 1 ? 'desarrollo' : pausado ? 'pausada' : 'simple';

    const mas = (p, x) => { r.puntos += p; if (x) r.razones.push(x); };
    if (medios.length > 1) mas(3 * (Math.min(medios.length, 4) - 1), `La cuentan ${medios.length} medios distintos`);
    if (dias > 1) mas(Math.min(dias, 5), `Lleva ${dias} días vigente: no es un ruido de una mañana`);
    if (g.length > 2) mas(1);
    if (pausado) mas(2, 'Viene de un medio que publica con calma, no al minuto');
    if (RE.publico.test(t)) mas(2, 'Toca algo que afecta la vida de mucha gente');
    if (mejora) mas(2, 'Cuenta algo que está funcionando');
    const al = alarmas(lider.titulo);
    if (al.length) mas(-2 * al.length, `Ojo: el titular usa lenguaje de alarma (“${al.join('”, “')}”)`);
    if (RE.dicho.test(t)) mas(-1.5);
    if (/[¿?]/.test(lider.titulo)) mas(-1);
    if (lider.f.size < 4) mas(-1.5); // titular vago: no dice de qué se trata
    if (!al.length && !RE.dicho.test(t)) mas(.5);
    if (r.tema === 'deportes') mas(-.5);
    if (r.estado === 'desarrollo') r.razones.push('Es de las últimas 24 horas y entró porque más de un medio la cubre');
    mas((ultima - (ahora - 2 * D)) / D * .3);

    const previa = publicadas[id];
    r.sigue = !!previa;
    if (previa) { if (ultima <= previa.t) r.fuera = 'yapublicada'; else mas(-1, 'Ya estuvo en una edición anterior y hay novedades'); }
    if (!aptos.length) r.fuera ||= 'suceso';
    if (g.some(i => i.m === 'suceso') && medios.length < 3 && lider.m === 'suceso') r.fuera ||= 'suceso';
    if (ultima < ahora - 2 * D) r.fuera ||= 'antigua';
    if (medios.length === 1 && !pausado && ahora - primera < 12 * H) r.fuera ||= 'observacion';
    if (r.puntos < 1.5) r.fuera ||= 'floja';
    return r;
  });

  const cola = grupos.filter(g => !g.fuera).sort((a, b) => b.puntos - a.puntos);
  const cupo = { cambia: 3, descubre: 2, crea: 1, mejora: 1 }, uso = {}, porMedio = {}, elegidas = [];
  const toma = (g, tope) => {
    if (elegidas.length >= maximo || elegidas.includes(g) || (porMedio[g.lider.fuente] ?? 0) >= tope) return;
    elegidas.push(g); uso[g.seccion] = (uso[g.seccion] ?? 0) + 1; porMedio[g.lider.fuente] = (porMedio[g.lider.fuente] ?? 0) + 1;
  };
  for (const s of Object.keys(cupo)) { const g = cola.find(x => x.seccion === s); if (g) toma(g, 3); } // una de cada tipo, si la hay
  for (const g of cola) if ((uso[g.seccion] ?? 0) < cupo[g.seccion]) toma(g, 2);
  for (const g of cola) toma(g, 2);
  const orden = ['cambia', 'descubre', 'crea', 'mejora'];
  elegidas.sort((a, b) => orden.indexOf(a.seccion) - orden.indexOf(b.seccion) || b.puntos - a.puntos);
  const extra = cola.filter(g => !elegidas.includes(g)).slice(0, reservas);

  const nota = r => {
    const uno = r.medios.map(m => r.g.filter(i => i.fuente === m && !i.m).sort((a, b) => b.fecha - a.fecha)[0]).filter(Boolean);
    const vs = [r.lider, ...uno.filter(i => i.fuente !== r.lider.fuente)].slice(0, 4).map(i => ({ fuente: i.fuente, titulo: i.titulo, url: i.url, fecha: i.fecha }));
    const linea = [...r.g].sort((a, b) => a.fecha - b.fecha).filter(i => i.url !== r.lider.url && !vs.some(v => v.url === i.url)).slice(-4).map(i => ({ fuente: i.fuente, titulo: i.titulo, url: i.url, fecha: i.fecha }));
    const res = r.lider.resumen ? r.lider : null;
    return { id: r.id, titulo: r.lider.titulo, url: r.lider.url, fuente: r.lider.fuente, fecha: r.lider.fecha, tema: r.tema, seccion: r.seccion, estado: r.estado, dias: r.dias, sigue: r.sigue, resumen: res?.resumen ?? '', ...(res?.propio ? { propio: true } : {}), razones: r.razones, pregunta: preguntaDe(r.lider.titulo, r), versiones: vs.length > 1 ? contraste(vs) : [], antes: linea };
  };

  // Cada titular leído queda con su destino, para que el filtro se pueda auditar.
  const destino = new Map();
  for (const g of grupos) for (const i of g.g) destino.set(i.url, i.m || (elegidas.includes(g) ? (i === g.lider ? 'elegida' : 'repetida') : g.fuera || 'cupo'));
  const campoVisual = todos.filter(i => !i.viejo || destino.get(i.url) === 'elegida').map(i => {
    const d = destino.get(i.url) ?? i.m, g = d === 'elegida' && elegidas.find(e => e.lider === i);
    return { t: i.titulo, f: i.fuente, m: d, u: i.url, ...(g ? { id: g.id } : {}) };
  });

  const nuevoHilos = {}; for (const g of grupos) if (g.g.length > 1 || elegidas.includes(g)) for (const i of g.g) nuevoHilos[i.url] = g.id;
  const pub = Object.fromEntries(Object.entries(publicadas).filter(([, v]) => v.t > ahora - 10 * D));
  for (const g of elegidas) pub[g.id] = { t: g.ultima };
  return {
    noticias: elegidas.map(nota), reservas: extra.map(nota), campo: campoVisual,
    enObservacion: grupos.filter(g => g.fuera === 'observacion').length,
    estado: { publicadas: pub, hilos: nuevoHilos, memoria: compiten.filter(i => !i.m && i.fecha > ahora - 5 * D).map(({ fuente, titulo, url, fecha, resumen, categorias, propio }) => ({ fuente, titulo, url, fecha, resumen, categorias, ...(propio ? { propio } : {}) })) },
  };
}
