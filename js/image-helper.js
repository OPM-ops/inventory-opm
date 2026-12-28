// image-helper.js — rutas automáticas e imágenes de cartas (TCGdex) en el formulario de productos
(() => {
  const API = 'https://api.tcgdex.net/v2/en';
  const CARPETAS = { Card: 'Cartas', products: 'Productos sellados', mesa: 'Juegos de mesa' };
  let raiz = null, sets = null;

  // ── Recordar la carpeta del proyecto ──
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('opm-imagenes', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('k');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const leer = async () => { const d = await db(); return new Promise(ok => {
    const r = d.transaction('k').objectStore('k').get('raiz');
    r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); };
  const guardarHandle = async h => (await db()).transaction('k', 'readwrite').objectStore('k').put(h, 'raiz');

  async function elegirCarpeta() {
    const h = await showDirectoryPicker({ mode: 'readwrite' });
    try { await h.getDirectoryHandle('images'); }
    catch { return estado('Esa carpeta no tiene "images". Elige la carpeta raíz de la tienda (donde está index.html).'); }
    raiz = h; await guardarHandle(h);
    estado('Carpeta conectada ✓ Las imágenes se guardarán solas.');
  }

  async function tienePermiso() {
    if (!raiz) raiz = await leer().catch(() => null);
    if (!raiz) return false;
    const o = { mode: 'readwrite' };
    return (await raiz.queryPermission(o)) === 'granted' || (await raiz.requestPermission(o)) === 'granted';
  }

  // ── Guardar archivo y escribir la ruta ──
  async function guardar(blob, carpeta, nombre) {
    const ruta = `images/${carpeta}/${nombre}`;
    if (window.showDirectoryPicker && await tienePermiso()) {
      const dir = await (await raiz.getDirectoryHandle('images')).getDirectoryHandle(carpeta, { create: true });
      const existe = await dir.getFileHandle(nombre).then(() => true, () => false);
      if (!existe || confirm(`Ya existe ${ruta}. ¿Reemplazarla?\n(Cancelar = usar la que ya está)`)) {
        const w = await (await dir.getFileHandle(nombre, { create: true })).createWritable();
        await w.write(blob); await w.close();
      }
      estado(`Listo ✓ ${ruta}`);
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
      URL.revokeObjectURL(a.href);
      estado(`Descargada. Muévela a images/${carpeta}/ (ruta ya escrita).`);
    }
    escribirRuta(ruta);
  }

  function escribirRuta(ruta) {
    const t = document.getElementById('formImages');
    const lineas = t.value.split('\n').map(s => s.trim())
      .filter(s => s && !s.includes('placeholder') && s !== ruta);
    t.value = [...lineas, ruta].join('\n');
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const limpio = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  // ── Llenar el producto con los datos de la carta (como el Card Scanner) ──
  const AJUSTES = { ihDolar: '3200', ihMargen: '15', ihMinimo: '0', ihIdioma: 'Inglés', ihEstadoCarta: 'Near Mint' };
  const VARIANTES = { normal: 'Normal', holofoil: 'Holo', 'reverse-holofoil': 'Reverse' };
  const val = id => document.getElementById(id).value;
  const poner = (id, v) => {
    const e = document.getElementById(id);
    e.value = v;
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const getJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error('TCGdex ' + r.status); return r.json(); };

  // Código del set (POR, MEP...). Si la API no lo tiene, se pregunta una vez y se recuerda.
  function codigoSet(set) {
    const k = 'opm_set_' + set.id;
    let cod = set.abbreviation?.official || localStorage.getItem(k);
    if (!cod) {
      cod = (prompt(`¿Cuál es el código del set "${set.name}"? (ej. POR)`) || '').trim().toUpperCase();
      if (cod) localStorage.setItem(k, cod);
    }
    return cod || set.id.toUpperCase();
  }

  async function rellenar(resumen) {
    if (val('formName') && val('formPrice') && !confirm('Este producto ya tiene datos. ¿Reemplazarlos con los de la carta?')) return '';
    const carta = await getJSON(`${API}/cards/${encodeURIComponent(resumen.id)}`);
    const set = await getJSON(`${API}/sets/${encodeURIComponent(carta.set.id)}`);
    const total = /promo/i.test(set.name) ? '' : String(set.cardCount?.official || '').padStart(3, '0');
    const numero = carta.localId + (total && total !== '000' ? '/' + total : '');
    const idioma = val('ihIdioma'), estadoCarta = val('ihEstadoCarta');

    poner('formName', `${carta.name} - ${codigoSet(set)}-${numero}`);
    poner('formCategory', 'cartas');
    poner('formExpansion', set.name);
    poner('formCondition', estadoCarta);
    poner('formStock', 1);
    poner('formDescription', `Carta ${numero} de ${set.name} de ${carta.name} en ${idioma.toLowerCase()}, ${
      ['Mint', 'Near Mint'].includes(estadoCarta) ? 'perfecto estado' : 'estado'} (${estadoCarta}).`);

    // Precio: mercado TCGplayer en USD × dólar + margen, redondeado hacia arriba a $100
    const precios = Object.entries(VARIANTES)
      .map(([k, nombre]) => [nombre, carta.pricing?.tcgplayer?.[k]?.marketPrice])
      .filter(([, usd]) => usd > 0);
    let aviso = 'Sin precio de mercado: escríbelo a mano.';
    let precio = '';
    if (precios.length) {
      const [nombre, usd] = precios[0];
      const cop = usd * Number(val('ihDolar')) * (1 + Number(val('ihMargen')) / 100);
      precio = Math.max(Math.ceil(cop / 100 - 1e-9) * 100, Number(val('ihMinimo')));
      aviso = 'Mercado: ' + precios.map(([n, u]) => `${n} US$${u}`).join(' · ') + ` (precio calculado con ${nombre}).`;
    }
    poner('formPrice', precio);

    document.getElementById('attributesBuilder').innerHTML = '';
    addAttributeBlock('Idioma', [{ value: idioma }]);
    return aviso;
  }

  // ── Buscar cartas ──
  async function buscar() {
    const cont = document.getElementById('ihResultados');
    let q = (document.getElementById('ihBuscar').value || document.getElementById('formName').value).trim();
    // Acepta "Beedrill ex 086", "Metang - CRI-094/086", etc.
    const m = q.match(/(\d{1,3})\s*(?:\/\s*\d+)?\s*$/);
    const numero = m ? parseInt(m[1], 10) : null;
    if (m) q = q.slice(0, m.index);
    q = q.replace(/[\s-]+([A-Z]{2,4})?[\s-]*$/, '').trim();
    if (!q) return estado('Escribe el nombre de la carta.');
    cont.innerHTML = ''; estado('Buscando…');
    try {
      sets = sets || Object.fromEntries((await (await fetch(`${API}/sets`)).json()).map(s => [s.id, s.name]));
      let cartas = await (await fetch(`${API}/cards?name=${encodeURIComponent(q)}`)).json();
      cartas = cartas.filter(c => numero === null || parseInt(c.localId, 10) === numero);
      // Si ya escribiste la expansión, esas cartas salen primero
      const exp = document.getElementById('formExpansion').value.trim().toLowerCase();
      const setDe = c => sets[c.id.slice(0, -(c.localId.length + 1))] || '';
      cartas.reverse().sort((a, b) => (setDe(b).toLowerCase() === exp) - (setDe(a).toLowerCase() === exp));
      estado(cartas.length ? `${cartas.length} resultado(s). Toca la carta correcta.` : 'Sin resultados. Prueba el nombre en inglés o sin número.');
      cartas.slice(0, 24).forEach(c => {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.cssText = 'background:none;border:1px solid #8886;border-radius:8px;padding:4px;cursor:pointer;color:inherit;font-size:11px';
        b.innerHTML = `${c.image ? `<img src="${c.image}/low.webp" style="width:100%" loading="lazy">` : `${c.name}<br>(sin imagen)`}<br>${setDe(c)} #${c.localId}`;
        b.onclick = async () => {
          estado('Cargando carta…');
          let aviso = '', imagen = '';
          try {
            // El permiso se pide primero, justo después del clic
            if (c.image && window.showDirectoryPicker) await tienePermiso();
          } catch { /* sin permiso: la imagen se descarga */ }
          try {
            if (!c.image) throw new Error('no disponible en TCGdex');
            const esp = val('ihIdioma') === 'Español';
            let r = await fetch(`${esp ? c.image.replace('/en/', '/es/') : c.image}/high.png`);
            if (!r.ok && esp) r = await fetch(`${c.image}/high.png`);
            if (!r.ok) throw new Error('no disponible');
            await guardar(await r.blob(), 'Card', `${limpio(c.name)}_${c.localId}${esp ? '_ES' : ''}.png`);
          } catch (err) { imagen = `Imagen: ${err.message}. `; }
          try { aviso = await rellenar(c); }
          catch (err) { aviso = 'No se pudieron llenar los datos: ' + err.message; }
          estado(imagen + (aviso || 'Imagen lista ✓'));
        };
        cont.appendChild(b);
      });
    } catch { estado('No se pudo conectar con TCGdex. Revisa tu internet.'); }
  }

  function estado(msg) { const el = document.getElementById('ihEstado'); if (el) el.textContent = msg; }

  async function subirArchivos(archivos) {
    const carpeta = document.getElementById('ihCarpeta').value;
    if (window.showDirectoryPicker) await tienePermiso();
    for (const f of archivos) {
      const punto = f.name.lastIndexOf('.');
      await guardar(f, carpeta, limpio(f.name.slice(0, punto)) + f.name.slice(punto).toLowerCase())
        .catch(e => estado('No se pudo guardar: ' + e.message));
    }
  }

  // ── Panel dentro del formulario ──
  function montar() {
    const campo = document.getElementById('formImages');
    if (!campo || document.getElementById('ihPanel')) return;
    const p = document.createElement('div');
    p.id = 'ihPanel';
    p.style.cssText = 'margin-top:8px;padding:10px;border:1px dashed #8888;border-radius:10px;display:grid;gap:8px';
    const btn = 'type="button" style="padding:6px 10px;cursor:pointer"';
    p.innerHTML = `
      <button ${btn} id="ihConectar">📁 Conectar carpeta de la tienda (una sola vez)</button>
      <div style="display:flex;gap:6px">
        <input id="ihBuscar" type="text" placeholder="Carta en inglés + número (vacío = usa el nombre)" style="flex:1;min-width:0">
        <button ${btn} id="ihBtn">🔍 Buscar carta</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        <label>Idioma <select id="ihIdioma"><option>Inglés</option><option>Español</option></select></label>
        <label>Estado <select id="ihEstadoCarta"><option>Mint</option><option>Near Mint</option><option>Lightly Played</option><option>Moderately Played</option><option>Heavily Played</option><option>Damaged</option></select></label>
        <label>Dólar (COP) <input id="ihDolar" type="number" style="width:80px"></label>
        <label>Margen % <input id="ihMargen" type="number" style="width:60px"></label>
        <label>Precio mínimo <input id="ihMinimo" type="number" style="width:80px"></label>
      </div>
      <div id="ihResultados" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:6px;max-height:320px;overflow:auto"></div>
      <label>Sellados u otras: guardar en
        <select id="ihCarpeta">${Object.entries(CARPETAS).map(([k, v]) => `<option value="${k}"${k === 'products' ? ' selected' : ''}>${v} (images/${k}/)</option>`).join('')}</select>
      </label>
      <input id="ihArchivo" type="file" accept="image/*" multiple>
      <small>También puedes arrastrar la imagen sobre este recuadro.</small>
      <small id="ihEstado"></small>`;
    campo.insertAdjacentElement('afterend', p);
    const $ = id => p.querySelector('#' + id);
    Object.entries(AJUSTES).forEach(([id, def]) => {
      $(id).value = localStorage.getItem('opm_' + id) ?? def;
      $(id).onchange = () => localStorage.setItem('opm_' + id, $(id).value);
    });
    if (!window.showDirectoryPicker) $('ihConectar').style.display = 'none';
    $('ihConectar').onclick = () => elegirCarpeta().catch(() => {});
    $('ihBtn').onclick = buscar;
    $('ihBuscar').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } };
    $('ihArchivo').onchange = e => subirArchivos([...e.target.files]).then(() => e.target.value = '');
    p.ondragover = e => e.preventDefault();
    p.ondrop = e => { e.preventDefault(); subirArchivos([...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))); };
    leer().then(h => { raiz = h || null; }).catch(() => {});
    // Al abrir otro producto, limpiar los resultados anteriores
    new MutationObserver(() => { $('ihResultados').innerHTML = ''; $('ihBuscar').value = ''; estado(''); })
      .observe(document.getElementById('formTitle'), { childList: true });
  }

  new MutationObserver(montar).observe(document.body, { childList: true, subtree: true });
  montar();
})();
