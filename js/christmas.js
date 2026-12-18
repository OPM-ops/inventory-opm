// christmas.js — Tema navideño de One Play More (un solo archivo, sin tocar el CSS).
// Nieve, guirnalda de luces, gorro en el logo y Pikachu (imagen PNG) empujando una bola de nieve.
// Se activa solo del 1 de dic al 2 de ene (el 3 de enero se apaga solo). Para forzarlo: window.XMAS_FORCE = true (antes de cargar).
// El botón ❄️ (abajo a la izquierda) lo apaga/enciende y recuerda la elección.
(function () {
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  const inSeason = (m === 11) || (m === 0 && d <= 2);
  if (!inSeason && !window.XMAS_FORCE) return;

  const KEY = 'opm_xmas_off';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let off = false; try { off = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // ---------- CSS ----------
  const css = `
  .xmas-garland{position:absolute;top:0;left:0;right:0;height:26px;pointer-events:none;z-index:900;
    display:flex;justify-content:space-around;overflow:hidden}
  .xmas-garland::before{content:"";position:absolute;top:0;left:0;right:0;height:10px;
    border-bottom:2px solid #2d6a3e;border-radius:0 0 50% 50% / 0 0 100% 100%;opacity:.7}
  .xmas-bulb{width:9px;height:13px;margin-top:8px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;
    animation:xmasBlink 1.8s infinite ease-in-out}
  .xmas-bulb:nth-child(4n+1){background:#ff3b3b;box-shadow:0 0 8px 2px #ff3b3b;animation-delay:0s}
  .xmas-bulb:nth-child(4n+2){background:#ffd23f;box-shadow:0 0 8px 2px #ffd23f;animation-delay:.45s}
  .xmas-bulb:nth-child(4n+3){background:#3ddc84;box-shadow:0 0 8px 2px #3ddc84;animation-delay:.9s}
  .xmas-bulb:nth-child(4n+4){background:#4da3ff;box-shadow:0 0 8px 2px #4da3ff;animation-delay:1.35s}
  @keyframes xmasBlink{0%,100%{opacity:1}50%{opacity:.35}}
  #xmasSnow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}
  body.xmas .announcement-bar{background:linear-gradient(90deg,#b3202a,#d63b3b,#b3202a)!important;color:#fff!important}
  body.xmas .cart-count{background:#d63b3b!important;color:#fff!important}
  body.xmas .site-footer{border-top:4px solid #fff;box-shadow:0 -4px 0 #d63b3b}
  .xmas-hat{position:absolute;width:44%;top:-38%;left:-6%;transform:rotate(-14deg);pointer-events:none}
  .xmas-logo-wrap{position:relative;display:inline-block}
  #xmasPika{position:fixed;left:0;bottom:6px;z-index:9980;display:flex;align-items:flex-end;pointer-events:none;
    animation:xmasRoll 34s linear infinite}
  #xmasPika img.pika{height:120px;width:auto;position:relative;z-index:1;transform:scaleX(-1);animation:xmasBob .5s ease-in-out infinite alternate}
  #xmasBall{width:64px;height:64px;border-radius:50%;margin-left:-34px;position:relative;z-index:2;border:2.5px solid #b9d3ea;
    background:radial-gradient(circle at 35% 30%,#fff 0,#fff 55%,#eef6ff 100%);
    box-shadow:inset -5px -7px 10px rgba(150,190,225,.35),0 0 0 3px rgba(255,255,255,.7),0 3px 6px rgba(0,0,0,.2);
    transform-origin:0% 100%;animation:xmasGrow 34s linear infinite}
  #xmasBall::after{content:"";position:absolute;inset:0;border-radius:50%;
    background:radial-gradient(circle at 60% 65%,rgba(150,185,220,.5) 0 6px,transparent 7px),
               radial-gradient(circle at 30% 70%,rgba(150,185,220,.45) 0 4px,transparent 5px),
               radial-gradient(circle at 70% 30%,rgba(150,185,220,.4) 0 5px,transparent 6px);
    animation:xmasSpin 3s linear infinite}
  @keyframes xmasRoll{from{transform:translateX(-200px)}to{transform:translateX(calc(100vw + 60px))}}
  @keyframes xmasGrow{from{transform:scale(.8)}to{transform:scale(1.4)}}
  @keyframes xmasSpin{to{transform:rotate(360deg)}}
  @keyframes xmasBob{from{transform:scaleX(-1) translateY(0) rotate(-2deg)}to{transform:scaleX(-1) translateY(-4px) rotate(2deg)}}
  #xmasToggle{position:fixed;left:10px;bottom:110px;z-index:9995;width:38px;height:38px;border-radius:50%;
    border:none;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);cursor:pointer;font-size:18px}
  body.xmas-off .xmas-garland,body.xmas-off #xmasSnow,body.xmas-off #xmasPika,body.xmas-off .xmas-hat{display:none!important}
  @media(max-width:600px){#xmasPika img.pika{height:120px;width:auto;position:relative;z-index:1;transform:scaleX(-1);animation:xmasBob .5s ease-in-out infinite alternate}#xmasBall{width:46px;height:46px}}
  @media(prefers-reduced-motion:reduce){#xmasPika,#xmasBall,.xmas-bulb{animation:none!important}#xmasPika{left:12px}}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  document.body.classList.add('xmas');
  if (off) document.body.classList.add('xmas-off');

  // ---------- Guirnalda ----------
  const header = document.querySelector('.site-header');
  if (header) {
    if (getComputedStyle(header).position === 'static') header.style.position = 'relative';
    const g = document.createElement('div'); g.className = 'xmas-garland';
    g.innerHTML = '<span class="xmas-bulb"></span>'.repeat(26);
    header.appendChild(g);
  }

  // ---------- Gorro en el logo ----------
  const logo = document.querySelector('.logo-img');
  if (logo && logo.parentNode) {
    const wrap = document.createElement('span'); wrap.className = 'xmas-logo-wrap';
    logo.parentNode.insertBefore(wrap, logo); wrap.appendChild(logo);
    wrap.insertAdjacentHTML('beforeend', `<svg class="xmas-hat" viewBox="0 0 100 80" aria-hidden="true">
      <path d="M12 62 Q30 8 78 14 Q64 34 88 62 Z" fill="#d63b3b"/>
      <rect x="6" y="56" width="88" height="16" rx="8" fill="#fff"/>
      <circle cx="80" cy="14" r="9" fill="#fff"/></svg>`);
  }

  // ---------- Pikachu + bola de nieve ----------
  const pika = document.createElement('div'); pika.id = 'xmasPika'; pika.setAttribute('aria-hidden', 'true');
  pika.innerHTML = `
  <img class="pika" src="images/christmas/pikachu.png" alt="" draggable="false"><div id="xmasBall"></div>`;
  document.body.appendChild(pika);

  // ---------- Botón on/off ----------
  const btn = document.createElement('button');
  btn.id = 'xmasToggle'; btn.type = 'button'; btn.title = 'Activar/desactivar tema navideño'; btn.textContent = '❄️';
  btn.onclick = () => {
    off = !off; document.body.classList.toggle('xmas-off', off);
    try { localStorage.setItem(KEY, off ? '1' : '0'); } catch (e) {}
    if (!off) startSnow();
  };
  document.body.appendChild(btn);

  // ---------- Nieve ----------
  const cv = document.createElement('canvas'); cv.id = 'xmasSnow'; document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); let W, H, flakes = [], raf = null;
  function resize() { W = cv.width = innerWidth; H = cv.height = innerHeight; }
  addEventListener('resize', resize); resize();
  const N = reduce ? 25 : (innerWidth < 600 ? 45 : 90);
  for (let i = 0; i < N; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H,
    r: 1 + Math.random() * 3, v: .4 + Math.random() * 1.1, s: Math.random() * Math.PI * 2 });
  function frame() {
    if (off || document.hidden) { raf = null; return; }
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.shadowColor = 'rgba(120,150,190,.6)'; ctx.shadowBlur = 3;
    for (const f of flakes) {
      f.y += f.v; f.s += .02; f.x += Math.sin(f.s) * .5;
      if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  function startSnow() { if (!raf && !off) raf = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', startSnow);
  startSnow();
})();
