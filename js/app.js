/* Giao diện và điều khiển. Luật chơi nằm ở logic.js; file này chỉ vẽ trạng thái và chuyển thao tác của MC. */
(function () {
  'use strict';

  const { logic: L, fx, giftArt, preset } = window.TYL;
  const STORE = 'trust-your-luck:v1';
  const SOUND_STORE = 'trust-your-luck:sound';
  const VOLUME_STORE = 'trust-your-luck:volume';
  const SETUP_HASH = '#chuan-bi';
  
  const $ = (sel, from = document) => from.querySelector(sel);
  const $$ = (sel, from = document) => [...from.querySelectorAll(sel)];
  const stage = $('#stage'), bar = $('#bar');
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;

  /* ---------- Lưu trữ ---------- */

  let saveFailed = false;
  function readStore(key) {
    try { return localStorage.getItem(key); } catch (e) { saveFailed = true; return null; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }

  const loaded = L.loadState(readStore(STORE), preset);
  let state = loaded.state;
  // Âm thanh mặc định TẮT: BTC bật bằng tay (trình duyệt cũng chỉ cho phát sau một thao tác).
  const audio = window.TYL.audio.createAudio({
    Audio: window.Audio,
    AudioContext: window.AudioContext || window.webkitAudioContext,
    setTimeout: (f, ms) => window.setTimeout(f, ms), clearTimeout: (id) => window.clearTimeout(id),
    setInterval: (f, ms) => window.setInterval(f, ms), clearInterval: (id) => window.clearInterval(id),
    onProblem: (name, kind) => {
      toast(kind === 'blocked' ? 'Trình duyệt chặn phát nhạc. Tắt rồi bật lại âm thanh.' : 'Không phát được âm thanh. Chương trình vẫn chạy bình thường.', true);
      paintAudio();
    },
  });
  const savedVolume = readStore(VOLUME_STORE);
  audio.setVolume(savedVolume === null ? NaN : Number(savedVolume));
  audio.setEnabled(readStore(SOUND_STORE) === 'on');

  function save() {
    const ok = writeStore(STORE, L.serialize(state));
    if (!ok && !saveFailed) toast('Trình duyệt không cho lưu dữ liệu. Đừng tải lại hoặc đóng trang này.', true);
    saveFailed = !ok;
  }

  // Trạng thái tạm của giao diện, không lưu.
  const ui = {
    view: 'show', giftsOpen: false, spinning: false, angles: Array(L.TABLES).fill(null),
    picked: null, dragged: null, final: [null, null], decide: false, shown: '', thinkEnd: 0, thinkRang: false, count: null, lastLeft: null,
  };
  const clearPick = () => { ui.picked = null; ui.dragged = null; };
  const clearRoundUi = () => { clearPick(); ui.final = [null, null]; ui.decide = false; ui.thinkEnd = 0; ui.angles.fill(null); };

  let countTimers = [];
  function stopCount() {
    countTimers.forEach(clearTimeout);
    countTimers = [];
    ui.count = null;
  }
  // Rời màn: tắt nhạc và mọi đếm ngược phụ. Nhạc chúc mừng được giữ khi sang màn cuối.
  function quiet(keepCelebration = false) {
    stopCount();
    ui.thinkEnd = 0;
    if (!keepCelebration || audio.current() !== 'celebrate') audio.stopAll();
  }

  // Chạy một thao tác theo luật: thành công thì lưu và vẽ lại, sai luật thì báo lý do.
  function act(fn) {
    try {
      const result = fn();
      save();
      render();
      return result === undefined ? true : result;
    } catch (e) {
      if (!(e instanceof L.RuleError)) throw e;
      toast(e.message, true);
      return null;
    }
  }

  /* ---------- Thông báo & hộp thoại ---------- */

  let toastTimer = 0;
  function toast(message, bad = false) {
    const el = $('#toast');
    el.textContent = message;
    el.className = `on${bad ? ' bad' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ''; }, 4500);
  }

  function ask(title, text, yes, danger = false) {
    const box = $('#confirm');
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    const ok = $('[value=yes]', box);
    ok.textContent = yes;
    ok.classList.toggle('danger', danger);
    return new Promise((resolve) => {
      const done = (e) => {
        if (e.type === 'click' && !e.target.closest('button')) return;
        box.removeEventListener('click', done);
        box.removeEventListener('cancel', done);
        if (box.open) box.close();
        resolve(e.type === 'click' && e.target.closest('button') === ok);
      };
      box.addEventListener('click', done);
      box.addEventListener('cancel', done);
      box.showModal();
      if (danger) $('[value=no]', box).focus(); else ok.focus();
    });
  }

  /* ---------- Màn hình chương trình ---------- */

  const head = (title, sub = '', side = '') => `
    <div class="head"><div>
      <p class="eyebrow">Trust Your Luck</p><h1>${title}</h1>${sub ? `<p class="lead">${sub}</p>` : ''}
    </div>${side ? `<div class="head-side">${side}</div>` : ''}</div>`;
  const player = (t) => esc(state.round.winners[t]);

  const heroGift = `<div class="orb" aria-hidden="true"><div class="orb-core">${icon('gift')}</div></div>`;

  function viewIntro() {
    return `<section class="hero"><div>
        <p class="yep">Year End Party</p><h1 class="spark">Spark the<br>Impact 2026</h1>
        <p class="lead">Vòng quay may mắn · Trust your luck</p>
        <button class="btn big" data-do="welcome">${state.round.winners[0] ? 'Tiếp tục' : 'Bắt đầu'}</button>
      </div>${heroGift}</section>`;
  }

  const RULES = [
    ['Chọn người và rút số', [
      'Mỗi bàn quay chọn <b>1 người</b> lên chơi.',
      'Có 6 món quà đang chờ. Quà gì, ứng với số nào thì <b>chưa bật mí</b>.',
      '6 người đứng vòng cung, mỗi người cầm một đầu dây. Đếm <b>3, 2, 1</b> rồi cùng rút và giơ thẻ.',
      'Có <b>60 giây</b> để giữ số hoặc rủ người khác đổi. Hai bên đồng ý mới đổi, mỗi người chỉ đổi <b>1 lần</b>.',
      'Hết giờ, mọi người giơ thẻ cho BTC ghi lại.',
    ]],
    ['Mở quà', [
      'Mở 4 phong bì quà trước. Ai cầm số nằm trong phong bì thì nhận quà đó.',
      'Còn lại quà <b>giá trị cao nhất</b> và <b>thấp nhất</b>. Hai người cuối có <b>10 giây</b> suy nghĩ rồi cùng giơ biển <b>GIỮ</b> hoặc <b>ĐỔI</b>.',
      'Cả hai cùng giơ ĐỔI thì mới đổi số. Chỉ cần một người giơ GIỮ là giữ nguyên.',
      'BTC chốt xong, MC mở phong bì quà giá trị thấp nhất trước, rồi mở phong bì còn lại.',
    ]],
  ];

  function viewRules() {
    let n = 0;
    return `${head('Luật chơi', 'Ai lên sân khấu cũng có quà mang về.')}
      <div class="howto">${RULES.map(([title, lines]) => `
        <section><h2>${title}</h2><ol>${lines.map((text) => `<li><span>${++n}</span><p>${text}</p></li>`).join('')}</ol></section>`).join('')}
      </div>`;
  }

  function viewSpin() {
    const problems = L.hasStarted(state) ? [] : L.spinProblems(state);
    const done = L.hasAllWinners(state);
    let side = `<button class="btn big gold" data-do="spin" ${problems.length ? 'disabled' : ''}>${icon('wheel')}Quay 6 vòng</button>`;
    if (done) side = `<button class="btn big" data-do="next">Sang rút dây${icon('next')}</button>`;
    return `${head(done ? 'Sáu người chơi' : 'Quay chọn người chơi', done ? 'Mời sáu người may mắn lên sân khấu!' : 'Mỗi bàn một người lên sân khấu.', side)}
      ${problems.length ? `<div class="notice"><div><b>Chưa thể quay.</b> ${esc(problems[0])}${problems.length > 1 ? ` Còn ${problems.length - 1} mục khác.` : ''}</div>
        <button class="btn small" data-do="setup">Mở phần Chuẩn bị</button></div>` : ''}
      <div class="wheels">${L.range(L.TABLES).map((t) => {
        const count = L.poolOf(state, t).length;
        return `<article class="wheel-card${done ? ' won' : ''}">
          <div class="wheel-wrap"><canvas class="wheel"></canvas><span class="pin"></span></div>
          <div class="wheel-info"><h2>Bàn ${t + 1}</h2>
            <p class="wheel-name">${done ? player(t) : count ? '?' : 'Chưa có danh sách'}</p>
            <p class="wheel-count">${count ? `${count} người` : ''}</p>
            ${done && !state.round.startCards && count > 1 ? `<button class="link" data-do="respin" data-arg="${t}">Vắng mặt, quay lại</button>` : ''}
          </div></article>`;
      }).join('')}</div>`;
  }

  function viewCards() {
    const locked = !!state.round.startCards;
    const cards = locked ? state.round.startCards : state.round.cards;
    const count = cards.filter(Boolean).length;
    const side = locked
      ? `<button class="btn big" data-do="next">Sang đổi số${icon('next')}</button>`
      : `<div class="row"><button class="btn ghost count" data-do="count">${ui.count || 'Đếm 3 - 2 - 1'}</button>
        <button class="btn big" data-do="lock-cards" ${count < 6 ? 'disabled' : ''}>Chốt 6 số thẻ</button></div>`;
    const canUnlock = locked && !state.round.opened.length;
    return `${head('Rút dây lấy số', locked ? 'Đã chốt số thẻ của cả sáu người.' : `Chọn đầu dây, đếm 3 - 2 - 1 rồi cùng rút và giơ thẻ. Đã ghi ${count}/6.`, side)}
      <div class="cards">${L.range(L.TABLES).map((t) => `
        <article class="card-row${cards[t] ? ' done' : ''}">
          <span class="ticket">${cards[t] || '?'}</span>
          <div><h2>${player(t)}</h2></div>
          <div class="numbers" role="group" aria-label="Số thẻ của ${player(t)}">${L.range(6).map((i) => {
            const n = i + 1, mine = cards[t] === n, taken = !mine && cards.includes(n);
            return `<button data-do="card" data-arg="${t}-${n}" aria-pressed="${mine}" ${locked || taken ? 'disabled' : ''}>${n}</button>`;
          }).join('')}</div>
        </article>`).join('')}</div>
      ${canUnlock ? '<p class="foot"><button class="link" data-do="unlock-cards">Ghi nhầm? Sửa số thẻ</button></p>' : ''}`;
  }

  function swapPanel() {
    const r = state.round;
    const log = r.log.filter((e) => e.type === 'swap');
    const swaps = log.length;
    if (r.exchangeDone) {
      return `<div class="offer"><p><b>Đã chốt số.</b> ${swaps ? `Có ${swaps} cặp đổi số.` : 'Không ai đổi số.'}</p>
        <button class="btn" data-do="next">Sang mở quà${icon('next')}</button></div>`;
    }
    if (r.timer.status !== 'done') {
      return `<div class="offer"><p>${r.timer.status === 'idle' ? 'Bấm <b>Bắt đầu</b> để chạy 60 giây.' : 'Sáu người đang thương lượng.'} Hết giờ, cả sáu giơ thẻ; xác nhận với MC rồi kéo số để đổi.</p></div>`;
    }
    const last = log[swaps - 1];
    return `<div class="offer"><p>${ui.picked === null ? '<b>Kéo số</b> của người này thả vào người kia để đổi. Không ai đổi thì bấm <b>Chốt số</b>.' : `Bấm người muốn đổi với <b>${player(ui.picked)}</b>.`}</p>
      ${last ? `<p class="last">Vừa đổi: ${player(last.a)} và ${player(last.b)}. <button class="link" data-do="undo">Hoàn tác</button></p>` : ''}</div>`;
  }

  function timerButtons() {
    const { exchangeDone, timer } = state.round;
    if (exchangeDone) return '';
    const main = { idle: ['timer-start', 'Bắt đầu'], paused: ['timer-start', 'Chạy tiếp'], running: ['timer-pause', 'Tạm dừng'] }[timer.status];
    return `<div class="row center">${main ? `<button class="btn${timer.status === 'running' ? ' ghost' : ' gold'}" data-do="${main[0]}">${main[1]}</button>` : ''}
        ${timer.status === 'done' ? '' : '<button class="btn ghost" data-do="timer-skip">Bỏ qua</button>'}
        ${timer.status === 'idle' ? '' : `<button class="btn ghost" data-do="timer-reset">Đặt lại</button>
        ${timer.status === 'done' ? '<button class="btn gold" data-do="finish-exchange">Chốt số</button>' : ''}`}</div>`;
  }

  function viewExchange() {
    const r = state.round;
    const canSwap = !r.exchangeDone && r.timer.status === 'done';
    return `${head('Giữ số hay đổi số?')}
      <div class="exchange"><div class="exchange-main">
        <ul class="mini-rules"><li>${icon('swap')}Giữ hoặc đổi</li><li><b>1</b>Đổi tối đa một lần</li><li>${icon('check')}Cả hai cùng đồng ý</li></ul>
        <div class="tokens">${L.range(L.TABLES).map((t) => {
          const swapped = L.swapCount(state, t) > 0;
          const free = canSwap && !swapped;
          return `<div class="token${swapped ? ' swapped' : ''}" role="button" data-do="pick" data-arg="${t}" aria-pressed="${ui.picked === t}" ${free ? 'tabindex="0" draggable="true"' : 'aria-disabled="true"'}>
            <span class="ticket">${r.cards[t]}</span><span class="token-text">${swapped ? '<span class="tag">Đã đổi</span>' : ''}<b>${player(t)}</b></span></div>`;
        }).join('')}</div>
        ${swapPanel()}
      </div>
      <div class="exchange-side">
        <div class="clock" id="clock"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="track" cx="100" cy="100" r="94"/><circle class="arc" cx="100" cy="100" r="94" pathLength="100"/></svg>
          <div><strong role="timer"></strong><span>giây</span></div></div>
        <p class="time-up" ${r.timer.status === 'done' ? '' : 'hidden'}>${r.exchangeDone ? 'Đã chốt số' : 'Hết giờ!'}</p>
        ${timerButtons()}
      </div></div>`;
  }

  function finalPanel() {
    const r = state.round;
    if (L.isFinished(state)) return '<div class="offer wide"><p><b>Cả sáu phong bì đã mở.</b> Ai cũng có quà!</p><button class="btn gold" data-do="next">Đến màn chúc mừng</button></div>';
    if (r.final) {
      const lowOpen = r.opened.some((o) => o.giftId === state.premium.low);
      return `<div class="offer wide"><p><b>${r.final.swapped ? 'Cả hai chọn ĐỔI, hai số đã được đổi cho nhau.' : 'Hai người cuối giữ nguyên số.'}</b> ${lowOpen ? 'Mở phong bì còn lại để đối chiếu.' : 'MC mở phong bì quà thấp nhất và công bố số.'}</p></div>`;
    }
    if (!L.awaitingFinal(state)) return '<div class="offer wide"><p>Mở lần lượt bốn phong bì quà. Hai phong bì <b>cuối cùng</b> vẫn niêm phong.</p></div>';
    if (!ui.decide) return '<div class="offer wide"><p><b>Đã mở bốn phong bì.</b> Còn hai phần quà cuối cùng.</p><button class="btn gold" data-do="decide">Vòng quyết định</button></div>';
    const ready = ui.final.every(Boolean);
    return `<div class="offer wide final"><h2>Vòng cuối: giơ biển GIỮ hay ĐỔI!</h2>
      <div class="votes">${L.lastTwo(state).map((t, i) => `
        <div class="sign"><p><b>${player(t)}</b><span>Số ${r.cards[t]}</span></p><span class="seg">
          <button data-do="final-pick" data-arg="${i}-keep" aria-pressed="${ui.final[i] === 'keep'}">GIỮ</button><button data-do="final-pick" data-arg="${i}-swap" aria-pressed="${ui.final[i] === 'swap'}">ĐỔI</button></span></div>`).join('')}</div>
      <div class="row"><button class="btn ghost" data-do="think">Đếm 10 giây</button><strong id="think" class="think" role="timer">${thinkText()}</strong>
        <button class="btn gold" data-do="final" ${ready ? '' : 'disabled'}>BTC xác nhận</button><span>Chỉ đổi khi cả hai cùng giơ ĐỔI.</span></div></div>`;
  }
  function thinkText() {
    if (!ui.thinkEnd) return '';
    const left = Math.ceil((ui.thinkEnd - Date.now()) / 1000);
    return left > 0 ? String(left) : 'Giơ biển!';
  }

  function viewOpen() {
    const finalRound = (ui.decide && L.awaitingFinal(state)) || !!state.round.final;
    const finalists = finalRound ? L.lastTwo(state) : [];
    const byNumber = L.range(L.TABLES).map((i) => i + 1);
    return `${head('Mở quà', 'Mỗi phong bì giấu một món quà và một con số. Trùng số thì nhận quà đó.')}
      <div class="envelopes">${L.envelopes(state).map(({ letter, gift }) => {
        const open = state.round.opened.find((o) => o.giftId === gift.id);
        return `<div class="env-slot">${open
          ? `<div class="env opened">${giftArt(gift.id)}<p>${esc(gift.name)}</p><span class="env-no">${open.number}</span></div>`
          : `<button class="env sealed-env" data-do="open" data-arg="${gift.id}" aria-label="Mở phong bì ${letter}" ${L.envelopeBlock(state, gift.id) ? 'disabled' : ''}><span class="flap"></span><span class="seal">?</span></button>`}
          <p class="env-name">${open ? `<b>${player(open.table)}</b>` : '<span>Chưa mở</span>'}</p></div>`;
      }).join('')}</div>
      <ul class="holders">${byNumber.map((n) => {
        const t = L.holderOf(state, n);
        const got = state.round.opened.some((o) => o.number === n);
        return `<li class="${got ? 'got' : finalists.includes(t) ? 'last-two' : ''}"><span class="ticket">${n}</span><b>${player(t)}</b></li>`;
      }).join('')}</ul>${finalPanel()}`;
  }

  function viewEnd() {
    return `<section class="finale"><div>
        <p class="yep">Lucky Draw</p><h1 class="spark">Trust<br>your luck</h1>
        <p class="lead">Chúc mừng sáu người may mắn!</p>
      </div>
      <ul class="winners">${L.resultRows(state).map((r) => `
        <li class="${r.special ? 'is-special' : ''}">${giftArt(r.giftId)}<div><h2>${esc(r.name)}</h2><p>${esc(r.gift)}</p></div>
          <span class="tag">Số ${r.card}</span></li>`).join('')}</ul></section>`;
  }

  /* ---------- Màn hình chuẩn bị ---------- */

  function listStatus(info) {
    if (info.errors.length) return `<span class="bad">${esc(info.errors.join(' '))}</span>`;
    const ok = `<span class="good">${info.names.length} người</span>`;
    return info.warnings.length ? `${ok} <span class="warn">${esc(info.warnings.join(' '))}</span>` : ok;
  }

  function readiness() {
    const lists = L.checkLists(state.lists);
    const mapped = state.giftMap.filter(Boolean).length;
    const badTables = lists.tables.map((x, i) => (x.errors.length ? i + 1 : 0)).filter(Boolean);
    const item = (ok, text) => `<li class="${ok ? 'good' : 'bad'}">${ok ? icon('check') : '<span class="cross">!</span>'}<span>${text}</span></li>`;
    const premium = L.premiumOk(state.premium);
    const ready = lists.ok && mapped === 6 && premium;
    return `<ul class="checks">
        ${item(lists.ok, lists.ok ? `Danh sách 6 bàn hợp lệ, tổng ${lists.total} người` : `Cần sửa danh sách bàn ${badTables.join(', ')}`)}
        ${item(mapped === 6, `Đã bố trí ${mapped}/6 phần quà`)}
        ${item(premium, premium ? 'Đã chọn 2 món cho vòng cuối' : 'Chưa chọn món cao nhất và thấp nhất')}
        ${item(L.hasCrypto, L.hasCrypto ? 'Có bộ sinh ngẫu nhiên an toàn' : 'Trình duyệt cũ: dùng Math.random thay thế')}
        ${item(!saveFailed, saveFailed ? 'Không lưu được dữ liệu trên máy này' : 'Dữ liệu được lưu trên máy này')}
      </ul>
      <p class="${ready ? 'good' : 'bad'}"><b>${L.hasStarted(state) ? 'Lượt chơi đang diễn ra.' : ready ? 'Sẵn sàng quay.' : 'Chưa sẵn sàng.'}</b></p>`;
  }

  function giftSetup(locked) {
    if (!ui.giftsOpen) {
      return `<div class="sealed">${icon('lock')}<div><p><b>Đáp án đang được giấu.</b> Đã bố trí ${state.giftMap.filter(Boolean).length}/6 số.</p>
        <p>Chỉ mở khi màn chiếu đã tắt.</p></div>${locked ? '' : '<button class="btn" data-do="gifts-shuffle">Xếp ngẫu nhiên</button>'}<button class="btn ghost" data-do="gifts-open">Mở khu vực kín</button></div>`;
    }
    return `<div class="gift-map">${L.range(6).map((i) => `
        <label><span class="ticket">${i + 1}</span><select data-change="gift" data-arg="${i + 1}" aria-label="Quà cho số ${i + 1}" ${locked ? 'disabled' : ''}>
          <option value="">Chọn quà</option>${L.GIFTS.map((g) => `<option value="${g.id}" ${state.giftMap[i] === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
        </select></label>`).join('')}</div>
      <p class="hint">Chọn món đã gán cho số khác thì hai số tự đổi quà cho nhau.</p>
      <p class="hint"><b>Bỏ số vào phong bì:</b> ${L.envelopes(state).map(({ letter, gift }) => `${letter} (${esc(gift.name)}): số ${state.giftMap.indexOf(gift.id) + 1 || '?'}`).join(' · ')}</p>
      <div class="row"><button class="btn" data-do="gifts-close">Giấu đáp án</button>${locked ? '' : '<button class="btn ghost" data-do="gifts-shuffle">Xếp ngẫu nhiên</button>'}</div>`;
  }

  function viewSetup() {
    const locked = L.hasStarted(state);
    const lists = L.checkLists(state.lists);
    return `${head('Chuẩn bị', 'Dành cho ban tổ chức. Làm xong trước khi bật màn chiếu.')}
      <div class="setup"><div>
        <section class="panel"><h2>Danh sách sáu bàn</h2>
          <p class="hint">${locked ? 'Đã quay chọn nên danh sách bị khóa. Muốn sửa, hãy reset lượt chơi.' : 'Mỗi dòng một tên. Dòng trống được bỏ qua.'}</p>
          <div class="lists">${lists.tables.map((info, t) => `
            <div><label for="list-${t}">Bàn ${t + 1}</label>
              <textarea id="list-${t}" data-list="${t}" rows="7" spellcheck="false" autocomplete="off" aria-describedby="status-${t}" ${locked ? 'readonly' : ''}>${esc(state.lists[t])}</textarea>
              <p class="list-status" id="status-${t}">${listStatus(info)}</p></div>`).join('')}</div></section>
        <section class="panel"><h2>Hai món để dành cho vòng cuối</h2>
          <p class="hint">Ai giữ số của hai món này sẽ vào vòng GIỮ hay ĐỔI.</p>
          <div class="premium">${[['high', 'Giá trị cao nhất'], ['low', 'Giá trị thấp nhất']].map(([kind, label]) => `
            <label>${label}<select data-change="premium" data-arg="${kind}" ${locked ? 'disabled' : ''}>
              <option value="">Chọn quà</option>${L.GIFTS.map((g) => `<option value="${g.id}" ${state.premium[kind] === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select></label>`).join('')}</div></section>
        <section class="panel"><h2>Bố trí số và quà</h2>${giftSetup(locked)}</section>
        <section class="panel"><h2>Vật dụng trên sân khấu</h2>
          <ul class="kit"><li>Ghép ngẫu nhiên 6 số với 6 quà (nút <b>Xếp ngẫu nhiên</b>).</li><li>6 phong bì: <b>ghi chữ A–F bên ngoài, số để bên trong</b> theo mục trên, niêm phong.</li>
          <li>6 dây cùng màu, cùng độ dài.</li><li>6 thẻ số.</li><li>2 bộ bảng GIỮ / ĐỔI.</li></ul></section>
      </div>
      <aside>
        <section class="panel"><h2>Kiểm tra</h2><div id="readiness">${readiness()}</div>
          <button class="btn wide" data-do="show">Về chương trình</button></section>
        <section class="panel"><h2>Dữ liệu</h2>
          <p class="hint">Chỉnh sửa ở đây chỉ lưu trên trình duyệt này, không đồng bộ sang máy khác.</p>
          <div class="stack"><button class="btn ghost" data-do="reset-round" ${locked ? '' : 'disabled'}>Reset lượt chơi (giữ danh sách)</button>
          <button class="btn ghost" data-do="restore-defaults">Khôi phục danh sách mặc định</button>
          <button class="btn danger" data-do="reset-all">Xóa toàn bộ dữ liệu</button></div></section>
      </aside></div>`;
  }

  /* ---------- Vẽ ---------- */

  const VIEWS = [viewIntro, viewRules, viewSpin, viewCards, viewExchange, viewOpen, viewEnd];

  function renderBar() {
    const tools = `<button class="tool text sound-toggle" data-do="sound" aria-pressed="${audio.enabled}" title="Bật/tắt âm thanh (M)">${icon(audio.enabled ? 'sound' : 'mute')}${audio.enabled ? 'Có tiếng' : 'Tắt tiếng'}</button>
      <button class="tool text" data-do="mixer" title="Âm lượng và thử loa">Âm thanh</button>
      ${document.fullscreenEnabled ? `<button class="tool" data-do="fullscreen" aria-label="Toàn màn hình" title="Toàn màn hình (F)">${icon('full')}</button>` : ''}
      <button class="tool" data-do="help" aria-label="Hướng dẫn" title="Hướng dẫn">${icon('help')}</button>`;
    if (ui.view === 'setup') {
      bar.innerHTML = `<div class="tools"><button class="tool text" data-do="show">${icon('prev')}Về chương trình</button></div><div class="tools">${tools}</div>`;
      return;
    }
    bar.innerHTML = `<div class="tools"><button class="tool" data-do="setup" aria-label="Chuẩn bị" title="Chuẩn bị (ban tổ chức)">${icon('gear')}</button>${tools}<button class="tool text" data-do="reset-round" title="Reset lượt chơi, giữ danh sách và quà" ${L.hasStarted(state) ? '' : 'disabled'}>${icon('reset')}Reset</button></div>
      <ol class="steps">${L.STEPS.map((name, i) => `<li><button data-do="step" data-arg="${i}" ${i === state.step ? 'aria-current="step"' : ''} ${L.blockedReason(state, i) ? 'aria-disabled="true"' : ''}><i></i><span>${name}</span></button></li>`).join('')}</ol>
      <div class="tools"><button class="tool" data-do="prev" aria-label="Bước trước" title="Bước trước (←)" ${state.step ? '' : 'disabled'}>${icon('prev')}</button>
      <button class="tool" data-do="next" aria-label="Bước sau" title="Bước sau (→)" ${state.step < L.STEPS.length - 1 ? '' : 'disabled'}>${icon('next')}</button></div>`;
  }

  function drawWheels() {
    if (ui.view !== 'show' || state.step !== 2 || ui.spinning) return;
    const done = L.hasAllWinners(state);
    $$('.wheel', stage).forEach((canvas, t) => {
      const pool = L.poolOf(state, t);
      const at = done ? pool.indexOf(state.round.winners[t]) : -1;
      fx.drawWheel(canvas, pool, at);
      const angle = done ? (ui.angles[t] === null ? fx.restAngle(at, pool.length) : ui.angles[t]) : 0;
      canvas.style.transform = `rotate(${angle}rad)`;
    });
  }

  function paintTimer() {
    const clock = $('#clock');
    if (!clock) return;
    const left = L.timerLeft(state, Date.now());
    const seconds = Math.ceil(left / 1000);
    const strong = $('strong', clock);
    if (strong.textContent !== String(seconds)) strong.textContent = seconds;
    $('.arc', clock).style.strokeDashoffset = 100 - left / (L.SECONDS * 10);
    clock.classList.toggle('hurry', seconds <= 10);
  }

  let skyTheme = '';
  function render() {
    // Giữ vị trí con trỏ bàn phím sau khi vẽ lại.
    const from = document.activeElement && document.activeElement.closest('[data-do],[data-change]');
    const key = from && ['do', 'change', 'arg'].filter((k) => from.dataset[k] !== undefined).map((k) => `[data-${k}="${from.dataset[k]}"]`).join('');
    const inBar = from && bar.contains(from);

    const screen = ui.view === 'setup' ? 'setup' : `s${state.step}`;
    const changed = screen !== ui.shown;
    // Màn chiếu luôn nền xanh đêm; chỉ màn Chuẩn bị của ban tổ chức dùng nền sáng.
    const theme = ui.view === 'setup' ? 'light' : 'dark';
    ui.shown = screen;
    document.body.dataset.theme = theme;
    document.body.dataset.screen = screen;
    stage.innerHTML = ui.view === 'setup' ? viewSetup() : VIEWS[state.step]();
    stage.classList.toggle('enter', changed);
    renderBar();
    if (theme !== skyTheme) { skyTheme = theme; fx.drawSky($('#sky'), theme); }
    drawWheels();
    paintTimer();

    if (changed) {
      stage.scrollTop = 0;
      scrollTo(0, 0);
      if (screen === 's6') fx.confetti($('#confetti'), 220); else fx.stopConfetti($('#confetti'));
    }
    const again = key && $(key, inBar ? bar : stage);
    if (again && !again.disabled) again.focus({ preventScroll: true });
    else if (changed || (from && !inBar)) stage.focus({ preventScroll: true });
  }

  /* ---------- Thao tác ---------- */

  function goStep(step) {
    if (ui.spinning || step < 0 || step >= L.STEPS.length) return;
    const why = L.blockedReason(state, step);
    if (why) { toast(why, true); return; }
    clearPick();
    quiet(step >= 5 && state.step >= 5);
    state.step = step;
    save();
    render();
  }

  function setView(view) {
    if (ui.spinning) return;
    location.hash = view === 'setup' ? SETUP_HASH : '';
    route();
  }
  function route() {
    const view = location.hash === SETUP_HASH ? 'setup' : 'show';
    if (view === ui.view) return;
    quiet();
    ui.view = view;
    ui.giftsOpen = false;
    render();
  }

  async function runWheels(tables) {
    ui.spinning = true;
    document.body.classList.add('spinning');
    lockButtons();
    audio.play('spin');
    const cards = $$('.wheel-card', stage);
    const jobs = tables.map((t) => {
      const names = L.poolOf(state, t);
      const canvas = $('.wheel', cards[t]);
      cards[t].classList.remove('won');
      fx.drawWheel(canvas, names);
      return { canvas, names, index: names.indexOf(state.round.winners[t]) };
    });
    let lastTick = 0;
    try {
      await fx.spinWheels(jobs, {
        onName: (i, name) => { $('.wheel-name', cards[tables[i]]).textContent = name; },
        onStop: (i, angle) => {
          ui.angles[tables[i]] = angle;
          cards[tables[i]].classList.add('won');
        },
        onTick: () => {
          const now = performance.now();
          // Tiếng tích chỉ dùng khi không có nhạc.
          if (!audio.playing() && now - lastTick > 90) { lastTick = now; audio.cue('tick'); }
        },
      });
    } finally {
      ui.spinning = false;
      audio.stop(true);
      document.body.classList.remove('spinning');
      render();
    }
    // Chờ một nhịp để khán giả kịp thấy vòng cuối dừng.
    setTimeout(() => showChampions(tables), 700);
  }

  function showChampions(tables) {
    if (ui.view !== 'show' || state.step !== 2 || $('dialog[open]') || !tables.every((t) => state.round.winners[t])) return;
    const box = $('#champions');
    $('.champions-body', box).innerHTML = `<p class="champions-kicker">Trust Your Luck</p>
      <h2 id="champions-title">${tables.length > 1 ? 'Chúc mừng sáu người chơi!' : 'Người chơi mới!'}</h2>
      <ul class="${tables.length > 1 ? '' : 'solo'}">${tables.map((t, i) => `
        <li style="--i:${i}"><b>${player(t)}</b></li>`).join('')}</ul>
      <button class="btn gold big" type="button" value="close" autofocus>Tiếp tục</button>`;
    box.showModal();
    const canvas = $('canvas', box);
    fx.confetti(canvas, 260);
    audio.cue('win');
    // Đợt pháo giấy thứ hai.
    const again = setTimeout(() => fx.confetti(canvas, 200), 2200);
    box.addEventListener('close', () => { clearTimeout(again); fx.stopConfetti(canvas); }, { once: true });
  }

  // Người thắng được chọn và lưu ngay trước khi hoạt ảnh chạy, nên tải lại trang không quay lại được.
  function startSpin(tables, pick) {
    try { pick(); } catch (e) {
      if (!(e instanceof L.RuleError)) throw e;
      toast(e.message, true);
      return;
    }
    save();
    runWheels(tables);
  }

  function showGift(entry) {
    const gift = L.giftById(entry.giftId);
    const box = $('#reveal');
    box.className = gift.id === state.premium.high ? 'is-special' : '';
    const { letter } = L.envelopes(state).find((e) => e.gift.id === gift.id);
    box.innerHTML = `<p class="reveal-no">Phong bì ${letter}: ${esc(gift.name)}</p>
      <div class="reveal-art">${giftArt(gift.id)}</div>
      <h2 id="reveal-name">Số ${entry.number}</h2>
      <p class="reveal-who">Chúc mừng <b>${player(entry.table)}</b></p>
      <button class="btn" type="button" value="close" autofocus>Tiếp tục</button>`;
    box.showModal();
  }

  function swap(a, b) {
    clearPick();
    if (act(() => L.swapNumbers(state, a, b))) {
      toast(`${state.round.winners[a]} và ${state.round.winners[b]} đã đổi số.`);
    } else render();
  }

  function lockButtons() {
    // Nút âm thanh vẫn bấm được trong lúc quay để tắt ngay.
    $$('button', stage).concat($$('button', bar)).filter((b) => !['sound', 'mixer'].includes(b.dataset.do)).forEach((b) => { b.disabled = true; });
  }
  function paintAudio() {
    const box = $('#audio');
    if (!box) return;
    $('[data-do=audio-power]', box).textContent = audio.enabled ? 'Tắt âm thanh' : 'Bật âm thanh';
    $$('[data-do=audio-test]', box).forEach((b) => { b.disabled = !audio.enabled; });
    $('#volume').value = Math.round(audio.volume * 100);
    $('#volume-text').textContent = `${Math.round(audio.volume * 100)}%`;
    const bad = Object.keys(window.TYL.audio.TRACKS).filter((n) => audio.status(n) !== 'ok');
    $('#audio-status').textContent = bad.length ? `Không phát được: ${bad.map((n) => `${n}.mp3`).join(', ')}` : audio.enabled ? 'Âm thanh đang bật.' : 'Âm thanh đang tắt.';
  }
  function toggleSound() {
    audio.setEnabled(!audio.enabled);
    writeStore(SOUND_STORE, audio.enabled ? 'on' : 'off');
    if (audio.enabled) { audio.load(); audio.cue('test'); }
    renderBar(); // không vẽ lại màn chính, để không làm hỏng vòng quay đang chạy
    if (ui.spinning) lockButtons();
    paintAudio();
  }

  const actions = {
    next: () => goStep(state.step + 1),
    welcome: () => { if (!state.round.winners[0]) audio.cue('welcome'); goStep(1); },
    count: () => {
      stopCount();
      ['3', '2', '1', 'Rút!'].forEach((text, i) => countTimers.push(setTimeout(() => {
        ui.count = text;
        audio.cue(i < 3 ? 'count' : 'go');
        const button = $('.count', stage);
        if (button) button.textContent = text;
        if (i === 3) countTimers.push(setTimeout(() => { ui.count = null; const b = $('.count', stage); if (b) b.textContent = 'Đếm 3 - 2 - 1'; }, 1500));
      }, i * 1000)));
    },
    prev: () => goStep(state.step - 1),
    step: (arg) => goStep(+arg),
    setup: () => setView('setup'),
    show: () => setView('show'),
    help: () => $('#help').showModal(),
    sound: () => toggleSound(),
    mixer: () => { paintAudio(); $('#audio').showModal(); },
    'audio-power': () => toggleSound(),
    'audio-test': (arg) => { if (arg in window.TYL.audio.TRACKS) audio.preview(arg); else audio.cue(arg); },
    'audio-stop': () => quiet(),
    fullscreen: () => {
      const wait = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      wait.catch(() => toast('Trình duyệt không cho bật toàn màn hình. Hãy thử phím F11.', true));
    },

    spin: () => startSpin(L.range(L.TABLES), () => L.spinAll(state)),
    respin: async (arg) => {
      const t = +arg;
      if (!await ask('Quay lại bàn này?', `${state.round.winners[t]} sẽ được ghi vắng mặt và bỏ khỏi vòng quay của bàn ${t + 1}. Năm bàn còn lại giữ nguyên.`, `Quay lại bàn ${t + 1}`)) return;
      startSpin([t], () => L.respinAbsent(state, t));
    },

    card: (arg) => {
      const [t, n] = arg.split('-').map(Number);
      act(() => L.setCard(state, t, state.round.cards[t] === n ? null : n));
    },
    'lock-cards': () => { if (act(() => L.lockCards(state))) goStep(4); },
    'unlock-cards': async () => {
      if (!await ask('Sửa số thẻ?', 'Đồng hồ và mọi lần đổi số đã ghi sẽ bị xóa. Số thẻ quay về lúc rút ban đầu.', 'Sửa số thẻ', true)) return;
      ui.final = [null, null];
      clearPick();
      act(() => L.unlockCards(state));
    },

    'timer-start': () => {
      const resuming = state.round.timer.status === 'paused';
      if (!act(() => L.startTimer(state, Date.now()))) return;
      ui.lastLeft = L.timerLeft(state, Date.now());
      if (!resuming || !audio.resume('negotiate')) audio.play('negotiate');
    },
    'timer-pause': () => { audio.pause(); act(() => L.pauseTimer(state, Date.now())); },
    'timer-skip': () => { audio.stop(); if (act(() => L.skipTimer(state))) audio.cue('timeup'); },
    'timer-reset': async () => {
      if (!await ask('Đặt lại đồng hồ?', 'Đồng hồ quay về 60 giây. Các cặp đã đổi số được giữ nguyên.', 'Đặt lại')) return;
      clearPick();
      audio.stopAll();
      act(() => L.resetTimer(state));
    },
    pick: (arg) => {
      const t = +arg;
      // Cách thay cho kéo thả: bấm người thứ nhất rồi bấm người thứ hai.
      if (ui.picked !== null && ui.picked !== t) { swap(ui.picked, t); return; }
      ui.picked = ui.picked === t ? null : t;
      render();
    },
    undo: () => act(() => L.undoSwap(state)),
    'finish-exchange': async () => {
      if (!await ask('Chốt số của cả sáu người?', 'Sau khi chốt, vòng đổi số kết thúc và bắt đầu mở quà.', 'Chốt số')) return;
      clearPick();
      if (act(() => L.finishExchange(state))) goStep(5);
    },

    open: (arg) => {
      const entry = act(() => L.openEnvelope(state, arg));
      if (!entry) return;
      // Quà cao nhất có reveal lớn; phong bì cuối cùng mở ra thì vào nhạc chúc mừng.
      audio.cue(entry.giftId === state.premium.high ? 'bigReveal' : 'reveal');
      if (L.isFinished(state)) audio.play('celebrate', 1500);
      showGift(entry);
    },
    decide: () => { ui.decide = true; render(); },
    'final-pick': (arg) => { const [i, v] = arg.split('-'); ui.final[i] = v; render(); },
    think: () => { ui.thinkEnd = Date.now() + 10000; ui.thinkRang = false; audio.cue('think'); render(); },
    final: async () => {
      const said = L.lastTwo(state).map((t, i) => `${state.round.winners[t]}: ${ui.final[i] === 'swap' ? 'ĐỔI' : 'GIỮ'}`).join('. ');
      if (!await ask('BTC xác nhận lựa chọn?', `${said}. Xác nhận rồi thì không sửa được.`, 'Xác nhận')) return;
      const swapped = act(() => L.decideFinal(state, ui.final));
      if (swapped !== null) { ui.final = [null, null]; ui.thinkEnd = 0; }
    },

    'gifts-open': async () => {
      if (!await ask('Màn chiếu đã tắt chưa?', 'Phần này hiện đáp án số nào nhận quà nào. Chỉ tiếp tục khi người chơi không nhìn thấy màn hình.', 'Đã tắt, mở ra')) return;
      ui.giftsOpen = true;
      render();
    },
    'gifts-close': () => { ui.giftsOpen = false; render(); },
    'gifts-shuffle': async () => {
      if (state.giftMap.some(Boolean) && !await ask('Xếp lại ngẫu nhiên?', 'Bố trí hiện tại sẽ bị thay. Nhớ xếp lại quà trong phong bì thật.', 'Xếp lại')) return;
      if (act(() => L.shuffleGifts(state))) toast('Đã xếp ngẫu nhiên quà vào số 1–6.');
    },

    'reset-round': async () => {
      if (!await ask('Reset toàn bộ lượt chơi?', 'Người được chọn, số thẻ, lần đổi và phong bì đã mở sẽ bị xóa. Danh sách và bố trí quà được giữ lại.', 'Reset', true)) return;
      quiet();
      clearRoundUi();
      act(() => L.resetRound(state));
      toast('Đã reset. Danh sách và bố trí quà vẫn còn.');
    },
    'restore-defaults': async () => {
      if (!await ask('Khôi phục danh sách mặc định?', 'Danh sách sáu bàn và hai món vòng cuối trên máy này sẽ bị thay bằng mặc định, lượt chơi hiện tại bị xóa. Bố trí số và quà được giữ.', 'Khôi phục', true)) return;
      quiet();
      clearRoundUi();
      act(() => L.restoreDefaults(state, preset));
      toast('Đã khôi phục danh sách mặc định.');
    },
    'reset-all': async () => {
      if (!await ask('Xóa toàn bộ dữ liệu?', 'Danh sách sáu bàn, bố trí quà và kết quả sẽ bị xóa khỏi máy này. Không thể khôi phục.', 'Xóa toàn bộ', true)) return;
      quiet();
      clearRoundUi();
      ui.giftsOpen = false;
      state = L.newState();
      save();
      render();
      toast('Đã xóa toàn bộ dữ liệu.');
    },
  };

  /* ---------- Sự kiện ---------- */

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-do]');
    // Nút ở thanh bước vẫn bấm được khi aria-disabled để báo lý do.
    const audioControl = el && /^(sound$|mixer$|audio-)/.test(el.dataset.do);
    if (el && !el.disabled && !el.matches('.token[aria-disabled]') && (!ui.spinning || audioControl)) actions[el.dataset.do](el.dataset.arg);
  });
  // Đóng bảng âm thanh thì dừng nghe thử.
  $('#audio').addEventListener('close', () => { if (audio.previewing()) audio.stop(); });
  $('#volume').addEventListener('input', (e) => {
    audio.setVolume(e.target.value / 100);
    writeStore(VOLUME_STORE, String(audio.volume));
    $('#volume-text').textContent = `${e.target.value}%`;
  });
  $$('#help, #reveal, #champions, #audio').forEach((box) => box.addEventListener('click', (e) => {
    if (e.target.closest('[value=close]')) box.close();
  }));
  $$('#reveal, #champions').forEach((box) => box.addEventListener('close', () => stage.focus({ preventScroll: true })));

  /* Kéo số của người này thả vào người kia để đổi. */
  const dropTarget = (e) => {
    const el = e.target.closest('.token[draggable]');
    return el && ui.dragged !== null && +el.dataset.arg !== ui.dragged ? el : null;
  };
  const unmark = () => $$('.token.over', stage).forEach((el) => el.classList.remove('over'));
  stage.addEventListener('dragstart', (e) => {
    const el = e.target.closest && e.target.closest('.token[draggable]');
    if (!el) return;
    ui.dragged = +el.dataset.arg;
    e.dataTransfer.setData('text/plain', el.dataset.arg); // Firefox cần dòng này mới cho kéo
    e.dataTransfer.effectAllowed = 'move';
  });
  stage.addEventListener('dragover', (e) => {
    const el = dropTarget(e);
    if (!el) return;
    e.preventDefault();
    if (!el.classList.contains('over')) { unmark(); el.classList.add('over'); }
  });
  stage.addEventListener('dragleave', (e) => {
    const el = dropTarget(e);
    if (el && !el.contains(e.relatedTarget)) el.classList.remove('over');
  });
  stage.addEventListener('drop', (e) => {
    const el = dropTarget(e);
    if (!el) return;
    e.preventDefault();
    swap(ui.dragged, +el.dataset.arg);
  });
  stage.addEventListener('dragend', () => { ui.dragged = null; unmark(); });
  stage.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches('.token')) return;
    e.preventDefault();
    e.target.click();
  });

  stage.addEventListener('input', (e) => {
    const t = e.target.dataset.list;
    if (t === undefined) return;
    try { L.setList(state, +t, e.target.value); } catch (err) { toast(err.message, true); return; }
    save();
    // Chỉ cập nhật phần kiểm tra để không làm mất con trỏ đang gõ.
    L.checkLists(state.lists).tables.forEach((info, i) => { $(`#status-${i}`).innerHTML = listStatus(info); });
    $('#readiness').innerHTML = readiness();
  });
  stage.addEventListener('change', (e) => {
    const kind = e.target.dataset.change;
    if (kind === 'premium') act(() => L.setPremium(state, e.target.dataset.arg, e.target.value || null));
    if (kind === 'gift') act(() => L.setGift(state, +e.target.dataset.arg, e.target.value || null));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !e.target.closest('input, textarea, select')) { toggleSound(); return; }
    if (ui.view !== 'show' || e.ctrlKey || e.altKey || e.metaKey || $('dialog[open]') || e.target.closest('input, textarea, select')) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (step) { e.preventDefault(); goStep(state.step + step); }
    if (e.key.toLowerCase() === 'f' && document.fullscreenEnabled && !e.repeat) actions.fullscreen();
  });

  addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ui.giftsOpen) { ui.giftsOpen = false; render(); }
  });
  // Trang mở ở hai tab: nhận thay đổi từ tab kia để không ghi đè lên nhau.
  addEventListener('storage', (e) => {
    if (e.key !== STORE && e.key !== null) return;
    state = L.loadState(readStore(STORE), preset).state;
    quiet();
    clearRoundUi();
    if (!ui.spinning) render();
  });
  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { fx.drawSky($('#sky'), skyTheme); drawWheels(); }, 120);
  });

  setInterval(() => {
    const think = ui.thinkEnd && $('#think');
    if (think && think.textContent !== thinkText()) {
      think.textContent = thinkText();
      if (ui.thinkEnd <= Date.now() && !ui.thinkRang) { ui.thinkRang = true; audio.cue('go'); }
    }
    if (state.round.timer.status !== 'running') { ui.lastLeft = null; return; }
    // lastLeft rỗng nghĩa là trang vừa tải lại: không kêu cho mốc đã qua.
    const left = L.timerLeft(state, Date.now()), before = ui.lastLeft;
    ui.lastLeft = left;
    if (L.tickTimer(state, Date.now())) {
      save();
      if (before > 0) { audio.stop(); audio.cue('timeup'); }
      if (ui.view === 'show' && state.step === 4) render();
      return;
    }
    paintTimer();
    if (before > 10000 && left <= 10000) audio.cue('hurry'); // nhấn đúng một lần
  }, 100);

  route();
  if (!ui.shown) render();
  // Tên trên vòng quay vẽ bằng canvas nên cần vẽ lại khi font đã tải xong.
  if (document.fonts) document.fonts.load('600 16px "Be Vietnam Pro"').then(drawWheels, () => {});
  if (loaded.damaged) toast('Dữ liệu đã lưu bị hỏng một phần nên phần đó được bỏ qua. Hãy kiểm tra lại mục Chuẩn bị.', true);
})();
