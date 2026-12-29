// Chạy: node --test tests/audio.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createAudio, TRACKS, CUES } = require('../js/audio.js');

// Đồng hồ và thiết bị giả để kiểm tra mà không phát tiếng thật.
function fake({ reject, noContext, noAudio } = {}) {
  let now = 0, nextId = 1;
  const jobs = new Map(), players = [], oscillators = [], problems = [];
  const add = (fn, ms, every) => { const id = nextId++; jobs.set(id, { fn, at: now + ms, every: every && ms }); return id; };
  const tick = (ms) => {
    const end = now + ms;
    for (;;) {
      const due = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, job] = due;
      now = job.at;
      if (job.every) job.at += job.every; else jobs.delete(id);
      job.fn();
    }
    now = end;
  };
  class FakeAudio {
    constructor(src) {
      if (noAudio) throw new Error('unsupported');
      Object.assign(this, { src, paused: true, volume: 1, currentTime: 0, plays: 0, on: {} });
      players.push(this);
    }
    addEventListener(k, f) { this.on[k] = f; }
    play() {
      if (reject) return Promise.reject(Object.assign(new Error('x'), { name: reject }));
      this.paused = false; this.plays += 1;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  }
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ gain: param(), frequency: param(), connect: (x) => x, disconnect() { this.off = true; }, start() {}, stop() {} });
  class FakeContext {
    constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    createOscillator() { const o = node(); oscillators.push(o); return o; }
    createGain() { return node(); }
  }
  const audio = createAudio({
    Audio: FakeAudio, AudioContext: noContext ? undefined : FakeContext,
    setTimeout: (f, ms) => add(f, ms), clearTimeout: (id) => jobs.delete(id),
    setInterval: (f, ms) => add(f, ms, true), clearInterval: (id) => jobs.delete(id),
    onProblem: (name, kind) => problems.push([name, kind]),
  });
  const sounding = () => players.filter((p) => !p.paused);
  return { audio, players, oscillators, problems, tick, sounding };
}

test('mặc định tắt: không tạo tiếng nào cho tới khi được bật', () => {
  const f = fake();
  f.audio.play('spin'); f.audio.cue('win'); f.tick(2000);
  assert.equal(f.players.length + f.oscillators.length, 0);
});

test('một lúc chỉ một bản nhạc, âm lượng thấp và vào từ từ', () => {
  const f = fake();
  f.audio.setEnabled(true);
  f.audio.play('spin');
  assert.equal(f.players[0].volume, 0);
  f.tick(600);
  assert.ok(Math.abs(f.players[0].volume - 0.4 * TRACKS.spin.gain) < 1e-9);
  f.audio.play('negotiate'); f.tick(600);
  assert.deepEqual(f.sounding().map((p) => p.src), [TRACKS.negotiate.src]);
  assert.ok(f.sounding()[0].volume < 0.1);
});

test('tạm dừng rồi phát tiếp đúng chỗ; dừng hẳn hoặc tắt tiếng thì không phát tiếp', () => {
  const f = fake();
  f.audio.setEnabled(true);
  f.audio.play('negotiate'); f.tick(600);
  f.players[0].currentTime = 21;
  f.audio.pause(); f.tick(400);
  assert.equal(f.players[0].paused, true);
  assert.equal(f.audio.resume('negotiate'), true);
  assert.equal(f.players[0].currentTime, 21);
  f.audio.setEnabled(false);
  assert.equal(f.sounding().length, 0);
  f.audio.setEnabled(true);
  assert.equal(f.sounding().length, 0);
  assert.equal(f.audio.resume('negotiate'), false);
});

test('nhạc hẹn giờ bị hủy khi rời màn; nghe thử tự dừng', () => {
  const f = fake();
  f.audio.setEnabled(true);
  f.audio.play('celebrate', 1500);
  assert.equal(f.audio.current(), 'celebrate');
  f.audio.stopAll(); f.tick(3000);
  assert.equal(f.sounding().length, 0);
  f.audio.preview('spin', 8000);
  assert.equal(f.audio.previewing(), true);
  f.tick(9000);
  assert.equal(f.sounding().length, 0);
});

test('hiệu ứng mới thay hiệu ứng cũ và hạ nhạc nền trong lúc kêu', () => {
  const f = fake();
  f.audio.setEnabled(true);
  f.audio.play('spin'); f.tick(600);
  const full = f.players[0].volume;
  f.audio.cue('hurry');
  assert.ok(f.players[0].volume < full);
  f.tick(3000);
  assert.equal(f.players[0].volume, full);
  assert.equal(f.oscillators.length, CUES.hurry.length);
});

test('lỗi, bị chặn hoặc trình duyệt không hỗ trợ đều không ném lỗi', async () => {
  for (const [options, kind] of [[{ reject: 'NotAllowedError' }, 'blocked'], [{ reject: 'NotSupportedError' }, 'error'], [{ noAudio: true, noContext: true }, 'error']]) {
    const f = fake(options);
    f.audio.setEnabled(true);
    f.audio.play('spin'); f.audio.cue('win'); f.tick(1000);
    await new Promise((r) => setImmediate(r));
    assert.equal(f.audio.status('spin'), kind);
    assert.equal(f.audio.playing(), false);
    f.audio.pause(); f.audio.stopAll();
  }
});

test('ba file nhạc có trong máy', () => {
  const fs = require('node:fs'), path = require('node:path');
  for (const t of Object.values(TRACKS)) assert.ok(fs.statSync(path.join(__dirname, '..', t.src)).size > 500000);
});
