// 比較スライダー
document.querySelectorAll('.cmp input').forEach(r => {
  const set = () => r.parentElement.style.setProperty('--p', r.value + '%');
  r.addEventListener('input', set); set();
});

// 褪色の島：ボールが当たった場所に色が戻る
(() => {
  const isle = document.querySelector('.isle');
  if (!isle) return;
  const img = isle.querySelector('img'), cv = isle.querySelector('canvas'), ctx = cv.getContext('2d');
  const mask = document.createElement('canvas'), mx = mask.getContext('2d');
  const zones = [...isle.querySelectorAll('.zone')];
  const say = document.querySelector('#isle-say'), again = document.querySelector('#isle-again');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colors = ['#d9433f', '#2f9a5b', '#2f6fd6', '#e8b526'];
  const first = say.textContent;
  let W, H, fit, shots = [], done = [], turn = 0, running = false, full = false;

  // 画像座標(0-1)と画面座標の変換。object-fit: cover と同じ計算
  const toXY = (u, v) => [fit.x + u * fit.w, fit.y + v * fit.h];
  const toUV = (x, y) => [(x - fit.x) / fit.w, (y - fit.y) / fit.h];

  function size() {
    const b = isle.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2, 1920 / b.width);
    W = b.width; H = b.height;
    for (const c of [cv, mask]) { c.width = W * d; c.height = H * d; c.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
    const iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(W / iw, H / ih);
    fit = { w: iw * s, h: ih * s, x: (W - iw * s) / 2, y: (H - ih * s) / 2 };
    zones.forEach(z => { const [x, y] = toXY(+z.dataset.u, +z.dataset.v); z.style.left = x + 'px'; z.style.top = y + 'px'; });
    done.forEach(s => splat(mx, s, 1));
    paint();
  }
  function splat(c, s, t) {
    const [x, y] = toXY(s.u, s.v), R = s.r * fit.w * t;
    for (const b of s.blobs) {
      const bx = x + b.x * R, by = y + b.y * R * .72, r = Math.max(b.r * R, .5);
      const g = c.createRadialGradient(bx, by, r * .72, bx, by, r);
      g.addColorStop(0, '#000'); g.addColorStop(1, '#0000');
      c.fillStyle = g; c.fillRect(bx - r, by - r, 2 * r, 2 * r);
    }
  }
  function paint(now) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(mask, 0, 0, W, H);
    const live = shots.filter(s => now >= s.hit);
    live.forEach(s => { const t = Math.min((now - s.hit) / s.grow, 1); splat(ctx, s, 1 - (1 - t) ** 3); });
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(img, fit.x, fit.y, fit.w, fit.h);
    ctx.globalCompositeOperation = 'source-over';
    shots.filter(s => now < s.hit && s.ball).forEach(s => {
      const t = Math.max(0, 1 - (s.hit - now) / 420), [x, y] = toXY(s.u, s.v), r = 30 * (1 - t) + 7;
      const bx = W / 2 + (x - W / 2) * t, by = H + 30 + (y - H - 30) * t - Math.sin(t * Math.PI) * H * .12;
      ctx.fillStyle = s.ball; ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill();
    });
  }
  function loop(now) {
    paint(now);
    const queue = shots; shots = [];   // light() が新しい色を追加することがある
    const rest = queue.filter(s => {
      if (now >= s.hit && !s.told) { s.told = true; if (s.zone) light(s.zone, s.ball); }
      if (now < s.hit + s.grow) return true;
      splat(mx, s, 1); done.push(s); return false;
    });
    shots = rest.concat(shots);
    if (shots.length) requestAnimationFrame(loop); else { running = false; paint(now); }
  }
  function add(s) {
    s.blobs = [{ x: 0, y: 0, r: .78 }];
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.283 + Math.random() * .4, d = .5 + Math.random() * .22;
      s.blobs.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: .22 + Math.random() * .24 });
    }
    s.hit = performance.now() + (s.ball && !calm ? 420 : 0);
    s.grow = calm ? 1 : s.grow || 700;
    shots.push(s);
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  function shoot(u, v, zone) {
    if (full) return;
    if (!zone) zone = zones.find(z => Math.hypot(z.dataset.u - u, (z.dataset.v - v) * .56) < .075);
    add({ u, v, r: .15, ball: colors[turn++ % 4], zone });
  }
  function light(z, c) {
    if (z.classList.contains('lit')) return;
    z.classList.add('lit'); z.style.setProperty('--c', c);
    const left = zones.filter(z => !z.classList.contains('lit')).length;
    say.textContent = left ? `「${z.dataset.name}」に色が戻りました。残り${left}区域` : '島のすべてに色が戻りました';
    if (!left) { full = true; again.textContent = 'もう一度、色を消す'; add({ u: .5, v: .5, r: 1.3, grow: 1800 }); }
  }
  isle.addEventListener('click', e => {
    const z = e.target.closest('.zone');
    if (z) return shoot(+z.dataset.u, +z.dataset.v, z);
    const b = isle.getBoundingClientRect();
    shoot(...toUV(e.clientX - b.left, e.clientY - b.top));
  });
  again.addEventListener('click', e => {
    e.stopPropagation();
    if (full) {
      full = false; shots = []; done = []; mx.clearRect(0, 0, W, H); paint();
      zones.forEach(z => z.classList.remove('lit'));
      say.textContent = first; again.textContent = 'すべての色を戻す';
    } else zones.filter(z => !z.classList.contains('lit')).forEach((z, i) => setTimeout(() => shoot(+z.dataset.u, +z.dataset.v, z), calm ? 0 : i * 180));
  });
  const start = () => {
    size(); new ResizeObserver(() => { if (Math.abs(isle.clientWidth - W) + Math.abs(isle.clientHeight - H) > 1) size(); }).observe(isle);
    setTimeout(() => { if (!done.length && !shots.length) shoot(+zones[0].dataset.u, +zones[0].dataset.v, zones[0]); }, 700);
  };
  img.complete && img.naturalWidth ? start() : img.addEventListener('load', start);
})();
