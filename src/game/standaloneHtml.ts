// Generates a completely self-contained offline HTML5 version of Kule
// that runs inside any mobile browser or Android WebView without internet.
export function buildStandaloneGameHtml(): string {
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="theme-color" content="#0F172A" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <title>Kule</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: #0F172A; color: #F1F5F9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      user-select: none; -webkit-user-select: none;
      touch-action: manipulation;
    }
    #app { position: relative; width: 100%; height: 100%; }
    canvas { display: block; width: 100%; height: 100%; touch-action: manipulation; }
    .hud {
      position: absolute; top: 0; left: 0; right: 0;
      padding: max(18px, env(safe-area-inset-top)) 20px 12px;
      display: flex; justify-content: space-between; align-items: flex-start;
      pointer-events: none;
    }
    .score-num { font-size: 44px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -0.03em; }
    .meta { font-size: 12px; color: #94A3B8; margin-top: 6px; font-variant-numeric: tabular-nums; }
    .combo { color: #FBBF24; font-weight: 600; }
    .hud-btn {
      pointer-events: auto;
      background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(148, 163, 184, 0.25);
      color: #E2E8F0; border-radius: 10px; padding: 10px 14px; font-size: 13px; font-weight: 600;
      cursor: pointer; min-height: 44px;
    }
    .hud-btn:active { transform: scale(0.97); }
    .overlay {
      position: absolute; inset: 0; display: flex; flex-direction: column;
      align-items: center; justify-content: center; padding: 24px;
      background: rgba(15, 23, 42, 0.56); backdrop-filter: blur(6px);
      text-align: center;
    }
    .overlay.hidden { display: none; }
    h1 { font-size: 52px; font-weight: 700; letter-spacing: -0.04em; margin-bottom: 8px; }
    .sub { color: #CBD5E1; font-size: 15px; max-width: 280px; line-height: 1.5; margin-bottom: 24px; }
    .seg {
      display: inline-flex; gap: 4px; padding: 4px; border-radius: 12px;
      background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(148, 163, 184, 0.22);
      margin-bottom: 20px;
    }
    .seg button {
      border: 0; background: transparent; color: #94A3B8; font-size: 13px; font-weight: 600;
      padding: 10px 18px; border-radius: 8px; cursor: pointer; min-height: 40px;
    }
    .seg button.active { background: #1E293B; color: #F8FAFC; }
    .cta {
      border: 0; background: #F59E0B; color: #0F172A; font-size: 16px; font-weight: 700;
      padding: 14px 36px; border-radius: 12px; cursor: pointer; min-height: 48px;
    }
    .cta:active { transform: scale(0.98); }
    .stats {
      display: flex; gap: 28px; margin: 16px 0 26px; font-variant-numeric: tabular-nums;
    }
    .stat-label { font-size: 12px; color: #94A3B8; }
    .stat-val { font-size: 28px; font-weight: 700; color: #F8FAFC; }
    .hint { position: absolute; bottom: max(22px, env(safe-area-inset-bottom)); left: 0; right: 0; text-align: center; font-size: 13px; color: #94A3B8; pointer-events: none; }
  </style>
</head>
<body>
  <div id="app">
    <canvas id="c"></canvas>
    <div class="hud" id="hud" style="display:none">
      <div>
        <div class="score-num" id="scoreVal">0</div>
        <div class="meta">En İyi: <span id="bestVal">0</span> <span id="comboVal" class="combo"></span></div>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="hud-btn" id="muteBtn" aria-label="Sesi kapat veya aç">Ses</button>
        <button class="hud-btn" id="pauseBtn" aria-label="Duraklat">Duraklat</button>
      </div>
    </div>
    <div class="hint hidden" id="hint">Bloku bırakmak için dokun</div>

    <div class="overlay" id="titleOverlay">
      <h1>Kule</h1>
      <p class="sub">Bloku tam hizada bırak, kuleyi olabildiğince yükselt.</p>
      <div class="seg">
        <button id="modeClassic" class="active">Klasik</button>
        <button id="modeFast">Hızlı</button>
      </div>
      <button class="cta" id="startBtn">Oyna</button>
    </div>

    <div class="overlay hidden" id="pauseOverlay">
      <h1 style="font-size:36px;">Duraklatıldı</h1>
      <p class="sub">Hazır olduğunda kaldığın yerden devam et.</p>
      <button class="cta" id="resumeBtn">Devam Et</button>
    </div>

    <div class="overlay hidden" id="overOverlay">
      <h1 style="font-size:34px;">Oyun Bitti</h1>
      <div class="stats">
        <div><div class="stat-label">Skor</div><div class="stat-val" id="overScore">0</div></div>
        <div><div class="stat-label">En İyi</div><div class="stat-val" id="overBest">0</div></div>
        <div><div class="stat-label">Tam İsabet</div><div class="stat-val" id="overPerf">0</div></div>
      </div>
      <button class="cta" id="restartBtn">Tekrar Oyna</button>
    </div>
  </div>

<script>
(() => {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const PALETTE = [
    { t:[71,85,105], l:[51,65,85], r:[30,41,59] },
    { t:[52,168,134], l:[22,130,99], r:[14,96,73] },
    { t:[245,178,66], l:[217,136,22], r:[168,94,10] },
    { t:[229,121,95], l:[194,88,65], r:[145,58,41] },
    { t:[122,149,189], l:[89,114,152], r:[58,78,110] },
    { t:[173,138,184], l:[137,103,148], r:[98,69,108] },
    { t:[108,180,170], l:[72,142,132], r:[48,105,97] },
    { t:[232,193,104], l:[194,152,64], r:[145,110,40] },
  ];
  const PENTA = [261.63,293.66,329.63,392,440,523.25,587.33,659.25,783.99,880,1046.5];
  const INIT = 3.2, BH = 0.56, BOUND = 4.55;
  let W=0, H=0, state='title', mode='classic', muted=false;
  let score=0, combo=0, perf=0, dir=1, speed=3.05, camY=0, targetCamY=0, shake=0;
  let stack=[], active=null, debris=[], rings=[], floats=[], audioCtx=null;
  let lastT = performance.now(), pTime = 0;

  const getBest = () => Number(localStorage.getItem('kule_best_' + mode) || 0);
  const setBest = (v) => localStorage.setItem('kule_best_' + mode, String(v));

  function beep(freq, dur, vol, type='triangle', delay=0) {
    if (muted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime + delay;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch {}
  }

  function tone(idx) {
    const n = PALETTE.length, s = (idx * 0.22) % n;
    const i0 = Math.floor(s) % n, i1 = (i0 + 1) % n, f = s - Math.floor(s);
    const mix = (a,b) => 'rgb(' + a.map((v,i)=>Math.round(v+(b[i]-v)*f)).join(',') + ')';
    return { t: mix(PALETTE[i0].t, PALETTE[i1].t), l: mix(PALETTE[i0].l, PALETTE[i1].l), r: mix(PALETTE[i0].r, PALETTE[i1].r) };
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  const scale = () => Math.max(28, Math.min(54, Math.min(W, H) * 0.088));
  function proj(x, y, z) {
    const s = scale();
    return { x: W * 0.5 + (x - z) * 0.88 * s, y: H * 0.68 + (x + z) * 0.44 * s - (y - camY) * s * 1.12 };
  }

  function drawSlab(b, a=1, hi=false) {
    const hw=b.w/2, hd=b.d/2, ty=b.y+BH;
    const tT=proj(b.x-hw,ty,b.z-hd), tR=proj(b.x+hw,ty,b.z-hd), tF=proj(b.x+hw,ty,b.z+hd), tL=proj(b.x-hw,ty,b.z+hd);
    const bR=proj(b.x+hw,b.y,b.z-hd), bF=proj(b.x+hw,b.y,b.z+hd), bL=proj(b.x-hw,b.y,b.z+hd);
    const c = tone(b.c);
    ctx.save(); ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(tL.x,tL.y); ctx.lineTo(tF.x,tF.y); ctx.lineTo(bF.x,bF.y); ctx.lineTo(bL.x,bL.y); ctx.closePath(); ctx.fillStyle=c.l; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tF.x,tF.y); ctx.lineTo(tR.x,tR.y); ctx.lineTo(bR.x,bR.y); ctx.lineTo(bF.x,bF.y); ctx.closePath(); ctx.fillStyle=c.r; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tT.x,tT.y); ctx.lineTo(tR.x,tR.y); ctx.lineTo(tF.x,tF.y); ctx.lineTo(tL.x,tL.y); ctx.closePath(); ctx.fillStyle=c.t; ctx.fill();
    ctx.strokeStyle = hi ? 'rgba(251,191,36,0.7)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = hi ? 1.5 : 0.85; ctx.stroke();
    ctx.restore();
  }

  function setupPreview() {
    stack = [{x:0,z:0,w:INIT,d:INIT,y:-BH*2,c:0},{x:0,z:0,w:INIT,d:INIT,y:-BH,c:0}];
    let w=INIT, d=INIT;
    for (let i=0;i<6;i++) {
      if (i>0) { if (i%2===0) w=Math.max(1.85,w-0.14); else d=Math.max(1.85,d-0.16); }
      stack.push({x:0,z:0,w,d,y:i*BH,c:i+1});
    }
    active = {x:0,z:0,w:w-0.1,d,y:6*BH,c:8,ax:'x'};
    camY = targetCamY = BH*1.6;
  }

  function spawn() {
    const p = stack[stack.length-1];
    const ax = stack.length % 2 === 1 ? 'x' : 'z';
    dir = Math.random() > 0.5 ? 1 : -1;
    const off = -dir * (BOUND - 0.15);
    active = { x: ax==='x' ? p.x+off : p.x, z: ax==='z' ? p.z+off : p.z, w: p.w, d: p.d, y: p.y+BH, c: p.c+1, ax };
  }

  function syncHud() {
    document.getElementById('scoreVal').textContent = score;
    document.getElementById('bestVal').textContent = getBest();
    document.getElementById('comboVal').textContent = combo >= 2 ? '· x' + combo : '';
  }

  function startGame() {
    state='playing'; score=0; combo=0; perf=0; debris=[]; rings=[]; floats=[]; shake=0;
    stack = [{x:0,z:0,w:INIT,d:INIT,y:-BH*2,c:0},{x:0,z:0,w:INIT,d:INIT,y:-BH,c:0},{x:0,z:0,w:INIT,d:INIT,y:0,c:1}];
    camY = targetCamY = 0; speed = mode==='fast' ? 4.4 : 3.05;
    document.getElementById('titleOverlay').classList.add('hidden');
    document.getElementById('overOverlay').classList.add('hidden');
    document.getElementById('pauseOverlay').classList.add('hidden');
    document.getElementById('hud').style.display = 'flex';
    document.getElementById('hint').classList.remove('hidden');
    spawn(); syncHud(); beep(520, 0.05, 0.07, 'sine');
  }

  function drop() {
    if (state !== 'playing' || !active) return;
    document.getElementById('hint').classList.add('hidden');
    const cur = active, prev = stack[stack.length-1], ax = cur.ax;
    const tol = mode==='fast' ? 0.14 : 0.18;
    const delta = ax==='x' ? cur.x - prev.x : cur.z - prev.z;
    const absD = Math.abs(delta), sz = ax==='x' ? prev.w : prev.d;
    if (absD >= sz) {
      debris.push({x:cur.x,z:cur.z,w:cur.w,d:cur.d,y:cur.y,vx:ax==='x'?dir*2.2:0,vz:ax==='z'?dir*2.2:0,vy:-0.6,a:1,c:cur.c});
      active = null; state='over'; shake=0.24;
      beep(293.66, 0.3, 0.11); beep(246.94, 0.3, 0.11, 'triangle', 0.07); beep(196, 0.35, 0.11, 'triangle', 0.15);
      document.getElementById('overScore').textContent = score;
      document.getElementById('overBest').textContent = getBest();
      document.getElementById('overPerf').textContent = perf;
      document.getElementById('overOverlay').classList.remove('hidden');
      return;
    }
    if (absD <= tol) {
      const placed = {x:prev.x,z:prev.z,w:prev.w,d:prev.d,y:cur.y,c:cur.c};
      combo++; perf++;
      if (combo >= 3) {
        if (ax==='x' && placed.w < INIT) placed.w = Math.min(INIT, placed.w + 0.18);
        if (ax==='z' && placed.d < INIT) placed.d = Math.min(INIT, placed.d + 0.18);
      }
      stack.push(placed);
      rings.push({x:placed.x,z:placed.z,w:placed.w,d:placed.d,y:placed.y+BH*0.5,p:0,combo});
      const pt = proj(placed.x, placed.y+BH, placed.z);
      floats.push({x:pt.x, y:pt.y-14, txt: combo>=2 ? 'Tam İsabet · x'+combo : 'Tam İsabet', life:0});
      shake=0.11;
      const f = PENTA[Math.min(combo-1, PENTA.length-1)];
      beep(f, 0.3, 0.15, 'sine'); beep(f*1.5, 0.22, 0.07, 'triangle', 0.04);
    } else {
      combo=0;
      const ov = sz - absD, placed = {...cur};
      const pc = {x:cur.x,z:cur.z,w:cur.w,d:cur.d,y:cur.y,vx:0,vz:0,vy:-0.4,a:1,c:cur.c};
      if (ax==='x') {
        placed.w = ov; placed.x = prev.x + delta/2;
        pc.w = absD; pc.x = delta>0 ? placed.x + ov/2 + absD/2 : placed.x - ov/2 - absD/2;
        pc.vx = delta>0 ? 1.65 : -1.65;
      } else {
        placed.d = ov; placed.z = prev.z + delta/2;
        pc.d = absD; pc.z = delta>0 ? placed.z + ov/2 + absD/2 : placed.z - ov/2 - absD/2;
        pc.vz = delta>0 ? 1.65 : -1.65;
      }
      stack.push(placed); debris.push(pc);
      beep(180 + Math.min(score, 30)*6, 0.1, 0.13);
    }
    score++;
    if (score > getBest()) setBest(score);
    speed = Math.min(mode==='fast' ? 8.6 : 6.7, (mode==='fast' ? 4.4 : 3.05) + score * (mode==='fast' ? 0.14 : 0.095));
    targetCamY = Math.max(0, (stack.length - 4) * BH);
    spawn(); syncHud();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
    if (state !== 'paused') {
      pTime += dt;
      camY += (targetCamY - camY) * (1 - Math.exp(-7 * dt));
      if (shake > 0) shake = Math.max(0, shake - dt);
      if (state === 'title' && active) active.x = Math.sin(pTime * 1.15) * 1.6;
      if (state === 'playing' && active) {
        const p = stack[stack.length-1];
        if (active.ax==='x') {
          active.x += dir * speed * dt;
          if (active.x - p.x > BOUND) { active.x = p.x + BOUND; dir = -1; }
          if (active.x - p.x < -BOUND) { active.x = p.x - BOUND; dir = 1; }
        } else {
          active.z += dir * speed * dt;
          if (active.z - p.z > BOUND) { active.z = p.z + BOUND; dir = -1; }
          if (active.z - p.z < -BOUND) { active.z = p.z - BOUND; dir = 1; }
        }
      }
      for (let i=debris.length-1;i>=0;i--) {
        const d = debris[i]; d.vy -= 14.5*dt; d.x += d.vx*dt; d.z += d.vz*dt; d.y += d.vy*dt; d.a -= dt*0.9;
        if (d.a <= 0) debris.splice(i, 1);
      }
      for (let i=rings.length-1;i>=0;i--) { rings[i].p += dt*2.1; if (rings[i].p >= 1) rings.splice(i,1); }
      for (let i=floats.length-1;i>=0;i--) { floats[i].life += dt; floats[i].y -= dt*38; if (floats[i].life >= 0.95) floats.splice(i,1); }
    }

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0F172A'); g.addColorStop(1, '#0B1220');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random()-0.5)*10*(shake/0.24), (Math.random()-0.5)*10*(shake/0.24));
    for (let i=Math.max(0,stack.length-28); i<stack.length; i++) drawSlab(stack[i], 1, i===stack.length-1 && state==='playing');
    for (const r of rings) {
      const ex = r.p*0.85, hw=r.w/2+ex, hd=r.d/2+ex;
      const p1=proj(r.x-hw,r.y,r.z-hd), p2=proj(r.x+hw,r.y,r.z-hd), p3=proj(r.x+hw,r.y,r.z+hd), p4=proj(r.x-hw,r.y,r.z+hd);
      ctx.save(); ctx.beginPath(); ctx.moveTo(p1.x,p1.y); ctx.lineTo(p2.x,p2.y); ctx.lineTo(p3.x,p3.y); ctx.lineTo(p4.x,p4.y); ctx.closePath();
      ctx.strokeStyle = r.combo>=3 ? '#FBBF24' : '#34D399'; ctx.globalAlpha = Math.max(0,1-r.p)*0.9; ctx.lineWidth = 2.4 - r.p*1.4; ctx.stroke(); ctx.restore();
    }
    if (active) drawSlab(active, state==='title'?0.92:1, true);
    for (const d of debris) drawSlab(d, d.a, false);
    for (const f of floats) {
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.life/0.95);
      ctx.font = '600 14px sans-serif'; ctx.textAlign='center'; ctx.fillStyle='#FBBF24'; ctx.fillText(f.txt, f.x, f.y); ctx.restore();
    }
    ctx.restore();
    requestAnimationFrame(loop);
  }

  document.getElementById('modeClassic').onclick = () => {
    mode='classic'; document.getElementById('modeClassic').classList.add('active'); document.getElementById('modeFast').classList.remove('active');
  };
  document.getElementById('modeFast').onclick = () => {
    mode='fast'; document.getElementById('modeFast').classList.add('active'); document.getElementById('modeClassic').classList.remove('active');
  };
  document.getElementById('startBtn').onclick = startGame;
  document.getElementById('restartBtn').onclick = startGame;
  document.getElementById('muteBtn').onclick = (e) => {
    muted = !muted; e.target.textContent = muted ? 'Sessiz' : 'Ses';
  };
  document.getElementById('pauseBtn').onclick = () => {
    if (state==='playing') { state='paused'; document.getElementById('pauseOverlay').classList.remove('hidden'); }
  };
  document.getElementById('resumeBtn').onclick = () => {
    state='playing'; lastT=performance.now(); document.getElementById('pauseOverlay').classList.add('hidden');
  };
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); drop(); });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (state==='playing') drop(); else if (state!=='paused') startGame(); }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state==='playing') { state='paused'; document.getElementById('pauseOverlay').classList.remove('hidden'); }
      else if (state==='paused') { state='playing'; lastT=performance.now(); document.getElementById('pauseOverlay').classList.add('hidden'); }
    }
  });

  setupPreview();
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}

export function downloadStandaloneGameHtml(): void {
  const html = buildStandaloneGameHtml();
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, 'kule-oyunu.html');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
