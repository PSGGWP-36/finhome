/* FinHome — Refinance vs Retention (refinance.html).
   Retention + up to 3 refinance offers with their conditions (MRTA, free fees, top-up), ranked by total cost over 3 or 6 years.
   One offer is picked for negotiation: break-even, Target Retention Rate and the PDF kit use it.
   Multi-bank yearly-rate comparison lives on refinance-6y.html. */
(function () {
  'use strict';
  const { $, $$, baht, pct, esc, setText } = FH;
  const init = FH.readRefiState(FH.readHash().data);
  const s = init.s, offers = init.offers;
  let topPick = null;
  const chevron = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';

  /** One labelled input bound to offers[i][k]; kind = money (฿ prefix) or rate (% suffix). `label` is trusted markup. */
  const field = (i, k, label, kind, opt = {}) =>
    `<label class="field"${opt.show ? ` data-show="${opt.show}"` : ''}><span class="field__label">${label}</span><span class="field__box">` +
    (kind === 'money' ? '<span class="field__affix">฿</span>' : '') +
    `<input inputmode="${kind === 'rate' ? 'decimal' : 'numeric'}" data-o="${i}" data-ok="${k}" data-kind="${kind}" value="${esc(offers[i][k])}"${opt.ph ? ` placeholder="${esc(opt.ph)}"` : ''}>` +
    (kind === 'rate' ? '<span class="field__suffix">%</span>' : '') + '</span>' +
    (opt.hint ? `<span class="field__hint">${opt.hint}</span>` : '') + '</label>';
  const check = (i, k, label) => `<label class="paidby"><input type="checkbox" data-o="${i}" data-ok="${k}"${offers[i][k] ? ' checked' : ''}><span>${label}</span></label>`;
  const bankSelect = i => `<label class="field"><span class="field__label">ธนาคาร</span><span class="select"><select data-o="${i}" data-ok="bank" aria-label="ธนาคารของ${esc(FH.offerName(i))}">` +
    `<option value="">ไม่ระบุ</option>${FH.BANKS.map(b => `<option value="${esc(b)}"${offers[i].bank === b ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>${chevron}</span></label>`;
  const isDefaultName = n => /^ข้อเสนอที่ \d+$/.test(n || '');

  /* ---------- hidden costs 1–6: each with a ฟรี / ไม่ฟรี toggle ---------- */
  const freeToggle = (i, k, label) => `<div class="free-tg" role="group" aria-label="${esc(label)}: ฟรีหรือไม่ฟรี" data-free-tg="${i}:${k}">` +
    `<button type="button" data-o="${i}" data-free-k="${k}Bank" data-free="1">ฟรี</button><button type="button" data-o="${i}" data-free-k="${k}Bank" data-free="0">ไม่ฟรี</button></div>`;
  /** Unlabelled amount input (the item title is the label). */
  const money = (i, k, label, ph) => `<label class="field"><span class="sr-only">${esc(label)} (บาท)</span><span class="field__box"><span class="field__affix">฿</span>` +
    `<input inputmode="numeric" data-o="${i}" data-ok="${k}" data-kind="money" value="${esc(offers[i][k])}"${ph ? ` placeholder="${ph}"` : ''}></span></label>`;
  /** % of the loan + amount; typing one clears the other. */
  const pctPair = (i, k, label) => `<div class="fee-pair">
      <label class="field"><span class="sr-only">${esc(label)} (% ของยอดกู้)</span><span class="field__box"><input inputmode="decimal" data-o="${i}" data-ok="${k}Pct" data-kind="rate" value="${esc(offers[i][k + 'Pct'])}"><span class="field__suffix">%</span></span></label>
      ${money(i, k, label)}</div>`;
  const feeItem = (i, k, n, label, body) => `
      <div class="fee-item" data-fee-item="${i}:${k}">
        <div class="fee-item__head"><span class="fee-item__label"><b>${n}.</b> ${label}</span>${freeToggle(i, k, label.replace(/<[^>]*>/g, ''))}<span class="fee-item__none" data-fee-none>ไม่ทำ</span></div>
        <div class="fee-item__body">${body}</div>
      </div>`;
  const PCT_FEES = ['mortgage', 'fire', 'stamp'];
  const fmtPct = v => (Math.round(v * 1000) / 1000).toString();


  function card(o, i) {
    const rates = o.ret
      ? `${field(i, 'r3', 'Retention เฉลี่ยปีที่ 1–3', 'rate')}
         <div data-show="y6" class="cmp-card__sub">
           <div class="field"><span class="field__label">ปีที่ 4–6</span><div class="seg seg--full" role="tablist" id="retAfterTabs" aria-label="ปีที่ 4–6 ของ Retention"></div></div>
           <div id="retRenewField">${field(i, 'r46', 'อัตราที่ขอซ้ำ ปีที่ 4–6', 'rate')}</div>
         </div>`
      : `${bankSelect(i)}
         <div class="seg seg--full seg--sm" role="tablist" data-mode-tabs="${i}" aria-label="รูปแบบดอกเบี้ย"></div>
         <div data-mode-avg="${i}">${field(i, 'r3', 'เฉลี่ยปีที่ 1–3', 'rate')}</div>
         <div class="grid-3" data-mode-step="${i}">${field(i, 'y1', 'ปีที่ 1', 'rate')}${field(i, 'y2', 'ปีที่ 2', 'rate')}${field(i, 'y3', 'ปีที่ 3', 'rate')}</div>
         ${field(i, 'r46', 'เฉลี่ยปีที่ 4–6', 'rate', { show: 'y6' })}`;
    return `
      <div class="cmp-card" data-card="${i}">
        <div class="cmp-card__head">
          <span class="cmp-card__rank" data-rank="${i}"></span>
          <input class="cmp-card__name" data-o="${i}" data-ok="name" data-kind="text" value="${esc(o.name)}" placeholder="${esc(FH.offerName(i))}" aria-label="ชื่อ${esc(FH.offerName(i))}" maxlength="40">
          ${o.ret ? '<span class="chip">ธนาคารเดิม</span>' : offers.length > 2 ? `<button type="button" class="cmp-card__del" data-del="${i}" aria-label="ลบ${esc(FH.offerName(i))}" title="ลบข้อเสนอนี้">×</button>` : ''}
        </div>
        ${rates}
        ${field(i, 'topRate', 'ดอกเบี้ยส่วนกู้เพิ่ม', 'rate', { show: 'top', ph: 'เท่าดอกเบี้ยหลัก' })}
        <details class="cmp-card__fees">
          <summary><span>ค่าธรรมเนียมอื่นๆ (ต้นทุนแฝง)</span><small data-fees="${i}">—</small></summary>
          <div class="fee-list">
            ${feeItem(i, 'mortgage', 1, 'ค่าจดจำนอง', pctPair(i, 'mortgage', 'ค่าจดจำนอง'))}
            ${feeItem(i, 'appraisal', 2, 'ค่าประเมินราคาหลักทรัพย์', money(i, 'appraisal', 'ค่าประเมินราคาหลักทรัพย์'))}
            ${feeItem(i, 'mrta', 3, 'ค่าเบี้ยประกัน MRTA' + FH.infoButton('mrta', 'ประกัน MRTA คืออะไร?'), `
              ${check(i, 'mrta', 'ทำประกัน MRTA')}
              <div data-mrta="${i}" class="cmp-card__sub">
                <div data-dim>${money(i, 'mrtaAmt', 'ค่าเบี้ยประกัน MRTA')}<span class="field__hint" data-mrta-est="${i}"></span></div>
                <div data-dim>${check(i, 'mrtaFin', 'รวมเบี้ยในยอดกู้ (เสียดอกเบี้ยของเบี้ยด้วย)')}</div>
                <div data-dim class="yn-row"><span class="field__label" data-yl>เงินคืนเมื่อยกเลิก ตอนครบ 3 ปี</span>
                  <div class="yn-tg" role="group" aria-label="เงินคืนเมื่อยกเลิก MRTA: มีหรือไม่มี"><button type="button" data-o="${i}" data-refund-on="1">มี</button><button type="button" data-o="${i}" data-refund-on="0">ไม่มี</button></div></div>
                <div data-dim data-refund-amt="${i}">${money(i, 'mrtaRefund', 'เงินเบี้ยที่ได้คืน', 'ใส่เงินเบี้ยที่ได้คืน')}<span class="field__hint">หักออกจากต้นทุนรวมของข้อเสนอนี้</span></div>
              </div>`)}
            ${feeItem(i, 'fire', 4, 'ค่าประกันอัคคีภัย', pctPair(i, 'fire', 'ค่าประกันอัคคีภัย'))}
            ${feeItem(i, 'stamp', 5, 'ค่าอากรแสตมป์', pctPair(i, 'stamp', 'ค่าอากรแสตมป์'))}
            ${feeItem(i, 'other', 6, 'ค่าใช้จ่ายอื่นๆ', money(i, 'other', 'ค่าใช้จ่ายอื่นๆ', '0'))}
            ${field(i, 'annual', 'ค่าเงื่อนไขอื่นต่อปี', 'money', { ph: '0', hint: 'เช่น ค่าธรรมเนียมบัตรเครดิต หรือประกันอื่นที่ต้องทำ · คิดทุกปีในมุมมอง' })}
          </div>
        </details>
        <div class="cmp-card__sum" data-sum="${i}"></div>
      </div>`;
  }

  function buildCards() {
    $('#offerCards').innerHTML = offers.map(card).join('') +
      (offers.length < FH.MAX_OFFERS ? `<button type="button" class="cmp-add" id="addOffer"><span aria-hidden="true">+</span>เพิ่มข้อเสนอ<small>เทียบได้สูงสุด ${FH.MAX_OFFERS - 1} ข้อเสนอ</small></button>` : '');
    FH.icons();
  }

  const yrs = m => m == null ? 'เกิน 60 ปี' : FH.months(m);
  const rateLabel = r => r.step ? r.years.map(y => pct(y)).join(' / ') : pct(r.r3);

  function render() {
    const c = FH.calcConditions(s, offers), Y = c.Y;

    // shared form
    $('#topupToggle').checked = !!s.topup;
    $('#topupFields').hidden = !s.topup;
    $('#penSwitch').setAttribute('aria-checked', String(!!s.penaltyOn));
    $('#penaltyField').hidden = !s.penaltyOn;
    const pin = $('#penaltyInput');
    if (pin) pin.placeholder = Math.round(c.bal * 0.03).toLocaleString('en-US');
    const maxRate = Math.max(0, ...offers.map(o => { const p = FH.offerPromo(o); return p ? Math.max(...p.years) : 0; }));
    $('#payHint').hidden = !(c.bal && c.pay && c.pay <= c.L * maxRate / 1200);
    $('#payHint').textContent = 'ค่างวดต่ำกว่าดอกเบี้ยต่อเดือน หนี้จะไม่ลดลง ตรวจสอบยอดหนี้และค่างวดอีกครั้ง';

    // cards
    $$('[data-show="y6"]').forEach(el => { el.hidden = Y !== 6; });
    $$('[data-show="top"]').forEach(el => { el.hidden = !c.top; });
    $$('[data-yl]').forEach(el => { el.textContent = 'เงินคืนเมื่อยกเลิก ตอนครบ ' + Y + ' ปี'; });
    FH.renderTabs($('#retAfterTabs'), [{ value: 'renew', label: 'ขอ Retention ซ้ำ' }, { value: 'float', label: 'ปล่อยลอยตัว' }], s.retAfterMode, v => { s.retAfterMode = v; render(); });
    $('#retRenewField').hidden = s.retAfterMode === 'float';
    offers.forEach((o, i) => {
      const r = c.rows[i], cardEl = $(`[data-card="${i}"]`);
      if (!o.ret) {
        FH.renderTabs($(`[data-mode-tabs="${i}"]`), [{ value: 'avg', label: 'เฉลี่ย 3 ปี' }, { value: 'step', label: 'รายปี (ปี 1–3)' }], o.mode, v => { o.mode = v; render(); });
        $(`[data-mode-avg="${i}"]`).hidden = o.mode === 'step';
        $(`[data-mode-step="${i}"]`).hidden = o.mode !== 'step';
      }
      $(`[data-mrta="${i}"]`).hidden = !o.mrta;
      // MRTA refund: มี / ไม่มี; the amount box appears only for มี (not shown when the bank pays the premium)
      const refundBox = $(`[data-refund-amt="${i}"]`), ynRow = refundBox.previousElementSibling;
      ynRow.hidden = !!o.mrtaBank;
      refundBox.hidden = !!o.mrtaBank || !o.mrtaRefundOn;
      $$(`[data-o="${i}"][data-refund-on]`).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.refundOn === '1') === !!o.mrtaRefundOn)));
      const ph = (k, v) => { const el = $(`[data-o="${i}"][data-ok="${k}"]`); if (el) el.placeholder = v; };
      ph('mrtaAmt', Math.round(c.mrtaEst).toLocaleString('en-US'));
      $(`[data-mrta-est="${i}"]`).textContent = 'เว้นว่าง = ประมาณจากเพศ' + s.f.gender + ' อายุ ' + (s.f.age || '—') + ' ปี (แก้ได้ที่ "รายละเอียดเพิ่มเติม" ด้านซ้าย) หรือกรอกเบี้ยจริง';
      ph('r46', o.ret ? 'เท่าเดิม ' + (o.r3 || '') : 'ลอยตัว ' + (s.f.after || ''));
      // hidden costs 1–6: amounts and % as placeholders, ฟรี / ไม่ฟรี state
      const feeRow = r || (c.bal && c.pay ? c.calcRow(Object.assign({}, o, { mode: 'avg', r3: '1' }), i) : null);
      const base = o.ret ? c.top : c.L;
      if (feeRow) feeRow.fees.forEach(x => {
        if (x.k === 'penalty' || x.k === 'mrta') return;
        ph(x.k, Math.round(x.value).toLocaleString('en-US'));
        if (PCT_FEES.includes(x.k)) ph(x.k + 'Pct', o[x.k] !== '' ? (base ? fmtPct(x.value / base * 100) : '—') : fmtPct(x.pct));
      });
      ['mortgage', 'appraisal', 'mrta', 'fire', 'stamp', 'other'].forEach(k => {
        const item = $(`[data-fee-item="${i}:${k}"]`), free = !!o[k + 'Bank'], none = k === 'mrta' && !o.mrta;
        item.classList.toggle('is-free', free && !none);
        $$('[data-free]', item).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.free === '1') === free)));
        $('.free-tg', item).hidden = none;
        $('[data-fee-none]', item).hidden = !none;
        $$('input', item).forEach(el => {
          if (el.dataset.ok === 'mrta') return; // the "ทำประกัน MRTA" box stays usable
          el.disabled = free && !none && (k !== 'mrta' || !!el.closest('[data-dim]'));
        });
      });
      $(`[data-fees="${i}"]`).textContent = r ? 'จ่ายเอง ' + baht(r.feesPaid + r.mrta) + (r.waived ? ' · ฟรี ' + baht(r.waived) : '') : '—';
      $(`[data-rank="${i}"]`).textContent = r ? 'อันดับ ' + r.rank : '';
      cardEl.classList.toggle('is-best', !!r && r.rank === 1 && c.ranked.length > 1);
      cardEl.classList.toggle('is-off', !r);
      $(`[data-sum="${i}"]`).innerHTML = r ? `ต้นทุนรวม ${Y} ปี <b>${baht(r.total)}</b>` + (r.rank > 1 ? ` · แพงกว่าอันดับ 1 ${baht(r.vsBest)}` : '') : 'ยังไม่นำมาเทียบ — ใส่ดอกเบี้ยปีที่ 1–3';
    });

    // hero
    setText('heroEyebrow', 'ผลวิเคราะห์ FinHome · มุมมอง ' + Y + ' ปี' + (c.top ? ' · กู้เพิ่ม ' + baht(c.top) : ''));
    FH.renderTabs($('#horizonTabs'), [{ value: '3', label: '3 ปี' }, { value: '6', label: '6 ปี' }], Y === 6 ? '6' : '3', v => { s.horizon = v; render(); });
    const best = c.best, second = c.ranked[1];
    if (!best) {
      setText('winnerTitle', 'ใส่ข้อเสนออย่างน้อย 1 แบบ');
      setText('winnerLine', 'กรอกยอดหนี้ ค่างวด และดอกเบี้ยของข้อเสนอด้านล่าง');
    } else {
      setText('winnerTitle', best.name + ' ถูกที่สุด');
      setText('winnerLine', second ? 'ถูกกว่าอันดับ 2 (' + second.name + ') ' + baht(second.vsBest) + ' ใน ' + Y + ' ปี' : 'ต้นทุนรวม ' + baht(best.total) + ' ใน ' + Y + ' ปี');
    }

    renderNegotiation(c);

    // ranking table
    setText('rankNote', '(มุมมอง ' + Y + ' ปี)');
    const anyRefund = c.ranked.some(r => r.refund);
    $('#rankTable').innerHTML = '<thead><tr><th scope="col">ข้อเสนอ</th><th scope="col">ดอกเบี้ย' + (Y === 6 ? ' ปี 1–3 / 4–6' : '') + '</th><th scope="col">ดอกเบี้ยรวม</th><th scope="col" title="ค่าธรรมเนียมที่จ่ายเอง + เบี้ย MRTA + ค่าเงื่อนไขรายปี + ค่าปรับสัญญาเดิม">ค่าใช้จ่าย</th>' +
      (anyRefund ? '<th scope="col">เงินคืน</th>' : '') + '<th scope="col">ต้นทุนรวม</th><th scope="col">ส่วนต่าง</th></tr></thead><tbody>' +
      (c.ranked.length ? c.ranked.map(r => `<tr class="${r.rank === 1 && c.ranked.length > 1 ? 'is-best' : ''}${r.ret ? ' offers__ret' : ''}">
        <th scope="row"><span class="offers__rank cmp-rank__no">อันดับ ${r.rank}</span>${esc(r.name)}</th>
        <td>${rateLabel(r)}${Y === 6 ? ' / ' + pct(r.r46) : ''}</td><td>${baht(r.interest)}</td>
        <td>${baht(r.feesPaid + r.mrta + r.annual)}</td>${anyRefund ? `<td>${r.refund ? '−' + baht(r.refund) : '—'}</td>` : ''}
        <td><b>${baht(r.total)}</b></td><td class="${r.rank === 1 ? 'pos' : 'neg'}">${r.rank === 1 ? 'ถูกที่สุด' : '+' + baht(r.vsBest)}</td></tr>`).join('')
        : '<tr><td colspan="7" class="label-sm" style="text-align:left">ยังไม่มีข้อเสนอให้เทียบ</td></tr>') + '</tbody>';
    const mrrEl = $('#mrrLine');
    mrrEl.hidden = !(c.mrrInterest && c.mrr);
    if (!mrrEl.hidden) {
      mrrEl.innerHTML = `อ้างอิง: ถ้าไม่ทำอะไรเลย ปล่อยลอยตัว MRR ${pct(c.mrr)} ดอกเบี้ย ${Y} ปี <b>${baht(c.mrrInterest)}</b>` +
        (c.top ? ' (ไม่รวมยอดกู้เพิ่ม)' : best && c.mrrInterest > best.total ? ` · ${esc(best.name)} ประหยัดกว่า ${baht(c.mrrInterest - best.total)}` : '');
    }

    renderInsights(c);
    renderTopup(c);
    $$('[data-page-tab]').forEach(a => {
      a.href = FH.toolUrl(a.dataset.pageTab, {
        f: { bank: s.f.bank, bal: s.f.bal, pay: s.f.pay, remain: s.f.remain, mrr: s.f.mrr, gender: s.f.gender, age: s.f.age, ret: offers[0].r3, penalty: s.f.penalty },
        on: { penalty: !!s.penaltyOn }
      });
    });
  }

  function renderNegotiation(c) {
    const n = FH.negotiate(s, offers, c, s.pick);
    $('#negCard').hidden = !n;
    $('#negEmpty').hidden = !!n;
    if (!n) return;
    const movers = c.ranked.filter(r => !r.ret);
    $('#negPick').innerHTML = movers.map(r => `<option value="${r.i}"${r.i === n.off.i ? ' selected' : ''}>${esc(r.name)}${r === movers[0] ? ' (ถูกที่สุด)' : ''}</option>`).join('');
    const be = FH.breakEvenText(n), tg = FH.targetText(n);
    setText('breakEven', be.title);
    setText('breakEvenNote', be.note);
    setText('targetVal', tg.value);
    setText('targetNote', tg.note);
    setText('lockWarn', n.off.name + ': ' + FH.lockText(n));
    $('#reportLink').href = FH.reportUrl('retention', FH.refiPayload(s, offers, { pick: n.off.i }));
  }

  function renderInsights(c) {
    const Y = c.Y, out = [], best = c.best;
    if (best && c.ranked.length > 1) {
      const low = c.ranked.reduce((a, r) => r.interest < a.interest ? r : a);
      if (low !== best && !best.ret) {
        out.push(`<b>${esc(best.name)}</b> ดอกเบี้ยรวมไม่ต่ำที่สุด แต่ค่าใช้จ่ายน้อยกว่า ${esc(low.name)} จึงถูกกว่ารวม ${baht(low.total - best.total)}`);
      }
      const ret = c.ranked.find(r => r.ret);
      if (ret && ret === best) out.push(`<b>อยู่ธนาคารเดิม (Retention) ถูกที่สุด</b> ถูกกว่าข้อเสนอที่ดีที่สุดของการย้าย ${baht(c.ranked[1].vsBest)} — ไม่ต้องเสียค่าย้าย`);
      else if (ret) out.push(`ย้ายไป <b>${esc(best.name)}</b> ถูกกว่า Retention ${baht(ret.vsBest)} ใน ${Y} ปี`);
    }
    c.rows.forEach(r => {
      if (!r) return;
      const o = offers[r.i];
      if (!r.ret && o.bank && o.bank === s.f.bank) out.push(`<b>${esc(r.name)}:</b> เป็นธนาคารเดียวกับธนาคารปัจจุบัน — การขอลดดอกเบี้ยกับธนาคารเดิมคือ Retention ให้กรอกในการ์ด Retention`);
      if (r.refundNew) out.push(`<b>${esc(r.name)}:</b> หักเงินคืนเบี้ย MRTA ${baht(r.refundNew)} ออกจากต้นทุนรวมแล้ว`);
      if (r.waived) out.push(`<b>${esc(r.name)}:</b> ธนาคารออกให้ ${baht(r.waived)} — ถ้าไถ่ถอนหรือย้ายก่อนครบระยะห้ามไถ่ถอน (มัก 3 ปี) ต้องจ่ายคืน`);
    });
    if (c.penalty && c.ranked.some(r => !r.ret)) out.push('รวมค่าปรับสัญญาเดิม ' + baht(c.penalty) + ' ในต้นทุนของทุกข้อเสนอที่ย้ายธนาคารแล้ว');
    if (c.ranked.some(r => r.refundOld)) out.push('หักเงินคืนจาก MRTA เดิม ' + baht(FH.num(s.f.oldRefund)) + ' ออกจากต้นทุนของทุกข้อเสนอที่ย้ายธนาคารแล้ว');
    if (best && Y === 3) {
      const c6 = FH.calcConditions(Object.assign({}, s, { horizon: '6' }), offers);
      if (c6.best && c6.best.i !== best.i) out.push(`ถ้าดู 6 ปี <b>${esc(c6.best.name)}</b> จะถูกที่สุดแทน — เลือกมุมมอง "6 ปี" ด้านบนเพื่อดูรายละเอียด`);
    }
    $('#insightCard').hidden = !out.length;
    $('#insights').innerHTML = out.map(t => `<li>${t}</li>`).join('');
  }

  function renderTopup(c) {
    const cardEl = $('#topupCard');
    cardEl.hidden = !c.top || !c.ranked.length;
    if (cardEl.hidden) return;
    if (topPick == null || !c.rows[topPick]) topPick = c.best.i;
    $('#topupPick').innerHTML = c.ranked.map(r => `<option value="${r.i}"${r.i === topPick ? ' selected' : ''}>${esc(r.name)}</option>`).join('');
    const d = c.rows[topPick].topDetail, a = d.without, b = d.with, rem = c.remain;
    const diffM = a.payoff != null && b.payoff != null ? 'นานขึ้น ' + FH.months(b.payoff - a.payoff) : '—';
    const plus = (x, y) => (y - x >= 0 ? '+' : '−') + baht(Math.abs(y - x));
    const rows = [
      ['ถ้าจ่ายค่างวดเท่าเดิม ' + baht(c.pay) + ' ผ่อนหมดใน', yrs(a.payoff), yrs(b.payoff), diffM],
      rem ? ['ถ้าผ่อนให้หมดใน ' + FH.months(Math.round(rem * 12)) + ' เท่าเดิม ค่างวดต้องเป็น', baht(a.payForTerm), baht(b.payForTerm), plus(a.payForTerm, b.payForTerm) + '/เดือน'] : null,
      ['ปีแรก ตัดเงินต้น (ค่างวดเท่าเดิม)', baht(a.y1Prin), baht(b.y1Prin), plus(a.y1Prin, b.y1Prin)],
      ['ปีแรก ดอกเบี้ย', baht(a.y1Int), baht(b.y1Int), plus(a.y1Int, b.y1Int)],
      ['ดอกเบี้ยรวม ' + c.Y + ' ปี', baht(a.interestH), baht(b.interestH), plus(a.interestH, b.interestH)],
      ['ดอกเบี้ยรวมจนผ่อนหมด (ถ้าไม่รีไฟแนนซ์อีก)', a.lifeInterest == null ? '—' : baht(a.lifeInterest), b.lifeInterest == null ? '—' : baht(b.lifeInterest), a.lifeInterest == null || b.lifeInterest == null ? '—' : '<b>' + plus(a.lifeInterest, b.lifeInterest) + '</b>']
    ].filter(Boolean);
    $('#topupTable').innerHTML = `<thead><tr><th scope="col"></th><th scope="col">ไม่กู้เพิ่ม</th><th scope="col">กู้เพิ่ม ${baht(c.top)}</th><th scope="col">ต่างกัน</th></tr></thead><tbody>` +
      rows.map(([l, x, y, z]) => `<tr><th scope="row">${l}</th><td>${x}</td><td>${y}</td><td class="neg">${z}</td></tr>`).join('') + '</tbody>';
    setText('topupNote', 'คิดค่าผ่อนตามดอกเบี้ยของข้อเสนอนี้' + (c.Y === 6 ? ' ปีที่ 1–6' : ' ปีที่ 1–3') + ' แล้วต่อด้วยดอกเบี้ยหลังหมดโปร ' + pct(c.after) + ' (สมมติ) · ถ้ารีไฟแนนซ์ทุก 3 ปี ดอกเบี้ยรวมจริงจะต่ำกว่านี้');
  }

  function addOffer() {
    if (offers.length >= FH.MAX_OFFERS) return;
    offers.push(FH.condOffer({ name: FH.offerName(offers.length), mrta: true }));
    buildCards();
    render();
    const el = $(`[data-card="${offers.length - 1}"] [data-ok="r3"]`);
    if (el) el.focus();
  }
  function removeOffer(i) {
    if (i < 1 || offers.length <= 2) return;
    offers.splice(i, 1);
    offers.forEach((o, k) => { if (k > 0 && isDefaultName(o.name)) o.name = FH.offerName(k); });
    if (s.pick === i) s.pick = -1; else if (s.pick > i) s.pick--;
    if (topPick === i) topPick = null; else if (topPick > i) topPick--;
    buildCards();
    render();
  }

  function bind() {
    const box = $('#offerCards');
    box.addEventListener('input', e => {
      const el = e.target, i = Number(el.dataset.o), k = el.dataset.ok;
      if (isNaN(i) || !k || el.type === 'checkbox' || el.tagName === 'SELECT') return;
      let v = el.value;
      if (el.dataset.kind === 'money') v = FH.fmt(v);
      else if (el.dataset.kind === 'rate') { v = v.replace(/[^0-9.]/g, ''); const d = v.indexOf('.'); if (d >= 0) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, ''); }
      else v = v.slice(0, 40);
      if (v !== el.value) el.value = v;
      offers[i][k] = v;
      // a % fee: typing the % recalculates the amount, typing the amount overrides the %
      const pk = k.replace(/Pct$/, '');
      if (PCT_FEES.includes(pk)) {
        const other = k === pk ? pk + 'Pct' : pk;
        offers[i][other] = '';
        const oEl = $(`[data-o="${i}"][data-ok="${other}"]`);
        if (oEl) oEl.value = '';
      }
      render();
    });
    box.addEventListener('change', e => {
      const el = e.target, i = Number(el.dataset.o), k = el.dataset.ok;
      if (isNaN(i) || !k) return;
      if (el.type === 'checkbox') offers[i][k] = el.checked;
      else if (el.tagName === 'SELECT') offers[i][k] = el.value;
      else return;
      render();
    });
    box.addEventListener('click', e => {
      const rb = e.target.closest('[data-refund-on]');
      if (rb) {
        const o = offers[Number(rb.dataset.o)];
        o.mrtaRefundOn = rb.dataset.refundOn === '1';
        render();
        if (o.mrtaRefundOn) { const el = $(`[data-o="${rb.dataset.o}"][data-ok="mrtaRefund"]`); if (el) el.focus(); }
        return;
      }
      const fb = e.target.closest('[data-free-k]');
      if (fb) { offers[Number(fb.dataset.o)][fb.dataset.freeK] = fb.dataset.free === '1'; render(); return; }
      if (e.target.closest('#addOffer')) addOffer();
      const del = e.target.closest('[data-del]');
      if (del) removeOffer(Number(del.dataset.del));
    });
    $('#topupToggle').addEventListener('change', e => { s.topup = e.target.checked; render(); });
    $('#penSwitch').addEventListener('click', () => { s.penaltyOn = !s.penaltyOn; render(); });
    $('#topupPick').addEventListener('change', e => { topPick = Number(e.target.value); render(); });
    $('#negPick').addEventListener('change', e => { s.pick = Number(e.target.value); render(); });
  }

  FH.ready(() => {
    FH.layout('refinance');
    FH.fillBankSelects();
    buildCards();
    FH.syncFields(s.f, true);
    FH.bindFields(s.f, render);
    bind();
    render();
    FH.icons();
  });
})();
