#!/usr/bin/env python3
"""Genera la app de GitHub Pages a partir del HTML publicado del simulador (artifact).

Uso:  python3 tools/build_app.py <archivo_del_artifact.html>   (se ejecuta desde la raíz del repo)

Escribe index.html y la carpeta js/ (código de la página en archivos aparte), para que la
política de seguridad (CSP) no tenga que permitir código "en línea" ni eval:
  script-src 'self'   → solo se ejecutan los archivos .js de la propia app.
Comprueba todo y termina con error (sin escribir nada) si algo no cuadra.
"""
import hashlib, os, re, subprocess, sys, json

CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; "
       "connect-src 'self' https://divination-sorare.promoarbaiz.workers.dev https://api.sorare.com; "
       "manifest-src 'self'; worker-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
HEAD = ('<meta name="theme-color" content="#0d1030"><meta name="apple-mobile-web-app-capable" content="yes">'
        '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
        '<meta name="apple-mobile-web-app-title" content="Divination"><link rel="manifest" href="manifest.webmanifest">'
        '<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png">'
        '<title>Simulador Divination</title><script src="config.js"></script><link rel="stylesheet" href="app-extra.css">')

def fail(msg):
    print('ERROR:', msg); sys.exit(1)

def main():
    if len(sys.argv) != 2: fail('uso: python3 tools/build_app.py <artifact.html>')
    if not os.path.exists('app-extra.js') or not os.path.isdir('.git'): fail('ejecútalo desde la raíz del repositorio')
    h = open(sys.argv[1], encoding='utf-8').read()

    a = '<meta charset=utf8>'
    if a not in h: fail('no encontré <meta charset=utf8>')
    h = h.replace(a, '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="%s">'
                     '<meta name="referrer" content="strict-origin-when-cross-origin">' % CSP, 1)
    t = '<title>Simulador Divination</title>\n'
    if h.count(t) != 1: fail('el título del cuerpo no aparece exactamente una vez')
    h = h.replace(t, '', 1)
    i = h.index('</head>'); h = h[:i] + HEAD + h[i:]
    b = 'background:#fff;color:#000}'
    if b not in h: fail('no encontré el fondo blanco a reemplazar')
    h = h.replace(b, 'background:#0d1030;color:#e9e7f7}', 1)

    # Código en línea → archivos js/page-N.js (mismo orden de ejecución).
    scripts = []
    def repl(m):
        code = m.group(1)
        scripts.append(code)
        name = 'js/page-%d.js' % len(scripts)
        v = hashlib.sha256(code.encode('utf-8')).hexdigest()[:10]
        return '<script src="%s?v=%s"></script>' % (name, v)
    h = re.sub(r'<script>(.*?)</script>', repl, h, flags=re.S)
    if not scripts: fail('no encontré el código de la página')
    if re.search(r'<script(?![^>]*\bsrc=)[^>]*>', h): fail('quedó código en línea')
    if re.search(r'\son[a-z]+\s*=\s*["\']', h): fail('hay atributos on...= (eventos en línea) que la CSP bloquearía')

    # Cargador de otras cuentas: el código se genera como archivo (antes se ejecutaba con eval).
    m = re.search(r'^const LOADER=(".*");$', ''.join(scripts), re.M)
    if not m: fail('no encontré LOADER')
    node = ("const L=" + m.group(1) + ";let c=L.replace(\"fetch('https://api.sorare.com/graphql'\",'fetch(window.DIV_API')"
            ".replace('upcomingGames(first:3)','upcomingGames(first:5)')"
            ".replace(\"(x.competition&&x.competition.name)||'')}).join(';')\","
            "\"(x.competition&&x.competition.name)||'')+','+(isNaN(dt)?'':dt.toISOString().slice(0,16)+'Z')}).join(';')\");"
            "c=c.trim().replace(/;$/,'');if(!/^\\(async\\(\\)=>\\{/.test(c))throw new Error('formato');"
            "process.stdout.write('// Generado por tools/build_app.py desde LOADER: no editar a mano.\\nwindow.__DIV_RUN=function(){return '+c+'};\\n')")
    loader = subprocess.run(['node', '-e', node], capture_output=True, text=True)
    if loader.returncode != 0: fail('no pude generar js/loader.js: ' + loader.stderr[-300:])
    lv = hashlib.sha256(loader.stdout.encode('utf-8')).hexdigest()[:10]

    tail = ('<script src="js/loader.js?v=%s"></script><script src="js/sw-register.js"></script>'
            '<script src="app-extra.js"></script>' % lv)
    i = h.rindex('</body>'); h = h[:i] + tail + h[i:]

    if h.count('<title>') != 1 or h.count('Content-Security-Policy') != 1 or h.count('src="config.js"') != 1 \
       or h.count('app-extra.css') != 1 or h.count('src="app-extra.js"') != 1:
        fail('las comprobaciones finales no cuadran')
    if "'unsafe-eval'" in h.split('Content-Security-Policy')[1][:600] or "script-src 'self' 'unsafe-inline'" in h:
        fail('la CSP no quedó estricta')

    os.makedirs('js', exist_ok=True)
    for f in os.listdir('js'):
        if re.fullmatch(r'page-\d+\.js', f): os.remove(os.path.join('js', f))
    for k, code in enumerate(scripts, 1):
        open('js/page-%d.js' % k, 'w', encoding='utf-8').write(code)
    open('js/loader.js', 'w', encoding='utf-8').write(loader.stdout)
    open('js/sw-register.js', 'w', encoding='utf-8').write(
        'if("serviceWorker" in navigator){addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}))}\n')
    open('index.html', 'w', encoding='utf-8').write(h)
    print('ok: index.html + %d archivos js/page-N.js + js/loader.js + js/sw-register.js' % len(scripts))

main()
