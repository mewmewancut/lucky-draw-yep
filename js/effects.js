/* Hiệu ứng: nền sao, vòng quay, pháo giấy, âm thanh. Không giữ trạng thái trò chơi. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fitCanvas(canvas, w, h) {
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* ---------- Nền sao và chòm sao ---------- */

  // Bộ sinh số có hạt giống cố định để nền giống nhau mỗi lần vẽ (chỉ trang trí).
  function seeded(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
  }

  function drawSky(canvas, theme) {
    const w = innerWidth, h = innerHeight;
    const ctx = fitCanvas(canvas, w, h);
    const rnd = seeded(41);
    const dark = theme === 'dark';
    const unit = Math.max(1, Math.min(w, h) / 700);
    const dots = Array.from({ length: dark ? 90 : 46 }, () => {
      // Nền sáng: gom chòm sao về góc phải trên để không đè lên chữ.
      const x = dark ? rnd() * w : w * (0.56 + 0.44 * rnd());
      const y = dark ? rnd() * h : h * 0.42 * rnd();
      return { x, y, r: (0.6 + rnd() * 1.5) * unit, a: 0.25 + rnd() * 0.6 };
    });
    const reach = 95 * unit;
    ctx.lineWidth = 0.7 * unit;
    for (let i = 0; i < dots.length; i++) {
      for (let j = i + 1; j < dots.length; j++) {
        const d = Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y);
        if (d > reach) continue;
        const a = (1 - d / reach) * (dark ? 0.28 : 0.3);
        ctx.strokeStyle = dark ? `rgba(190,220,255,${a})` : `rgba(70,105,200,${a})`;
        ctx.beginPath(); ctx.moveTo(dots[i].x, dots[i].y); ctx.lineTo(dots[j].x, dots[j].y); ctx.stroke();
      }
    }
    dots.forEach((p) => {
      ctx.fillStyle = dark ? `rgba(255,255,255,${p.a})` : `rgba(60,95,190,${p.a * 0.55})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    });
  }

  /* ---------- Vòng quay ---------- */

  const SLICES = ['#edf1ff', '#3260ec', '#9ae6fb', '#174597'];
  const INKS = ['#12367f', '#ffffff', '#0d2c6b', '#ffffff'];

  // Kim chỉ nằm bên phải (góc 0), nên tên trúng nằm ngang và đọc được ngay.
  function drawWheel(canvas, names, highlight = -1) {
    const size = canvas.clientWidth || 200;
    const ctx = fitCanvas(canvas, size, size);
    const c = size / 2, r = c - 2, n = names.length;
    if (!n) {
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.fill();
      return;
    }
    const slice = TAU / n;
    // Giới hạn chữ theo bề rộng cung; quá đông thì bỏ chữ, tên vẫn chạy cạnh vòng.
    const font = Math.min(size * 0.075, r * 0.72 * slice * 0.8);
    names.forEach((name, i) => {
      let k = i % 4;
      if (i === n - 1 && n > 1 && k === 0) k = 1 + (n > 5 ? 1 : 0); // tránh hai cung kề nhau trùng màu
      const lit = i === highlight;
      ctx.beginPath(); ctx.moveTo(c, c);
      if (n === 1) ctx.arc(c, c, r, 0, TAU); else ctx.arc(c, c, r, i * slice, (i + 1) * slice);
      ctx.closePath();
      ctx.fillStyle = lit ? '#e2d394' : SLICES[k];
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,30,90,.35)'; ctx.lineWidth = n > 60 ? 0.3 : 1; ctx.stroke();
      if (font < 7) return;
      ctx.save();
      ctx.translate(c, c); ctx.rotate((i + 0.5) * slice);
      ctx.fillStyle = lit ? '#3b2a00' : INKS[k];
      ctx.font = `600 ${font}px "Be Vietnam Pro", "Segoe UI", sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      let text = name;
      const room = r * 0.68;
      while (text.length > 2 && ctx.measureText(text).width > room) text = text.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
      ctx.fillText(text, r * 0.93, 0);
      ctx.restore();
    });
  }

  // Góc để tâm cung `index` nằm đúng dưới kim.
  const restAngle = (index, n) => -((index + 0.5) * TAU) / n;
  const indexAt = (angle, n) => Math.floor((((-angle % TAU) + TAU) % TAU) / (TAU / n)) % n;

  /*
   * Quay đồng thời nhiều vòng. jobs: [{ canvas, names, index }].
   * Người trúng đã được chọn trước bằng bộ sinh ngẫu nhiên; hoạt ảnh chỉ dừng đúng chỗ đó.
   */
  function spinWheels(jobs, { onName, onStop, onTick }) {
    const quick = reducedMotion();
    const start = performance.now();
    const runs = jobs.map((job, i) => {
      const n = job.names.length;
      const wobble = (Math.random() - 0.5) * 0.6 * (TAU / n); // chỉ là độ lệch khi dừng, vẫn trong cung trúng
      return {
        ...job, n, duration: quick ? 600 : 5200 + i * 700,
        target: restAngle(job.index, n) + wobble + TAU * (quick ? 1 : 9 + i), last: -1, stopped: false,
      };
    });
    return new Promise((resolve) => {
      const frame = (now) => {
        let ticked = false;
        runs.forEach((run, i) => {
          if (run.stopped) return;
          const p = Math.min(1, Math.max(0, (now - start) / run.duration));
          const angle = run.target * (1 - Math.pow(1 - p, 4));
          run.canvas.style.transform = `rotate(${angle}rad)`;
          const at = indexAt(angle, run.n);
          if (at !== run.last) { run.last = at; ticked = true; onName(i, run.names[at]); }
          if (p === 1) { run.stopped = true; onStop(i, angle); }
        });
        if (ticked) onTick();
        if (runs.every((x) => x.stopped)) resolve(); else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  /* ---------- Pháo giấy ---------- */

  let confettiRun = 0;
  function confetti(canvas, count = 160) {
    if (reducedMotion()) return;
    const run = ++confettiRun;
    const w = innerWidth, h = innerHeight;
    const ctx = fitCanvas(canvas, w, h);
    const colors = ['#e2d394', '#9ae6fb', '#ffffff', '#3260ec', '#82aad8'];
    const bits = Array.from({ length: count }, (_, i) => ({
      x: i % 2 ? w * 0.05 : w * 0.95, y: h * 0.75,
      vx: (i % 2 ? 1 : -1) * w * (0.15 + Math.random() * 0.55), vy: -h * (0.7 + Math.random() * 0.75),
      s: 6 + Math.random() * 8, spin: Math.random() * 10, color: colors[i % colors.length],
    }));
    const start = performance.now();
    const frame = (now) => {
      if (run !== confettiRun) return;
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (t > 4) return;
      ctx.globalAlpha = Math.max(0, Math.min(1, 4 - t));
      bits.forEach((b) => {
        const drag = (1 - Math.exp(-1.4 * t)) / 1.4;
        ctx.save();
        ctx.translate(b.x + b.vx * drag, b.y + b.vy * drag + h * 0.16 * t * t);
        ctx.rotate(b.spin * t);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.s / 2, -b.s / 3, b.s, (b.s / 1.5) * Math.abs(Math.cos(b.spin + t * 6)));
        ctx.restore();
      });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  function stopConfetti(canvas) {
    confettiRun++;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  }

  /* ---------- Âm thanh ---------- */

  let audio = null;
  const sound = {
    on: true,
    note(freq, at = 0, length = 0.12, volume = 0.12, type = 'sine') {
      if (!sound.on) return;
      try {
        audio = audio || new (root.AudioContext || root.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume();
        const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + at;
        osc.type = type; osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
        osc.connect(gain).connect(audio.destination);
        osc.start(t); osc.stop(t + length);
      } catch (e) { /* Không có âm thanh thì chương trình vẫn chạy bình thường. */ }
    },
    tick() { sound.note(900, 0, 0.03, 0.03, 'square'); },
    stop() { sound.note(660, 0, 0.25); sound.note(990, 0.08, 0.3); },
    beep() { sound.note(740, 0, 0.1); },
    bell() { [0, 0.28, 0.56].forEach((t) => sound.note(520, t, 0.26, 0.2, 'triangle')); },
    win() { [523, 659, 784, 1047].forEach((f, i) => sound.note(f, i * 0.11, 0.35, 0.13, 'triangle')); },
  };

  root.TYL = Object.assign(root.TYL || {}, {
    fx: { drawSky, drawWheel, restAngle, indexAt, spinWheels, confetti, stopConfetti, sound },
  });
})(self);
