// Intermediario entre el Simulador Divination (GitHub Pages) y la API pública de Sorare.
// Versión endurecida:
//  - solo responde a la web de la app (Origin) y solo a POST JSON;
//  - solo deja pasar UNA consulta de lectura por pedido, con raíz `user` o `anyCards`;
//  - limita tamaño, profundidad, páginas (`first`/`last`) y cantidad de cartas por pedido;
//  - limita pedidos por IP con el limitador de Cloudflare y un contador local
//    (responde 429 y la app espera y reintenta sola);
//  - guarda en caché 5 minutos las respuestas iguales para no repetir trabajo en Sorare;
//  - corta los pedidos a Sorare que tarden más de 15 s.

const ALLOWED_ORIGINS = ['https://promoarbaiz-cyber.github.io'];
const ALLOWED_ROOTS = ['user', 'anyCards'];
const SORARE = 'https://api.sorare.com/graphql';
const MAX_BODY = 4000;          // bytes del pedido
const MAX_DEPTH = 9;            // niveles de { } en la consulta (la app usa 8)
const MAX_PAGE = 25;            // first:/last: máximos (la app usa 25 y 10)
const MAX_SLUGS = 10;           // cartas por consulta anyCards (la app usa 4)
const RATE_LIMIT = 120;         // pedidos por minuto y por IP (la app hace ~50)
const CACHE_SECONDS = 300;

const hits = new Map();         // contador por IP dentro de esta instancia

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
}
const json = (obj, status, headers) =>
  new Response(JSON.stringify(obj), { status, headers: { ...headers, 'content-type': 'application/json' } });

function rateLimited(ip) {
  const now = Date.now(), win = 60000;
  let h = hits.get(ip);
  if (!h || now - h.t > win) { h = { t: now, n: 0 }; hits.set(ip, h); }
  h.n++;
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > win) hits.delete(k);
  return h.n > RATE_LIMIT;
}

// Revisa la consulta GraphQL sin ejecutarla. Devuelve un texto de error o null si es válida.
function checkQuery(q) {
  if (!/^query\b/.test(q)) return 'Solo consultas de lectura';
  if (/\b(mutation|subscription)\b|__schema|__type|\bfragment\b/.test(q)) return 'Consulta no permitida';
  const open = q.indexOf('{');
  if (open < 0) return 'Consulta inválida';
  // campos de primer nivel, profundidad y llaves balanceadas
  let depth = 0, maxDepth = 0, paren = 0, roots = [], token = '', i = open;
  for (; i < q.length; i++) {
    const ch = q[i];
    if (ch === '"') return 'Consulta no permitida';           // sin textos literales: todo va en variables
    if (!paren && depth === 1 && token && !/[A-Za-z0-9_]/.test(ch)) {
      if (ch === ':') return 'Consulta no permitida';          // sin alias en la raíz
      roots.push(token); token = '';
    }
    if (ch === '(') { paren++; continue; }
    if (ch === ')') { paren--; continue; }
    if (paren) continue;
    if (ch === '{') { depth++; maxDepth = Math.max(maxDepth, depth); token = ''; continue; }
    if (ch === '}') { depth--; if (depth < 0) return 'Consulta inválida'; if (depth === 0) break; token = ''; continue; }
    if (depth === 1) {
      if (/[A-Za-z0-9_]/.test(ch)) token += ch;
      else if (ch === '.' || ch === ':') return 'Consulta no permitida';   // sin fragmentos ni alias en la raíz
    }
  }
  if (depth !== 0 || q.slice(i + 1).trim()) return 'Consulta inválida';
  if (roots.length !== 1 || !ALLOWED_ROOTS.includes(roots[0])) return 'Consulta no permitida';
  if (maxDepth > MAX_DEPTH) return 'Consulta demasiado profunda';
  for (const m of q.matchAll(/\b(first|last)\s*:\s*(\d+)/g)) if (+m[2] > MAX_PAGE) return 'Página demasiado grande';
  if (/\b(first|last)\s*:\s*\$/.test(q)) return 'Consulta no permitida';
  return null;
}

function checkVariables(v) {
  if (v == null) return null;
  if (typeof v !== 'object' || Array.isArray(v)) return 'Variables inválidas';
  for (const [k, val] of Object.entries(v)) {
    if (Array.isArray(val)) {
      if (val.length > MAX_SLUGS) return 'Demasiadas cartas en un pedido';
      if (!val.every(x => typeof x === 'string' && x.length <= 200)) return 'Variables inválidas';
    } else if (val !== null && !(typeof val === 'string' && val.length <= 200)) return 'Variables inválidas';
  }
  return null;
}

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'Origen no permitido' }, 403, {});
    const h = cors(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (request.method !== 'POST') return json({ error: 'Usa POST' }, 405, h);
    if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'Usa JSON' }, 415, h);

    const ip = request.headers.get('CF-Connecting-IP') || 'desconocida';
    let limited = rateLimited(ip);
    if (!limited && env && env.LIMITER) {
      try { limited = !(await env.LIMITER.limit({ key: ip })).success; } catch (e) {}
    }
    if (limited) return json({ error: 'Demasiados pedidos, espera un minuto' }, 429, { ...h, 'Retry-After': '30' });

    const text = await request.text();
    if (text.length > MAX_BODY) return json({ error: 'Consulta demasiado grande' }, 413, h);
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: 'JSON inválido' }, 400, h); }
    const q = String(body.query || '').trim();
    const vars = body.variables || {};
    const err = checkQuery(q) || checkVariables(vars);
    if (err) return json({ error: err }, 400, h);

    const payload = JSON.stringify({ query: q, variables: vars });
    const cache = caches.default;
    const key = new Request('https://cache.divination/' + (await sha256(payload)));
    const hit = await cache.match(key);
    if (hit) return new Response(hit.body, { status: 200, headers: { ...h, 'content-type': 'application/json', 'X-Cache': 'HIT' } });

    const headers = { 'content-type': 'application/json' };
    if (env && env.SORARE_API_KEY) headers['APIKEY'] = env.SORARE_API_KEY; // opcional
    let r;
    try {
      r = await fetch(SORARE, { method: 'POST', headers, body: payload, signal: AbortSignal.timeout(15000) });
    } catch (e) {
      return json({ error: 'Sorare no respondió a tiempo' }, 504, h);
    }
    const out = await r.text();
    if (r.status === 200 && !/"errors"\s*:/.test(out)) {
      ctx.waitUntil(cache.put(key, new Response(out, { headers: { 'content-type': 'application/json', 'Cache-Control': 'max-age=' + CACHE_SECONDS } })));
    }
    return new Response(out, { status: r.status, headers: { ...h, 'content-type': r.headers.get('content-type') || 'application/json' } });
  },
};
