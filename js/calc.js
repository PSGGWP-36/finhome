/* FinHome — calculations shared by tool pages and reports (pure functions). */
(function () {
  'use strict';
  const FH = window.FH;
  const { num, pmt, pv, sim } = FH;

  /* ================= New home purchase ================= */
  FH.BUY_DEFAULTS = {
    f: { price: '4,500,000', down: '450,000', income: '65,000', debt: '5,000', years: '30', rate: '3.50' },
    measure: false,
    occupation: 'salaried'
  };

  FH.calcBuy = s => {
    const f = s.f, dsr = FH.DSR_GOOD / 100;
    const price = num(f.price), down = num(f.down), inc = num(f.income), debt = num(f.debt);
    const yrs = Math.max(1, num(f.years)), rate = num(f.rate);
    const loan = Math.max(0, price - down);
    const maxPay = Math.max(0, inc * dsr - debt);
    const maxLoan = pv(maxPay, rate, yrs);
    const pay = pmt(loan, rate, yrs), int1 = loan * rate / 1200, prin1 = pay - int1;
    const pass = loan <= maxLoan;
    const dsrBefore = inc ? debt / inc * 100 : 0;
    const dsrAfter = inc ? (pay + debt) / inc * 100 : 999;
    const level = pass && dsrAfter <= FH.DSR_GOOD ? 'ready' : dsrAfter <= FH.DSR_DANGER ? 'prepare' : 'risk';
    const stress = [0, 1, 2].map(d => {
      const p = pmt(loan, rate + d, yrs);
      return { delta: d, rate: rate + d, pay: p, diff: p - pay, dsr: inc ? (p + debt) / inc * 100 : 999 };
    });
    const m = !!s.measure;
    const costs = [
      { label: 'ค่าธรรมเนียมการโอน', note: m ? 'ส่วนของผู้ซื้อ ครึ่งหนึ่งของ 0.01% ตามมาตรการ' : 'ส่วนของผู้ซื้อ ครึ่งหนึ่งของ 2% (ตกลงกับผู้ขายได้)', value: price * (m ? 0.00005 : 0.01) },
      { label: 'ค่าจดจำนอง', note: m ? '0.01% ของยอดกู้ ตามมาตรการ' : '1% ของยอดกู้', value: loan * (m ? 0.0001 : 0.01) },
      { label: 'ค่าประเมินราคา', note: 'ประมาณการ แล้วแต่ธนาคาร', value: loan ? 3000 : 0 },
      { label: 'ประกัน MRTA', note: 'ประมาณ 2.5% ของยอดกู้ · ไม่บังคับซื้อ', value: loan * 0.025, info: 'mrta' }
    ];
    const costTotal = costs.reduce((a, c) => a + c.value, 0);
    return {
      price, down, inc, debt, yrs, rate, loan, maxLoan, maxPay, pay, int1, prin1, pass, level,
      shortfall: Math.max(0, loan - maxLoan),
      downPct: price ? down / price * 100 : 0,
      prinPct: pay ? Math.max(0, prin1 / pay * 100) : 0,
      dsrBefore, dsrAfter, stress, costs, costTotal,
      cashNeed: costTotal + down,
      reserve: [pay * 3, pay * 6],
      totalInterest: Math.max(0, pay * yrs * 12 - loan)
    };
  };

  FH.BUY_LEVEL = {
    ready: { label: 'พร้อมยื่นกู้', tone: 'success', note: 'ยอดกู้อยู่ในวงเงินที่ธนาคารน่าจะอนุมัติ และ DSR อยู่ในเกณฑ์ดี' },
    prepare: { label: 'ควรเตรียมเพิ่ม', tone: 'accent', note: 'DSR เกิน 40% แต่ไม่เกิน 50% — ลองเพิ่มเงินดาวน์ ลดภาระหนี้ หรือกู้ร่วม' },
    risk: { label: 'มีความเสี่ยง', tone: 'danger', note: 'DSR เกิน 50% อยู่ในระดับอันตราย ธนาคารมีโอกาสไม่อนุมัติหรือลดวงเงิน' }
  };

  /* ================= Refinance vs Retention ================= */
  /* Hidden costs, in the order shown to users (1–6); the old-loan penalty is a separate switch.
     Each of 1–6 can be marked "ฟรี" (the new bank pays): it is left out of the cost but must be repaid on early exit. */
  FH.COST_DEFS = [
    ['mortgage', 'ค่าจดจำนอง', 'คิดเป็น % ของยอดกู้ (ค่าเริ่มต้น 1%) แก้ % หรือยอดเงินได้'],
    ['appraisal', 'ค่าประเมินราคาหลักทรัพย์', 'ค่าเริ่มต้น ฿3,000 แก้ได้'],
    ['mrta', 'ค่าเบี้ยประกัน MRTA', 'เว้นว่าง = ประมาณการจากเพศ/อายุ หรือกรอกเบี้ยจริง'],
    ['fire', 'ค่าประกันอัคคีภัย', 'คิดเป็น % ของยอดกู้ (ค่าเริ่มต้น 0.3%) แก้ % หรือยอดเงินได้'],
    ['stamp', 'ค่าอากรแสตมป์', 'คิดเป็น % ของยอดกู้ (ค่าเริ่มต้น 0.05%) แก้ % หรือยอดเงินได้'],
    ['other', 'ค่าใช้จ่ายอื่นๆ', 'เช่น ค่าดำเนินการ ค่าเดินทาง (ค่าเริ่มต้น ฿0)'],
    ['penalty', 'ค่าปรับสัญญาเดิม', 'ค่าปรับมักราว 2–3% ของยอดหนี้ รวมค่าใช้จ่ายที่ธนาคารเดิมเคยออกให้และต้องคืน']
  ];
  /* Fees the new bank may "pay for you" — they must be repaid if you redeem before the lock-in ends. */
  FH.WAIVABLE = ['mortgage', 'appraisal', 'mrta', 'fire', 'stamp', 'other'];
  /** Default % of the loan for fees charged as a percentage. */
  FH.FEE_PCT = { mortgage: 1, fire: 0.3, stamp: 0.05 };
  FH.feePct = (v, def) => v === '' || v == null ? def : num(v);
  FH.NEW_LOAN_PENALTY = 0.03; // assumed early-redemption penalty of the NEW loan (% of balance)

  FH.REFI_DEFAULTS = {
    f: {
      bank: 'ธนาคารกสิกรไทย (KBank)', newBank: 'ธนาคารกรุงไทย (KTB)', bal: '2,450,000', pay: '18,500', remain: '22',
      mrr: '7.05', ret: '5.10', retRenew: '', retFloat: '6.05',
      refiAvg: '3.35', refiFloat: '6.05', refiAvg6: '4.50',
      y1: '2.79', y2: '3.59', y3: '4.19', y4: '4.59', y5: '4.99', y6: '6.05',
      mortgage: '', mortgagePct: '', appraisal: '3,000', mrta: '', fire: '', firePct: '', stamp: '', stampPct: '', penalty: '', other: '0', gender: 'ชาย', age: '38'
    },
    on: { mortgage: true, appraisal: true, mrta: true, fire: true, stamp: true, penalty: false, other: true },
    paidBy: { mortgage: 'me', appraisal: 'me', mrta: 'me', fire: 'me', stamp: 'me', other: 'me' },
    refiMode: 'avg3', mrtaMode: 'estimate', horizon: '3', retAfterMode: 'renew', lockYears: '3'
  };

  /* Rate schedules (annual %, by month index 0–71).
     Refinance: avg3 = average rate years 1–3 then float · avg6 = one average rate for years 1–6 · step = a rate per year 1–5, year 6+ float.
     Retention: promo average years 1–3, then the rate after the promo ends. */
  FH.refiSchedule = s => {
    const f = s.f, n = FH.num;
    if (s.refiMode === 'avg6') { const a = n(f.refiAvg6), fl = n(f.refiFloat); return m => m < 72 ? a : fl; }
    if (s.refiMode === 'step') { const y = [f.y1, f.y2, f.y3, f.y4, f.y5, f.y6].map(n); return m => y[Math.min(5, Math.floor(m / 12))]; }
    const a = n(f.refiAvg), fl = n(f.refiFloat);
    return m => m < 36 ? a : fl;
  };
  FH.avgRate = (rateAt, months) => { let t = 0; for (let m = 0; m < months; m++) t += rateAt(m); return t / months; };

  /** Flat annual rate that produces the same interest over `months` (balance-weighted "effective" rate). */
  FH.effRate = (bal, pay, interest, months) => {
    if (interest <= 0) return 0;
    let lo = 0, hi = 30;
    for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (sim(bal, pay, () => mid, months).interest > interest) hi = mid; else lo = mid; }
    return lo;
  };

  /** Retention schedule: promo years 1–3, then either renewed (default: same rate) or floating. */
  FH.retentionAfter = s => {
    const f = s.f;
    if (s.retAfterMode === 'float') return { rate: num(f.retFloat), same: false };
    return f.retRenew === '' ? { rate: num(f.ret), same: true } : { rate: num(f.retRenew), same: false };
  };

  FH.calcRefi = s => {
    const f = s.f;
    const bal = num(f.bal), mp = num(f.pay), mrr = num(f.mrr), ret = num(f.ret), age = num(f.age);
    const after = FH.retentionAfter(s), retAfter = after.rate;
    const refiAt = FH.refiSchedule(s);
    // promo rate x for years 1–3; years 4–6 renew at the same x, a new rate, or float
    const retPromo = x => m => m < 36 ? x : (after.same ? x : retAfter);
    const retAt = retPromo(ret);
    const mrtaEst = bal * (0.008 + Math.max(0, age - 25) * 0.0006) * (f.gender === 'ชาย' ? 1.15 : 1) * Math.min(num(f.remain), 10) / 10;
    const pctOf = k => FH.feePct(f[k + 'Pct'], FH.FEE_PCT[k]);
    const auto = { mortgage: bal * pctOf('mortgage') / 100, fire: bal * pctOf('fire') / 100, stamp: bal * pctOf('stamp') / 100, penalty: bal * 0.03 };
    const val = k => {
      if (k === 'mrta' && (s.mrtaMode === 'estimate' || f.mrta === '')) return mrtaEst;
      return f[k] === '' ? (auto[k] || 0) : num(f[k]);
    };
    const paidBy = s.paidBy || {};
    // MRTA and the penalty can be left out entirely; the other items are always there (an old "off" switch counts as free)
    const included = k => k === 'mrta' || k === 'penalty' ? !!s.on[k] : true;
    const costItems = FH.COST_DEFS.filter(([k]) => included(k)).map(([k, label]) => ({
      key: k, label, value: val(k), waived: FH.WAIVABLE.includes(k) && (paidBy[k] === 'bank' || (k !== 'mrta' && s.on[k] === false))
    }));
    const costs = costItems.filter(c => !c.waived).reduce((a, c) => a + c.value, 0);
    const waivedTotal = costItems.filter(c => c.waived).reduce((a, c) => a + c.value, 0);
    // lock-in of the NEW loan: leaving before it ends costs a penalty + repaying the waived fees
    const lockYears = s.lockYears === '6' ? 6 : 3;
    const exitPenalty = bal * FH.NEW_LOAN_PENALTY;
    const exitCost = exitPenalty + waivedTotal;
    const Y = Number(s.horizon), H = Y * 12;
    const A = sim(bal, mp, () => mrr, H), T = sim(bal, mp, retAt, H), R = sim(bal, mp, refiAt, H);
    const iA = A.interest, iT = T.interest, iR = R.interest;
    const saveT = iA - iT, saveR = iA - iR - costs, refiWins = saveR > saveT;

    /* Break-even: first month (within 6 years) when the interest saved by refinancing, versus Retention,
       has paid back the moving costs. It can be temporary when the new bank's rate later rises above Retention. */
    const R6 = sim(bal, mp, refiAt, 72), T6 = sim(bal, mp, retAt, 72);
    const gap = m => T6.cum[m] - R6.cum[m];
    let be = null;
    for (let m = 0; m < 72; m++) { if (gap(m) >= costs) { be = m + 1; break; } }
    const holds = gap(H - 1) >= costs; // still paid back at the end of the chosen view
    const beStatus = !be ? 'never' : be > H ? 'after' : holds ? 'ok' : 'lost';

    /* Target Retention Rate: the promo rate at which staying costs the same as refinancing over the view.
       If Retention renews at the same rate, the target applies to every year of the view. */
    const goal = iR + costs;
    let lo = 0, hi = Math.max(mrr, ret, retAfter, 15);
    const costAt = x => sim(bal, mp, retPromo(x), H).interest;
    let target = null, targetNote = '';
    if (costAt(0) > goal) targetNote = 'unreachable';   // even 0% for 3 years can't beat moving
    else if (costAt(hi) <= goal) { target = hi; targetNote = 'any'; }
    else {
      for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (costAt(mid) > goal) hi = mid; else lo = mid; }
      target = lo;
    }

    /* Rate gap: how much cheaper (effective, per year) Refinance must be than Retention to repay the
       moving costs over the view, versus how much cheaper this offer actually is. */
    const effRet = FH.effRate(bal, mp, iT, H), effRefi = FH.effRate(bal, mp, iR, H);
    const needGap = effRet - FH.effRate(bal, mp, Math.max(0, iT - costs), H);
    const haveGap = effRet - effRefi;

    const retH = FH.avgRate(retAt, H), refiH = FH.avgRate(refiAt, H), refi3 = FH.avgRate(refiAt, 36);
    const opts = [
      { k: 'mrr', name: 'ลอยตัว MRR', rateLabel: FH.pct(mrr), interest: iA, cost: 0, b: A.bal, save: 0 },
      { k: 'ret', name: 'Retention', rateLabel: FH.pct(retH) + ' เฉลี่ย ' + Y + ' ปี', interest: iT, cost: 0, b: T.bal, save: saveT },
      { k: 'refi', name: 'Refinance', rateLabel: FH.pct(refiH) + ' เฉลี่ย ' + Y + ' ปี', interest: iR, cost: costs, b: R.bal, save: saveR }
    ];
    return {
      bal, mp, mrr, ret, retAfter, retSame: after.same, retAfterMode: s.retAfterMode === 'float' ? 'float' : 'renew',
      retH, refi3, refiH, mrtaEst, val, costItems, costs, waivedTotal, lockYears, exitPenalty, exitCost,
      saveT, saveR, refiWins, be, beStatus, target, targetNote, opts, effRet, effRefi, needGap, haveGap,
      best: refiWins ? 'refi' : 'ret', diff: saveR - saveT, horizon: Y,
      yearRates: [0, 1, 2, 3, 4, 5].map(y => ({ year: y + 1, ret: retAt(y * 12), refi: refiAt(y * 12) })),
      underwater: mp <= bal * Math.max(mrr, ret) / 1200
    };
  };

  FH.breakEvenText = r => {
    const c = FH.baht(r.costs), h = r.horizon;
    switch (r.beStatus) {
      case 'ok': return { title: 'เดือนที่ ' + r.be, note: 'ส่วนต่างดอกเบี้ยเทียบ Retention คืนทุนค่าย้าย ' + c + ' และยังคุ้มถึงสิ้นปีที่ ' + h };
      case 'after': return { title: 'เดือนที่ ' + r.be, note: 'คืนทุนหลังช่วงมุมมอง ' + h + ' ปี — ต้องอยู่กับธนาคารใหม่อย่างน้อย ' + FH.months(r.be) + ' จึงจะคุ้มค่าย้าย ' + c };
      case 'lost': return { title: 'เดือนที่ ' + r.be + ' (ชั่วคราว)', note: 'หลังหมดโปร ดอกเบี้ยธนาคารใหม่สูงขึ้น ส่วนต่างลดลงจนไม่คุ้มค่าย้าย ' + c + ' ณ สิ้นปีที่ ' + h };
      default: return { title: 'ไม่คืนทุนใน 6 ปี', note: 'ส่วนต่างดอกเบี้ยเทียบ Retention ไม่พอคืนค่าย้าย ' + c };
    }
  };
  FH.targetText = r => {
    const h = r.horizon;
    if (r.targetNote === 'unreachable') return { value: '—', short: '—', note: 'แม้ลดเหลือ 0% ใน 3 ปีแรก ก็ยังไม่คุ้มเท่าการย้าย เพราะอัตราปีที่ 4+ ' + FH.pct(r.retAfter) + ' สูงกว่าธนาคารใหม่ — ควรเจรจาอัตราหลังหมดโปรด้วย' };
    if (r.targetNote === 'any') return { value: 'คุ้มทุกอัตรา', short: 'คุ้มทุกอัตรา', note: 'ค่าย้ายสูงมาก การอยู่ต่อคุ้มกว่าย้ายในมุมมอง ' + h + ' ปี ไม่ว่าอัตรา Retention เท่าไร' };
    const span = r.retSame && h > 3 ? 'อัตราตลอด ' + h + ' ปี (ขอ Retention ซ้ำที่อัตราเดิม)' : 'เฉลี่ย 3 ปีแรก (ปีที่ 4+ ' + FH.pct(r.retAfter) + ')';
    return { value: '≤ ' + FH.pct(r.target), short: FH.pct(r.target), note: span + ' · หากธนาคารเดิมลดให้ไม่เกินนี้ การอยู่ต่อคุ้มกว่าย้ายในมุมมอง ' + h + ' ปี' };
  };
  FH.gapText = r => {
    const ok = r.haveGap >= r.needGap;
    return {
      ok,
      text: 'Refinance ต้องถูกกว่าเฉลี่ย ≥ ' + FH.pct(Math.max(0, r.needGap)) + '/ปี จึงคุ้มค่าย้าย · ข้อเสนอนี้ถูกกว่า ' + FH.pct(r.haveGap) + '/ปี'
    };
  };
  FH.lockText = r => 'ห้ามไถ่ถอน ' + r.lockYears + ' ปี — หากย้ายก่อน ต้องจ่ายค่าปรับประมาณ ' + FH.baht(r.exitPenalty) +
    (r.waivedTotal ? ' + คืนค่าใช้จ่ายที่ธนาคารออกให้ ' + FH.baht(r.waivedTotal) + ' รวมราว ' + FH.baht(r.exitCost) : '');

  /* Compare several refinance offers (year 1–5 rates + year 6 float) over 6 years against Retention. */
  FH.compareOffers = (s, offers) => {
    const base = FH.calcRefi(Object.assign({}, s, { horizon: '6' }));
    const after = FH.retentionAfter(s);
    const retAt = m => m < 36 ? base.ret : (after.same ? base.ret : after.rate);
    const iT = sim(base.bal, base.mp, retAt, 72).interest;
    const rows = offers.map((o, i) => {
      const r = o.rates.map(num);
      if (!r.some(v => v > 0)) return null;
      const at = m => r[Math.min(5, Math.floor(m / 12))];
      const iR = sim(base.bal, base.mp, at, 72).interest;
      return {
        i, bank: o.bank, lock: o.lock, avg: r.reduce((a, b) => a + b, 0) / 6,
        eff: FH.effRate(base.bal, base.mp, iR, 72), interest: iR, total: iR + base.costs, vsRet: iT - iR - base.costs
      };
    }).filter(Boolean).sort((a, b) => a.total - b.total);
    // target: flat Retention rate (all 6 years) that matches the best offer incl. moving costs
    let target = null;
    if (rows.length) {
      const goal = rows[0].total; let lo = 0, hi = 15;
      for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (sim(base.bal, base.mp, () => mid, 72).interest > goal) hi = mid; else lo = mid; }
      target = lo;
    }
    return { rows, iT, retEff: FH.effRate(base.bal, base.mp, iT, 72), costs: base.costs, target };
  };

  /* ================= Refinance vs Retention: offer comparison (refinance.html) =================
     Retention (offer 0) + up to 3 refinance offers over a 3- or 6-year view at the same monthly payment.
     Total cost = interest + fees you pay (incl. old-loan penalty) + MRTA premium + yearly condition costs − MRTA refunds.
     Optional top-up (กู้เพิ่ม) is added to every offer; it may carry its own rate.
     One offer is picked for Retention negotiation: target rate, break-even month and the PDF use it. */
  FH.RV_DEFAULTS = {
    f: {
      bank: 'ธนาคารกสิกรไทย (KBank)', bal: '2,450,000', pay: '18,500', remain: '22', mrr: '7.05', after: '6.05',
      gender: 'ชาย', age: '38', oldRefund: '', penalty: '', topAmt: '300,000'
    },
    horizon: '3', topup: false, penaltyOn: false, retAfterMode: 'renew', pick: -1
  };
  FH.MAX_OFFERS = 4;
  FH.condOffer = o => Object.assign({
    name: '', bank: '', ret: false, mode: 'avg', r3: '', y1: '', y2: '', y3: '', r46: '', topRate: '',
    mrta: false, mrtaAmt: '', mrtaBank: false, mrtaFin: false, mrtaRefundOn: false, mrtaRefund: '',
    mortgage: '', mortgagePct: '', mortgageBank: false, appraisal: '', appraisalBank: false,
    fire: '', firePct: '', fireBank: false, stamp: '', stampPct: '', stampBank: false, other: '', otherBank: false, annual: ''
  }, o);
  FH.offerName = i => i === 0 ? 'Retention ธนาคารเดิม' : 'ข้อเสนอที่ ' + i;
  FH.RV_OFFERS = [
    { name: 'Retention ธนาคารเดิม', ret: true, r3: '5.10' },
    { name: 'ข้อเสนอที่ 1', bank: 'ธนาคารกรุงไทย (KTB)', r3: '3.35', y1: '2.79', y2: '3.59', y3: '4.19', mrta: true }
  ];

  /** Offers read from the URL: at most 4, offer 0 is always Retention, numbers keep only 0-9.,; banks and modes whitelisted. */
  FH.sanitizeOffers = arr => {
    if (!Array.isArray(arr) || !arr.length) return null;
    const tpl = FH.condOffer({});
    const out = arr.slice(0, FH.MAX_OFFERS).map((src, i) => {
      src = src && typeof src === 'object' ? src : {};
      const o = FH.condOffer({});
      Object.keys(tpl).forEach(k => {
        const v = src[k];
        if (v === undefined) return;
        if (typeof tpl[k] === 'boolean') o[k] = !!v;
        else if (k === 'name') o[k] = String(v).slice(0, 40);
        else if (k === 'bank') o[k] = FH.BANKS.includes(v) ? v : '';
        else if (k === 'mode') o[k] = v === 'step' ? 'step' : 'avg';
        else o[k] = String(v).replace(/[^0-9.,]/g, '').slice(0, 20);
      });
      o.ret = i === 0;
      if (i === 0) o.name = o.name || FH.offerName(0);
      if (src.mrtaRefundOn === undefined && o.mrtaRefund !== '') o.mrtaRefundOn = true; // links made before the มี/ไม่มี choice
      return o;
    });
    if (out.length < 2) out.push(FH.condOffer({ name: FH.offerName(1), mrta: true }));
    return out;
  };

  /** Convert a link from the old 3-year page (or the 6-year page tab) into { s, offers }. */
  FH.isLegacyRefi = d => !!(d && d.f && !Array.isArray(d.offers) && ('refiAvg' in d.f || 'ret' in d.f));
  FH.refiFromLegacy = data => {
    const L = FH.mergeState(FH.REFI_DEFAULTS, data), f = L.f, on = L.on, paid = L.paidBy;
    const s = FH.mergeState(FH.RV_DEFAULTS, {
      f: { bank: f.bank, bal: f.bal, pay: f.pay, remain: f.remain, mrr: f.mrr, after: f.refiFloat, gender: f.gender, age: f.age, penalty: f.penalty },
      penaltyOn: !!on.penalty
    });
    const ret = FH.condOffer({ name: FH.offerName(0), ret: true, r3: f.ret });
    if (L.retAfterMode === 'float') ret.r46 = f.retFloat;
    else if (f.retRenew !== '') ret.r46 = f.retRenew;
    const step = L.refiMode === 'step', avg6 = L.refiMode === 'avg6';
    const y456 = [f.y4, f.y5, f.y6].map(num);
    const fee = k => f[k];
    const free = k => paid[k] === 'bank' || (k !== 'mrta' && on[k] === false);
    const offer = FH.condOffer({
      name: FH.offerName(1), bank: f.newBank, mode: step ? 'step' : 'avg',
      r3: avg6 ? f.refiAvg6 : f.refiAvg, y1: f.y1, y2: f.y2, y3: f.y3,
      r46: avg6 ? f.refiAvg6 : step ? (y456.reduce((a, b) => a + b, 0) / 3).toFixed(2) : '',
      mrta: !!on.mrta, mrtaAmt: L.mrtaMode === 'manual' ? f.mrta : '', mrtaBank: free('mrta'),
      mortgage: fee('mortgage'), mortgagePct: f.mortgagePct, mortgageBank: free('mortgage'),
      appraisal: fee('appraisal'), appraisalBank: free('appraisal'),
      fire: fee('fire'), firePct: f.firePct, fireBank: free('fire'), stamp: fee('stamp'), stampPct: f.stampPct, stampBank: free('stamp'),
      other: fee('other'), otherBank: free('other')
    });
    return { s, offers: [ret, offer] };
  };

  /** Read page state from a URL hash payload (new format, old 3-year format, or nothing). */
  FH.readRefiState = data => {
    if (FH.isLegacyRefi(data)) return FH.refiFromLegacy(data);
    const s = FH.mergeState(FH.RV_DEFAULTS, data);
    if (!Number.isInteger(s.pick) || s.pick < -1 || s.pick >= FH.MAX_OFFERS) s.pick = -1;
    const offers = (data && FH.sanitizeOffers(data.offers)) || FH.RV_OFFERS.map(FH.condOffer);
    return { s, offers };
  };
  FH.refiPayload = (s, offers, extra) => Object.assign({}, s, { offers }, extra || {});

  /** Two-part loan (main + top-up, each with its own rate) at a fixed payment; principal is repaid pro rata. */
  function sim2(b1, b2, pay, at1, at2, months, wantCum) {
    let it = 0, m = 0, y1Prin = 0, y1Int = 0;
    const cum = wantCum ? [] : null;
    for (; m < months; m++) {
      const tot = b1 + b2;
      if (tot <= 0.5) { if (!cum) break; cum.push(it); continue; }
      const i = b1 * at1(m) / 1200 + b2 * at2(m) / 1200, prin = Math.min(pay - i, tot);
      it += i;
      if (m < 12) { y1Int += i; y1Prin += prin; }
      b1 = Math.max(0, b1 - prin * b1 / tot); b2 = Math.max(0, b2 - prin * b2 / tot);
      if (cum) cum.push(it);
    }
    return { interest: it, bal: b1 + b2, y1Prin, y1Int, cum };
  }
  // months to pay off: run until the balance is gone
  function payoffMonths(b1, b2, pay, at1, at2, limit) {
    let m = 0, it = 0;
    for (; m < limit; m++) {
      const tot = b1 + b2;
      if (tot <= 0.5) break;
      const i = b1 * at1(m) / 1200 + b2 * at2(m) / 1200, prin = Math.min(pay - i, tot);
      it += i;
      b1 = Math.max(0, b1 - prin * b1 / tot); b2 = Math.max(0, b2 - prin * b2 / tot);
    }
    return b1 + b2 > 0.5 ? null : { months: m, interest: it };
  }
  const condPayFor = (b1, b2, months, at1, at2) => {
    let lo = 0, hi = b1 + b2;
    for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (sim2(b1, b2, mid, at1, at2, months).bal > 0.5) lo = mid; else hi = mid; }
    return Math.ceil(hi);
  };

  /** Promo rates years 1–3 of an offer: one average, or a rate per year (a blank year repeats the year before). */
  FH.offerPromo = o => {
    if (o.mode === 'step') {
      const y = [o.y1, o.y2, o.y3].map(num);
      if (!y[0]) return null;
      if (!y[1]) y[1] = y[0];
      if (!y[2]) y[2] = y[1];
      return { at: m => y[Math.min(2, Math.floor(m / 12))], avg: (y[0] + y[1] + y[2]) / 3, years: y };
    }
    const a = num(o.r3);
    return a ? { at: () => a, avg: a, years: [a, a, a] } : null;
  };

  FH.calcConditions = (s, offers) => {
    const f = s.f;
    const bal = num(f.bal), pay = num(f.pay), remain = num(f.remain), age = num(f.age), after = num(f.after), mrr = num(f.mrr);
    const Y = s.horizon === '6' ? 6 : 3, H = Y * 12;
    const top = s.topup ? num(f.topAmt) : 0, L = bal + top, oldRefund = num(f.oldRefund);
    const penalty = s.penaltyOn ? (f.penalty === '' ? bal * 0.03 : num(f.penalty)) : 0;
    const mrtaEst = L * (0.008 + Math.max(0, age - 25) * 0.0006) * (f.gender === 'ชาย' ? 1.15 : 1) * Math.min(remain, 10) / 10;

    const calcRow = (o, i) => {
      const promo = FH.offerPromo(o);
      if (!promo || !bal || !pay) return null;
      const r3 = promo.avg;
      /* years 4–6: Retention renews at the same rate unless a rate is given (6-year view) or it floats;
         refinance offers use their 4–6 rate in the 6-year view, otherwise the assumed post-promo rate.
         Years 7+ always use the post-promo rate (payoff figures only). */
      const r46 = o.ret
        ? (s.retAfterMode === 'float' ? after : (Y === 6 && o.r46 !== '' ? num(o.r46) : null))
        : (Y === 6 && o.r46 !== '' ? num(o.r46) : after);
      const retSame = o.ret && r46 === null;
      const at = m => m < 36 ? promo.at(m) : m < 72 ? (retSame ? promo.at(m) : r46) : after;
      const topAt = o.topRate === '' ? at : () => num(o.topRate);
      // hidden costs 1–6 (+ old-loan penalty for moving offers). % fees are charged on the new loan;
      // Retention only pays them on the top-up (no new fire insurance).
      const base = o.ret ? top : L;
      const defPct = o.ret ? { mortgage: 1, fire: 0, stamp: 0.05 } : FH.FEE_PCT;
      const pctOf = k => FH.feePct(o[k + 'Pct'], defPct[k]);
      const auto = {
        mortgage: base * pctOf('mortgage') / 100, appraisal: o.ret ? (top ? 3000 : 0) : 3000,
        fire: base * pctOf('fire') / 100, stamp: base * pctOf('stamp') / 100, other: 0
      };
      const fee = k => o[k] === '' ? auto[k] : num(o[k]);
      const premium = o.mrta ? (o.mrtaAmt === '' ? mrtaEst : num(o.mrtaAmt)) : 0;
      const mrtaFree = !!(o.mrta && o.mrtaBank);
      const fees = [
        { k: 'mortgage', label: 'ค่าจดจำนอง', value: fee('mortgage'), waived: !!o.mortgageBank, pct: pctOf('mortgage') },
        { k: 'appraisal', label: 'ค่าประเมินราคาหลักทรัพย์', value: fee('appraisal'), waived: !!o.appraisalBank },
        o.mrta ? { k: 'mrta', label: 'ค่าเบี้ยประกัน MRTA', value: premium, waived: mrtaFree } : null,
        { k: 'fire', label: 'ค่าประกันอัคคีภัย', value: fee('fire'), waived: !!o.fireBank, pct: pctOf('fire') },
        { k: 'stamp', label: 'ค่าอากรแสตมป์', value: fee('stamp'), waived: !!o.stampBank, pct: pctOf('stamp') },
        { k: 'other', label: 'ค่าใช้จ่ายอื่นๆ', value: fee('other'), waived: !!o.otherBank }
      ].filter(Boolean);
      if (!o.ret && penalty) fees.push({ k: 'penalty', label: 'ค่าปรับสัญญาเดิม', value: penalty, waived: false });
      // feesPaid excludes MRTA, which is reported on its own (mrta = premium you pay; 0 when the bank pays it)
      const feesPaid = fees.filter(x => !x.waived && x.k !== 'mrta').reduce((a, x) => a + x.value, 0);
      const waived = fees.filter(x => x.waived).reduce((a, x) => a + x.value, 0);
      const mrta = mrtaFree ? 0 : premium;
      const fin = o.mrta && o.mrtaFin && !mrtaFree ? premium : 0;
      const annualY = num(o.annual), annual = annualY * Y;
      const refundNew = o.mrta && !mrtaFree && o.mrtaRefundOn ? num(o.mrtaRefund) : 0, refundOld = o.ret ? 0 : oldRefund;
      const sm = sim2(bal + fin, top, pay, at, topAt, 72, true);
      const interest = sm.cum[H - 1];
      const total = interest + feesPaid + mrta + annual - refundNew - refundOld;

      // top-up view: the same offer with and without the extra loan
      let topDetail = null;
      if (top) {
        const one = b2 => {
          const po = payoffMonths(bal + fin, b2, pay, at, topAt, 720);
          const y = sim2(bal + fin, b2, pay, at, topAt, 12);
          return {
            payoff: po ? po.months : null, lifeInterest: po ? po.interest : null,
            payForTerm: remain ? condPayFor(bal + fin, b2, Math.round(remain * 12), at, topAt) : null,
            y1Prin: y.y1Prin, y1Int: y.y1Int, interestH: sim2(bal + fin, b2, pay, at, topAt, H).interest
          };
        };
        topDetail = { without: one(0), with: one(top) };
      }
      return {
        i, name: o.name || FH.offerName(i), bank: o.bank, ret: !!o.ret, step: o.mode === 'step', years: promo.years,
        r3, r46: retSame ? r3 : r46, retSame, interest, cum: sm.cum, endBal: H === 72 ? sm.bal : sim2(bal + fin, top, pay, at, topAt, H).bal,
        fees, feesPaid, waived, mrta, premium, mrtaFree, fin, annual, annualY, refund: refundNew + refundOld, refundNew, refundOld, total, topDetail
      };
    };

    const rows = offers.map((o, i) => calcRow(o, i));
    const ranked = rows.filter(Boolean).sort((a, b) => a.total - b.total);
    ranked.forEach((r, k) => { r.rank = k + 1; r.vsBest = r.total - ranked[0].total; });
    const mrrInterest = bal && pay ? FH.sim(bal, pay, () => mrr, H).interest : 0;
    return { rows, ranked, best: ranked[0] || null, Y, H, top, L, mrtaEst, after, remain, pay, bal, mrr, penalty, mrrInterest, calcRow };
  };

  /** Retention negotiation against one refinance offer (pick = offer index, −1 = the cheapest refinance offer).
     Returns fields shaped for FH.breakEvenText / FH.targetText / FH.lockText. */
  FH.negotiate = (s, offers, c, pick) => {
    const ret = c.rows[0];
    const movers = c.ranked.filter(r => !r.ret);
    const off = (pick > 0 && c.rows[pick]) || movers[0];
    if (!ret || !off) return null;
    const Y = c.Y, H = c.H;
    // one-off cost of moving, net of what Retention itself costs (e.g. top-up fees at the old bank)
    const costs = (off.feesPaid + off.mrta - off.refundOld) - (ret.feesPaid + ret.mrta);
    const perMonth = (off.annualY - ret.annualY) / 12;
    const gap = m => ret.cum[m] - off.cum[m] - perMonth * (m + 1);
    let be = null;
    for (let m = 0; m < 72; m++) { if (gap(m) >= costs) { be = m + 1; break; } }
    const holds = gap(H - 1) >= costs;
    const beStatus = !be ? 'never' : be > H ? 'after' : holds ? 'ok' : 'lost';

    // target: the Retention rate (years 1–3, or every year when it renews at the same rate) at which staying costs the same
    const o0 = offers[0];
    const costAt = x => c.calcRow(Object.assign({}, o0, { mode: 'avg', r3: String(x) }), 0).total;
    const goal = off.total;
    let lo = 0, hi = Math.max(c.mrr, ret.r3, c.after, 15), target = null, targetNote = '';
    if (costAt(0.0001) > goal) targetNote = 'unreachable';
    else if (costAt(hi) <= goal) { target = hi; targetNote = 'any'; }
    else {
      for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (costAt(mid) > goal) hi = mid; else lo = mid; }
      target = lo;
    }
    const exitPenalty = c.L * FH.NEW_LOAN_PENALTY;
    return {
      ret, off, costs, be, beStatus, horizon: Y, target, targetNote,
      retAfter: ret.retSame ? ret.r3 : ret.r46, retSame: ret.retSame,
      refiWins: off.total < ret.total, diff: ret.total - off.total,
      lockYears: 3, exitPenalty, waivedTotal: off.waived, exitCost: exitPenalty + off.waived
    };
  };

  /* ================= Prepayment (โปะบ้าน) ================= */
  FH.PREPAY_DEFAULTS = { f: { bal: '2,450,000', rate: '3.50', years: '14', pay: '18,500', extra: '3,000', lump: '0' } };
  /** Level monthly payment that clears `bal` in the remaining years (rounded up to whole baht); 0 if inputs are missing. */
  FH.prepayAutoPay = f => {
    const bal = num(f.bal), rate = num(f.rate), m = Math.round(Math.min(40, num(f.years)) * 12);
    if (!bal || !m) return 0;
    const i = rate / 1200;
    return Math.ceil(i ? bal * i / (1 - Math.pow(1 + i, -m)) : bal / m);
  };

  function runSchedule(bal, rate, pay, maxMonths = 720) {
    let b = bal, it = 0, m = 0;
    const years = [], balances = [bal];
    let yPrin = 0, yInt = 0;
    while (b > 0.5 && m < maxMonths) {
      const i = b * rate / 1200;
      const p = Math.min(pay, b + i);
      const prin = p - i;
      if (prin <= 0) return null; // payment never covers interest
      b = Math.max(0, b - prin); it += i; m++;
      yPrin += prin; yInt += i;
      if (m % 12 === 0 || b <= 0.5) {
        years.push({ year: Math.ceil(m / 12), principal: yPrin, interest: yInt, balance: b });
        balances.push(b);
        yPrin = 0; yInt = 0;
      }
    }
    return b > 0.5 ? null : { months: m, interest: it, years, balances };
  }

  FH.calcPrepay = s => {
    const f = s.f;
    const bal = num(f.bal), rate = num(f.rate), pay = num(f.pay), extra = num(f.extra), lump = num(f.lump);
    const minPay = bal * rate / 1200;
    const base = bal && pay ? runSchedule(bal, rate, pay) : null;
    const plan = bal && pay ? runSchedule(Math.max(0, bal - lump), rate, pay + extra) : null;
    return {
      bal, rate, pay, extra, lump, minPay, base, plan,
      termMonths: Math.round(Math.min(40, num(f.years)) * 12),
      ok: !!(base && plan),
      saved: base && plan ? base.interest - plan.interest : 0,
      monthsSaved: base && plan ? base.months - plan.months : 0
    };
  };

  /* ================= Home-loan interest tax deduction ================= */
  FH.TAX_DEFAULTS = { f: { income: '780,000', other: '30,000', interest: '85,000', borrowers: '1' } };
  // Thai personal income tax brackets (net income)
  FH.TAX_BRACKETS = [[150000, 0], [300000, 0.05], [500000, 0.10], [750000, 0.15], [1000000, 0.20], [2000000, 0.25], [5000000, 0.30], [Infinity, 0.35]];
  FH.HOME_INTEREST_CAP = 100000;

  const taxOf = net => {
    let tax = 0, prev = 0, marginal = 0;
    for (const [cap, r] of FH.TAX_BRACKETS) {
      if (net > prev) { tax += (Math.min(net, cap) - prev) * r; marginal = r; }
      prev = cap;
    }
    return { tax, marginal };
  };

  FH.calcTax = s => {
    const f = s.f;
    const income = num(f.income), other = num(f.other), interest = num(f.interest);
    const n = Math.min(10, Math.max(1, Math.round(num(f.borrowers)) || 1));
    const expense = Math.min(income * 0.5, 100000), personal = 60000;
    const netBefore = Math.max(0, income - expense - personal - other);
    const deduction = Math.min(interest, FH.HOME_INTEREST_CAP) / n;
    const netAfter = Math.max(0, netBefore - deduction);
    const before = taxOf(netBefore), after = taxOf(netAfter);
    return {
      income, other, interest, n, expense, personal, netBefore, deduction, netAfter,
      taxBefore: before.tax, taxAfter: after.tax, saved: before.tax - after.tax, marginal: before.marginal,
      capped: interest > FH.HOME_INTEREST_CAP
    };
  };
})();
