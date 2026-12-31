// Pruebas del robot con un servidor local: node robot/prueba.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import { leerFeed, armar, agrupar, contraste } from './filtro.mjs';
import { leerFuentes } from './robot.mjs';
const H = 3600e3, ahora = Date.now(), f = h => new Date(ahora - h * H).toUTCString();
const rss = xs => `<?xml version="1.0"?><rss><channel><title>Canal</title><link>https://a.cl</link>${xs.map(([t, h, u, d = '']) => `<item><title><![CDATA[${t}]]></title><link>${u}?utm_source=rss&amp;id=1</link><pubDate>${f(h)}</pubDate><description>${d}</description><category><![CDATA[País]]></category></item>`).join('')}</channel></rss>`;

// Lectura
let x = leerFeed(rss([['Título con “comillas” &amp; ñ', 1, 'https://a.cl/1', '&lt;p&gt;Un resumen &lt;b&gt;con etiquetas&lt;/b&gt; que tiene más de cuarenta letras.&lt;/p&gt;&lt;script&gt;alert(1)&lt;/script&gt;']]))[0];
assert.equal(x.titulo, 'Título con “comillas” & ñ'); assert.equal(x.url, 'https://a.cl/1?id=1');
assert.equal(x.resumen, 'Un resumen con etiquetas que tiene más de cuarenta letras.'); assert.deepEqual(x.categorias, ['País']);
x = leerFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="text">Uno</title><link rel="self" href="https://b.cl/self"/><link rel="alternate" type="text/html" href="https://b.cl/uno"/><published>${new Date(ahora).toISOString()}</published><summary>x</summary></entry></feed>`)[0];
assert.equal(x.url, 'https://b.cl/uno');
assert.equal(leerFeed('<rss><item><title>Malo</title><link>javascript:alert(1)</link><pubDate>' + f(1) + '</pubDate></item></rss>').length, 0);
assert.equal(leerFeed('<html>Error 500</html>').length, 0);

// Red: un medio sano, uno abandonado, uno caído y uno en latin1
const srv = http.createServer((q, r) => {
  if (q.url === '/ok') return r.end(rss([['Nueva ley de agua potable rural avanza en el Congreso', 14, 'https://a.cl/agua']]));
  if (q.url === '/viejo') return r.end(rss([['Elecciones de mayo', 24 * 900, 'https://b.cl/v']]));
  if (q.url === '/latin') { r.setHeader('content-type', 'application/xml'); return r.end(Buffer.from('<?xml version="1.0" encoding="ISO-8859-1"?>' + rss([['Año de sequía en Ñuble', 14, 'https://c.cl/n']]).slice(21), 'latin1')); }
  r.statusCode = 500; r.end();
});
await new Promise(s => srv.listen(0, s));
const b = `http://127.0.0.1:${srv.address().port}/`, fu = (id, u, ritmo = 'diario') => ({ id, nombre: id, url: b + u, ritmo, tema: 'sociedad' });
const { items, salud } = await leerFuentes([fu('ok', 'ok'), fu('viejo', 'viejo'), fu('roto', 'roto'), fu('latin', 'latin')], ahora);
srv.close();
assert.deepEqual(salud.map(s => s.estado), ['ok', 'dormida', 'caida', 'ok']);
assert.ok(items.some(i => i.titulo === 'Año de sequía en Ñuble')); assert.equal(items.length, 2);

// Decantar: lo muy nuevo y con un solo medio espera, y al día siguiente entra aunque haya salido del RSS
const F = ['a', 'b', 'c'].map(id => ({ id, nombre: id, ritmo: 'diario', tema: 'sociedad' }));
const it = (fuente, titulo, h, base = ahora) => ({ fuente, titulo, url: `https://${fuente}.cl/${encodeURIComponent(titulo)}`, fecha: base - h * H, resumen: '', categorias: [] });
const nueva = it('a', 'Hospital de Osorno abre centro de salud mental para jóvenes', 2);
let e1 = armar({ items: [nueva], fuentes: F, ahora });
assert.equal(e1.noticias.length, 0); assert.equal(e1.campo[0].m, 'observacion');
let e2 = armar({ items: [], fuentes: F, ahora: ahora + 24 * H, estado: e1.estado });
assert.equal(e2.noticias[0]?.titulo, nueva.titulo);
// Sin novedades no se repite; con novedades vuelve y conserva el mismo hilo
let e3 = armar({ items: [], fuentes: F, ahora: ahora + 40 * H, estado: e2.estado });
assert.equal(e3.noticias.length, 0);
const sigue = it('b', 'Hospital de Osorno suma otro centro de salud mental para jóvenes', 13, ahora + 48 * H);
let e4 = armar({ items: [sigue], fuentes: F, ahora: ahora + 48 * H, estado: e2.estado });
assert.equal(e4.noticias[0].id, e2.noticias[0].id); assert.equal(e4.noticias[0].sigue, true); assert.equal(e4.noticias[0].versiones.length, 2);

// Lo confirmado por varios medios entra de inmediato; la crónica policial de un medio, no
const e5 = armar({ items: [it('a', 'Senado aprueba reforma de pensiones tras larga sesión', 3), it('b', 'Reforma de pensiones: Senado aprueba el proyecto', 2), it('c', 'Hombre fue detenido tras robo en Maipú', 14), it('a', 'Descuento: el televisor al mejor precio', 14)], fuentes: F, ahora });
assert.equal(e5.noticias.length, 1); assert.equal(e5.noticias[0].estado, 'desarrollo');
assert.deepEqual(e5.campo.map(c => c.m).sort(), ['elegida', 'repetida', 'suceso', 'venta']);
// Dos historias que solo comparten un país amplio no se juntan
assert.equal(agrupar([it('a', 'China bate récord de lanzamientos', 1), it('b', 'China compra más cobre a Chile', 1), it('c', 'Turismo desde China crece en Atacama', 1)]).length, 3);
const c = contraste([{ titulo: 'Senado aprueba reforma' }, { titulo: 'Senado destroza reforma' }]);
assert.equal(c[1].partes.filter(p => p[1]).map(p => p[0].trim()).join(), 'Senado,reforma'); assert.equal(c[1].partes.map(p => p[0]).join(''), 'Senado destroza reforma');
console.log('Todo en orden.');
