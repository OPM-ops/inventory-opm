// image-finder.js — Buscador de imágenes con fondo transparente para el panel admin.
// Se engancha solo al campo #formImages (no hay que editar admin.js).
// Flujo: escribes el producto → lista de imágenes → eliges una → se quita el fondo en tu navegador
// → se descarga un PNG y la ruta queda escrita en el formulario.
(function () {
  const IMG_DIR = 'images/products/';
  const LS = { key: 'opm_gcse_key', cx: 'opm_gcse_cx' };
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const $ = (s, r = document) => r.querySelector(s);

  const slug = s => (s || 'producto').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'producto';

  // ---------- Fuentes de búsqueda ----------
  async function searchPokemon(q) {
    const r = await fetch('https://api.pokemontcg.io/v2/cards?pageSize=24&q=' +
      encodeURIComponent(`name:"${q.replace(/"/g, '')}*"`));
    if (!r.ok) throw new Error('Pokémon TCG API: ' + r.status);
    const j = await r.json();
    return (j.data || []).map(c => ({
      thumb: c.images.small, full: c.images.large,
      label: `${c.name} · ${c.set?.name || ''} ${c.number || ''}`, transparent: true
    }));
  }
  async function searchGoogle(q, start = 1) {
    const key = get(LS.key), cx = get(LS.cx);
    if (!key || !cx) throw new Error('Configura primero tu API key y CX de Google (botón ⚙️).');
    const u = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(key)}&cx=${encodeURIComponent(cx)}` +
      `&searchType=image&num=10&start=${start}&q=${encodeURIComponent(q)}`;
    const r = await fetch(u); const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || 'Error de Google ' + r.status);
    return (j.items || []).map(i => ({
      thumb: i.image?.thumbnailLink || i.link, full: i.link, label: i.title || '', transparent: false
    }));
  }

  // ---------- Descarga / quitar fondo ----------
  async function fetchBlob(url) {
    try { const r = await fetch(url); if (r.ok) return await r.blob(); } catch (e) {}
    const r2 = await fetch('https://wsrv.nl/?output=png&url=' + encodeURIComponent(url));
    if (!r2.ok) throw new Error('No se pudo descargar la imagen.');
    return await r2.blob();
  }
  let bgLib = null;
  async function removeBg(blob) {
    if (!bgLib) bgLib = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm');
    return await bgLib.removeBackground(blob, { output: { format: 'image/png' } });
  }
  // Recorta el espacio transparente sobrante para que el producto quede centrado y parejo
  async function trim(blob) {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++)
      if (d[(y * c.width + xx) * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return blob;
    const pad = 6, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2;
    const o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(c, x0, y0, w - pad * 2, h - pad * 2, pad, pad, w - pad * 2, h - pad * 2);
    return await new Promise(res => o.toBlob(res, 'image/png'));
  }

  // ---------- UI ----------
  const css = `
  #opmImgModal{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:100000;display:flex;align-items:center;justify-content:center;padding:12px}
  #opmImgModal .box{background:#1e1b2b;color:#fff;border-radius:14px;width:min(920px,100%);max-height:92vh;overflow:auto;padding:18px;font-family:inherit}
  #opmImgModal h3{margin:0 0 10px} #opmImgModal input[type=text],#opmImgModal select{padding:9px 10px;border-radius:8px;border:1px solid #555;background:#2a2640;color:#fff}
  #opmImgModal .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
  #opmImgModal button{padding:9px 14px;border:0;border-radius:8px;cursor:pointer;background:#6a4c9c;color:#fff;font-weight:600}
  #opmImgModal button.sec{background:#3a3556} #opmImgModal button:disabled{opacity:.5;cursor:wait}
  #opmImgGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
  #opmImgGrid .it{background:#2a2640;border-radius:10px;padding:6px;cursor:pointer;border:2px solid transparent;font-size:11px}
  #opmImgGrid .it:hover{border-color:#8a6cb8} #opmImgGrid img{width:100%;height:130px;object-fit:contain;border-radius:6px;background:#fff}
  .opm-check{background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px}
  #opmImgPrev{max-width:100%;max-height:300px;display:block;margin:8px auto;border-radius:8px}
  #opmImgMsg{font-size:13px;margin:6px 0;min-height:18px}
  .opm-drop{border:2px dashed #6a4c9c;border-radius:10px;padding:10px;text-align:center;font-size:13px;margin-bottom:10px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  let current = null; // {blob, name}

  function openModal() {
    if ($('#opmImgModal')) return;
    const name = ($('#formName') || {}).value || '';
    const m = document.createElement('div'); m.id = 'opmImgModal';
    m.innerHTML = `<div class="box">
      <h3>🔎 Buscar imagen del producto</h3>
      <div class="row">
        <input type="text" id="opmQ" placeholder="Ej: Funko Pop Pikachu" style="flex:1;min-width:200px" value="${name.replace(/"/g, '&quot;')}">
        <select id="opmSrc"><option value="pokemon">Cartas Pokémon (sin clave)</option><option value="google">Google Imágenes</option></select>
        <button id="opmGo">Buscar</button><button class="sec" id="opmCfg" title="Configurar Google">⚙️</button><button class="sec" id="opmX">Cerrar</button>
      </div>
      <label style="font-size:13px"><input type="checkbox" id="opmBg" checked> Quitar fondo automáticamente (se omite en cartas que ya vienen transparentes)</label>
      <div class="drop opm-drop" id="opmDrop">…o pega (Ctrl+V), arrastra una imagen aquí, o <label style="text-decoration:underline;cursor:pointer">elige un archivo<input type="file" id="opmFile" accept="image/*" hidden></label></div>
      <div id="opmImgMsg"></div>
      <div id="opmImgGrid"></div>
      <div id="opmResult" style="display:none">
        <div class="opm-check" style="border-radius:8px"><img id="opmImgPrev"></div>
        <div class="row" style="margin-top:8px"><input type="text" id="opmFname" style="flex:1"><button id="opmUse">✅ Usar esta imagen (descarga el PNG)</button></div>
      </div></div>`;
    document.body.appendChild(m);
    const msg = t => $('#opmImgMsg').textContent = t;

    $('#opmX').onclick = () => m.remove();
    m.addEventListener('mousedown', e => { if (e.target === m) m.remove(); });
    $('#opmCfg').onclick = () => {
      const k = prompt('Google API key (Custom Search JSON API):', get(LS.key)); if (k === null) return;
      const c = prompt('Search engine ID (cx) con "Búsqueda de imágenes" activada:', get(LS.cx)); if (c === null) return;
      set(LS.key, k.trim()); set(LS.cx, c.trim()); msg('Guardado en este navegador.');
    };
    let start = 1;
    async function go(more) {
      const q = $('#opmQ').value.trim(); if (!q) return;
      const src = $('#opmSrc').value; msg('Buscando…'); if (!more) { $('#opmImgGrid').innerHTML = ''; start = 1; }
      try {
        const res = src === 'pokemon' ? await searchPokemon(q) : await searchGoogle(q, start);
        if (!res.length && !more) msg('Sin resultados. Prueba con otro nombre o con otra fuente.'); else msg('Haz clic en la imagen que quieras.');
        res.forEach(r => {
          const d = document.createElement('div'); d.className = 'it';
          d.innerHTML = `<img src="${r.thumb}" loading="lazy" referrerpolicy="no-referrer"><div>${(r.label || '').replace(/</g, '&lt;').slice(0, 60)}</div>`;
          d.onclick = () => pick(r);
          $('#opmImgGrid').appendChild(d);
        });
        if (src === 'google' && res.length) { start += 10; }
      } catch (e) { msg('⚠️ ' + e.message); }
    }
    $('#opmGo').onclick = () => go(false);
    $('#opmQ').addEventListener('keydown', e => { if (e.key === 'Enter') go(false); });

    async function process(blob, transparent) {
      try {
        let out = blob;
        if ($('#opmBg').checked && !transparent) {
          msg('Quitando fondo… (la primera vez descarga el modelo, ~1 min)'); out = await removeBg(blob);
        }
        out = await trim(out);
        current = { blob: out };
        $('#opmImgPrev').src = URL.createObjectURL(out);
        $('#opmFname').value = slug(($('#formName') || {}).value || $('#opmQ').value) + '.png';
        $('#opmResult').style.display = 'block'; msg('Listo. Revisa cómo quedó.');
        $('#opmResult').scrollIntoView({ behavior: 'smooth' });
      } catch (e) { msg('⚠️ ' + e.message); }
    }
    async function pick(r) {
      msg('Descargando imagen…');
      try { await process(await fetchBlob(r.full), r.transparent); } catch (e) { msg('⚠️ ' + e.message); }
    }
    $('#opmFile').onchange = e => e.target.files[0] && process(e.target.files[0], false);
    $('#opmDrop').ondragover = e => e.preventDefault();
    $('#opmDrop').ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) process(f, false); };
    m.addEventListener('paste', e => { const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/')); if (it) process(it.getAsFile(), false); });

    $('#opmUse').onclick = () => {
      if (!current) return;
      const fname = slug($('#opmFname').value.replace(/\.png$/i, '')) + '.png';
      const a = document.createElement('a'); a.href = URL.createObjectURL(current.blob); a.download = fname; a.click();
      const ta = $('#formImages'); const path = IMG_DIR + fname;
      const lines = ta.value.split('\n').map(s => s.trim()).filter(Boolean).filter(s => !/placeholder/.test(s));
      ta.value = [path, ...lines.filter(l => l !== path)].join('\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      m.remove();
      alert(`Imagen descargada como ${fname}.\nMuévela a la carpeta ${IMG_DIR} del proyecto y sube los cambios. La ruta ya quedó escrita en el formulario.`);
    };
  }

  // ---------- Inyectar botón junto a #formImages ----------
  function inject() {
    const ta = $('#formImages');
    if (!ta || $('#opmFindImgBtn')) return;
    const b = document.createElement('button');
    b.id = 'opmFindImgBtn'; b.type = 'button'; b.textContent = '🔎 Buscar imagen sin fondo';
    b.style.cssText = 'margin:6px 0;padding:8px 12px;border:0;border-radius:8px;background:#6a4c9c;color:#fff;cursor:pointer;font-weight:600';
    b.onclick = openModal;
    ta.parentNode.insertBefore(b, ta);
  }
  new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
  inject();
})();
