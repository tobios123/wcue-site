// The small stage at the top: eight moving lights, floor lights and an LED
// screen, drawn on a canvas and played with buttons that look like the app's.
{
  const cv = document.getElementById('stage'), g = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SETS = {
    colour: {bar: '#7a97e8', items: [
      ['Beams', ['#29b6f6', '#ffb020']], ['Warm white', ['#ffc383']], ['Red', ['#ff1c2e']], ['Magenta', ['#ff2bb8']],
      ['Sunset', ['#ff5a1f', '#ffae34', '#b5179e', '#4a1fd1']], ['Ocean', ['#0b3bd8', '#12b5c9', '#9ff3ff']],
      ['Forest', ['#0f8a2f', '#7ed957', '#c7f25a']], ['Party', ['#ff2bb8', '#7a2cff', '#29b6f6', '#ffe14a']]]},
    fx: {bar: '#e07ab0', items: ['Steady', 'Wave', 'Chase', 'Sparkle', 'Plasma', 'Fire', 'Rain', 'Ripple'].map(n => [n])},
    move: {bar: '#7fe3ee', items: ['Straight', 'Cross', 'Fan', 'Sweep', 'Circle', 'Crowd', 'Drums', 'Ballyhoo'].map(n => [n])}
  };
  const on = {colour: 0, fx: calm ? 0 : 1, move: calm ? 1 : 3};
  let level = 1, dark = false;

  const redraw = () => { if (calm) frame(4000); };
  for (const row of document.querySelectorAll('#desk .row')) {
    const k = row.dataset.k;
    row.style.setProperty('--c', SETS[k].bar);
    SETS[k].items.forEach(([name], i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', i === on[k]);
      b.onclick = () => { on[k] = i; [...row.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); redraw(); };
      row.append(b);
    });
  }
  document.getElementById('level').oninput = e => { level = e.target.value / 100; redraw(); };
  document.getElementById('dark').onclick = e => { dark = !dark; e.currentTarget.setAttribute('aria-pressed', dark); redraw(); };

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const pals = SETS.colour.items.map(([, p]) => p.map(rgb));
  // a colour from the palette, 0..1, going round
  const pick = p => {
    const c = pals[on.colour]; p = ((p % 1) + 1) % 1 * c.length;
    const a = c[Math.floor(p) % c.length], b = c[Math.ceil(p) % c.length], f = p % 1;
    return a.map((v, i) => v + (b[i] - v) * f);
  };
  const css = (c, a) => `rgba(${c.map(v => Math.round(v)).join()},${Math.max(0, a).toFixed(3)})`;
  const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  // how bright light i of n is, 0..1
  const dim = (i, n, t) => {
    switch (SETS.fx.items[on.fx][0]) {
      case 'Wave': return .3 + .7 * (.5 + .5 * Math.sin(t * 2 - i / n * 6.28));
      case 'Chase': { const d = ((i - t * 3) % n + n) % n; return d < 3 ? 1 - d * .3 : .12; }
      case 'Sparkle': { const s = Math.floor(t * 2 + hash(i) * 2); return .2 + .8 * hash(i * 9 + s) * (1 - (t * 2 + hash(i) * 2) % 1); }
      case 'Fire': return .55 + .3 * Math.sin(t * 5 + i * 2.3) * Math.sin(t * 3.1 + i);
      case 'Rain': return .35 + .5 * (1 - (t * .7 + hash(i)) % 1);
      case 'Ripple': return .3 + .7 * Math.max(0, Math.sin(t * 2.4 - Math.abs(i - (n - 1) / 2)));
      case 'Plasma': return .65 + .3 * Math.sin(t * 1.3 + i);
    }
    return 1;
  };
  // the LED screen: [place in the palette, brightness]
  const pixel = (x, y, W, H, t) => {
    const u = x / W, v = y / H;
    switch (SETS.fx.items[on.fx][0]) {
      case 'Wave': { const d = Math.abs(v - .5 - .32 * Math.sin(u * 7 - t * 2)); return [u + t * .05, Math.max(.05, 1 - d * 3.4)]; }
      case 'Chase': return [u, Math.max(.05, 1 - ((u + v * .3 - t * .35) % .33 + .33) % .33 * 4.5)];
      case 'Sparkle': { const s = t * 1.4 + hash(x * 7 + y * 131); return [hash(x + y * 53), hash(Math.floor(s) * 3 + x * 17 + y * 91) > .8 ? 1 - s % 1 : .05]; }
      case 'Plasma': { const s = Math.sin(u * 8 + t) + Math.sin(v * 5 - t * 1.3) + Math.sin((u + v) * 6 + t * .7); return [s / 5 + .5, .85]; }
      case 'Fire': { const h = .35 + .4 * Math.abs(Math.sin(x * .9 + t * 2.2) * Math.sin(x * .37 - t * 1.7)); return [(1 - v) * .5, Math.max(.03, 1 - Math.max(0, 1 - v - h) * 5)]; }
      case 'Rain': { const d = ((v - t * (.4 + hash(x) * .4) - hash(x * 3)) % 1 + 1) % 1; return [hash(x), Math.max(.04, d * 1.9 - .9)]; }
      case 'Ripple': { const r = Math.hypot((u - .5) * 2.4, v - .5); return [r * .5, .12 + .88 * Math.max(0, Math.sin(r * 14 - t * 4))]; }
    }
    return [u * .98, .75];
  };
  // where light i of n points: sideways reach as part of the width, and how low
  const aim = (i, n, t) => {
    const p = i / (n - 1) - .5;
    switch (SETS.move.items[on.move][0]) {
      case 'Cross': return [-p * .8, 1];
      case 'Fan': return [p * .9, .95];
      case 'Sweep': return [.26 * Math.sin(t * .9 + i * .35), 1];
      case 'Circle': return [.14 * Math.cos(t * 1.4 + i * .8), .92 + .14 * Math.sin(t * 1.4 + i * .8)];
      case 'Crowd': return [p * .35, 1.35];
      case 'Drums': return [-p * .84, .8];
      case 'Ballyhoo': return [.34 * Math.sin(t * 1.1 + i * 1.9), .95 + .25 * Math.sin(t * .8 + i * 2.7)];
    }
    return [0, 1];
  };

  let w = 0, h = 0;
  const size = () => {
    const r = Math.min(devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * r; cv.height = h * r; g.setTransform(r, 0, 0, r, 0, 0);
  };

  function frame(ms) {
    const t = ms / 1000, lv = dark ? 0 : level, floor = h * .8, truss = h * .1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#08090c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#14161b'; g.fillRect(0, floor, w, h - floor);

    // the LED screen
    const W = w < 600 ? 28 : 48, H = 14, cell = Math.min(w * .62 / W, h * .46 / H), x0 = (w - W * cell) / 2, y0 = h * .23;
    g.fillStyle = '#030304'; g.fillRect(x0 - 5, y0 - 5, W * cell + 10, H * cell + 10);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [p, b] = pixel(x, y, W, H, t);
      g.fillStyle = css(pick(p).map(v => v * b * lv + 9), 1);
      g.fillRect(x0 + x * cell + cell * .12, y0 + y * cell + cell * .12, cell * .76, cell * .76);
    }

    // drums and a microphone, black in front of the screen
    const s = h / 440, cx = w / 2;
    g.fillStyle = '#050608';
    for (const [x, y, r] of [[0, -34, 34], [-46, -26, 24], [48, -26, 26], [-26, -76, 15], [26, -76, 15]]) { g.beginPath(); g.arc(cx + x * s, floor + y * s, r * s, 0, 7); g.fill(); }
    for (const d of [-1, 1]) { g.fillRect(cx + d * 76 * s - s, floor - 112 * s, 2.5 * s, 112 * s); g.beginPath(); g.ellipse(cx + d * 76 * s, floor - 112 * s, 32 * s, 4 * s, d * .18, 0, 7); g.fill(); }
    const mx = cx - 170 * s;
    g.fillRect(mx - 1.5 * s, floor - 100 * s, 3 * s, 100 * s); g.fillRect(mx - 16 * s, floor - 4 * s, 32 * s, 4 * s);
    g.beginPath(); g.ellipse(mx + 7 * s, floor - 104 * s, 12 * s, 6 * s, -.5, 0, 7); g.fill();

    // beams and their pools on the floor
    g.globalCompositeOperation = 'lighter';
    const n = w < 600 ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const x = w * (.08 + .84 * i / (n - 1)), y = truss + 20 * s, [dx, low] = aim(i, n, t);
      const c = pick(on.colour ? i / n : (i % 2) / 2), b = dim(i, n, t) * lv;
      const ex = x + dx * w, ey = Math.min(y + (floor + h * .08 - y) * low, h * 1.1), sp = h * .085;
      const f = g.createLinearGradient(x, y, ex, ey);
      f.addColorStop(0, css(c, .8 * b)); f.addColorStop(.5, css(c, .3 * b)); f.addColorStop(1, css(c, .1 * b));
      g.fillStyle = f; g.beginPath(); g.moveTo(x - 4 * s, y); g.lineTo(x + 4 * s, y); g.lineTo(ex + sp, ey); g.lineTo(ex - sp, ey); g.fill();
      g.fillStyle = css(c, .3 * b); g.beginPath(); g.ellipse(ex, ey, sp, sp * .24, 0, 0, 7); g.fill();
    }
    // floor lights shine up
    const m = 10;
    for (let i = 0; i < m; i++) {
      const x = w * (i + .5) / m, y = h * .97, c = pick(i / m + .3), b = dim(m - i, m, t) * lv, r = h * .24;
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, css(c, .75 * b)); f.addColorStop(.25, css(c, .2 * b)); f.addColorStop(1, css(c, 0));
      g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }

    // the truss and the lights on it
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#4a4f59'; g.lineWidth = Math.max(1.5, 2.5 * s);
    g.beginPath(); g.moveTo(0, truss - 14 * s); g.lineTo(w, truss - 14 * s); g.moveTo(0, truss + 4 * s); g.lineTo(w, truss + 4 * s);
    for (let x = 0, up = 1; x < w; x += 20 * s, up ^= 1) { g.moveTo(x, truss + (up ? -14 : 4) * s); g.lineTo(x + 20 * s, truss + (up ? 4 : -14) * s); }
    g.stroke();
    for (let i = 0; i < n; i++) {
      const x = w * (.08 + .84 * i / (n - 1)), [dx, low] = aim(i, n, t);
      g.save(); g.translate(x, truss + 12 * s); g.rotate(-Math.atan2(dx * w, (floor - truss) * low));
      g.fillStyle = '#2b2f37'; g.fillRect(-9 * s, -8 * s, 18 * s, 22 * s);
      g.fillStyle = css(pick(on.colour ? i / n : (i % 2) / 2).map(v => v * .5 + 120), .15 + .85 * dim(i, n, t) * lv);
      g.fillRect(-7 * s, 11 * s, 14 * s, 4 * s); g.restore();
    }
  }

  let seen = true;
  const loop = ms => { if (seen) { frame(ms); requestAnimationFrame(loop); } };
  const ro = new ResizeObserver(() => { size(); frame(calm ? 4000 : performance.now()); });
  ro.observe(cv);
  if (!calm) {
    // stand still while the stage is out of view
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(loop); });
    io.observe(cv);
    requestAnimationFrame(loop);
  }
}
