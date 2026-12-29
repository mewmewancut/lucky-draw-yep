/*
 * Nhạc nền (file MP3 trong assets/audio) và hiệu ứng ngắn (Web Audio).
 * Chỉ phát khi app.js gọi từ một thao tác hoặc sự kiện vừa xảy ra; vẽ lại hay tải lại trang không tự phát.
 * Mọi lỗi âm thanh đều được nuốt: chương trình vẫn chạy bình thường khi không có tiếng.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TYL = Object.assign(root.TYL || {}, { audio: factory() });
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Đổi nhạc: chép đè file cùng tên. gain cân độ to giữa các bản (bản càng to thì gain càng nhỏ).
  const TRACKS = {
    spin: { src: 'assets/audio/spin.mp3', gain: 0.9, loop: true },
    negotiate: { src: 'assets/audio/negotiate.mp3', gain: 0.22, loop: true },
    celebrate: { src: 'assets/audio/celebrate.mp3', gain: 0.45, loop: false },
  };
  const DEFAULT_VOLUME = 0.4;

  // [tần số, bắt đầu (giây), dài (giây), độ to, dạng sóng]
  const chord = (freqs, gap, length, volume) => freqs.map((f, i) => [f, i * gap, length, volume, 'triangle']);
  const CUES = {
    test: chord([660, 880], 0.12, 0.25, 0.3),
    welcome: chord([523, 659, 784], 0.1, 0.5, 0.25),
    tick: [[900, 0, 0.03, 0.06, 'square']],
    count: [[740, 0, 0.12, 0.3, 'sine']],
    go: [[1175, 0, 0.35, 0.35, 'sine']],
    hurry: [[880, 0, 0.14, 0.35, 'triangle'], [880, 0.2, 0.3, 0.35, 'triangle']],
    timeup: [0, 0.28, 0.56].map((t) => [520, t, 0.26, 0.45, 'triangle']),
    think: [[196, 0, 0.18, 0.4, 'sine'], [196, 0.25, 0.18, 0.3, 'sine']],
    win: chord([523, 659, 784, 1047], 0.11, 0.35, 0.3),
    reveal: chord([659, 988], 0.09, 0.4, 0.3),
    bigReveal: [[131, 0, 0.5, 0.5, 'sine'], ...chord([523, 659, 784, 1047, 1319], 0.12, 0.7, 0.3).map((n) => [n[0], n[1] + 0.25, n[2], n[3], n[4]])],
  };

  function createAudio(env) {
    const clamp = (v) => Math.min(1, Math.max(0, v));
    const players = {}, status = {};
    let enabled = false, volume = DEFAULT_VOLUME;
    let music = null;          // { name, el, paused }
    let fader = 0, pending = 0, duckTimer = 0, preview = 0, duck = 1;
    let queued = null, previewing = false;
    let context = null, cueGain = null;

    const problem = (name, kind) => {
      if (status[name] === kind) return;
      status[name] = kind;
      if (env.onProblem) env.onProblem(name, kind);
    };

    function player(name) {
      if (name in players) return players[name];
      try {
        const el = new env.Audio(TRACKS[name].src);
        el.preload = 'auto';
        el.loop = TRACKS[name].loop;
        el.addEventListener('error', () => problem(name, 'error'));
        players[name] = el;
      } catch (e) { players[name] = null; problem(name, 'error'); }
      return players[name];
    }

    const level = (name) => clamp(volume * TRACKS[name].gain * duck);
    const setLevel = (el, v) => { try { el.volume = clamp(v); } catch (e) { /* một số máy không cho chỉnh */ } };

    function fade(el, from, to, ms, done) {
      env.clearInterval(fader);
      const steps = Math.max(1, Math.round(ms / 40));
      let i = 0;
      setLevel(el, from);
      fader = env.setInterval(() => {
        i += 1;
        setLevel(el, from + ((to - from) * i) / steps);
        if (i >= steps) { env.clearInterval(fader); if (done) done(); }
      }, 40);
    }

    function start(track, fresh) {
      const { el, name } = track;
      try {
        if (fresh) el.currentTime = 0;
        setLevel(el, 0);
        const playing = el.play();
        if (playing && playing.catch) {
          playing.then(() => { status[name] = 'ok'; }, (e) => {
            // AbortError là do chính mình dừng ngay sau khi phát, không phải lỗi.
            if (e && e.name !== 'AbortError') problem(name, e.name === 'NotAllowedError' ? 'blocked' : 'error');
          });
        }
        fade(el, 0, level(name), 500);
      } catch (e) { problem(name, 'error'); }
    }

    const halt = (el) => { try { el.pause(); } catch (e) { /* bỏ qua */ } };

    // Dừng nhạc và hủy lệnh phát đang chờ. soft = nhỏ dần.
    function stop(soft = false) {
      env.clearTimeout(pending);
      env.clearTimeout(preview);
      env.clearInterval(fader);
      queued = null;
      previewing = false;
      const old = music;
      music = null;
      if (!old) return;
      if (soft && !old.paused) fade(old.el, old.el.volume, 0, 500, () => halt(old.el));
      else halt(old.el);
    }

    // Mỗi lúc chỉ một bản nhạc.
    function play(name, delay = 0) {
      stop();
      if (!enabled) return;
      const go = () => {
        queued = null;
        const el = player(name);
        if (!el) return;
        music = { name, el, paused: false };
        start(music, true);
      };
      if (delay) { queued = name; pending = env.setTimeout(go, delay); } else go();
    }

    function pause() {
      if (!music || music.paused) return;
      music.paused = true;
      const { el } = music;
      fade(el, el.volume, 0, 240, () => halt(el));
    }

    // Phát tiếp đúng bản đang tạm dừng. false nghĩa là không có gì để phát tiếp.
    function resume(name) {
      if (!enabled || !music || music.name !== name) return false;
      music.paused = false;
      start(music, false);
      return true;
    }

    function stopCue() {
      if (!cueGain) return;
      try { cueGain.disconnect(); } catch (e) { /* bỏ qua */ }
      cueGain = null;
    }

    // Hiệu ứng mới thay hiệu ứng cũ để không chồng tiếng; nhạc nền tự nhỏ lại trong lúc đó.
    function cue(name) {
      if (!enabled || !env.AudioContext) return;
      try {
        context = context || new env.AudioContext();
        if (context.state === 'suspended') Promise.resolve(context.resume()).catch(() => {});
        stopCue();
        cueGain = context.createGain();
        cueGain.gain.value = volume;
        cueGain.connect(context.destination);
        let end = 0;
        CUES[name].forEach(([freq, at, length, loud, type]) => {
          const osc = context.createOscillator(), gain = context.createGain(), t = context.currentTime + at;
          osc.type = type;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(loud, t + 0.015); // vào mềm, không "bụp"
          gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
          osc.connect(gain).connect(cueGain);
          osc.start(t);
          osc.stop(t + length);
          end = Math.max(end, at + length);
        });
        if (name !== 'tick' && music && !music.paused) {
          duck = 0.4;
          setLevel(music.el, level(music.name));
          env.clearTimeout(duckTimer);
          duckTimer = env.setTimeout(() => {
            duck = 1;
            if (music && !music.paused) setLevel(music.el, level(music.name));
          }, end * 1000 + 100);
        }
      } catch (e) { problem('cue', 'error'); }
    }

    function stopAll() { stop(); stopCue(); }

    return {
      play, pause, resume, stop, cue, stopAll,
      preview(name, ms = 8000) {
        play(name);
        if (!enabled) return;
        previewing = true;
        preview = env.setTimeout(() => stop(true), ms);
      },
      setEnabled(on) { enabled = !!on; if (!enabled) stopAll(); },
      setVolume(v) {
        volume = clamp(Number.isFinite(v) ? v : DEFAULT_VOLUME);
        if (music && !music.paused) { env.clearInterval(fader); setLevel(music.el, level(music.name)); }
        if (cueGain) cueGain.gain.value = volume;
      },
      load() { Object.keys(TRACKS).forEach(player); },
      get enabled() { return enabled; },
      get volume() { return volume; },
      current: () => (music ? music.name : queued),
      previewing: () => previewing,
      playing: () => !!music && !music.paused && status[music.name] !== 'error' && status[music.name] !== 'blocked',
      status: (name) => status[name] || 'ok',
    };
  }

  return { createAudio, TRACKS, CUES, DEFAULT_VOLUME };
});
