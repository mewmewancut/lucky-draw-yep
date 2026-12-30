/*
 * Luật chơi và trạng thái của "Trust Your Luck". Không đụng tới giao diện (DOM),
 * nên chạy được cả trong trình duyệt (window.TYL) lẫn Node (require) để kiểm thử.
 *
 * Quy ước: mọi hàm làm thay đổi trạng thái đều ném RuleError với thông báo tiếng Việt
 * nếu thao tác sai luật, và khi đó trạng thái không bị thay đổi.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TYL = Object.assign(root.TYL || {}, { logic: factory() });
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TABLES = 6;
  const SECONDS = 60;
  const VERSION = 1;

  // Đổi tên quà ở đây nếu cần. `id` phải khớp với hình minh họa trong js/gifts.js.
  const GIFTS = [
    { id: 'massage', name: 'Máy massage cổ vai gáy' },
    { id: 'bottle', name: 'Bình giữ nhiệt LocknLock' },
    { id: 'mouse', name: 'Chuột không dây Attack Shark R1' },
    { id: 'earbuds', name: 'Tai nghe Anker Soundcore R60i NC' },
    { id: 'kettle', name: 'Ấm siêu tốc Elmich' },
    { id: 'powerbank', name: 'Sạc dự phòng UGREEN' },
  ];

  class RuleError extends Error {}
  const fail = (msg) => { throw new RuleError(msg); };
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const giftById = (id) => GIFTS.find((g) => g.id === id) || null;

  /* ---------- Ngẫu nhiên ---------- */

  const webCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  const hasCrypto = !!(webCrypto && webCrypto.getRandomValues);

  function randomUint32() {
    if (hasCrypto) return webCrypto.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random() * 0x100000000);
  }

  // Số nguyên đều trong [0, n). Bỏ phần dư cuối dải để không lệch xác suất (modulo bias).
  function randomInt(n, next = randomUint32) {
    if (!Number.isInteger(n) || n < 1) throw new RangeError('n phải là số nguyên dương');
    const limit = Math.floor(0x100000000 / n) * n;
    let x;
    do { x = next(); } while (x >= limit);
    return x % n;
  }

  function shuffle(items) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /* ---------- Danh sách ---------- */

  const cleanName = (s) => s.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  const nameKey = (s) => s.toLocaleLowerCase('vi');
  const parseNames = (text) => String(text).split(/\r\n|\r|\n/).map(cleanName).filter(Boolean);

  // errors: chặn quay. warnings: chỉ nhắc ban tổ chức kiểm tra lại.
  function checkLists(lists) {
    const seenAt = new Map();
    const tables = range(TABLES).map((t) => {
      const names = parseNames(lists[t] || '');
      const errors = [];
      const warnings = [];
      const seen = new Set();
      const dup = new Set();
      names.forEach((n) => {
        const k = nameKey(n);
        if (seen.has(k)) dup.add(n);
        seen.add(k);
      });
      if (!names.length) errors.push('Chưa có tên nào.');
      if (dup.size) errors.push(`Trùng tên: ${[...dup].join(', ')}. Xóa dòng thừa hoặc thêm phòng ban để phân biệt.`);
      if (names.length === 1) warnings.push('Chỉ có một người, bàn này chắc chắn chọn người đó.');
      seen.forEach((k) => seenAt.set(k, [...(seenAt.get(k) || []), t]));
      return { names, errors, warnings };
    });
    seenAt.forEach((where, k) => {
      if (where.length < 2) return;
      where.forEach((t) => {
        const name = tables[t].names.find((n) => nameKey(n) === k);
        const others = where.filter((x) => x !== t).map((x) => `bàn ${x + 1}`).join(', ');
        tables[t].warnings.push(`“${name}” cũng có ở ${others}.`);
      });
    });
    return { tables, ok: tables.every((x) => !x.errors.length), total: tables.reduce((s, x) => s + x.names.length, 0) };
  }

  const giftMapOk = (map) => map.every((id) => giftById(id)) && new Set(map).size === TABLES;

  /* ---------- Trạng thái ---------- */

  const newRound = () => ({
    winners: Array(TABLES).fill(null),   // tên người chơi, theo bàn
    absent: [],                          // [{ table, name }]
    startCards: null,                    // số rút ban đầu, chốt ở bước Rút dây
    cards: Array(TABLES).fill(null),     // số đang giữ, theo bàn
    timer: { status: 'idle', endsAt: 0, left: SECONDS * 1000 },
    log: [],                             // [{ type: 'swap', a, b }]
    exchangeDone: false,
    final: null,                         // { players: [a, b], choices: ['keep'|'swap', ...], swapped }
    opened: [],                          // [{ number, table, giftId }]
  });

  // preset (js/preset.js) chỉ điền danh sách và hai món vòng cuối; bố trí số - quà luôn để trống.
  const newState = (preset) => ({
    version: VERSION, step: 0,
    lists: range(TABLES).map((t) => (preset ? preset.tables[t].join('\n') : '')),
    giftMap: Array(TABLES).fill(null),   // giftMap[số - 1] = id quà
    premium: preset ? { ...preset.premium } : { high: null, low: null }, // hai món để dành cho vòng cuối
    round: newRound(),
  });

  // Đưa danh sách và hai món vòng cuối về mặc định, xóa lượt chơi. Giữ bố trí số - quà vì có thể phong bì đã niêm.
  function restoreDefaults(s, preset) {
    const fresh = newState(preset);
    Object.assign(s, { step: 0, lists: fresh.lists, premium: fresh.premium, round: fresh.round });
  }

  const hasStarted = (s) => s.round.winners.some(Boolean);
  const hasAllWinners = (s) => s.round.winners.every(Boolean);
  const isFinished = (s) => s.round.opened.length === TABLES;
  const holderOf = (s, number) => s.round.cards.indexOf(number);
  const swapCount = (s, t) => s.round.log.filter((e) => e.type === 'swap' && (e.a === t || e.b === t)).length;

  /* ---------- Chuẩn bị ---------- */

  function setList(s, t, text) {
    if (hasStarted(s)) fail('Đã quay chọn nên danh sách bị khóa. Hãy reset lượt chơi nếu cần sửa.');
    s.lists[t] = text;
  }

  // Chọn món đã gán cho số khác thì hai số đổi quà cho nhau, nên không bao giờ trùng.
  function setGift(s, number, giftId) {
    if (hasStarted(s)) fail('Đã quay chọn nên bố trí quà bị khóa.');
    if (giftId !== null && !giftById(giftId)) fail('Phần quà không hợp lệ.');
    const i = number - 1;
    const other = giftId === null ? -1 : s.giftMap.indexOf(giftId);
    if (other >= 0) s.giftMap[other] = s.giftMap[i];
    s.giftMap[i] = giftId;
  }

  function shuffleGifts(s) {
    if (hasStarted(s)) fail('Đã quay chọn nên bố trí quà bị khóa.');
    s.giftMap = shuffle(GIFTS.map((g) => g.id));
  }

  const PREMIUM = ['high', 'low'];
  const premiumOk = (p) => !!p && PREMIUM.every((k) => giftById(p[k])) && p.high !== p.low;

  // Chọn trùng món đang ở ô kia thì hai ô đổi cho nhau.
  function setPremium(s, kind, giftId) {
    if (hasStarted(s)) fail('Đã quay chọn nên không đổi được hai món vòng cuối.');
    if (!PREMIUM.includes(kind) || (giftId !== null && !giftById(giftId))) fail('Phần quà không hợp lệ.');
    const other = kind === 'high' ? 'low' : 'high';
    if (giftId !== null && s.premium[other] === giftId) s.premium[other] = s.premium[kind];
    s.premium[kind] = giftId;
  }

  function spinProblems(s) {
    const out = [];
    checkLists(s.lists).tables.forEach((x, t) => x.errors.forEach((e) => out.push(`Bàn ${t + 1}: ${e}`)));
    if (!giftMapOk(s.giftMap)) out.push('Ban tổ chức chưa bố trí đủ 6 phần quà cho 6 số.');
    if (!premiumOk(s.premium)) out.push('Ban tổ chức chưa chọn món giá trị cao nhất và thấp nhất.');
    return out;
  }

  /* ---------- Quay chọn ---------- */

  function poolOf(s, t) {
    const gone = new Set(s.round.absent.filter((x) => x.table === t).map((x) => x.name));
    return parseNames(s.lists[t]).filter((n) => !gone.has(n));
  }

  function spinAll(s) {
    if (hasStarted(s)) fail('Lượt này đã quay rồi.');
    const problems = spinProblems(s);
    if (problems.length) fail(problems[0]);
    s.round.winners = range(TABLES).map((t) => {
      const pool = poolOf(s, t);
      return pool[randomInt(pool.length)];
    });
  }

  function respinAbsent(s, t) {
    if (!s.round.winners[t]) fail('Bàn này chưa quay.');
    if (s.round.startCards) fail('Đã chốt số thẻ nên không thể quay lại bàn này.');
    const pool = poolOf(s, t).filter((n) => n !== s.round.winners[t]);
    if (!pool.length) fail(`Bàn ${t + 1} không còn ai khác để quay lại.`);
    s.round.absent.push({ table: t, name: s.round.winners[t] });
    s.round.winners[t] = pool[randomInt(pool.length)];
    s.round.cards[t] = null;
  }

  /* ---------- Rút dây ---------- */

  function setCard(s, t, number) {
    if (!hasAllWinners(s)) fail('Cần quay chọn đủ 6 người trước.');
    if (s.round.startCards) fail('Số thẻ đã chốt.');
    if (number !== null && !(Number.isInteger(number) && number >= 1 && number <= TABLES)) fail('Số thẻ phải từ 1 đến 6.');
    const holder = number === null ? -1 : holderOf(s, number);
    if (holder >= 0 && holder !== t) fail(`Số ${number} đã ghi cho bàn ${holder + 1}.`);
    s.round.cards[t] = number;
  }

  function lockCards(s) {
    if (!hasAllWinners(s)) fail('Cần quay chọn đủ 6 người trước.');
    if (s.round.startCards) fail('Số thẻ đã chốt.');
    if (s.round.cards.some((c) => c === null)) fail('Hãy ghi đủ 6 số thẻ trước khi chốt.');
    s.round.startCards = s.round.cards.slice();
  }

  // Dùng khi MC ghi nhầm số: quay về bước ghi số, xóa đồng hồ và các lần đổi.
  function unlockCards(s) {
    if (!s.round.startCards) fail('Số thẻ chưa chốt.');
    if (s.round.opened.length) fail('Đã mở phong bì nên không thể sửa số thẻ.');
    const fresh = newRound();
    s.round.cards = s.round.startCards;
    ['startCards', 'timer', 'log', 'exchangeDone', 'final'].forEach((k) => { s.round[k] = fresh[k]; });
  }

  /* ---------- Đồng hồ & đổi số ---------- */

  const needExchange = (s) => {
    if (!s.round.startCards) fail('Hãy chốt 6 số thẻ trước.');
    if (s.round.exchangeDone) fail('Vòng đổi số đã kết thúc.');
  };

  function timerLeft(s, now) {
    const tm = s.round.timer;
    if (tm.status === 'running') return Math.min(SECONDS * 1000, Math.max(0, tm.endsAt - now));
    return tm.status === 'done' ? 0 : tm.left;
  }
  function startTimer(s, now) {
    needExchange(s);
    const tm = s.round.timer;
    if (tm.status === 'running') return;
    const left = tm.status === 'paused' ? tm.left : SECONDS * 1000;
    s.round.timer = { status: 'running', endsAt: now + left, left };
  }
  function pauseTimer(s, now) {
    needExchange(s);
    if (s.round.timer.status !== 'running') return;
    s.round.timer = { status: 'paused', endsAt: 0, left: timerLeft(s, now) };
  }
  // Trả về true đúng một lần, khi đồng hồ vừa chạm 0.
  function tickTimer(s, now) {
    if (s.round.timer.status !== 'running' || timerLeft(s, now) > 0) return false;
    s.round.timer = { status: 'done', endsAt: 0, left: 0 };
    return true;
  }
  // Bỏ qua thời gian còn lại, coi như đã hết giờ.
  function skipTimer(s) {
    needExchange(s);
    s.round.timer = { status: 'done', endsAt: 0, left: 0 };
  }
  function resetTimer(s) {
    needExchange(s);
    s.round.timer = newRound().timer;
  }

  // Đổi số của hai người. Chỉ làm sau khi hết giờ, khi MC đã xác nhận cả hai đồng ý.
  function swapNumbers(s, a, b) {
    needExchange(s);
    if (s.round.timer.status !== 'done') fail('Đợi hết 60 giây rồi mới đổi số.');
    if (a === b || ![a, b].every((t) => Number.isInteger(t) && t >= 0 && t < TABLES)) fail('Hãy chọn hai người khác nhau.');
    [a, b].forEach((t) => {
      if (swapCount(s, t)) fail(`${s.round.winners[t]} (bàn ${t + 1}) đã đổi một lần, phải giữ số mới.`);
    });
    const c = s.round.cards;
    [c[a], c[b]] = [c[b], c[a]];
    s.round.log.push({ type: 'swap', a, b });
  }

  function undoSwap(s) {
    needExchange(s);
    // Phiên lưu từ bản cũ có thể còn mục "từ chối", không tính là lần đổi.
    const at = s.round.log.map((e) => e.type).lastIndexOf('swap');
    if (at < 0) fail('Chưa có gì để hoàn tác.');
    const [last] = s.round.log.splice(at, 1);
    const c = s.round.cards;
    [c[last.a], c[last.b]] = [c[last.b], c[last.a]];
  }

  function finishExchange(s) {
    needExchange(s);
    if (s.round.timer.status === 'idle') fail('Hãy cho 60 giây giữ hoặc đổi số trước.');
    s.round.timer = { status: 'done', endsAt: 0, left: 0 };
    s.round.exchangeDone = true;
  }

  /* ---------- Mở quà ---------- */

  // Hai người vào vòng cuối: đang giữ số của món giá trị cao nhất và thấp nhất.
  // Họ đổi số cho nhau thì vẫn là hai người này.
  const lastTwo = (s) => (s.round.exchangeDone
    ? range(TABLES).filter((t) => PREMIUM.some((k) => s.giftMap[s.round.cards[t] - 1] === s.premium[k]))
    : null);
  const othersOpened = (s) => s.round.opened.filter((o) => !lastTwo(s).includes(o.table)).length;
  const awaitingFinal = (s) => s.round.exchangeDone && !s.round.final && othersOpened(s) === TABLES - 2;

  // Lựa chọn thêm này độc lập với giới hạn đổi một lần ở vòng 60 giây.
  function decideFinal(s, choices) {
    if (!awaitingFinal(s)) fail('Chưa tới lượt hai người cuối.');
    if (choices.length !== 2 || !choices.every((c) => c === 'keep' || c === 'swap')) fail('Hãy ghi lựa chọn của cả hai người.');
    const [a, b] = lastTwo(s);
    const swapped = choices[0] === 'swap' && choices[1] === 'swap';
    if (swapped) {
      const c = s.round.cards;
      [c[a], c[b]] = [c[b], c[a]];
    }
    s.round.final = { players: [a, b], choices: choices.slice(), swapped };
    return swapped;
  }

  // Phong bì chỉ ghi chữ A-F bên ngoài: A-D là bốn món mở trước, E là món thấp nhất, F là món cao nhất.
  function envelopes(s) {
    const rank = (g) => (g.id === s.premium.low ? 1 : g.id === s.premium.high ? 2 : 0);
    return GIFTS.slice().sort((a, b) => rank(a) - rank(b)).map((gift, i) => ({ letter: 'ABCDEF'[i], gift }));
  }

  // Số ở bên trong, mở phong bì nào thì người giữ số đó nhận quà.
  function envelopeBlock(s, giftId) {
    if (!s.round.exchangeDone) return 'Hãy chốt vòng giữ hoặc đổi số trước.';
    if (!giftMapOk(s.giftMap)) return 'Bố trí quà chưa hợp lệ.';
    if (!giftById(giftId)) return 'Phong bì không hợp lệ.';
    if (s.round.opened.some((o) => o.giftId === giftId)) return 'Phong bì này đã mở.';
    if (!PREMIUM.some((k) => s.premium[k] === giftId)) return null;
    if (!s.round.final) {
      return awaitingFinal(s) ? 'Hãy ghi lựa chọn GIỮ hay ĐỔI của hai người cuối trước.' : 'Phong bì này còn niêm phong. Hãy mở bốn món còn lại trước.';
    }
    if (giftId === s.premium.high && !s.round.opened.some((o) => o.giftId === s.premium.low)) return 'Hãy mở phong bì quà giá trị thấp nhất trước.';
    return null;
  }

  function openEnvelope(s, giftId) {
    const why = envelopeBlock(s, giftId);
    if (why) fail(why);
    const number = s.giftMap.indexOf(giftId) + 1;
    const entry = { number, table: holderOf(s, number), giftId };
    s.round.opened.push(entry);
    return entry;
  }

  /* ---------- Điều hướng ---------- */

  const STEPS = ['Chào mừng', 'Luật chơi', 'Quay chọn', 'Rút dây', 'Đổi số', 'Mở quà', 'Chúc mừng'];

  // Lý do chưa vào được bước, hoặc null nếu vào được.
  function blockedReason(s, step) {
    if (step >= 6 && !isFinished(s)) return 'Hãy mở đủ 6 phong bì trước.';
    if (step === 5 && !s.round.exchangeDone) return 'Hãy chốt vòng giữ hoặc đổi số trước.';
    if (step === 4 && !s.round.startCards) return 'Hãy chốt 6 số thẻ trước.';
    if (step === 3 && !hasAllWinners(s)) return 'Hãy quay chọn đủ 6 người trước.';
    return null;
  }

  function resetRound(s) { s.round = newRound(); s.step = 0; }

  /* ---------- Lưu & đọc ---------- */

  // Base64 chỉ để không lộ đáp án khi lỡ nhìn thấy dữ liệu lưu, không phải mã hóa bảo mật.
  const encodeMap = (map) => btoa(JSON.stringify(map));
  const decodeMap = (text) => JSON.parse(atob(text));

  const serialize = (s) => {
    const { opened, ...round } = s.round;
    return JSON.stringify({
      ...s,
      layout: 2, // bản 2 đã bỏ màn Phần quà nên số thứ tự bước khác bản đầu
      giftMap: encodeMap(s.giftMap),
      premium: encodeMap(s.premium),
      round: { ...round, opened: opened.map(({ number, table }) => ({ number, table })) },
    });
  };

  function validRound(s) {
    const r = s.round;
    const base = newRound();
    if (!r || typeof r !== 'object' || Object.keys(base).some((k) => !(k in r))) return false;
    const isTable = (t) => Number.isInteger(t) && t >= 0 && t < TABLES;
    const isNumber = (n) => isTable(n - 1);
    const isSet = (cards) => Array.isArray(cards) && cards.length === TABLES && cards.every(isNumber) && new Set(cards).size === TABLES;
    if (![r.winners, r.cards, r.absent, r.log, r.opened].every(Array.isArray)) return false;
    if (r.winners.length !== TABLES || r.cards.length !== TABLES) return false;
    if (!r.absent.every((x) => x && isTable(x.table) && typeof x.name === 'string')) return false;
    if (!hasStarted(s)) return r.cards.every((c) => c === null) && !r.startCards && !r.exchangeDone && !r.opened.length;
    if (!r.winners.every((w, t) => typeof w === 'string' && poolOf(s, t).includes(w))) return false;
    if (spinProblems(s).length) return false;
    const filled = r.cards.filter((c) => c !== null);
    if (!filled.every(isNumber) || new Set(filled).size !== filled.length) return false;
    if (!r.timer || !['idle', 'running', 'paused', 'done'].includes(r.timer.status)) return false;
    if (!Number.isFinite(r.timer.endsAt) || !Number.isFinite(r.timer.left)) return false;
    if (!r.log.every((e) => e && isTable(e.a) && isTable(e.b) && (e.type === 'swap' || e.type === 'refuse'))) return false;
    if (!r.startCards) return !r.exchangeDone && !r.opened.length && !r.log.length && !r.final;
    if (!isSet(r.startCards) || !isSet(r.cards)) return false;
    if (!r.exchangeDone && (r.opened.length || r.final)) return false;
    if (new Set(r.opened.map((o) => o && o.number)).size !== r.opened.length) return false;
    if (!r.opened.every((o) => o && isNumber(o.number) && r.cards[o.table] === o.number)) return false;
    if (r.final && !(Array.isArray(r.final.players) && r.final.players.every(isTable) && Array.isArray(r.final.choices))) return false;
    return !!r.final || r.opened.every((o) => !lastTwo(s).includes(o.table));
  }

  // Trình duyệt chưa có dữ liệu thì dùng mặc định; đã có (kể cả đã xóa trắng) thì giữ nguyên dữ liệu đó.
  const loadState = (text, preset) => (text === null || text === undefined
    ? { state: newState(preset), damaged: false }
    : deserialize(text));

  // Trả về { state, damaged }. Dữ liệu hỏng được bỏ phần hỏng, giữ lại phần còn dùng được.
  function deserialize(text) {
    const s = newState();
    if (!text) return { state: s, damaged: false };
    let damaged = false;
    try {
      const raw = JSON.parse(text);
      if (raw.version !== VERSION) throw new Error('version');
      if (Array.isArray(raw.lists) && raw.lists.length === TABLES) s.lists = raw.lists.map((x) => (typeof x === 'string' ? x : ''));
      else damaged = true;
      try {
        const map = decodeMap(raw.giftMap);
        const used = map.filter((id) => id !== null);
        if (map.length !== TABLES || !used.every(giftById) || new Set(used).size !== used.length) throw new Error('map');
        s.giftMap = map;
      } catch (e) { damaged = true; }
      // Dữ liệu lưu từ bản trước chưa có mục này, để trống cho ban tổ chức chọn.
      try {
        const saved = raw.premium ? decodeMap(raw.premium) : {};
        PREMIUM.forEach((k) => { if (giftById(saved[k])) s.premium[k] = saved[k]; });
      } catch (e) { damaged = true; }
      const candidate = { ...s, round: raw.round };
      if (validRound(candidate)) {
        s.round = raw.round;
        s.round.opened = s.round.opened.map(({ number, table }) => ({ number, table, giftId: s.giftMap[number - 1] }));
      } else damaged = true;
      const step = raw.layout !== 2 && raw.step > 2 ? raw.step - 1 : raw.step;
      if (Number.isInteger(step) && step >= 0 && step < STEPS.length && !blockedReason(s, step)) s.step = step;
    } catch (e) { damaged = true; }
    return { state: s, damaged };
  }

  /* ---------- Kết quả ---------- */

  // Chỉ chứa quà của phong bì đã mở, không lộ đáp án.
  function resultRows(s) {
    return range(TABLES).map((t) => {
      const open = s.round.opened.find((o) => o.table === t);
      const gift = open ? giftById(open.giftId) : null;
      return {
        table: t + 1, name: s.round.winners[t] || '',
        startCard: s.round.startCards ? s.round.startCards[t] : null,
        card: s.round.startCards ? s.round.cards[t] : null,
        swapped: swapCount(s, t) > 0,
        finalSwapped: !!(s.round.final && s.round.final.swapped && s.round.final.players.includes(t)),
        gift: gift ? gift.name : null, giftId: gift ? gift.id : null, special: !!(gift && gift.id === s.premium.high),
      };
    });
  }

  return {
    TABLES, SECONDS, GIFTS, STEPS, RuleError, hasCrypto, range, giftById, randomInt, shuffle,
    parseNames, checkLists, giftMapOk, newState, hasStarted, hasAllWinners, isFinished, holderOf, swapCount,
    setList, setGift, setPremium, premiumOk, shuffleGifts, spinProblems, poolOf, spinAll, respinAbsent,
    setCard, lockCards, unlockCards, timerLeft, startTimer, pauseTimer, tickTimer, skipTimer, resetTimer,
    swapNumbers, undoSwap, finishExchange, lastTwo, awaitingFinal, decideFinal, openEnvelope, envelopeBlock, envelopes, restoreDefaults, loadState,
    blockedReason, resetRound, serialize, deserialize, resultRows,
  };
});
