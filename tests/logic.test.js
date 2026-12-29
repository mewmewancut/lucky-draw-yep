// Chạy: node --test tests/logic.test.js
// Tên trong file này chỉ dùng cho kiểm thử, không xuất hiện trong ứng dụng.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');

const ids = L.GIFTS.map((g) => g.id);
const NOW = 1_000_000;

function ready(size = 4) {
  const s = L.newState();
  L.range(6).forEach((t) => L.setList(s, t, L.range(size).map((i) => `T${t + 1}-${i + 1}`).join('\n')));
  ids.forEach((id, i) => L.setGift(s, i + 1, id));
  L.setPremium(s, 'high', ids[4]); // số 5
  L.setPremium(s, 'low', ids[5]);  // số 6
  return s;
}
function atCards() {
  const s = ready();
  L.spinAll(s);
  L.range(6).forEach((t) => L.setCard(s, t, t + 1));
  return s;
}
function atExchange() {
  const s = atCards();
  L.lockCards(s);
  L.startTimer(s, NOW);
  return s;
}
function atOpen() {
  const s = atExchange();
  L.finishExchange(s);
  return s;
}
const offer = (s, a, b, agreeA = true, agreeB = true, extra = {}) => L.recordOffer(s, { a, b, agreeA, agreeB, now: NOW + 1000, ...extra });
const rejects = (fn, pattern) => assert.throws(fn, (e) => e instanceof L.RuleError && pattern.test(e.message));

test('randomInt: loại phần dư để không lệch xác suất', () => {
  const values = [0xffffffff, 0xfffffffc, 7]; // với n = 6, từ 0xfffffffc trở lên phải bỏ
  assert.equal(L.randomInt(6, () => values.shift()), 1);
  assert.equal(values.length, 0);
  assert.throws(() => L.randomInt(0), RangeError);
});

test('randomInt: phân bố đều (chi bình phương)', () => {
  const n = 7, runs = 70000, hits = Array(n).fill(0);
  for (let i = 0; i < runs; i++) hits[L.randomInt(n)]++;
  const chi = hits.reduce((sum, h) => sum + (h - runs / n) ** 2 / (runs / n), 0);
  assert.ok(chi < 35, `chi² = ${chi}`); // xác suất sai ngẫu nhiên dưới 1 phần 100.000
});

test('danh sách: bỏ dòng trống, gộp khoảng trắng, nhận xuống dòng Windows', () => {
  assert.deepEqual(L.parseNames('  Lê   An \r\n\r\nBình\n \n'), ['Lê An', 'Bình']);
});

test('danh sách: trùng trong bàn là lỗi, trùng khác bàn là cảnh báo', () => {
  const lists = ['An\nan', 'Bình', 'Bình\nCúc', 'D', 'E', ''];
  const { tables, ok } = L.checkLists(lists);
  assert.equal(ok, false);
  assert.match(tables[0].errors[0], /Trùng tên/);
  assert.match(tables[1].warnings.join(), /bàn 3/);
  assert.equal(tables[2].errors.length, 0);
  assert.match(tables[5].errors[0], /Chưa có tên/);
  // Cùng một chữ có dấu, hai kiểu Unicode khác nhau.
  assert.match(L.checkLists(['Hòa\n' + 'Hòa'.normalize('NFD'), '', '', '', '', '']).tables[0].errors[0], /Trùng tên/);
});

test('không quay được khi thiếu danh sách hoặc thiếu quà', () => {
  const s = L.newState();
  rejects(() => L.spinAll(s), /Bàn 1/);
  const s2 = ready();
  L.setGift(s2, 3, null);
  rejects(() => L.spinAll(s2), /phần quà/);
  assert.equal(L.hasStarted(s2), false);
});

test('quay: mỗi bàn đúng một người của bàn đó, chỉ một lần', () => {
  const s = ready();
  L.spinAll(s);
  s.round.winners.forEach((w, t) => assert.match(w, new RegExp(`^T${t + 1}-`)));
  rejects(() => L.spinAll(s), /đã quay/);
  rejects(() => L.setList(s, 0, 'X'), /khóa/);
  rejects(() => L.setGift(s, 1, ids[2]), /khóa/);
});

test('vắng mặt: loại người cũ, giữ nguyên bàn khác, hết người thì báo', () => {
  const s = ready(2);
  L.spinAll(s);
  const before = s.round.winners.slice();
  L.respinAbsent(s, 2);
  assert.notEqual(s.round.winners[2], before[2]);
  [0, 1, 3, 4, 5].forEach((t) => assert.equal(s.round.winners[t], before[t]));
  rejects(() => L.respinAbsent(s, 2), /không còn ai/);
});

test('bố trí quà: chọn trùng thì hai số đổi quà', () => {
  const s = ready();
  L.setGift(s, 1, ids[4]);
  assert.equal(s.giftMap[0], ids[4]);
  assert.equal(s.giftMap[4], ids[0]);
  assert.ok(L.giftMapOk(s.giftMap));
  L.shuffleGifts(s);
  assert.ok(L.giftMapOk(s.giftMap));
});

test('số thẻ: không trùng, trong 1–6, đủ mới chốt', () => {
  const s = ready();
  L.spinAll(s);
  L.setCard(s, 0, 3);
  rejects(() => L.setCard(s, 1, 3), /Số 3 đã ghi/);
  rejects(() => L.setCard(s, 1, 7), /1 đến 6/);
  rejects(() => L.lockCards(s), /đủ 6/);
  L.setCard(s, 0, null);
  L.setCard(s, 1, 3);
});

test('đồng hồ: chạy, tạm dừng, chạy tiếp, hết giờ', () => {
  const s = atExchange();
  assert.equal(L.timerLeft(s, NOW + 20000), 40000);
  L.pauseTimer(s, NOW + 20000);
  assert.equal(L.timerLeft(s, NOW + 999999), 40000);
  L.startTimer(s, NOW + 100000);
  assert.equal(L.tickTimer(s, NOW + 139999), false);
  assert.equal(L.tickTimer(s, NOW + 140000), true);
  assert.equal(L.tickTimer(s, NOW + 140001), false);
  assert.equal(L.timerLeft(s, NOW), 0);
});

test('đổi số: cả hai đồng ý, mỗi người tối đa một lần', () => {
  const s = atExchange();
  assert.equal(offer(s, 0, 1), true);
  assert.deepEqual(s.round.cards, [2, 1, 3, 4, 5, 6]);
  rejects(() => offer(s, 1, 2), /đã đổi một lần/);
  rejects(() => offer(s, 0, 1), /đã đổi một lần/);
  rejects(() => offer(s, 3, 3), /khác nhau/);
});

test('đổi số: một bên từ chối thì không đổi và không mất lượt', () => {
  const s = atExchange();
  assert.equal(offer(s, 0, 1, true, false), false);
  assert.deepEqual(s.round.cards, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(s.round.log[0].refusedBy, [1]);
  assert.equal(offer(s, 1, 2), true);
  rejects(() => offer(s, 3, 4, true, null), /cả hai/);
});

test('đổi số: cần đồng hồ; hết giờ chỉ nhận thỏa thuận có trước', () => {
  const s = atCards();
  L.lockCards(s);
  rejects(() => offer(s, 0, 1), /đồng hồ/);
  rejects(() => L.finishExchange(s), /60 giây/);
  L.startTimer(s, NOW);
  rejects(() => offer(s, 0, 1, true, true, { now: NOW + 60000 }), /hết giờ/);
  assert.equal(offer(s, 0, 1, true, true, { now: NOW + 60000, beforeBell: true }), true);
});

test('hoàn tác và sửa số thẻ trả lại đúng số', () => {
  const s = atExchange();
  offer(s, 0, 5);
  L.undoOffer(s);
  assert.deepEqual(s.round.cards, [1, 2, 3, 4, 5, 6]);
  offer(s, 0, 5);
  L.unlockCards(s);
  assert.deepEqual(s.round.cards, [1, 2, 3, 4, 5, 6]);
  assert.equal(s.round.startCards, null);
  assert.equal(s.round.log.length, 0);
});

test('mở quà: phong bì trao cho người giữ số, hai người cuối phải chọn trước', () => {
  const s = atExchange();
  offer(s, 0, 1);
  rejects(() => L.openEnvelope(s, 1), /chốt/);
  L.finishExchange(s);
  assert.deepEqual(L.openEnvelope(s, 1), { number: 1, table: 1, giftId: ids[0] });
  rejects(() => L.openEnvelope(s, 1), /đã mở/);
  rejects(() => L.decideFinal(s, ['keep', 'keep']), /Chưa tới/);
  [2, 3, 4].forEach((n) => L.openEnvelope(s, n));
  assert.deepEqual(L.lastTwo(s), [4, 5]);
  rejects(() => L.openEnvelope(s, 5), /hai người cuối/);
  rejects(() => L.unlockCards(s), /Đã mở/);
});

test('hai người cuối: chỉ đổi khi cả hai chọn ĐỔI, kể cả đã đổi ở vòng trước', () => {
  for (const [choices, swapped] of [[['keep', 'keep'], false], [['swap', 'keep'], false], [['keep', 'swap'], false], [['swap', 'swap'], true]]) {
    const s = atExchange();
    offer(s, 4, 5);
    L.finishExchange(s);
    [1, 2, 3, 4].forEach((n) => L.openEnvelope(s, n));
    assert.equal(L.decideFinal(s, choices), swapped);
    assert.deepEqual(s.round.cards.slice(4), swapped ? [5, 6] : [6, 5]);
    [5, 6].forEach((n) => L.openEnvelope(s, n));
    assert.ok(L.isFinished(s));
    assert.equal(new Set(L.resultRows(s).map((r) => r.gift)).size, 6);
  }
});

test('điều hướng: không nhảy qua bước chưa xong', () => {
  const s = ready();
  assert.equal(L.blockedReason(s, 3), null);
  [4, 5, 6, 7].forEach((i) => assert.ok(L.blockedReason(s, i)));
  assert.equal(L.blockedReason(atOpen(), 6), null);
});

test('lưu: đọc lại đúng ở mọi giai đoạn, không lộ quà dạng chữ', () => {
  const half = atOpen();
  L.openEnvelope(half, 2);
  for (const s of [L.newState(), ready(), atCards(), atExchange(), half]) {
    const text = L.serialize(s);
    ids.forEach((id) => assert.ok(!text.includes(id)));
    const back = L.deserialize(text);
    assert.equal(back.damaged, false);
    assert.deepEqual(back.state, s);
  }
});

test('lưu: dữ liệu hỏng không làm sập và giữ phần còn dùng được', () => {
  for (const bad of ['{', 'null', '[]', '{"version":9}']) {
    assert.deepEqual(L.deserialize(bad), { state: L.newState(), damaged: true });
  }
  const raw = JSON.parse(L.serialize(atExchange()));
  raw.round.cards = [1, 1, 2, 3, 4, 5];
  const { state, damaged } = L.deserialize(JSON.stringify(raw));
  assert.equal(damaged, true);
  assert.equal(L.hasStarted(state), false);
  assert.match(state.lists[0], /T1-1/);
});

test('xuất: không lộ quà chưa mở, chặn công thức, thoát dấu phẩy', () => {
  const s = ready();
  L.setList(s, 0, '=1+1');
  L.setList(s, 1, 'Lê "Tí", An');
  L.spinAll(s);
  L.range(6).forEach((t) => L.setCard(s, t, t + 1));
  L.lockCards(s); L.startTimer(s, NOW); L.finishExchange(s);
  L.openEnvelope(s, 1);
  const csv = L.toCsv(s);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /"Lê ""Tí"", An"/);
  for (const out of [csv, L.toReport(s, 'x')]) {
    assert.ok(out.includes(L.GIFTS[0].name));
    L.GIFTS.slice(1).forEach((g) => assert.ok(!out.includes(g.name)));
  }
  assert.match(L.toReport(s, 'x'), /CHƯA HOÀN TẤT/);
});

test('vòng cuối: là người giữ số của món cao nhất và thấp nhất, bốn người kia mở theo thứ tự tùy ý', () => {
  const s = ready();
  L.setPremium(s, 'high', ids[0]); // số 1
  L.setPremium(s, 'low', ids[2]);  // số 3
  L.spinAll(s);
  L.range(6).forEach((t) => L.setCard(s, t, 6 - t)); // bàn 6 giữ số 1, bàn 4 giữ số 3
  L.lockCards(s); L.startTimer(s, NOW); L.finishExchange(s);
  assert.deepEqual(L.lastTwo(s), [3, 5]);
  rejects(() => L.openEnvelope(s, 1), /vòng cuối/);
  [5, 2, 6, 4].forEach((n) => L.openEnvelope(s, n));
  assert.ok(L.awaitingFinal(s));
  L.decideFinal(s, ['swap', 'swap']);
  assert.deepEqual(L.lastTwo(s), [3, 5]);
  assert.equal(L.openEnvelope(s, 1).table, 3);
  assert.equal(L.openEnvelope(s, 3).table, 5);
  assert.deepEqual(L.deserialize(L.serialize(s)).state, s);
});

test('hai món vòng cuối: bắt buộc chọn, không trùng nhau', () => {
  const s = ready();
  L.setPremium(s, 'high', ids[5]);
  assert.deepEqual(s.premium, { high: ids[5], low: ids[4] });
  L.setPremium(s, 'low', null);
  rejects(() => L.spinAll(s), /cao nhất và thấp nhất/);
});
