/* FinHome — printable one-page reports (generated in the browser, never sent anywhere)
   report.html#t=retention&d=…  → Retention Negotiation Kit
   report.html#t=readiness&d=…  → Homebuyer Readiness Report */
(function () {
  'use strict';
  const { $, baht, pct, esc, shortBank } = FH;
  const hash = FH.readHash();
  const type = hash.type === 'retention' || hash.type === 'readiness' ? hash.type : null;
  let state = null;

  const today = FH.thaiDate();
  const nameLine = () => { const n = $('#rpName').value.trim(); return n ? esc(n) : '<span class="rp-blank"></span>'; };
  const dl = rows => '<dl class="rp-dl">' + rows.filter(Boolean).map(([k, v, cls]) => `<dt>${k}</dt><dd${cls ? ` class="${cls}"` : ''}>${v}</dd>`).join('') + '</dl>';
  const checklist = items => '<ul class="rp-check">' + items.map(i => `<li>${esc(i)}</li>`).join('') + '</ul>';
  const footer = extra => `<footer class="rp-foot">จัดทำโดยผู้ใช้ด้วยเครื่องมือ FinHome เมื่อ ${today} · <b>ไม่ใช่เอกสารจากธนาคาร</b> · ตัวเลขเป็นการประมาณการจากข้อมูลที่ผู้ใช้กรอก ${extra} อัตราดอกเบี้ย ค่าธรรมเนียม วงเงิน และเงื่อนไขจริงขึ้นอยู่กับการพิจารณาของธนาคาร</footer>`;
  const head = title => `
    <div class="rp-head">
      <img src="assets/logo-wordmark.png" alt="FinHome." class="rp-logo">
      <div class="rp-head__meta">วันที่จัดทำ ${today}</div>
    </div>
    <h1 class="rp-title">${title}</h1>`;

  /* ================= Retention Negotiation Kit ================= */
  // Retention vs the one refinance offer the user picked on refinance.html (+ the MRR float as a reference when there is no top-up)
  function retention() {
    const s = state.s, offers = state.offers;
    const c = FH.calcConditions(s, offers), n = FH.negotiate(s, offers, c, s.pick);
    if (!n) {
      return `<div class="rp-empty"><h1 class="rp-title">ข้อมูลยังไม่ครบสำหรับสร้างเอกสาร</h1>
        <p>ใส่ดอกเบี้ยของ Retention และข้อเสนอ Refinance อย่างน้อย 1 แบบ</p>
        <div class="rp-empty__links"><a class="btn btn--primary" href="${esc(FH.toolUrl('refinance.html', FH.refiPayload(s, offers)))}">กลับไปแก้ไขข้อมูล</a></div></div>`;
    }
    const ret = n.ret, off = n.off, h = c.Y;
    const bank = esc(s.f.bank), bs = esc(shortBank(s.f.bank));
    const offWho = off.bank ? esc(off.bank) : esc(off.name), ns = off.bank ? esc(shortBank(off.bank)) : esc(off.name);
    const rateText = r => r.ret
      ? pct(r.r3) + ' เฉลี่ย 3 ปี' + (h === 6 ? ' · ปี 4–6 ' + pct(r.r46) : '')
      : (r.step ? r.years.map(y => pct(y)).join(' / ') + ' (ปี 1–3)' : pct(r.r3) + ' เฉลี่ย 3 ปี') + (h === 6 ? ' · ปี 4–6 ' + pct(r.r46) : '');
    const showMrr = !c.top && c.mrr > 0;
    const mrrSim = showMrr ? FH.sim(c.bal, c.pay, () => c.mrr, c.H) : null;
    const cols = [
      showMrr ? { k: 'mrr', head: `ลอยตัว MRR<small>${bs}</small>`, rate: pct(c.mrr), interest: mrrSim.interest, cost: 0, refund: 0, total: mrrSim.interest, end: mrrSim.bal } : null,
      { k: 'ret', head: `Retention<small>${bs}</small>`, rate: rateText(ret), interest: ret.interest, cost: ret.feesPaid + ret.mrta + ret.annual, refund: ret.refund, total: ret.total, end: ret.endBal },
      { k: 'off', head: `${esc(off.name)}<small>${ns}</small>`, rate: rateText(off), interest: off.interest, cost: off.feesPaid + off.mrta + off.annual, refund: off.refund, total: off.total, end: off.endBal }
    ].filter(Boolean);
    const bestK = cols.reduce((a, x) => x.total < a.total ? x : a).k;
    const cls = k => k === bestK ? ' class="is-best"' : '';
    const row = (label, fn) => `<tr><th scope="row">${label}</th>${cols.map(x => `<td${cls(x.k)}>${fn(x)}</td>`).join('')}</tr>`;
    const anyRefund = cols.some(x => x.refund);
    const tg = FH.targetText(n), be = FH.breakEvenText(n);
    const retAfterText = s.retAfterMode === 'float' ? 'ลอยตัว ' + pct(c.after) : ret.retSame ? 'ขอ Retention ซ้ำ (อัตราเดิม)' : 'ขอ Retention ซ้ำ ' + pct(ret.r46);
    const retCosts = ret.feesPaid + ret.mrta;
    const points = [
      `ปัจจุบันผ่อนกับ${bank} ยอดหนี้คงเหลือ ${baht(c.bal)} ค่างวด ${baht(c.pay)}/เดือน หากไม่ปรับอัตรา ดอกเบี้ยลอยตัวอยู่ที่ ${pct(c.mrr)}`,
      n.refiWins
        ? `ได้รับข้อเสนอ Refinance จาก${offWho} อัตรา ${rateText(off)} ซึ่งหลังหักค่าใช้จ่ายการย้าย ${baht(n.costs)} แล้ว ยังถูกกว่าข้อเสนอ Retention (${rateText(ret)}) อยู่ ${baht(n.diff)} ใน ${h} ปี`
        : `เปรียบเทียบข้อเสนอ Refinance จาก${offWho} (${rateText(off)}) แล้ว ข้อเสนอ Retention (${rateText(ret)}) คุ้มกว่าการย้าย ${baht(-n.diff)} ใน ${h} ปี จึงประสงค์ใช้บริการกับธนาคารต่อ`,
      n.target === null
        ? `ขอให้พิจารณาลดอัตราหลังหมดโปรโมชัน (${pct(n.retAfter)}) ควบคู่กับอัตรา 3 ปีแรก เพื่อให้ใกล้เคียงข้อเสนอจากธนาคารใหม่`
        : ret.r3 <= n.target
          ? `ขอยืนยันอัตรา Retention เฉลี่ย 3 ปี <b>${pct(ret.r3)}</b> ตามที่เสนอ (หรือต่ำกว่า) เพื่อใช้บริการกับธนาคารต่อ`
          : `ขอให้พิจารณาอัตรา Retention เฉลี่ย 3 ปี <b>ไม่เกิน ${pct(n.target)}</b> เพื่อใช้บริการกับธนาคารต่อ`,
      'ขอทราบค่าธรรมเนียมการขอ Retention (ถ้ามี) ตารางอัตราดอกเบี้ยรายปีหลังหมดโปร และระยะเวลาผูกพันของอัตราใหม่'
    ];
    // hidden costs 1–6 in the fixed order shown on the page, then the old-loan penalty and other adjustments
    const NUM = { mortgage: 1, appraisal: 2, mrta: 3, fire: 4, stamp: 5, other: 6 };
    const byK = Object.fromEntries(off.fees.map(x => [x.k, x]));
    const feeRow = k => {
      const x = byK[k];
      if (k === 'mrta' && !x) return [NUM.mrta + '. ค่าเบี้ยประกัน MRTA', 'ไม่ทำ'];
      const label = NUM[k] + '. ' + esc(x.label) + (k === 'mrta' && off.fin ? ' (รวมในยอดกู้)' : '');
      return [label, x.waived ? '<span class="pos">ฟรี</span> (' + baht(x.value) + ')' : baht(x.value)];
    };
    const costRows = Object.keys(NUM).map(feeRow)
      .concat(byK.penalty ? [[esc(byK.penalty.label), baht(byK.penalty.value)]] : [])
      .concat(off.annual ? [['ค่าเงื่อนไขรายปี × ' + h + ' ปี', baht(off.annual)]] : [])
      .concat(off.refundOld ? [['เงินคืน MRTA เดิม', '−' + baht(off.refundOld)]] : [])
      .concat(retCosts ? [['หัก ค่าใช้จ่ายของ Retention (กู้เพิ่ม)', '−' + baht(retCosts)]] : [])
      .concat([['รวมค่าใช้จ่ายการย้าย', baht(n.costs), 'strong'], ['จุดคุ้มทุนเทียบ Retention', esc(be.title), 'strong']]);
    return `
      ${head('ข้อมูลประกอบการขอปรับลดอัตราดอกเบี้ยสินเชื่อบ้าน')}
      <div class="rp-sub"><span>ถึง: <b>${bank}</b></span><span>ผู้กู้: ${nameLine()}</span></div>

      <div class="rp-grid">
        <section class="rp-box">
          <h2>สินเชื่อปัจจุบัน</h2>
          ${dl([
            ['ยอดหนี้คงเหลือ', baht(c.bal)],
            ['ค่างวดต่อเดือน', baht(c.pay)],
            ['สัญญาคงเหลือ', esc(FH.num(s.f.remain)) + ' ปี'],
            ['อัตราลอยตัว (MRR) หากไม่ปรับ', pct(c.mrr)],
            ['อัตรา Retention ที่ได้รับเสนอ', pct(ret.r3) + ' เฉลี่ย 3 ปี'],
            ['ปีที่ 4–6', retAfterText],
            c.top ? ['ขอกู้เพิ่ม', baht(c.top)] : null
          ])}
        </section>
        <section class="rp-target">
          <div class="rp-target__label">อัตราดอกเบี้ยเป้าหมาย<br>(Target Retention Rate)</div>
          <div class="rp-target__val">${esc(tg.value)}</div>
          <div class="rp-target__note">${n.target === null ? esc(tg.note) : `${ret.retSame && h > 3 ? 'อัตราตลอด ' + h + ' ปี' : 'เฉลี่ย 3 ปีแรก'} · มุมมอง ${h} ปี · ที่อัตรานี้ การอยู่กับ ${bs} ต่อ คุ้มเท่ากับการย้ายไป ${ns} หลังหักค่าใช้จ่ายการย้าย ${baht(n.costs)}`}</div>
        </section>
      </div>

      <section class="rp-section">
        <h2>เปรียบเทียบในระยะ ${h} ปี <small>(ค่างวดเท่าเดิม ${baht(c.pay)}/เดือน${c.top ? ' · รวมกู้เพิ่ม ' + baht(c.top) : ''})</small></h2>
        <table class="rp-table">
          <thead><tr><th scope="col">รายการ</th>${cols.map(x => `<th scope="col"${cls(x.k)}>${x.head}${x.k === bestK ? '<span class="rp-best">คุ้มที่สุด</span>' : ''}</th>`).join('')}</tr></thead>
          <tbody>
            ${row('อัตราดอกเบี้ย', x => x.rate)}
            ${row('ดอกเบี้ยรวม', x => baht(x.interest))}
            ${row('ค่าใช้จ่าย (ค่าธรรมเนียม MRTA ฯลฯ)', x => x.cost ? baht(x.cost) : '฿0')}
            ${anyRefund ? row('เงินคืน MRTA', x => x.refund ? '−' + baht(x.refund) : '—') : ''}
            ${row('ต้นทุนรวม', x => `<b>${baht(x.total)}</b>`)}
            ${row('เงินต้นคงเหลือ สิ้นปีที่ ' + h, x => baht(x.end))}
          </tbody>
        </table>
      </section>

      <div class="rp-grid">
        <section class="rp-box">
          <h2>ค่าใช้จ่ายหากย้ายไป ${ns}</h2>
          ${costRows.length > 9 ? dl(costRows).replace('class="rp-dl"', 'class="rp-dl rp-dl--tight"') : dl(costRows)}
          <div class="rp-note">${esc(be.note)}</div>
          <div class="rp-note rp-note--warn">🔒 ${esc(FH.lockText(n))}</div>
        </section>
        <section class="rp-box">
          <h2>ประเด็นที่ใช้เจรจา</h2>
          <ol class="rp-points">${points.map(p => `<li>${p}</li>`).join('')}</ol>
        </section>
      </div>

      <section class="rp-box">
        <h2>สิ่งที่ควรเตรียมไปธนาคาร</h2>
        ${checklist(['สำเนาบัตรประชาชน', 'สัญญาเงินกู้และสัญญาจำนองเดิม', 'ใบแจ้งยอดหนี้หรือตารางผ่อนชำระล่าสุด', 'ใบข้อเสนอ / Pre-approve จากธนาคารใหม่ (ถ้ามี)', 'เอกสารฉบับนี้'])}
      </section>
      ${footer('คำนวณจากค่างวดคงที่ และดอกเบี้ยตามที่ระบุ')}`;
  }

  /* ================= Homebuyer Readiness Report ================= */
  const DOCS = {
    common: ['สำเนาบัตรประชาชน และทะเบียนบ้าน', 'ทะเบียนสมรส / หย่า / ใบเปลี่ยนชื่อ (ถ้ามี)', 'ใบจอง หรือสัญญาจะซื้อจะขาย', 'สำเนาโฉนดที่ดิน (กรณีบ้านมือสอง)'],
    salaried: ['สลิปเงินเดือนย้อนหลัง 3–6 เดือน', 'หนังสือรับรองเงินเดือน (ไม่เกิน 1–3 เดือน)', 'Statement บัญชีเงินเดือนย้อนหลัง 6 เดือน', 'หนังสือรับรองการหักภาษี (50 ทวิ) / ภ.ง.ด.91'],
    freelance: ['Statement บัญชีที่รับรายได้ย้อนหลัง 6–12 เดือน', 'สัญญาจ้าง ใบแจ้งหนี้ หรือหลักฐานการรับเงิน', 'หนังสือรับรองการหักภาษี (50 ทวิ) จากผู้ว่าจ้าง', 'ภ.ง.ด.90 ย้อนหลัง 1–2 ปี'],
    business: ['หนังสือรับรองบริษัท / ทะเบียนพาณิชย์', 'Statement บัญชีธุรกิจย้อนหลัง 6–12 เดือน', 'งบการเงิน หรือ ภ.พ.30 ย้อนหลัง', 'ภ.ง.ด.ย้อนหลัง 1–2 ปี และรูปถ่ายกิจการ']
  };
  const NEXT = {
    ready: ['ขอ Pre-approve จากธนาคาร 2–3 แห่ง เพื่อเทียบข้อเสนอ', 'เทียบดอกเบี้ยเฉลี่ย 3 ปีและค่าธรรมเนียม ไม่ใช่แค่ดอกเบี้ยปีแรก', 'ไม่ก่อหนี้ใหม่ และชำระหนี้ตรงเวลาจนกว่าจะโอนบ้าน'],
    prepare: ['เพิ่มเงินดาวน์ หรือเลือกบ้านราคาต่ำลง เพื่อลดยอดกู้', 'ปิดหรือลดหนี้บัตรเครดิต/สินเชื่ออื่น เพื่อลด DSR', 'พิจารณากู้ร่วมกับผู้มีรายได้ที่มีหลักฐาน'],
    risk: ['ลดภาระหนี้เดิมก่อนยื่นกู้ ให้ DSR หลังกู้ไม่เกิน 40%', 'เพิ่มเงินดาวน์ หรือเลือกบ้านราคาต่ำลง', 'พิจารณากู้ร่วม หรือเพิ่มรายได้ที่มีหลักฐานยืนยัน']
  };

  function readiness() {
    const b = FH.calcBuy(state), lv = FH.BUY_LEVEL[b.level];
    const occ = DOCS[state.occupation] ? state.occupation : 'salaried';
    const scale = 70; // DSR gauge 0–70%
    const pos = v => Math.min(100, Math.max(0, v / scale * 100)).toFixed(1) + '%';
    const tone = d => d <= FH.DSR_GOOD ? 'good' : d <= FH.DSR_DANGER ? 'warn' : 'bad';
    return `
      ${head('รายงานความพร้อมก่อนกู้ซื้อบ้าน <small>Homebuyer Readiness Report</small>')}
      <div class="rp-sub"><span>จัดทำสำหรับ: ${nameLine()}</span><span>อาชีพ: ${esc($('#rpOcc').selectedOptions[0].textContent)}</span></div>

      <div class="rp-status rp-status--${b.level}">
        <span class="rp-status__dot"></span>
        <div><b>${lv.label}</b><span>${b.pass ? lv.note : 'ยอดกู้เกินวงเงินที่ประเมินได้ ' + baht(b.shortfall) + ' — ' + lv.note}</span></div>
      </div>

      <div class="rp-grid">
        <section class="rp-box">
          <h2>ตัวเลขสำคัญ</h2>
          ${dl([
            ['ราคาบ้าน', baht(b.price)],
            ['เงินดาวน์', baht(b.down) + ` (${b.downPct.toFixed(0)}%)`],
            ['ยอดที่ต้องกู้', baht(b.loan), 'strong'],
            ['วงเงินกู้ที่ประเมินได้ (DSR 40%)', baht(b.maxLoan)],
            b.shortfall > 0 ? ['ส่วนที่ยังขาด', baht(b.shortfall), 'neg'] : null,
            ['ระยะเวลากู้ / ดอกเบี้ยเฉลี่ย', b.yrs + ' ปี / ' + pct(b.rate)],
            ['ค่างวดต่อเดือน', baht(b.pay), 'strong']
          ])}
        </section>
        <section class="rp-box">
          <h2>สัดส่วนหนี้ต่อรายได้ (DSR)</h2>
          ${dl([['รายได้ต่อเดือน', baht(b.inc)], ['ภาระหนี้เดิมต่อเดือน', baht(b.debt)], ['DSR ก่อนกู้', pct(b.dsrBefore, 1)]])}
          <div class="rp-dsr">
            <div class="rp-dsr__head"><span>DSR หลังกู้</span><b class="tone-${tone(b.dsrAfter)}">${b.inc ? pct(b.dsrAfter, 1) : '-'}</b></div>
            <div class="rp-gauge"><span class="rp-gauge__fill tone-bg-${tone(b.dsrAfter)}" style="width:${pos(b.dsrAfter)}"></span><i style="left:${pos(40)}"></i><i style="left:${pos(50)}"></i></div>
            <div class="rp-gauge__labels"><span style="left:${pos(40)}">40% ดี</span><span style="left:${pos(50)}">50% อันตราย</span></div>
          </div>
        </section>
      </div>

      <section class="rp-section">
        <h2>ถ้าดอกเบี้ยขึ้น ค่างวดจะเป็นเท่าไหร่</h2>
        <table class="rp-table rp-table--compact">
          <thead><tr><th scope="col">ดอกเบี้ย</th><th scope="col">ค่างวด/เดือน</th><th scope="col">เพิ่มขึ้น</th><th scope="col">DSR หลังกู้</th></tr></thead>
          <tbody>${b.stress.map(r => `<tr><th scope="row">${pct(r.rate)} ${r.delta ? '(+' + r.delta + '%)' : '(ปัจจุบัน)'}</th><td>${baht(r.pay)}</td><td>${r.delta ? '+' + baht(r.diff) : '—'}</td><td><b class="tone-${tone(r.dsr)}">${b.inc ? pct(r.dsr, 1) : '-'}</b></td></tr>`).join('')}</tbody>
        </table>
      </section>

      <div class="rp-grid">
        <section class="rp-box">
          <h2>เงินที่ต้องเตรียมในวันโอน</h2>
          ${dl(b.costs.map(c => [esc(c.label), baht(c.value)]).concat([
            ['เงินดาวน์', baht(b.down)],
            ['รวมเงินสดที่ต้องเตรียม', baht(b.cashNeed), 'strong']
          ]))}
          ${state.measure ? '<div class="rp-note">คำนวณตามมาตรการลดค่าโอน-จดจำนอง 0.01% ตรวจสอบเงื่อนไขมาตรการก่อนใช้</div>' : ''}
        </section>
        <section class="rp-box">
          <h2>เงินสำรองและขั้นตอนถัดไป</h2>
          ${dl([['เงินสำรองหลังโอนที่แนะนำ', baht(b.reserve[0]) + ' – ' + baht(b.reserve[1])]])}
          <div class="rp-note">หลักทั่วไป: เผื่อค่างวด 3–6 เดือน สำหรับเหตุฉุกเฉิน</div>
          <ol class="rp-points">${NEXT[b.level].map(t => `<li>${esc(t)}</li>`).join('')}</ol>
        </section>
      </div>

      <section class="rp-box">
        <h2>เช็กลิสต์เอกสารยื่นกู้</h2>
        ${checklist(DOCS.common.concat(DOCS[occ]))}
        <div class="rp-note">เอกสารจริงอาจแตกต่างตามธนาคาร สอบถามธนาคารก่อนยื่น</div>
      </section>
      ${footer('ประเมินวงเงินด้วยเกณฑ์ DSR 40% ค่าใช้จ่ายวันโอนเป็นการประมาณการ')}`;
  }

  function render() {
    const paper = $('#paper');
    if (!type || !state) {
      paper.innerHTML = `<div class="rp-empty"><h1 class="rp-title">ยังไม่มีข้อมูลสำหรับสร้างเอกสาร</h1>
        <p>เริ่มจากเครื่องคำนวณ แล้วกดปุ่ม "สร้างเอกสาร PDF"</p>
        <div class="rp-empty__links"><a class="btn btn--primary" href="buy.html">คำนวณกู้บ้านใหม่</a><a class="btn btn--secondary" href="refinance.html">Refinance vs Retention</a></div></div>`;
      return;
    }
    paper.innerHTML = type === 'retention' ? retention() : readiness();
  }

  FH.ready(() => {
    FH.layout('');
    if (type === 'retention') state = FH.readRefiState(hash.data);
    if (type === 'readiness') state = FH.mergeState(FH.BUY_DEFAULTS, hash.data);
    const page = type === 'retention' ? 'refinance.html' : 'buy.html';
    if (state && hash.data) $('#editLink').href = type === 'retention' ? FH.toolUrl(page, FH.refiPayload(state.s, state.offers)) : FH.toolUrl(page, state);
    if (!state) $('#printBtn').disabled = true;
    $('#occField').hidden = type !== 'readiness';
    if (state && state.occupation) $('#rpOcc').value = state.occupation;
    document.title = type === 'retention' ? 'FinHome-Retention-Negotiation-Kit' : type === 'readiness' ? 'FinHome-Homebuyer-Readiness-Report' : document.title;

    $('#rpName').addEventListener('input', render);
    $('#rpOcc').addEventListener('change', e => { if (state) { state.occupation = e.target.value; $('#editLink').href = FH.toolUrl(page, state); } render(); });
    $('#printBtn').addEventListener('click', () => window.print());
    render();
    FH.icons();
  });
})();
