/* Mi patrimonio — app personal de finanzas. Los datos viven solo en este dispositivo,
   cifrados con AES-256-GCM usando una clave derivada del código del usuario (PBKDF2-SHA256). */
{
const KEY = 'patrimonio.v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const pad = n => String(n).padStart(2, '0');
const isoD = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hoy = () => isoD(new Date());
const haceDias = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoD(d); };
const MESES_C = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];

const CATS_GASTO = ['Supermercado','Restaurantes y delivery','Transporte','Vivienda','Servicios','Salud','Educación','Entretenimiento','Suscripciones','Compras','Viajes','Comisiones','Otros'];
const CATS_ING = ['Sueldo','Intereses','Ventas','Otros ingresos'];
const COLORES = ['#4fa3ff','#a69bff','#5ec8e5','#635bff','#ff7d9c','#7b8cff','#c08bff','#31d6b0','#6e9bff','#b5a8ff','#3fb8d0','#9295a1','#31d6b0','#31d6b0','#7d9cff','#a69bff'];
const colorCat = c => COLORES[Math.max(0, CATS_GASTO.concat(CATS_ING).indexOf(c)) % COLORES.length];
const TIPOS_CTA = {ahorro:'Ahorros', corriente:'Cuenta común', credito:'Tarjeta de crédito', efectivo:'Efectivo', billetera:'Billetera digital'};
/* ---------- apariencia (no es dato sensible: se guarda aparte, sin cifrar) ---------- */
const PALETAS = {
  electrico: {n: 'Eléctrico', acc: '#635bff', t: ['#4b43e6', '#a69bff'], lav: '#a69bff'},
  oceano: {n: 'Océano', acc: '#2f7bf6', t: ['#1d5fd1', '#7db3ff'], lav: '#7db3ff'},
  artico: {n: 'Ártico', acc: '#0ea5c6', t: ['#0b7f99', '#67d4ea'], lav: '#67d4ea'},
  menta: {n: 'Menta', acc: '#10b98a', t: ['#0b8a67', '#5fe0b9'], lav: '#5fe0b9'},
  aurora: {n: 'Aurora', acc: '#8b5cf6', t: ['#6d3fe0', '#c4b5fd'], lav: '#c4b5fd'},
  coral: {n: 'Coral', acc: '#f0506e', t: ['#d23456', '#ff9fb2'], lav: '#ff9fb2'},
  grafito: {n: 'Grafito', acc: '#5b6275', t: ['#3f4555', '#b6bccb'], lav: '#b6bccb'},
};
const TEMA_KEY = 'patrimonio.tema';
const temaOrig = document.documentElement.getAttribute('data-theme');
const tema = {modo: 'auto', paleta: 'electrico'};
try { Object.assign(tema, JSON.parse(localStorage.getItem(TEMA_KEY) || '{}')); } catch (e) {}
function aplicarTema() {
  const r = document.documentElement;
  if (tema.modo === 'claro') r.setAttribute('data-theme', 'light');
  else if (tema.modo === 'oscuro') r.setAttribute('data-theme', 'dark');
  else if (temaOrig) r.setAttribute('data-theme', temaOrig); else r.removeAttribute('data-theme');
  const p = PALETAS[tema.paleta] || PALETAS.electrico;
  r.style.setProperty('--acc', p.acc); r.style.setProperty('--acc-t', `light-dark(${p.t[0]},${p.t[1]})`); r.style.setProperty('--lav', p.lav);
  const dt = r.getAttribute('data-theme');
  const oscuro = dt ? dt === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', oscuro ? '#08090d' : '#f4f5f8');
}
function guardarTema() { try { localStorage.setItem(TEMA_KEY, JSON.stringify(tema)); } catch (e) {} aplicarTema(); }
aplicarTema();

/* ---------- formas de pago ---------- */
const MEDIOS = [
  ['tarjeta', 'Tarjeta', 'M3 6.5h18v11H3zM3 10.5h18M7 14.5h4'],
  ['applepay', 'Apple Pay', 'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM11 18h2'],
  ['yape', 'Yape', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5z'],
  ['plin', 'Plin', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5z'],
  ['efectivo', 'Efectivo', 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v4M18 10v4'],
  ['transferencia', 'Transferencia', 'M5 8h13l-3-3M19 16H6l3 3'],
];
const medioNom = v => (MEDIOS.find(x => x[0] === v) || [])[1] || '';
function medioDef(cuentaId) {
  const c = S?.cuentas.find(x => x.id === cuentaId);
  if (!c) return 'tarjeta';
  if (c.tipo === 'efectivo') return 'efectivo';
  if (c.tipo === 'billetera') return /plin/i.test(c.nombre + ' ' + c.banco) ? 'plin' : 'yape';
  return 'tarjeta';
}
function medioTxt(m) {
  if (m.tipo !== 'gasto') return '';
  if (m.medio) return medioNom(m.medio);
  if (m.origen === 'applepay') return 'Apple Pay';
  const c = S.cuentas.find(x => x.id === m.cuenta);
  return c?.tipo === 'efectivo' ? 'Efectivo' : '';
}

const TIPOS_INV = ['Depósito a plazo','Fondo mutuo','Acciones / ETF','AFP','Bonos','Cripto','Inmueble','Otro'];

const REGLAS_DEF = `wong=Supermercado
plaza vea=Supermercado
tottus=Supermercado
metro=Supermercado
vivanda=Supermercado
makro=Supermercado
tambo=Supermercado
oxxo=Supermercado
rappi=Restaurantes y delivery
pedidosya=Restaurantes y delivery
starbucks=Restaurantes y delivery
kfc=Restaurantes y delivery
bembos=Restaurantes y delivery
uber=Transporte
cabify=Transporte
indriver=Transporte
didi=Transporte
grifo=Transporte
primax=Transporte
repsol=Transporte
pecsa=Transporte
netflix=Suscripciones
spotify=Suscripciones
apple.com=Suscripciones
icloud=Suscripciones
youtube=Suscripciones
disney=Suscripciones
amazon prime=Suscripciones
claro=Servicios
movistar=Servicios
entel=Servicios
bitel=Servicios
luz del sur=Servicios
enel=Servicios
sedapal=Servicios
calidda=Servicios
inkafarma=Salud
mifarma=Salud
clinica=Salud
saga=Compras
ripley=Compras
oechsle=Compras
falabella=Compras
promart=Compras
sodimac=Compras
amazon=Compras
cineplanet=Entretenimiento
cinemark=Entretenimiento
latam=Viajes
sky airline=Viajes
comision=Comisiones
mantenimiento=Comisiones
itf=Comisiones
sueldo=Sueldo
haberes=Sueldo
remuneracion=Sueldo
interes=Intereses`;

/* ---------- estado ---------- */
const presVacio = () => ({PEN: {total: 0, cats: {}}, USD: {total: 0, cats: {}}});
const vacio = () => ({ v: 1, ejemplo: false, tc: 3.50, monVista: 'PEN', ocultar: false, presupuestos: presVacio(), recurrentes: [], cuentas: [], movs: [], inv: [], reglas: REGLAS_DEF });
let S;

function ejemplo() {
  const s = vacio(); s.ejemplo = true;
  s.presupuestos = {PEN: {total: 4500, cats: {'Supermercado': 900, 'Restaurantes y delivery': 300, 'Transporte': 300, 'Compras': 400}}, USD: {total: 150, cats: {'Compras': 100}}};
  const c1 = {id: uid(), nombre: 'Ahorros soles', banco: 'BCP', tipo: 'ahorro', moneda: 'PEN', wallet: '', saldo0: 4200};
  const c2 = {id: uid(), nombre: 'Visa Signature', banco: 'Interbank', tipo: 'credito', moneda: 'PEN', wallet: 'interbank', saldo0: -640};
  const c3 = {id: uid(), nombre: 'Ahorros dólares', banco: 'BBVA', tipo: 'ahorro', moneda: 'USD', wallet: '', saldo0: 2300};
  const c4 = {id: uid(), nombre: 'Efectivo', banco: '', tipo: 'efectivo', moneda: 'PEN', wallet: '', saldo0: 180};
  s.cuentas = [c1, c2, c3, c4];
  const m = (d, desc, monto, cuenta, tipo = 'gasto', cat, origen = 'manual', destino) =>
    ({id: uid(), fecha: haceDias(d), desc, monto, cuenta: cuenta.id, tipo, cat: cat || categorizar(desc, s.reglas, tipo), origen, destino: destino?.id});
  s.movs = [
    m(1, 'Wong Benavides', 186.40, c2, 'gasto', null, 'applepay'),
    m(1, 'Uber', 18.90, c2, 'gasto', null, 'applepay'),
    m(2, 'Starbucks Larcomar', 21.50, c2, 'gasto', null, 'applepay'),
    m(3, 'Netflix', 44.90, c2),
    m(4, 'Pago tarjeta Interbank', 900, c1, 'transfer', 'Transferencia', 'manual', c2),
    m(5, 'Rappi', 52.30, c2, 'gasto', null, 'applepay'),
    m(6, 'Luz del Sur', 138.20, c1),
    m(7, 'Inkafarma', 64.00, c2, 'gasto', null, 'applepay'),
    m(9, 'Plaza Vea', 243.75, c2, 'gasto', null, 'applepay'),
    m(10, 'Movistar hogar', 119.00, c1),
    m(12, 'Sueldo diciembre', 7800, c1, 'ingreso'),
    m(13, 'Alquiler departamento', 2200, c1, 'gasto', 'Vivienda'),
    m(15, 'Cineplanet', 48.00, c4),
    m(18, 'Saga Falabella', 329.90, c2, 'gasto', null, 'applepay'),
    m(21, 'Primax', 150.00, c2, 'gasto', null, 'applepay'),
    m(26, 'Spotify', 21.90, c2),
    m(33, 'Wong Benavides', 212.10, c2, 'gasto', null, 'applepay'),
    m(36, 'Alquiler departamento', 2200, c1, 'gasto', 'Vivienda'),
    m(40, 'Sueldo noviembre', 7800, c1, 'ingreso'),
    m(44, 'LATAM Airlines', 690.00, c2),
    m(52, 'Tottus', 175.30, c2, 'gasto', null, 'applepay'),
    m(66, 'Alquiler departamento', 2200, c1, 'gasto', 'Vivienda'),
    m(70, 'Sueldo octubre', 7800, c1, 'ingreso'),
    m(75, 'Ripley', 410.00, c2),
    m(98, 'Alquiler departamento', 2200, c1, 'gasto', 'Vivienda'),
    m(100, 'Sueldo septiembre', 7800, c1, 'ingreso'),
    m(108, 'Clínica Ricardo Palma', 260.00, c1),
    m(130, 'Alquiler departamento', 2200, c1, 'gasto', 'Vivienda'),
    m(131, 'Sueldo agosto', 7800, c1, 'ingreso'),
    m(140, 'Cabify', 31.40, c4),
    {...m(0, 'Menú del día', 15, c1, 'gasto', 'Restaurantes y delivery'), medio: 'yape'},
    {...m(5, 'Corte de cabello', 35, c1, 'gasto', 'Otros'), medio: 'plin'},
    m(8, 'Amazon', 64.90, c3, 'gasto', 'Compras'),
    m(2, 'Intereses cuenta dólares', 4.10, c3, 'ingreso', 'Intereses'),
    m(20, 'iCloud+', 2.99, c3, 'gasto', 'Suscripciones'),
    m(38, 'Transferencia recibida', 350, c3, 'ingreso', 'Otros ingresos'),
  ];
  const c5 = {id: uid(), nombre: 'Cuenta sueldo', banco: 'Interbank', tipo: 'corriente', moneda: 'PEN', wallet: '', saldo0: 1850};
  s.cuentas.splice(1, 0, c5);
  s.movs.forEach(x => { if (x.tipo === 'gasto' && !x.medio) x.medio = x.origen === 'applepay' ? 'applepay' : x.cuenta === c4.id ? 'efectivo' : /pago|alquiler|luz|movistar/i.test(x.desc) ? 'transferencia' : 'tarjeta'; });
  const r = (nombre, tipo, monto, cuenta, dia, extra = {}) => ({id: uid(), nombre, tipo, monto, cuenta: cuenta.id, moneda: cuenta.moneda, frecuencia: 'mensual', dia, mes: 1, cat: CAT_REC[tipo], pagos: [], ...extra});
  s.recurrentes = [
    r('Alquiler departamento', 'renta', 2200, c1, 1),
    r('Mantenimiento edificio', 'renta', 180, c5, 30),
    r('Netflix', 'suscripcion', 44.90, c2, 25),
    r('Spotify', 'suscripcion', 21.90, c2, 2),
    r('Gimnasio', 'otro', 129, c2, 30, {cat: 'Salud'}),
    r('Luz del Sur', 'servicio', 140, c1, 20),
    r('Movistar hogar', 'servicio', 119, c1, 18),
    r('SOAT', 'otro', 95, c2, 15, {frecuencia: 'anual', mes: 3, cat: 'Transporte'}),
    r('iCloud+', 'suscripcion', 2.99, c3, 7),
  ];
  s.inv = [
    {id: uid(), nombre: 'Depósito a plazo 12 meses', tipo: 'Depósito a plazo', entidad: 'Caja Arequipa', moneda: 'PEN', aportado: 10000, valor: 10520, act: haceDias(5), hist: [10000,10090,10180,10260,10350,10440,10520].map((v, k) => ({f: haceDias(180 - k * 30), v}))},
    {id: uid(), nombre: 'Fondo mutuo renta mixta', tipo: 'Fondo mutuo', entidad: 'Credicorp Capital', moneda: 'USD', aportado: 3000, valor: 3184, act: haceDias(12), hist: [3000,2960,3050,3110,3070,3150,3184].map((v, k) => ({f: haceDias(180 - k * 30), v}))},
    {id: uid(), nombre: 'Fondo de pensiones', tipo: 'AFP', entidad: 'AFP Integra', moneda: 'PEN', aportado: 28000, valor: 31450, act: haceDias(20), hist: [29200,29800,29500,30300,30900,31100,31450].map((v, k) => ({f: haceDias(180 - k * 30), v}))},
  ];
  return s;
}

/* ---------- cifrado ---------- */
const KEY_ENC = 'patrimonio.enc.v1';
const ITER = 600000;
let clave = null, sal = null, iterAct = ITER, ultimo = null, cola = Promise.resolve();
const te = new TextEncoder(), td = new TextDecoder();
function b64(buf) { const u = new Uint8Array(buf); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(t); }
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function derivar(codigo, salt, iter = ITER) {
  const base = await crypto.subtle.importKey('raw', te.encode(codigo.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function cifrar(texto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, clave, te.encode(texto));
  return {app: 'mi-patrimonio', enc: 1, kdf: 'PBKDF2-SHA256', iter: iterAct, salt: b64(sal), iv: b64(iv), ct: b64(ct)};
}
async function descifrar(o, key) {
  return td.decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(o.iv)}, key, unb64(o.ct)));
}
const esCifrado = o => o && o.enc === 1 && o.salt && o.iv && o.ct;
function leerEnc() { try { const t = localStorage.getItem(KEY_ENC); const o = t && JSON.parse(t); return esCifrado(o) ? o : null; } catch (e) { return null; } }
/* datos sin cifrar de la versión anterior */
function cargarViejo() {
  try { const t = localStorage.getItem(KEY); if (t) { const d = JSON.parse(t); return Object.assign(vacio(), d); } } catch (e) {}
  return null;
}
function guardar() {
  if (!clave || !S) return;
  const texto = JSON.stringify(S);
  cola = cola.then(() => cifrar(texto)).then(o => {
    ultimo = JSON.stringify(o);
    try { localStorage.setItem(KEY_ENC, ultimo); } catch (e) { toast('No se pudo guardar en este navegador'); }
  }).catch(() => toast('No se pudo cifrar los datos'));
  return cola;
}
async function nuevaClave(codigo) {
  sal = crypto.getRandomValues(new Uint8Array(16)); iterAct = ITER;
  clave = await derivar(codigo, sal);
}

/* ---------- utilidades de dinero ---------- */
const fmts = {};
const fmt = (v, mon = 'PEN') => { const t = (fmts[mon] ||= new Intl.NumberFormat('es-PE', {style: 'currency', currency: mon, minimumFractionDigits: 2})).format(v || 0); return mon === 'USD' ? t.replace(/USD\s?|US\$\s?/, 'US$ ') : t; };
const aPEN = (v, mon) => mon === 'USD' ? v * S.tc : v;
const cta = id => S.cuentas.find(c => c.id === id);

function saldo(c) {
  let s = +c.saldo0 || 0;
  for (const m of S.movs) {
    if (m.cuenta === c.id) s += m.tipo === 'ingreso' ? m.monto : -m.monto;
    if (m.tipo === 'transfer' && m.destino === c.id) {
      const o = cta(m.cuenta);
      s += o && o.moneda !== c.moneda ? (c.moneda === 'USD' ? m.monto / S.tc : m.monto * S.tc) : m.monto;
    }
  }
  return Math.round(s * 100) / 100;
}

function categorizar(desc, reglas = S.reglas, tipo = 'gasto') {
  const d = String(desc).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const l of String(reglas).split('\n')) {
    const i = l.indexOf('='); if (i < 1) continue;
    const k = l.slice(0, i).trim().toLowerCase(), v = l.slice(i + 1).trim();
    if (k && d.includes(k)) {
      if (tipo === 'ingreso' && !CATS_ING.includes(v)) continue;
      return v;
    }
  }
  return tipo === 'ingreso' ? 'Otros ingresos' : 'Otros';
}

/* número escrito como "S/ 1,234.50", "1.234,50", "-25", "(30.00)" */
function num(t) {
  if (typeof t === 'number') return t;
  let s = String(t ?? '').trim();
  const neg = /^\(.*\)$/.test(s) || /-\s*[\d.,]/.test(s) || /^-/.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (!s) return NaN;
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc > ld) s = (s.length - lc - 1 <= 2) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else s = s.replace(/,/g, '');
  const v = parseFloat(s);
  return isNaN(v) ? NaN : (neg ? -v : v);
}
const monedaDe = t => /US\$|USD|U\$S|(^|[^S/])\$/.test(String(t)) ? 'USD' : (/S\/|PEN|soles/i.test(String(t)) ? 'PEN' : null);

const MESES = {ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,set:9,oct:10,nov:11,dic:12,jan:1,apr:4,aug:8,dec:12};
function fecha(t) {
  if (t instanceof Date && !isNaN(t)) return isoD(t);
  if (typeof t === 'number' && t > 20000 && t < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(t) * 864e5).toISOString().slice(0, 10);
  const s = String(t ?? '').trim().toLowerCase();
  const ok = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; return (m >= 1 && m <= 12 && d >= 1 && d <= 31) ? y + '-' + pad(m) + '-' + pad(d) : null; };
  let m;
  if ((m = s.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return ok(m[1], m[2], m[3]);
  if ((m = s.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) return ok(m[3], m[2], m[1]);
  if ((m = s.match(/(\d{1,2})\s*(?:de\s+)?([a-zé]{3})[a-zé]*\.?,?\s*(?:de\s+)?(\d{4})?/))) {
    const mo = MESES[m[2].slice(0, 3)]; if (mo) return ok(m[3] || new Date().getFullYear(), mo, m[1]);
  }
  if ((m = s.match(/(\d{1,2})[-\/.](\d{1,2})$/))) return ok(new Date().getFullYear(), m[2], m[1]);
  return null;
}
const fDia = f => { const [y, m, d] = f.split('-'); return +d + ' ' + MESES_C[m - 1] + (y != new Date().getFullYear() ? ' ' + y : ''); };
const llave = m => [m.fecha, String(m.desc).toLowerCase().replace(/\s+/g, ' ').trim(), (+m.monto).toFixed(2), m.cuenta, m.tipo].join('|');

/* ---------- interfaz ---------- */
let tt;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); }

const ICON = {
  'Supermercado': 'M3 4h2l2.4 11h10.2l2-8H6.2M9 20h.01M17 20h.01',
  'Restaurantes y delivery': 'M4 9h13v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5v2.5M12 3.5v2.5',
  'Transporte': 'M5 15l1.6-5.5a2 2 0 0 1 1.9-1.5h7a2 2 0 0 1 1.9 1.5L19 15M4 15h16v4H4zM7.5 19v1.5M16.5 19v1.5',
  'Vivienda': 'M4 10.5L12 4l8 6.5V20h-5v-5.5H9V20H4z',
  'Servicios': 'M13 3L5 14h6l-1 7 8-11h-6z',
  'Salud': 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  'Educación': 'M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z',
  'Entretenimiento': 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4',
  'Suscripciones': 'M4.5 12a7.5 7.5 0 0 1 13-5.1L19 8.5M19.5 12a7.5 7.5 0 0 1-13 5.1L5 15.5M19 4v4.5h-4.5M5 20v-4.5h4.5',
  'Compras': 'M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8',
  'Viajes': 'M3 13.5l6.5-1.5L14 5.5a1.6 1.6 0 0 1 2.6 1.8L13.5 13l1 6.5-2 .8-2.5-5.5-4 1-1 2H3.5l.5-3z',
  'Comisiones': 'M6 18L18 6M7.5 9.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16.5 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  'Otros': 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  'Sueldo': 'M12 4v10M7.5 9.5L12 14l4.5-4.5M4 19.5h16',
  'Intereses': 'M4 18l5-6 4 3 7-8M15 7h5v5',
  'Ventas': 'M3.5 12.5V4h8.5l8.5 8.5-8 8zM8 8h.01',
  'Otros ingresos': 'M12 7v10M7 12h10M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  'Transferencia': 'M5 8h13l-3-3M19 16H6l3 3',
};
const chip = (cat, color) => {
  const c = color || colorCat(cat);
  return `<div class="chip" style="background:color-mix(in srgb,${c} 16%,transparent);color:${c}"><svg viewBox="0 0 24 24"><path d="${ICON[cat] || ICON.Otros}"/></svg></div>`;
};
/* monto grande con decimales pequeños */
const montoHTML = (v, mon) => { const t = fmt(v, mon), i = t.lastIndexOf('.'); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<small>' + esc(t.slice(i)) + '</small>'; };

const VISTAS = ['inicio', 'movimientos', 'cuentas', 'inversiones', 'mas'];
let vista = 'inicio';
const filtro = {q: '', mes: ''};
const titulo = (t, sub) => `<div class="titulo"><h1>${esc(t)}</h1>${sub ? `<p class="soft">${sub}</p>` : ''}</div>`;

function render() {
  if (!S) return;
  $('#top').hidden = vista !== 'inicio';
  renderTop();
  $('#aviso').hidden = !S.ejemplo;
  for (const v of VISTAS) $('#v-' + v).hidden = v !== vista;
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === vista));
  ({inicio: vInicio, movimientos: vMovs, cuentas: vCuentas, inversiones: vInv, mas: vMas})[vista]();
}

function totales() {
  let activos = 0, deudas = 0, inv = 0;
  for (const c of S.cuentas) { const v = aPEN(saldo(c), c.moneda); if (v < 0) deudas += v; else activos += v; }
  for (const i of S.inv) inv += aPEN(+i.valor || 0, i.moneda);
  return {activos, deudas, inv, neto: activos + deudas + inv};
}

const mesDe = f => f.slice(0, 7);
const mesNombre = ym => { const [y, m] = ym.split('-'); return MESES_C[m - 1] + (y != new Date().getFullYear() ? ' ' + y.slice(2) : ''); };
const valPEN = m => aPEN(m.monto, cta(m.cuenta)?.moneda);
const MON = () => S.monVista === 'USD' ? 'USD' : 'PEN';
const monDe = m => cta(m.cuenta)?.moneda || 'PEN';
/* resumen de un mes: con C, solo cuentas de esa moneda y en su moneda; sin C, todo convertido a soles */
function resumenMes(ym, C) {
  let g = 0, n = 0; const porCat = {}, cuantos = {};
  for (const m of S.movs) if (mesDe(m.fecha) === ym && (!C || monDe(m) === C)) {
    const v = C ? m.monto : valPEN(m);
    if (m.tipo === 'gasto') { g += v; porCat[m.cat] = (porCat[m.cat] || 0) + v; cuantos[m.cat] = (cuantos[m.cat] || 0) + 1; }
    if (m.tipo === 'ingreso') n += v;
  }
  return {g, n, porCat, cuantos};
}

/* ----- saldos deslizables de la cabecera ----- */
const NOM_MON = {PEN: 'soles', USD: 'dólares'};
function slides(C) {
  const de = tipos => S.cuentas.filter(c => c.moneda === C && tipos.includes(c.tipo));
  const tot = arr => arr.reduce((s, c) => s + saldo(c), 0);
  const cnt = (arr, vacio) => arr.length ? arr.length + (arr.length === 1 ? ' cuenta' : ' cuentas') + ': ' + arr.map(c => esc(c.banco || c.nombre)).join(', ') : vacio;
  const ah = de(['ahorro']), co = de(['corriente']), ef = de(['efectivo', 'billetera']), cr = de(['credito']);
  const inv = S.inv.filter(i => i.moneda === C).reduce((s, i) => s + (+i.valor || 0), 0);
  const deuda = tot(cr), liquido = tot(ah) + tot(co) + tot(ef);
  const T = totales();
  return [
    {t: 'Cuenta de ahorros', v: tot(ah), sub: cnt(ah, `Sin cuentas de ahorro en ${NOM_MON[C]}`)},
    {t: 'Cuenta común', v: tot(co), sub: cnt(co, `Sin cuentas comunes en ${NOM_MON[C]}`)},
    {t: 'Efectivo y billeteras', v: tot(ef), sub: cnt(ef, `Sin efectivo registrado en ${NOM_MON[C]}`)},
    {t: 'Patrimonio en ' + NOM_MON[C], v: liquido + inv + deuda,
      sub: `Cuentas <b class="num">${esc(fmt(liquido, C))}</b> · Inversiones <b class="num">${esc(fmt(inv, C))}</b> · Deudas <b class="num">${esc(fmt(-deuda, C))}</b>
        <br>Total en soles y dólares: <b class="num">${esc(fmt(T.neto))}</b>`},
  ];
}
let heroIdx = 0;
const OJO = '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const OJO_NO = '<svg viewBox="0 0 24 24"><path d="M4 4l16 16M9.9 5.8A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.3 7.3A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
function renderTop() {
  const C = MON();
  document.body.classList.toggle('privado', !!S.ocultar);
  const ojo = $('#ojo'); ojo.innerHTML = S.ocultar ? OJO_NO : OJO; ojo.setAttribute('aria-label', S.ocultar ? 'Mostrar montos' : 'Ocultar montos'); ojo.setAttribute('aria-pressed', S.ocultar ? 'true' : 'false');
  document.querySelectorAll('#segMon button').forEach(b => { b.classList.toggle('on', b.dataset.mon === C); b.setAttribute('aria-selected', b.dataset.mon === C); });
  const sl = slides(C);
  const carr = $('#heroCarr');
  carr.innerHTML = sl.map((s, i) => `<div class="slide" role="group" aria-label="${esc(s.t)}, ${i + 1} de ${sl.length}">
    <p class="pill">${esc(s.t)}</p><div class="monto num ${s.v < 0 ? 'neg' : ''}">${montoHTML(s.v, C)}</div><p class="sub">${s.sub}</p></div>`).join('');
  $('#dots').innerHTML = sl.map((s, i) => `<button type="button" data-slide="${i}" class="${i === heroIdx ? 'on' : ''}" aria-label="${esc(s.t)}"></button>`).join('');
  requestAnimationFrame(() => { carr.scrollLeft = heroIdx * carr.clientWidth; });
  const r = resumenMes(hoy().slice(0, 7), C), ah = r.n - r.g;
  $('#delta').innerHTML = (r.n || r.g) ? `<b class="num ${ah >= 0 ? 'pos' : 'neg'}">${ah >= 0 ? '▲ +' : '▼ −'}${esc(fmt(Math.abs(ah), C))}</b> ${ah >= 0 ? 'ahorrado' : 'de déficit'} este mes en ${NOM_MON[C]}` : `Sin movimientos en ${NOM_MON[C]} este mes`;
}
function irSlide(i) {
  const carr = $('#heroCarr'); const n = carr.children.length; if (!n) return;
  heroIdx = Math.max(0, Math.min(n - 1, i));
  carr.scrollTo({left: heroIdx * carr.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}

/* ----- pagos recurrentes ----- */
const TIPOS_REC = [['renta', 'Renta y vivienda'], ['suscripcion', 'Suscripciones'], ['servicio', 'Servicios'], ['otro', 'Otros recurrentes']];
const CAT_REC = {renta: 'Vivienda', suscripcion: 'Suscripciones', servicio: 'Servicios', otro: 'Otros'};
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const monRec = r => cta(r.cuenta)?.moneda || r.moneda || 'PEN';
const periodo = (r, d = new Date()) => r.frecuencia === 'anual' ? String(d.getFullYear()) : d.getFullYear() + '-' + pad(d.getMonth() + 1);
function pagado(r) {
  const per = periodo(r);
  if ((r.pagos || []).includes(per)) return true;
  const n = norm(r.nombre);
  return S.movs.some(m => m.tipo === 'gasto' && m.fecha.startsWith(per) && m.cuenta === r.cuenta &&
    (norm(m.desc).includes(n) || n.includes(norm(m.desc))) && Math.abs(m.monto - r.monto) <= Math.max(1, r.monto * 0.15));
}
function vence(r) {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const fecha = (y, mo) => new Date(y, mo, Math.min(+r.dia || 1, new Date(y, mo + 1, 0).getDate()));
  const p = pagado(r);
  let d;
  if (r.frecuencia === 'anual') {
    d = fecha(h.getFullYear() + (p ? 1 : 0), (+r.mes || 1) - 1);
    if (!p && (d - h) / 864e5 < -31) d = fecha(h.getFullYear() + 1, (+r.mes || 1) - 1); // ya pasó hace tiempo: toca el próximo año
  }
  else d = fecha(h.getFullYear(), h.getMonth() + (p ? 1 : 0));
  return {p, d, dias: Math.round((d - h) / 864e5)};
}
function estadoRec(r) {
  const v = vence(r), f = v.d.getDate() + ' ' + MESES_C[v.d.getMonth()];
  if (v.p) return `<span class="estado ok">Pagado</span> próximo ${f}`;
  if (v.dias < 0) return `<span class="estado venc">Vencido hace ${-v.dias} ${v.dias === -1 ? 'día' : 'días'}</span>`;
  if (v.dias === 0) return `<span class="estado prox">Vence hoy</span>`;
  return v.dias <= 7 ? `<span class="estado prox">Vence en ${v.dias} ${v.dias === 1 ? 'día' : 'días'}</span> ${f}` : `Vence el ${f}`;
}
const mensualRec = r => r.frecuencia === 'anual' ? r.monto / 12 : r.monto;

/* ----- inicio ----- */
function vInicio() {
  const C = MON();
  const ym = hoy().slice(0, 7), r = resumenMes(ym, C);
  const cats = Object.entries(r.porCat).sort((a, b) => b[1] - a[1]);
  const delC = m => monDe(m) === C;

  // semana actual (lunes a domingo) frente a la anterior
  const d0 = new Date(); d0.setDate(d0.getDate() - (d0.getDay() + 6) % 7);
  const dias = [...Array(7)].map((_, i) => { const x = new Date(d0); x.setDate(d0.getDate() + i); return isoD(x); });
  const semPrev = [...Array(7)].map((_, i) => { const x = new Date(d0); x.setDate(d0.getDate() - 7 + i); return isoD(x); });
  const gastoDe = f => S.movs.filter(m => m.tipo === 'gasto' && delC(m) && f(m.fecha)).reduce((s, m) => s + m.monto, 0);
  const porDia = dias.map(d => gastoDe(f => f === d));
  const totSem = porDia.reduce((a, b) => a + b, 0), totPrev = gastoDe(f => semPrev.includes(f));
  const maxD = Math.max(1, ...porDia), hoyS = hoy(), dif = totSem - totPrev;

  // presupuesto
  const fin = new Date(), ultDia = new Date(fin.getFullYear(), fin.getMonth() + 1, 0).getDate(), quedan = ultDia - fin.getDate();
  const P = S.presupuestos[C] || {total: 0, cats: {}};
  const limites = Object.entries(P.cats || {}).filter(([, v]) => +v > 0);
  const total = +P.total || limites.reduce((s, [, v]) => s + +v, 0);
  const barra = (g, lim) => `<div class="progreso"><u class="${g > lim ? 'over' : ''}" style="width:${Math.min(100, g / lim * 100).toFixed(1)}%"></u></div>`;
  const secPres = total ? `<div class="panel pad">
      <span class="soft">Te queda por gastar</span>
      <div class="grande num ${total - r.g < 0 ? 'neg' : ''}">${esc(fmt(total - r.g, C))}</div>
      <span class="soft">Gastado <b class="num">${esc(fmt(r.g, C))}</b> de <b class="num">${esc(fmt(total, C))}</b> · quedan ${quedan} ${quedan === 1 ? 'día' : 'días'}</span>
      ${barra(r.g, total)}
      ${limites.map(([c, lim]) => { const g = r.porCat[c] || 0; return `<div class="pres">${chip(c)}<div class="t"><div class="fl"><b>${esc(c)}</b>
        <span class="num ${g > lim ? 'neg' : 'soft'}">${esc(fmt(g, C))} / ${esc(fmt(+lim, C))}</span></div>${barra(g, +lim)}</div></div>`; }).join('')}
    </div>`
    : `<div class="panel pad"><p style="margin:0">Define cuánto quieres gastar al mes en ${NOM_MON[C]}, en total y por categoría.</p>
      <div class="btns"><button type="button" class="btn" data-acc="editarPres">Crear presupuesto</button></div></div>`;

  // recurrentes
  const recs = S.recurrentes.filter(x => monRec(x) === C);
  const mensual = recs.reduce((s, x) => s + mensualRec(x), 0);
  const pend = recs.filter(x => !vence(x).p && (x.frecuencia !== 'anual' || +x.mes === fin.getMonth() + 1));
  const secRec = recs.length ? `<div class="panel pad resrec"><div><span class="soft">Al mes</span><b class="num">${esc(fmt(mensual, C))}</b></div>
      <div><span class="soft">Pendiente este mes</span><b class="num ${pend.length ? '' : 'pos'}">${pend.length ? esc(fmt(pend.reduce((s, x) => s + x.monto, 0), C)) : 'Todo pagado'}</b></div></div>
    ${TIPOS_REC.map(([k, t]) => { const l = recs.filter(x => x.tipo === k).sort((a, b) => vence(a).d - vence(b).d); return l.length ? `<p class="dia">${esc(t)}</p><div class="panel">${l.map(x => `
      <div class="fila" data-rec="${esc(x.id)}">${chip(x.cat || CAT_REC[x.tipo])}<div class="t"><b>${esc(x.nombre)}</b><small>${estadoRec(x)}</small></div>
      <div class="m num">${esc(fmt(x.monto, C))}<small class="soft" style="display:block">${x.frecuencia === 'anual' ? 'al año' : 'al mes'}</small></div></div>`).join('')}</div>` : ''; }).join('')}`
    : `<div class="panel pad"><p style="margin:0">Registra tu renta, suscripciones y servicios para saber cuánto se va cada mes y qué falta pagar.</p>
      <div class="btns"><button type="button" class="btn" data-acc="nuevoRec">Agregar pago recurrente</button></div></div>`;

  const meses = []; const dm = new Date(); dm.setDate(1);
  for (let i = 5; i >= 0; i--) { const x = new Date(dm.getFullYear(), dm.getMonth() - i, 1); meses.push(x.getFullYear() + '-' + pad(x.getMonth() + 1)); }
  const serie = meses.map(k => ({k, ...resumenMes(k, C)}));
  const maxS = Math.max(1, ...serie.flatMap(s => [s.g, s.n]));
  const ultimos = S.movs.filter(delC).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 5);
  const mesTxt = MESES_C[fin.getMonth()];

  $('#v-inicio').innerHTML = `
    <div class="cab"><h2>Movimientos recientes</h2><a href="#movimientos">Ver todo</a></div>
    <div class="panel">${ultimos.length ? ultimos.map(filaMov).join('') : `<p class="vacio">Sin movimientos en ${NOM_MON[C]}.</p>`}</div>
    <div class="cab"><h2>Presupuesto de ${esc(mesTxt)}</h2>${total ? '<button type="button" data-acc="editarPres">Editar</button>' : ''}</div>
    ${secPres}
    <div class="cab"><h2>Pagos recurrentes</h2>${recs.length ? '<button type="button" data-acc="nuevoRec">+ Agregar</button>' : ''}</div>
    ${secRec}
    <div class="cab"><h2>Análisis</h2></div>
    <div class="tiles">
      <div class="tile"><span>Gastado esta semana</span><b class="num">${esc(fmt(totSem, C))}</b>
        <span class="sub ${dif > 0 ? 'neg' : 'pos'}">${totPrev || totSem ? (dif > 0 ? '▲ ' : '▼ ') + esc(fmt(Math.abs(dif), C)) + ' vs. sem. pasada' : '&nbsp;'}</span>
        <div class="semana">${porDia.map((v, i) => `<i class="${dias[i] > hoyS ? 'fut' : ''}" title="${esc(fmt(v, C))}"><u style="height:${(v / maxD * 100).toFixed(1)}%"></u></i>`).join('')}</div></div>
      <div class="tile"><span>Ingresos de ${esc(mesTxt)}</span><b class="num pos">${esc(fmt(r.n, C))}</b>
        <span class="sub">Gastos <span class="num">${esc(fmt(r.g, C))}</span></span>
        <div class="progreso"><u style="width:${r.n ? Math.min(100, r.g / r.n * 100).toFixed(1) : 0}%"></u></div>
        <span class="sub" style="margin-top:6px">${r.n ? Math.round(r.g / r.n * 100) + '% de lo ingresado' : 'Sin ingresos aún'}</span></div>
    </div>
    <div class="cab"><h2>Gastos por categoría</h2><span class="soft num">${esc(mesTxt)} · ${esc(fmt(r.g, C))}</span></div>
    <div class="panel">${cats.length ? cats.map(([c, v]) => `<div class="fila" data-cat="${esc(c)}">${chip(c)}
      <div class="t"><b>${esc(c)}</b><small>${r.cuantos[c]} ${r.cuantos[c] === 1 ? 'movimiento' : 'movimientos'} · ${(v / r.g * 100).toFixed(0)}%</small></div>
      <div class="m num">${esc(fmt(v, C))}</div></div>`).join('') : `<p class="vacio">Aún no hay gastos en ${NOM_MON[C]} este mes.</p>`}</div>
    <div class="cab"><h2>Últimos 6 meses</h2></div>
    <div class="panel pad">
      <div class="meses">${serie.map(s => `<div><div class="pr">
        <i class="in" style="height:${(s.n / maxS * 100).toFixed(1)}%" title="Ingresos ${esc(fmt(s.n, C))}"></i>
        <i class="out" style="height:${(s.g / maxS * 100).toFixed(1)}%" title="Gastos ${esc(fmt(s.g, C))}"></i></div><small>${esc(mesNombre(s.k))}</small></div>`).join('')}</div>
      <div class="leyenda"><span><i style="background:var(--lav)"></i>Ingresos</span><span><i style="background:var(--acc)"></i>Gastos</span></div>
    </div>`;
}

/* ----- hojas de presupuesto y recurrentes ----- */
function hojaPres() {
  const C = MON(), P = S.presupuestos[C] || {total: 0, cats: {}};
  abrir(`<h3>Presupuesto mensual en ${NOM_MON[C]}</h3>
    <p class="soft">Deja en blanco lo que no quieras limitar. Si no pones un total, se usa la suma de las categorías.</p>
    <label for="pTot">Total del mes</label><input id="pTot" name="total" inputmode="decimal" placeholder="Sin límite" value="${+P.total || ''}">
    <div class="prescats">${CATS_GASTO.map((c, i) => `<label for="pc${i}">${esc(c)}</label><input id="pc${i}" name="c${i}" inputmode="decimal" placeholder="—" value="${+(P.cats || {})[c] || ''}">`).join('')}</div>
    ${pie(false)}`, d => {
    const cats = {};
    CATS_GASTO.forEach((c, i) => { const v = num(d['c' + i]); if (v > 0) cats[c] = v; });
    const t = num(d.total);
    S.presupuestos[C] = {total: t > 0 ? t : 0, cats};
    toast('Presupuesto guardado');
  });
}
function hojaRec(x) {
  if (!S.cuentas.length) { toast('Primero agrega una cuenta'); location.hash = 'cuentas'; return; }
  const n = !x; const C = MON();
  x = x || {tipo: 'suscripcion', frecuencia: 'mensual', dia: new Date().getDate(), mes: new Date().getMonth() + 1,
    cuenta: (S.cuentas.find(c => c.moneda === C && c.tipo === 'credito') || S.cuentas.find(c => c.moneda === C) || S.cuentas[0]).id};
  const yaPagado = !n && vence(x).p;
  abrir(`<h3>${n ? 'Nuevo pago recurrente' : 'Pago recurrente'}</h3>
    ${n ? '' : `<p class="soft">${estadoRec(x)}</p>`}
    <label for="rNom">Nombre</label><input id="rNom" name="nombre" required value="${esc(x.nombre || '')}" placeholder="Alquiler, Netflix, Luz del Sur…" ${n ? 'autofocus' : ''}>
    <div class="dos"><div><label for="rTipo">Tipo</label><select id="rTipo" name="tipo">${opts(TIPOS_REC, x.tipo)}</select></div>
    <div><label for="rMonto">Monto</label><input id="rMonto" name="monto" inputmode="decimal" required value="${x.monto ?? ''}" placeholder="0.00"></div></div>
    <label for="rCta">Se paga desde</label><select id="rCta" name="cuenta">${optCtas(x.cuenta)}</select>
    <div class="dos"><div><label for="rFrec">Frecuencia</label><select id="rFrec" name="frecuencia">${opts([['mensual', 'Mensual'], ['anual', 'Anual']], x.frecuencia)}</select></div>
    <div><label for="rDia">Día de pago</label><input id="rDia" name="dia" type="number" min="1" max="31" inputmode="numeric" required value="${esc(x.dia)}"></div></div>
    <div id="bMes" ${x.frecuencia === 'anual' ? '' : 'hidden'}><label for="rMes">Mes (pagos anuales)</label><select id="rMes" name="mes">${opts(MESES_C.map((m, i) => [String(i + 1), m[0].toUpperCase() + m.slice(1)]), String(x.mes || 1))}</select></div>
    <label for="rCat">Categoría del gasto</label><select id="rCat" name="cat">${opts(CATS_GASTO.map(c => [c, c]), x.cat || CAT_REC[x.tipo])}</select>
    <div class="btns"><button class="btn" value="ok">Guardar</button>
    ${n || yaPagado ? '' : '<button class="btn acc2" value="pagar">Registrar pago de hoy</button>'}
    <button class="btn sec" value="cancelar" formnovalidate>Cancelar</button>${n ? '' : '<button class="btn peligro" value="borrar" formnovalidate>Borrar</button>'}</div>`, (d, acc) => {
    if (acc === 'borrar') { S.recurrentes = S.recurrentes.filter(y => y.id !== x.id); toast('Pago recurrente borrado'); return; }
    const monto = Math.abs(num(d.monto));
    if (!monto) { toast('Escribe un monto válido'); return false; }
    const obj = n ? {id: uid(), pagos: []} : x;
    Object.assign(obj, {nombre: d.nombre.trim(), tipo: d.tipo, monto, cuenta: d.cuenta, moneda: cta(d.cuenta)?.moneda,
      frecuencia: d.frecuencia, dia: Math.min(31, Math.max(1, +d.dia || 1)), mes: +d.mes || 1, cat: d.cat});
    if (n) S.recurrentes.push(obj);
    if (acc === 'pagar') {
      const m = {id: uid(), fecha: hoy(), desc: obj.nombre, monto: obj.monto, cuenta: obj.cuenta, tipo: 'gasto', cat: obj.cat, origen: 'recurrente', medio: medioDef(obj.cuenta)};
      m.k = llave(m); S.movs.push(m);
      (obj.pagos ||= []).push(periodo(obj));
      toast('Pago registrado');
    } else toast('Guardado');
  });
  $('#rFrec').addEventListener('change', e => { $('#bMes').hidden = e.target.value !== 'anual'; });
  $('#rTipo').addEventListener('change', e => { $('#rCat').value = CAT_REC[e.target.value]; });
}

function filaMov(m) {
  const c = cta(m.cuenta);
  const tr = m.tipo === 'transfer';
  const signo = m.tipo === 'ingreso' ? '+' : tr ? '' : '−';
  const sub = tr ? `${esc(c?.nombre || '?')} → ${esc(cta(m.destino)?.nombre || '?')}` : `${esc(fDia(m.fecha))} · ${esc(c?.nombre || 'Sin cuenta')}`;
  return `<div class="fila" data-mov="${esc(m.id)}">
    ${chip(tr ? 'Transferencia' : m.cat, tr ? '#9295a1' : null)}
    <div class="t"><b>${esc(m.desc)}</b><small>${sub}${medioTxt(m) ? ' · ' + esc(medioTxt(m)) : m.origen === 'import' ? ' · importado' : ''}</small></div>
    <div class="m num ${m.tipo === 'ingreso' ? 'pos' : ''}">${signo}${esc(fmt(m.monto, c?.moneda))}<small class="soft" style="display:block">${esc(tr ? 'Transferencia' : m.cat)}</small></div></div>`;
}

function vMovs() {
  const meses = [...new Set(S.movs.map(m => mesDe(m.fecha)))].sort().reverse();
  const q = filtro.q.toLowerCase();
  const lista = S.movs.filter(m => (!filtro.mes || mesDe(m.fecha) === filtro.mes) &&
    (!q || (m.desc + ' ' + m.cat + ' ' + (cta(m.cuenta)?.nombre || '') + ' ' + medioTxt(m)).toLowerCase().includes(q)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  let html = '', dia = '', g = 0, n = 0;
  for (const m of lista) {
    if (m.tipo === 'gasto') g += valPEN(m);
    if (m.tipo === 'ingreso') n += valPEN(m);
    if (m.fecha !== dia) { if (dia) html += '</div>'; dia = m.fecha; html += `<p class="dia">${esc(fDia(m.fecha))}</p><div class="panel">`; }
    html += filaMov(m);
  }
  if (dia) html += '</div>';
  $('#v-movimientos').innerHTML = titulo('Actividad', `${lista.length} movimientos · <span class="neg">−${esc(fmt(g))}</span> · <span class="pos">+${esc(fmt(n))}</span>`) + `
    <label class="busca" for="q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>
      <input id="q" type="search" placeholder="Buscar comercio, categoría o cuenta" value="${esc(filtro.q)}" aria-label="Buscar"></label>
    <div class="chips" role="tablist">${[['', 'Todo'], ...meses.map(k => [k, mesNombre(k)])].map(([k, t]) => `<button type="button" data-mes="${esc(k)}" class="${k === filtro.mes ? 'on' : ''}">${esc(t[0].toUpperCase() + t.slice(1))}</button>`).join('')}</div>
    <div id="listaMovs">${html || '<p class="vacio">No hay movimientos con ese filtro.</p>'}</div>`;
}

const claseTarjeta = c => c.tipo === 'credito' ? 't-credito' : (c.tipo === 'efectivo' || c.tipo === 'billetera') ? 't-efectivo' : c.moneda === 'USD' ? 't-usd' : 't-ahorro';

function vCuentas() {
  const t = totales();
  const grupos = {};
  for (const c of S.cuentas) (grupos[c.tipo] ||= []).push(c);
  $('#v-cuentas').innerHTML = titulo('Cuentas', `Disponible ${esc(fmt(t.activos))} · Deuda ${esc(fmt(-t.deudas))}`) + `
    <div class="carrusel" id="carr">${S.cuentas.map(c => {
      const s = saldo(c);
      return `<button type="button" class="tarjeta ${claseTarjeta(c)}" data-cta="${esc(c.id)}">
        <div class="arr"><span>${esc(c.banco || 'Propia')}</span><span>${esc(TIPOS_CTA[c.tipo])}</span></div>
        <div class="abj"><span>${esc(c.nombre)}</span><b class="num">${esc(fmt(s, c.moneda))}</b></div></button>`;
    }).join('')}<button type="button" class="tarjeta t-nueva" data-acc="nuevaCuenta">+ Nueva cuenta</button></div>
    <div class="flechas"><button type="button" data-acc="carrIzq" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
      <button type="button" data-acc="carrDer" aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>
    ${Object.keys(TIPOS_CTA).filter(k => grupos[k]).map(k => `<div class="cab"><h2>${esc(TIPOS_CTA[k])}</h2></div><div class="panel">${grupos[k].map(c => {
      const s = saldo(c);
      return `<div class="fila" data-cta="${esc(c.id)}"><div class="chip ${claseTarjeta(c)}" style="color:#fff;font-weight:700;font-size:15px">${esc((c.banco || c.nombre)[0] || '?')}</div>
      <div class="t"><b>${esc(c.nombre)}</b><small>${esc(c.banco || TIPOS_CTA[c.tipo])}${c.moneda === 'USD' ? ' · ≈ ' + esc(fmt(aPEN(s, 'USD'))) : ''}</small></div>
      <div class="m num ${s < 0 ? 'neg' : ''}">${esc(fmt(s, c.moneda))}</div></div>`;
    }).join('')}</div>`).join('') || '<p class="vacio">Agrega tus cuentas de banco, tarjetas y efectivo.</p>'}`;
  const carr = $('#carr');
  carr.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); moverCarr(e.key === 'ArrowRight' ? 1 : -1); } });
}
function moverCarr(dir) {
  const carr = $('#carr'); if (!carr) return;
  const w = carr.firstElementChild?.getBoundingClientRect().width || 300;
  carr.scrollBy({left: dir * (w + 12), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}

const COL_INV = {'Depósito a plazo': '#635bff', 'Fondo mutuo': '#a69bff', 'Acciones / ETF': '#4fa3ff', 'AFP': '#31d6b0', 'Bonos': '#7b8cff', 'Cripto': '#c8b6ff', 'Inmueble': '#5ec8e5', 'Otro': '#9295a1'};
function spark(i) {
  const h = (i.hist || []).map(x => +x.v).filter(v => !isNaN(v));
  if (h.length < 2) return '';
  const mn = Math.min(...h), mx = Math.max(...h), r = mx - mn || 1;
  const pts = h.map((v, k) => (k / (h.length - 1) * 62 + 1).toFixed(1) + ',' + (26 - (v - mn) / r * 24).toFixed(1)).join(' ');
  return `<svg class="spark" viewBox="0 0 64 28" aria-hidden="true"><polyline points="${pts}" stroke="${h.at(-1) >= h[0] ? 'var(--pos)' : 'var(--neg)'}"/></svg>`;
}
function vInv() {
  let ap = 0, va = 0; const porTipo = {};
  for (const i of S.inv) { const v = aPEN(+i.valor || 0, i.moneda); ap += aPEN(+i.aportado || 0, i.moneda); va += v; porTipo[i.tipo] = (porTipo[i.tipo] || 0) + v; }
  const gan = va - ap, pct = ap ? gan / ap * 100 : 0;
  const tipos = Object.entries(porTipo).sort((a, b) => b[1] - a[1]);
  $('#v-inversiones').innerHTML = `<div class="titulo"><p class="soft">Inversiones · valor actual</p><h1 class="monto" style="font-size:clamp(38px,11vw,50px);margin-top:4px">${montoHTML(va)}</h1>
      ${S.inv.length ? `<span class="chipdelta ${gan >= 0 ? 'pos' : 'neg'}">${gan >= 0 ? '▲ +' : '▼ −'}${esc(fmt(Math.abs(gan)))} · ${pct.toFixed(2)}%</span> <span class="soft">sobre ${esc(fmt(ap))} aportados</span>` : ''}</div>
    ${tipos.length ? `<div class="panel pad" style="margin-top:20px"><div class="mezcla" style="margin-top:0">${tipos.map(([k, v]) => `<i style="width:${(v / va * 100).toFixed(1)}%;background:${COL_INV[k] || '#9295a1'}" title="${esc(k)}"></i>`).join('')}</div>
      ${tipos.map(([k, v]) => `<div class="fila" style="cursor:default;padding:8px 0"><i style="width:10px;height:10px;border-radius:50%;background:${COL_INV[k] || '#9295a1'}"></i><div class="t">${esc(k)}</div><div class="m num">${(v / va * 100).toFixed(1)}%</div></div>`).join('')}</div>` : ''}
    <div class="cab"><h2>Posiciones</h2><button type="button" data-acc="nuevaInv">+ Agregar</button></div>
    <div class="panel">${S.inv.length ? S.inv.map(i => {
      const g = (+i.valor || 0) - (+i.aportado || 0), p = i.aportado ? g / i.aportado * 100 : 0;
      return `<div class="fila" data-inv="${esc(i.id)}"><div class="chip" style="background:color-mix(in srgb,${COL_INV[i.tipo] || '#9295a1'} 18%,transparent);color:${COL_INV[i.tipo] || '#9295a1'}"><svg viewBox="0 0 24 24"><path d="${ICON.Intereses}"/></svg></div>
        <div class="t"><b>${esc(i.nombre)}</b><small>${esc(i.entidad || i.tipo)} · act. ${esc(fDia(i.act || hoy()))}</small></div>${spark(i)}
        <div class="m num">${esc(fmt(i.valor, i.moneda))}<small class="${g >= 0 ? 'pos' : 'neg'}" style="display:block">${g >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}%</small></div></div>`;
    }).join('') : '<p class="vacio">Registra depósitos a plazo, fondos mutuos, AFP, acciones…</p>'}</div>`;
}

function vMas() {
  $('#v-mas').innerHTML = titulo('Más', 'Apariencia, importar, ajustes y respaldo') + `
    <div class="cab"><h2>Apariencia</h2></div>
    <div class="panel pad">
      <label id="lModo" style="margin-top:0">Modo</label>
      <div class="seg" role="radiogroup" aria-labelledby="lModo">${[['auto', 'Automático'], ['claro', 'Día'], ['oscuro', 'Noche']].map(([v, t]) => `<button type="button" role="radio" data-modo="${v}" class="${tema.modo === v ? 'on' : ''}" aria-checked="${tema.modo === v}">${t}</button>`).join('')}</div>
      <p class="soft" style="margin:6px 0 0">Automático sigue el modo de tu iPhone.</p>
      <label id="lPal">Color de acento</label>
      <div class="paletas" role="radiogroup" aria-labelledby="lPal">${Object.entries(PALETAS).map(([k, p]) => `<button type="button" role="radio" data-paleta="${k}" class="${tema.paleta === k ? 'on' : ''}" aria-checked="${tema.paleta === k}"><i style="background:linear-gradient(135deg,${p.acc},${p.lav})"></i>${p.n}</button>`).join('')}</div>
    </div>
    <div class="cab"><h2>Pagos con Apple Pay</h2></div>
    <div class="panel pad">
      <p style="margin:0">El atajo del iPhone guarda cada pago en un archivo. Ábrelo aquí para registrarlos.</p>
      <label for="fAP">Archivo del atajo (pagos-applepay.txt)</label>
      <input id="fAP" type="file" accept=".txt,.csv,text/plain">
      <label for="tAP">O pega las líneas aquí</label>
      <textarea id="tAP" placeholder="2026-12-20 13:05; Wong Benavides; S/ 86.40; Visa Interbank"></textarea>
      <div class="btns"><button type="button" class="btn" data-acc="procesarAP">Revisar pagos</button>
      <button type="button" class="btn sec" data-acc="guiaAP">Cómo crear el atajo</button></div>
    </div>
    <div class="cab"><h2>Estado de cuenta del banco</h2></div>
    <div class="panel pad">
      <p style="margin:0">Descarga los movimientos desde tu banca por internet (BCP, Interbank, BBVA, Scotiabank…) en Excel o CSV y ábrelos aquí.</p>
      <label for="fEC">Archivo .xlsx, .xls o .csv</label>
      <input id="fEC" type="file" accept=".csv,.xlsx,.xls,.txt">
    </div>
    <div class="cab"><h2>Ajustes</h2></div>
    <div class="panel pad">
      <label for="tc" style="margin-top:0">Tipo de cambio (S/ por US$)</label>
      <input id="tc" type="number" inputmode="decimal" step="0.001" value="${esc(S.tc)}">
      <p class="soft" style="margin:6px 0 0">El presupuesto mensual y los pagos recurrentes se editan desde Inicio.</p>
      <label for="reglas">Categorías automáticas (palabra=Categoría, una por línea)</label>
      <textarea id="reglas" rows="8">${esc(S.reglas)}</textarea>
      <div class="btns"><button type="button" class="btn" data-acc="guardarAjustes">Guardar ajustes</button>
      <button type="button" class="btn sec" data-acc="recategorizar">Recategorizar todo</button></div>
    </div>
    <div class="cab"><h2>Seguridad</h2></div>
    <div class="panel pad">
      <p style="margin:0">Tus datos están <b>cifrados</b> en este teléfono con tu código. La app se bloquea sola si la dejas más de 1 minuto o pasan 5 minutos sin usarla.</p>
      <div class="btns"><button type="button" class="btn" data-acc="bloquear">Bloquear ahora</button>
      <button type="button" class="btn sec" data-acc="cambiarCodigo">Cambiar código</button></div>
    </div>
    <div class="cab"><h2>Respaldo</h2></div>
    <div class="panel pad">
      <p class="soft" style="margin:0">Tus datos solo existen en este teléfono. Descarga un respaldo cada cierto tiempo y guárdalo en Archivos o iCloud Drive. El respaldo va cifrado: para restaurarlo necesitarás el código que tenías al crearlo.</p>
      <div class="btns"><button type="button" class="btn" data-acc="descargar">Descargar respaldo</button>
      <button type="button" class="btn sec" data-acc="copiar">Copiar respaldo</button></div>
      <label for="fRes">Restaurar desde un respaldo (.json)</label>
      <input id="fRes" type="file" accept=".json,application/json,text/plain">
      <div class="btns"><button type="button" class="btn peligro" data-acc="borrarTodo">Borrar todos los datos</button></div>
    </div>`;
}

/* ---------- hojas (formularios) ---------- */
const hoja = $('#hoja'), form = $('#hojaForm');
let alGuardar = null;
function abrir(html, fn) {
  form.innerHTML = html; alGuardar = fn;
  hoja.showModal();
  form.querySelector('[autofocus]')?.focus();
}
function cerrar() { hoja.close(); alGuardar = null; }
form.addEventListener('submit', e => {
  e.preventDefault();
  const btn = e.submitter;
  if (btn?.value === 'cancelar') return cerrar();
  if (btn?.value === 'borrar') {
    if (btn.dataset.seguro !== '1') { btn.dataset.seguro = '1'; btn.textContent = 'Toca otra vez para borrar'; return; }
  }
  const datos = Object.fromEntries(new FormData(form));
  if (alGuardar && alGuardar(datos, btn?.value) === false) return;
  guardar(); cerrar(); render();
});
hoja.addEventListener('click', e => { if (e.target === hoja) cerrar(); });

const opts = (arr, sel) => arr.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
const optCtas = sel => opts(S.cuentas.map(c => [c.id, c.nombre + (c.banco ? ' · ' + c.banco : '') + (c.moneda === 'USD' ? ' (US$)' : '')]), sel);
const pie = borrar => `<div class="btns"><button class="btn acc" value="ok">Guardar</button><button class="btn sec" value="cancelar" formnovalidate>Cancelar</button>${borrar ? '<button class="btn peligro" value="borrar" formnovalidate>Borrar</button>' : ''}</div>`;

const TIPOS_MOV = [['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['transfer', 'Transferencia']];
function hojaMov(m) {
  if (!S.cuentas.length) { toast('Primero agrega una cuenta'); vista = 'cuentas'; location.hash = 'cuentas'; return render(); }
  const n = !m?.id, uno0 = !n || !!m?.tipo0;
  if (n) { const c0 = (S.cuentas.find(c => c.moneda === MON()) || S.cuentas[0]).id; m = {tipo: m?.tipo || 'gasto', fecha: hoy(), cuenta: c0, cat: 'Otros', destino: S.cuentas.find(c => c.id !== c0)?.id}; }
  let tipo = m.tipo, medio = m.medio || (m.origen === 'applepay' ? 'applepay' : medioDef(m.cuenta)), medioTocado = !n;
  const catsHtml = t => opts((t === 'ingreso' ? CATS_ING : CATS_GASTO).map(c => [c, c]), m.cat);
  abrir(`<h3>${n ? 'Nuevo movimiento' : 'Editar movimiento'}</h3>
    <div class="tiposel ${uno0 ? 'uno' : ''}" id="segTipo" data-t="${esc(tipo)}">${TIPOS_MOV.map(([v, t]) => `<button type="button" data-t="${v}" class="${v === tipo ? 'on' : ''}" aria-pressed="${v === tipo}">${t}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button>`).join('')}</div>
    <input type="hidden" name="tipo" value="${esc(tipo)}">
    <label for="mMonto">Monto</label><input id="mMonto" class="importe num" name="monto" inputmode="decimal" required value="${m.monto ?? ''}" ${n ? 'autofocus' : ''} placeholder="0.00">
    <label for="mDesc">Descripción</label><input id="mDesc" name="desc" required value="${esc(m.desc || '')}" placeholder="Comercio o concepto">
    <div id="bMedio" ${tipo === 'gasto' ? '' : 'hidden'}><label id="lMedio">Forma de pago</label>
      <div class="medios" role="radiogroup" aria-labelledby="lMedio">${MEDIOS.map(([v, t, d]) => `<button type="button" role="radio" data-medio="${v}" aria-checked="${v === medio}" class="${v === medio ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${t}</button>`).join('')}</div>
      <input type="hidden" name="medio" value="${esc(medio)}"></div>
    <label for="mCta" id="lCta">${tipo === 'transfer' ? 'Desde la cuenta' : 'Cuenta'}</label><select id="mCta" name="cuenta">${optCtas(m.cuenta)}</select>
    <div id="bDest" ${tipo === 'transfer' ? '' : 'hidden'}><label for="mDest">Hacia la cuenta</label><select id="mDest" name="destino">${optCtas(m.destino)}</select></div>
    <div id="bCat" ${tipo === 'transfer' ? 'hidden' : ''}><label for="mCat">Categoría</label><select id="mCat" name="cat">${catsHtml(tipo)}</select></div>
    <label for="mFecha">Fecha</label><input id="mFecha" type="date" name="fecha" required value="${esc(m.fecha)}">
    ${pie(!n)}`, (d, acc) => {
    if (acc === 'borrar') { S.movs = S.movs.filter(x => x.id !== m.id); toast('Movimiento borrado'); return; }
    const monto = Math.abs(num(d.monto));
    if (!monto) { toast('Escribe un monto válido'); return false; }
    if (d.tipo === 'transfer' && d.destino === d.cuenta) { toast('Elige dos cuentas distintas'); return false; }
    const nuevo = {id: m.id || uid(), fecha: d.fecha, desc: d.desc.trim(), monto, cuenta: d.cuenta, tipo: d.tipo,
      cat: d.tipo === 'transfer' ? 'Transferencia' : d.cat, destino: d.tipo === 'transfer' ? d.destino : undefined,
      medio: d.tipo === 'gasto' ? d.medio : undefined, origen: m.origen || 'manual'};
    nuevo.k = llave(nuevo);
    if (n) S.movs.push(nuevo); else S.movs[S.movs.findIndex(x => x.id === m.id)] = nuevo;
    toast('Guardado');
  });
  /* selector de tipo: 1 toque elige y ocupa todo el ancho; otro toque vuelve a mostrar los 3 */
  const seg = $('#segTipo');
  seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (seg.classList.contains('uno')) { seg.classList.remove('uno'); return; }
    tipo = b.dataset.t; form.tipo.value = tipo; seg.dataset.t = tipo;
    seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    seg.classList.add('uno');
    $('#bCat').hidden = tipo === 'transfer'; $('#bDest').hidden = tipo !== 'transfer'; $('#bMedio').hidden = tipo !== 'gasto';
    $('#lCta').textContent = tipo === 'transfer' ? 'Desde la cuenta' : 'Cuenta';
    if (tipo !== 'transfer') $('#mCat').innerHTML = catsHtml(tipo);
  });
  const ponMedio = v => { medio = v; form.medio.value = v; document.querySelectorAll('.medios button').forEach(x => { x.classList.toggle('on', x.dataset.medio === v); x.setAttribute('aria-checked', x.dataset.medio === v); }); };
  $('.medios').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { medioTocado = true; ponMedio(b.dataset.medio); } });
  $('#mCta').addEventListener('change', e => { if (!medioTocado) ponMedio(medioDef(e.target.value)); });
  if (n) $('#mDesc').addEventListener('change', e => {
    const c = categorizar(e.target.value, S.reglas, tipo);
    if ([...$('#mCat').options].some(o => o.value === c)) $('#mCat').value = c;
  });
}

function hojaCuenta(c) {
  const n = !c; c = c || {tipo: 'ahorro', moneda: 'PEN', saldo0: 0};
  abrir(`<h3>${n ? 'Nueva cuenta' : 'Editar cuenta'}</h3>
    <label for="cNom">Nombre</label><input id="cNom" name="nombre" required value="${esc(c.nombre || '')}" placeholder="Ahorros sueldo" ${n ? 'autofocus' : ''}>
    <div class="dos"><div><label for="cBanco">Banco</label><input id="cBanco" name="banco" value="${esc(c.banco || '')}" placeholder="BCP" list="bancos"></div>
    <div><label for="cTipo">Tipo</label><select id="cTipo" name="tipo">${opts(Object.entries(TIPOS_CTA), c.tipo)}</select></div></div>
    <datalist id="bancos">${['BCP','Interbank','BBVA','Scotiabank','BanBif','Banco Pichincha','Caja Arequipa','Caja Huancayo','Yape','Plin','Mibanco','Banco de la Nación'].map(b => `<option value="${b}">`).join('')}</datalist>
    <div class="dos"><div><label for="cMon">Moneda</label><select id="cMon" name="moneda">${opts([['PEN', 'Soles (S/)'], ['USD', 'Dólares (US$)']], c.moneda)}</select></div>
    <div><label for="cSaldo">Saldo actual</label><input id="cSaldo" name="saldo" inputmode="decimal" value="${n ? '' : saldo(c)}" placeholder="0.00"></div></div>
    <p class="soft">En tarjetas de crédito escribe la deuda en negativo, por ejemplo -1250.</p>
    <label for="cWal">Nombre de la tarjeta en Wallet (para Apple Pay)</label><input id="cWal" name="wallet" value="${esc(c.wallet || '')}" placeholder="Por ejemplo: Visa Interbank">
    ${pie(!n)}`, (d, acc) => {
    if (acc === 'borrar') {
      if (S.movs.some(m => m.cuenta === c.id || m.destino === c.id)) { toast('Esta cuenta tiene movimientos; bórralos primero'); return false; }
      S.cuentas = S.cuentas.filter(x => x.id !== c.id); return;
    }
    const obj = n ? {id: uid(), saldo0: 0} : c;
    Object.assign(obj, {nombre: d.nombre.trim(), banco: d.banco.trim(), tipo: d.tipo, moneda: d.moneda, wallet: d.wallet.trim()});
    if (n) S.cuentas.push(obj);
    const s = num(d.saldo);
    if (!isNaN(s)) obj.saldo0 = Math.round(((+obj.saldo0 || 0) + s - saldo(obj)) * 100) / 100;
    toast('Cuenta guardada');
  });
}

function hojaInv(i) {
  const n = !i; i = i || {tipo: 'Fondo mutuo', moneda: 'PEN'};
  abrir(`<h3>${n ? 'Nueva inversión' : 'Actualizar inversión'}</h3>
    <label for="iNom">Nombre</label><input id="iNom" name="nombre" required value="${esc(i.nombre || '')}" ${n ? 'autofocus' : ''} placeholder="Depósito a plazo 12 meses">
    <div class="dos"><div><label for="iTipo">Tipo</label><select id="iTipo" name="tipo">${opts(TIPOS_INV.map(t => [t, t]), i.tipo)}</select></div>
    <div><label for="iEnt">Entidad</label><input id="iEnt" name="entidad" value="${esc(i.entidad || '')}" placeholder="Caja, SAF, AFP, bróker"></div></div>
    <label for="iMon">Moneda</label><select id="iMon" name="moneda">${opts([['PEN', 'Soles (S/)'], ['USD', 'Dólares (US$)']], i.moneda)}</select>
    <div class="dos"><div><label for="iAp">Total aportado</label><input id="iAp" name="aportado" inputmode="decimal" value="${i.aportado ?? ''}" placeholder="0.00"></div>
    <div><label for="iVal">Valor actual</label><input id="iVal" name="valor" inputmode="decimal" value="${i.valor ?? ''}" placeholder="0.00" ${n ? '' : 'autofocus'}></div></div>
    <p class="soft">Actualiza el valor actual cuando revises tu estado de cuenta (mensual es suficiente).</p>
    ${pie(!n)}`, (d, acc) => {
    if (acc === 'borrar') { S.inv = S.inv.filter(x => x.id !== i.id); return; }
    const obj = n ? {id: uid(), hist: []} : i;
    const valor = num(d.valor), ap = num(d.aportado);
    Object.assign(obj, {nombre: d.nombre.trim(), tipo: d.tipo, entidad: d.entidad.trim(), moneda: d.moneda,
      aportado: isNaN(ap) ? 0 : ap, valor: isNaN(valor) ? (isNaN(ap) ? 0 : ap) : valor, act: hoy()});
    (obj.hist ||= []).push({f: hoy(), v: obj.valor});
    if (n) S.inv.push(obj);
    toast('Inversión guardada');
  });
}

/* ---------- importaciones ---------- */
function cuentaWallet(nombre) {
  const t = String(nombre || '').toLowerCase();
  if (t) for (const c of S.cuentas) {
    const w = (c.wallet || '').toLowerCase();
    if (w && (t.includes(w) || w.includes(t))) return c.id;
  }
  if (t) for (const c of S.cuentas) if (c.banco && t.includes(c.banco.toLowerCase())) return c.id;
  return (S.cuentas.find(c => c.tipo === 'credito') || S.cuentas[0])?.id;
}

function parsearAP(texto) {
  const out = [];
  for (const linea of String(texto).split(/\r?\n/)) {
    if (!linea.trim()) continue;
    const p = linea.split(/\s*[;|\t]\s*/).map(x => x.trim());
    let f, com, imp, tar;
    if (p.length >= 4) [f, com, imp, tar] = p;
    else if (p.length === 3) { if (fecha(p[0]) && /[\/\-]|[a-z]{3}/i.test(p[0]) && !/[S$]/.test(p[0])) [f, com, imp] = p; else [com, imp, tar] = p; }
    else continue;
    const monto = Math.abs(num(imp));
    if (!monto || !com) continue;
    const cuenta = cuentaWallet(tar);
    const mon = monedaDe(imp), c = cta(cuenta);
    let m2 = monto, nota = '';
    if (mon && c && mon !== c.moneda) { m2 = Math.round((mon === 'USD' ? monto * S.tc : monto / S.tc) * 100) / 100; nota = ` (${mon === 'USD' ? 'US$' : 'S/'} ${monto})`; }
    out.push({fecha: fecha(f) || hoy(), desc: com + nota, monto: m2, cuenta, tipo: 'gasto', cat: categorizar(com), origen: 'applepay', medio: 'applepay', tarjeta: tar || ''});
  }
  return out;
}

function hojaRevisar(items, titulo) {
  if (!items.length) { toast('No encontré movimientos en ese contenido'); return; }
  const existentes = new Set(S.movs.map(m => m.k || llave(m)));
  items.forEach(it => { it.id = uid(); it.k = llave(it); it.dup = existentes.has(it.k); existentes.add(it.k); });
  const nuevos = items.filter(i => !i.dup).length;
  const catOpts = sel => opts(CATS_GASTO.concat(CATS_ING).map(c => [c, c]), sel);
  abrir(`<h3>${esc(titulo)}</h3>
    <p class="soft">${items.length} encontrados · ${nuevos} nuevos${items.length - nuevos ? ' · ' + (items.length - nuevos) + ' ya estaban registrados (desmarcados)' : ''}</p>
    <label for="rCta">Asignar todos a la cuenta</label><select id="rCta"><option value="">Mantener la detectada</option>${optCtas('')}</select>
    <div class="prev"><table><tbody>${items.map((it, n) => `<tr>
      <td><input type="checkbox" name="ok${n}" ${it.dup ? '' : 'checked'} aria-label="Importar"></td>
      <td>${esc(fDia(it.fecha))}<br><small class="soft">${esc(cta(it.cuenta)?.nombre || '')}</small></td>
      <td>${esc(it.desc)}<br><select name="cat${n}" aria-label="Categoría" style="min-height:34px;padding:4px 6px;font-size:14px">${catOpts(it.cat)}</select></td>
      <td class="num ${it.tipo === 'ingreso' ? 'pos' : ''}">${it.tipo === 'ingreso' ? '+' : '−'}${esc(fmt(it.monto, cta(it.cuenta)?.moneda))}</td></tr>`).join('')}</tbody></table></div>
    <div class="btns"><button class="btn acc" value="ok">Importar seleccionados</button><button class="btn sec" value="cancelar" formnovalidate>Cancelar</button></div>`,
  d => {
    const forzar = $('#rCta').value;
    let n = 0;
    items.forEach((it, i) => {
      if (!d['ok' + i]) return;
      const m = {id: it.id, fecha: it.fecha, desc: it.desc, monto: it.monto, cuenta: forzar || it.cuenta, tipo: it.tipo, cat: d['cat' + i] || it.cat, origen: it.origen};
      if (CATS_ING.includes(m.cat)) m.tipo = 'ingreso';
      m.k = llave(m); S.movs.push(m); n++;
    });
    if (S.ejemplo) S.ejemplo = false;
    toast(n + ' movimientos importados');
  });
}

async function leerTabla(file) {
  const nombre = file.name.toLowerCase();
  if (/\.xlsx?$/.test(nombre)) {
    if (!window.XLSX) throw new Error('No se pudo cargar el lector de Excel. Conéctate a internet una vez y vuelve a intentar, o usa CSV.');
    const wb = XLSX.read(await file.arrayBuffer(), {type: 'array'});
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, raw: true, defval: ''});
  }
  const t = await file.text();
  const lineas = t.split(/\r?\n/).filter(l => l.trim());
  const sep = [';', '\t', ','].map(s => [s, (lineas.slice(0, 15).join('\n').match(new RegExp(s === '\t' ? '\t' : '\\' + s, 'g')) || []).length]).sort((a, b) => b[1] - a[1])[0][0];
  return lineas.map(l => {
    const out = []; let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out.map(x => x.trim());
  });
}

function hojaMapeo(filas, archivo) {
  // detecta la fila de encabezados: la primera con "fecha" y al menos 3 celdas
  let h = filas.findIndex(r => r.filter(x => String(x).trim()).length >= 3 && r.some(x => /fecha/i.test(String(x))));
  if (h < 0) h = filas.findIndex(r => r.filter(x => String(x).trim()).length >= 3);
  if (h < 0) { toast('No reconocí columnas en el archivo'); return; }
  const cab = filas[h].map((x, i) => String(x).trim() || 'Columna ' + (i + 1));
  const datos = filas.slice(h + 1).filter(r => r.some(x => String(x).trim()));
  const busca = re => cab.findIndex(c => re.test(c));
  const iF = Math.max(0, busca(/fecha.*(oper|proc|trans)|^fecha/i));
  const iD = Math.max(0, busca(/descrip|concepto|detalle|glosa|movimiento|comercio|referencia/i));
  const iM = busca(/^monto|importe|^valor|monto/i);
  const iC = busca(/cargo|d[eé]bito|retiro/i), iA = busca(/abono|cr[eé]dito|dep[oó]sito/i);
  const colOpts = sel => '<option value="-1">—</option>' + cab.map((c, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const nombreCta = archivo.toLowerCase();
  const sugerida = S.cuentas.find(c => c.banco && nombreCta.includes(c.banco.toLowerCase()))?.id || S.cuentas[0]?.id;
  if (!S.cuentas.length) { toast('Primero agrega la cuenta del banco'); return; }
  abrir(`<h3>Importar estado de cuenta</h3>
    <p class="soft">${esc(archivo)} · ${datos.length} filas. Indica qué columna es cada dato.</p>
    <label for="xCta">Cuenta</label><select id="xCta" name="cuenta">${optCtas(sugerida)}</select>
    <div class="dos"><div><label for="xF">Fecha</label><select id="xF" name="f">${colOpts(iF)}</select></div>
    <div><label for="xD">Descripción</label><select id="xD" name="d">${colOpts(iD)}</select></div></div>
    <label for="xM">Monto (una sola columna con signo)</label><select id="xM" name="m">${colOpts(iC >= 0 && iA >= 0 ? -1 : iM)}</select>
    <div class="dos"><div><label for="xC">o Cargos</label><select id="xC" name="c">${colOpts(iM >= 0 && !(iC >= 0 && iA >= 0) ? -1 : iC)}</select></div>
    <div><label for="xA">y Abonos</label><select id="xA" name="a">${colOpts(iM >= 0 && !(iC >= 0 && iA >= 0) ? -1 : iA)}</select></div></div>
    <label style="display:flex;gap:10px;align-items:center;color:var(--ink)"><input type="checkbox" name="inv"> En este archivo los gastos aparecen en positivo</label>
    <div class="btns"><button class="btn acc" value="ok">Revisar</button><button class="btn sec" value="cancelar" formnovalidate>Cancelar</button></div>`,
  d => {
    const f = +d.f, de = +d.d, mo = +d.m, ca = +d.c, ab = +d.a;
    const items = [];
    for (const r of datos) {
      const fe = fecha(r[f]); if (!fe) continue;
      let v;
      if (mo >= 0) { v = num(r[mo]); if (d.inv) v = -v; }
      else { const c = Math.abs(num(r[ca])) || 0, a = Math.abs(num(r[ab])) || 0; v = a - c; }
      if (!v || isNaN(v)) continue;
      const desc = String(r[de] ?? '').replace(/\s+/g, ' ').trim() || 'Movimiento';
      const tipo = v > 0 ? 'ingreso' : 'gasto';
      items.push({fecha: fe, desc, monto: Math.abs(v), cuenta: d.cuenta, tipo, cat: categorizar(desc, S.reglas, tipo), origen: 'import'});
    }
    setTimeout(() => hojaRevisar(items, 'Revisar movimientos'), 50);
  });
}

/* ---------- respaldo ---------- */
const nombreRespaldo = () => 'patrimonio-respaldo-' + hoy() + '.json';
function descargar() {
  if (!ultimo) return toast('Espera un momento y vuelve a intentar');
  try {
    const url = URL.createObjectURL(new Blob([ultimo], {type: 'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = nombreRespaldo();
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) { toast('No se pudo descargar; usa Copiar respaldo'); }
}

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-mov],[data-cta],[data-inv],[data-acc],[data-mes],[data-cat],[data-mon],[data-slide],[data-rec],[data-modo],[data-paleta]');
  if (!t) return;
  if (t.dataset.mov) return hojaMov(S.movs.find(m => m.id === t.dataset.mov));
  if (t.dataset.cta) return hojaCuenta(cta(t.dataset.cta));
  if (t.dataset.inv) return hojaInv(S.inv.find(i => i.id === t.dataset.inv));
  if (t.dataset.modo) { tema.modo = t.dataset.modo; guardarTema(); return vMas(); }
  if (t.dataset.paleta) { tema.paleta = t.dataset.paleta; guardarTema(); return vMas(); }
  if (t.dataset.mon) { S.monVista = t.dataset.mon; heroIdx = 0; guardar(); return render(); }
  if (t.dataset.slide) return irSlide(+t.dataset.slide);
  if (t.dataset.rec) return hojaRec(S.recurrentes.find(x => x.id === t.dataset.rec));
  if (t.dataset.mes !== undefined) { filtro.mes = t.dataset.mes; return vMovs(); }
  if (t.dataset.cat) { filtro.q = t.dataset.cat; filtro.mes = hoy().slice(0, 7); location.hash = 'movimientos'; return; }
  const a = t.dataset.acc;
  if (a === 'nuevaCuenta') hojaCuenta();
  if (a === 'nuevo') hojaMov();
  if (a === 'ocultar') { S.ocultar = !S.ocultar; guardar(); renderTop(); }
  if (a === 'editarPres') hojaPres();
  if (a === 'nuevoRec') hojaRec();
  if (a === 'transferir') { if (S.cuentas.length < 2) return toast('Necesitas al menos dos cuentas'); hojaMov({tipo: 'transfer', tipo0: 1}); }
  if (a === 'irBuscar') { location.hash = 'movimientos'; setTimeout(() => $('#q')?.focus(), 60); }
  if (a === 'carrIzq') moverCarr(-1);
  if (a === 'carrDer') moverCarr(1);
  if (a === 'nuevaInv') hojaInv();
  if (a === 'procesarAP') {
    const txt = $('#tAP').value.trim();
    if (!txt) return toast('Elige el archivo del atajo o pega las líneas');
    if (!S.cuentas.length) return toast('Primero agrega tus cuentas');
    hojaRevisar(parsearAP(txt), 'Pagos con Apple Pay');
  }
  if (a === 'guiaAP') abrir(`<h3>Atajo para Apple Pay</h3>
    <p>Así cada pago con el iPhone queda anotado automáticamente:</p>
    <ol class="pasos">
      <li>Abre <b>Atajos</b> › pestaña <b>Automatización</b> › <b>+</b> › <b>Transacción</b>.</li>
      <li>Elige tus tarjetas de Wallet, deja todas las categorías y marca <b>Ejecutar inmediatamente</b>. Toca <b>Siguiente</b> › <b>Nueva automatización en blanco</b>.</li>
      <li>Añade <b>Fecha actual</b>, luego <b>Formatear fecha</b> con formato personalizado <code>yyyy-MM-dd HH:mm</code>.</li>
      <li>Añade <b>Texto</b> y escribe, insertando las variables: <code>Fecha formateada; Comerciante; Importe; Nombre</code> (Comerciante, Importe y Nombre vienen de la Entrada del atajo).</li>
      <li>Añade <b>Añadir a archivo de texto</b>: archivo <code>pagos-applepay.txt</code> en iCloud Drive › Atajos, con <b>Hacer nueva línea</b> activado.</li>
      <li>Cuando quieras registrar los pagos, ve a <b>Más</b> en esta app, abre ese archivo y toca <b>Revisar pagos</b>. Los que ya importaste se reconocen y no se duplican.</li>
    </ol>
    <p class="soft">En cada cuenta escribe el nombre que tiene la tarjeta en Wallet para que el pago caiga en la cuenta correcta.</p>
    <div class="btns"><button class="btn" value="cancelar">Entendido</button></div>`, () => {});
  if (a === 'guardarAjustes') {
    const tc = num($('#tc').value); if (tc > 0) S.tc = tc;
    S.reglas = $('#reglas').value; guardar(); render(); toast('Ajustes guardados');
  }
  if (a === 'recategorizar') {
    S.reglas = $('#reglas').value;
    let n = 0; for (const m of S.movs) if (m.tipo !== 'transfer') { const c = categorizar(m.desc, S.reglas, m.tipo); if (c !== 'Otros' && c !== 'Otros ingresos' && c !== m.cat) { m.cat = c; n++; } }
    guardar(); render(); toast(n + ' movimientos recategorizados');
  }
  if (a === 'descargar') descargar();
  if (a === 'copiar') { try { await navigator.clipboard.writeText(ultimo); toast('Respaldo cifrado copiado'); } catch (err) { toast('No se pudo copiar'); } }
  if (a === 'bloquear') bloquear();
  if (a === 'cambiarCodigo') hojaCambiarCodigo();
  if (a === 'borrarTodo') {
    if (t.dataset.seguro !== '1') { t.dataset.seguro = '1'; t.textContent = '¿Seguro? Toca otra vez'; return; }
    S = vacio(); guardar(); render(); toast('Datos borrados');
  }
});

$('#empezar').addEventListener('click', () => { S = vacio(); guardar(); vista = 'cuentas'; location.hash = 'cuentas'; render(); toast('Empieza agregando tus cuentas'); });
$('#fab').addEventListener('click', () => hojaMov());

document.addEventListener('input', e => {
  if (e.target.id === 'q') { filtro.q = e.target.value; const pos = e.target.selectionStart; vMovs(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'fmes') { filtro.mes = el.value; vMovs(); }
  if (el.id === 'fAP' && el.files[0]) { $('#tAP').value = await el.files[0].text(); toast('Archivo cargado: toca Revisar pagos'); }
  if (el.id === 'fEC' && el.files[0]) {
    try { hojaMapeo(await leerTabla(el.files[0]), el.files[0].name); } catch (err) { toast(err.message || 'No se pudo leer el archivo'); }
    el.value = '';
  }
  if (el.id === 'fRes' && el.files[0]) {
    let d;
    try { d = JSON.parse(await el.files[0].text()); } catch (err) { d = null; }
    el.value = '';
    if (esCifrado(d)) return hojaRestaurar(d);
    if (d && Array.isArray(d.cuentas) && Array.isArray(d.movs)) { aplicarRespaldo(d); return; }
    toast('Ese archivo no es un respaldo válido');
  }
});

function ruta() {
  const h = location.hash.slice(1);
  vista = VISTAS.includes(h) ? h : 'inicio';
  render(); window.scrollTo(0, 0);
}
addEventListener('hashchange', ruta);

/* ---------- restaurar y cambiar código ---------- */
function aplicarRespaldo(d) {
  S = Object.assign(vacio(), d); S.ejemplo = false;
  S.movs.forEach(m => m.k ||= llave(m));
  guardar(); render(); toast('Respaldo restaurado');
}
const campoCodigo = (id, nombre, etiqueta, auto) => `<label for="${id}">${etiqueta}</label><input id="${id}" name="${nombre}" type="password" autocomplete="${auto}" required>`;
function hojaRestaurar(o) {
  abrir(`<h3>Restaurar respaldo cifrado</h3>
    <p class="soft">Escribe el código que tenías cuando hiciste este respaldo. Al restaurarlo, sus datos reemplazan a los actuales y quedan protegidos con tu código de ahora.</p>
    ${campoCodigo('rCod', 'cod', 'Código del respaldo', 'current-password')}
    <p class="neg" id="rErr" role="alert"></p>
    <div class="btns"><button class="btn" value="ok">Restaurar</button><button class="btn sec" value="cancelar" formnovalidate>Cancelar</button></div>`, d => {
    $('#rErr').textContent = 'Comprobando…';
    derivar(d.cod, unb64(o.salt), o.iter || ITER).then(k => descifrar(o, k)).then(txt => {
      const datos = JSON.parse(txt);
      if (!Array.isArray(datos.cuentas)) throw 0;
      cerrar(); aplicarRespaldo(datos);
    }).catch(() => { $('#rErr').textContent = 'Código incorrecto o archivo dañado'; });
    return false;
  });
}
function hojaCambiarCodigo() {
  abrir(`<h3>Cambiar código</h3>
    <input class="oculto" type="text" name="usuario" autocomplete="username" value="Mi patrimonio" tabindex="-1" aria-hidden="true">
    ${campoCodigo('cAct', 'act', 'Código actual', 'current-password')}
    ${campoCodigo('cNue', 'nue', 'Código nuevo (mínimo 6 caracteres)', 'new-password')}
    ${campoCodigo('cRep', 'rep', 'Repite el código nuevo', 'new-password')}
    <p class="neg" id="cErr" role="alert"></p>
    <div class="btns"><button class="btn" value="ok">Cambiar</button><button class="btn sec" value="cancelar" formnovalidate>Cancelar</button></div>`, d => {
    const err = $('#cErr');
    if (d.nue.length < 6) { err.textContent = 'El código nuevo debe tener al menos 6 caracteres'; return false; }
    if (d.nue !== d.rep) { err.textContent = 'Los códigos nuevos no coinciden'; return false; }
    err.textContent = 'Comprobando…';
    const o = leerEnc() || JSON.parse(ultimo || 'null');
    derivar(d.act, unb64(o.salt), o.iter || ITER).then(k => descifrar(o, k)).then(async () => {
      await nuevaClave(d.nue); await guardar();
      cerrar(); toast('Código cambiado. Los respaldos anteriores siguen usando el código antiguo.');
    }).catch(() => { err.textContent = 'El código actual no es correcto'; });
    return false;
  });
}

/* ---------- pantalla de bloqueo ---------- */
let modo = 'abrir', fallos = 0, esperaHasta = 0;
function mostrarCandado(m) {
  modo = m;
  document.body.classList.add('bloqueado');
  $('#candado').hidden = false;
  const crear = m === 'crear';
  $('#candTit').textContent = crear ? 'Protege tus finanzas' : 'Mi patrimonio';
  $('#candTxt').innerHTML = crear
    ? 'Crea un código de al menos 6 caracteres para cifrar tus datos en este teléfono. <b>Si lo olvidas no se puede recuperar</b>: guárdalo en tus contraseñas del iPhone.'
    : 'Escribe tu código para ver tus finanzas.';
  const c1 = $('#cod1'), c2 = $('#cod2');
  c1.value = ''; c2.value = ''; c1.autocomplete = crear ? 'new-password' : 'current-password';
  c1.placeholder = crear ? 'Código nuevo' : 'Código';
  c2.hidden = !crear; c2.required = crear;
  $('#candBtn').textContent = crear ? 'Crear código y entrar' : 'Desbloquear';
  $('#candErr').textContent = '';
  $('#olvide').hidden = crear; $('#olvide').dataset.paso = '0'; $('#olvide').textContent = 'Olvidé mi código';
  setTimeout(() => c1.focus(), 50);
}
function entrar(datos) {
  S = datos;
  S.presupuestos = Object.assign(presVacio(), S.presupuestos || {});
  if (S.presupuesto && !S.presupuestos.PEN.total) S.presupuestos.PEN.total = +S.presupuesto;
  delete S.presupuesto;
  S.recurrentes ||= [];
  if (!S.movs.every(m => m.k)) S.movs.forEach(m => m.k ||= llave(m));
  document.body.classList.remove('bloqueado');
  $('#candado').hidden = true;
  fallos = 0; ultimaAct = Date.now();
  ruta();
}
function bloquear() {
  if (!clave) return;
  if (hoja.open) cerrar();
  S = null; clave = null;
  for (const v of VISTAS) $('#v-' + v).innerHTML = '';
  $('#heroCarr').innerHTML = ''; $('#dots').innerHTML = ''; $('#delta').textContent = '';
  mostrarCandado('abrir');
}
$('#candForm').addEventListener('submit', async e => {
  e.preventDefault();
  const c1 = $('#cod1').value, err = $('#candErr'), btn = $('#candBtn');
  if (Date.now() < esperaHasta) { err.textContent = 'Demasiados intentos. Espera ' + Math.ceil((esperaHasta - Date.now()) / 1000) + ' s.'; return; }
  btn.disabled = true;
  try {
    if (modo === 'crear') {
      if (c1.length < 6) { err.textContent = 'Usa al menos 6 caracteres (mejor con letras y números).'; return; }
      if (c1 !== $('#cod2').value) { err.textContent = 'Los códigos no coinciden.'; return; }
      err.textContent = 'Cifrando…';
      await nuevaClave(c1);
      const viejo = cargarViejo();
      entrar(viejo || ejemplo());
      await guardar();
      try { localStorage.removeItem(KEY); } catch (x) {}
      toast(viejo ? 'Tus datos ahora están cifrados' : 'Listo: tus datos estarán cifrados');
    } else {
      const o = leerEnc();
      if (!o) return mostrarCandado('crear');
      err.textContent = 'Abriendo…';
      const k = await derivar(c1, unb64(o.salt), o.iter || ITER);
      let txt;
      try { txt = await descifrar(o, k); } catch (x) {
        fallos++; if (fallos >= 5) { esperaHasta = Date.now() + 30000; fallos = 0; }
        err.textContent = 'Código incorrecto.'; $('#cod1').select(); return;
      }
      clave = k; sal = unb64(o.salt); iterAct = o.iter || ITER; ultimo = JSON.stringify(o);
      entrar(Object.assign(vacio(), JSON.parse(txt)));
    }
  } catch (x) { err.textContent = 'Este navegador no permite cifrar. Ábrela desde una dirección https.'; }
  finally { btn.disabled = false; }
});
$('#olvide').addEventListener('click', e => {
  const b = e.currentTarget;
  if (b.dataset.paso !== '1') {
    b.dataset.paso = '1';
    $('#candErr').textContent = 'Sin el código nadie puede abrir los datos. Si no lo recuerdas, puedes borrarlos y empezar de nuevo; luego podrás restaurar un respaldo si recuerdas su código.';
    b.textContent = 'Borrar todo y empezar de nuevo';
    return;
  }
  try { localStorage.removeItem(KEY_ENC); } catch (x) {}
  ultimo = null; mostrarCandado('crear');
});

/* bloqueo automático */
let ocultoDesde = 0, ultimaAct = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ocultoDesde = Date.now();
  else if (clave && Date.now() - ocultoDesde > 60000) bloquear();
});
for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { ultimaAct = Date.now(); }, {passive: true, capture: true});
setInterval(() => { if (clave && Date.now() - ultimaAct > 5 * 60000) bloquear(); }, 15000);

{
  const carr = $('#heroCarr'); let tm;
  carr.addEventListener('scroll', () => { clearTimeout(tm); tm = setTimeout(() => {
    heroIdx = Math.round(carr.scrollLeft / Math.max(1, carr.clientWidth));
    document.querySelectorAll('#dots button').forEach((b, i) => b.classList.toggle('on', i === heroIdx));
  }, 60); }, {passive: true});
  carr.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); irSlide(heroIdx + (e.key === 'ArrowRight' ? 1 : -1)); } });
}

function iniciar() {
  mostrarCandado(leerEnc() ? 'abrir' : 'crear');
  try { navigator.storage?.persist?.(); } catch (e) {}
  try {
    if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:')
      navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch (e) {}
}
iniciar();
}
