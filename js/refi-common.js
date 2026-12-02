/* FinHome — UI for the 6-year page (refinance-6y.html): hidden costs 1–6 with ฟรี / ไม่ฟรี toggles, page tabs, hints.
   (refinance.html builds the same list per offer card in refinance.js.) */
(function () {
  'use strict';
  const { $, $$, esc } = FH;
  const chevron = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';
  const PCT_FEES = Object.keys(FH.FEE_PCT);
  const ITEMS = FH.COST_DEFS.filter(([k]) => k !== 'penalty');
  const fmtPct = v => (Math.round(v * 1000) / 1000).toString();
  const isFree = (s, k) => s.paidBy[k] === 'bank' || (k !== 'mrta' && s.on[k] === false);

  const money = (k, label, ph) => `<label class="field"><span class="sr-only">${esc(label)} (บาท)</span><span class="field__box"><span class="field__affix">฿</span>` +
    `<input inputmode="numeric" data-k="${k}" data-fmt="money" data-cost${ph ? ` placeholder="${ph}"` : ''}></span></label>`;
  const pctPair = (k, label) => `<div class="fee-pair">
      <label class="field"><span class="sr-only">${esc(label)} (% ของยอดกู้)</span><span class="field__box"><input inputmode="decimal" data-k="${k}Pct" data-cost><span class="field__suffix">%</span></span></label>
      ${money(k, label)}</div>`;

  FH.refiUI = {
    /** Render hidden costs 1–6 (+ the old-loan penalty amount, shown when its switch is on) into `el`. */
    buildCostRows(el) {
      el.innerHTML = ITEMS.map(([k, label, hint], n) => {
        let body;
        if (PCT_FEES.includes(k)) body = pctPair(k, label);
        else if (k === 'mrta') body = `
          <label class="paidby"><input type="checkbox" data-mrta-on><span>ทำประกัน MRTA</span></label>
          <div class="fee-item__body" data-mrta-body>
            <div data-dim>${money('mrta', label)}</div>
            <span class="field__hint">${esc(hint)}</span>
            <div class="grid-2 grid-2--12">
              <label class="field"><span class="field__label">เพศ</span><span class="select"><select data-k="gender"><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></select>${chevron}</span></label>
              <label class="field"><span class="field__label">อายุ</span><span class="field__box"><input inputmode="numeric" data-k="age"><span class="field__suffix">ปี</span></span></label>
            </div>
          </div>`;
        else body = money(k, label, k === 'other' ? '0' : '');
        return `
        <div class="fee-item" data-fee-item="${k}">
          <div class="fee-item__head"><span class="fee-item__label"><b>${n + 1}.</b> ${esc(label)}${k === 'mrta' ? FH.infoButton('mrta', 'ประกัน MRTA คืออะไร?') : ''}</span>
            <div class="free-tg" role="group" aria-label="${esc(label)}: ฟรีหรือไม่ฟรี"><button type="button" data-free-k="${k}" data-free="1">ฟรี</button><button type="button" data-free-k="${k}" data-free="0">ไม่ฟรี</button></div>
            <span class="fee-item__none" data-fee-none hidden>ไม่ทำ</span></div>
          <div class="fee-item__body">${body}</div>
        </div>`;
      }).join('') + `
        <div class="fee-item" data-fee-item="penalty">
          <div class="fee-item__head"><span class="fee-item__label">ค่าปรับสัญญาเดิม</span></div>
          <div class="fee-item__body">${money('penalty', 'ค่าปรับสัญญาเดิม')}<span class="field__hint">เว้นว่าง = ประมาณ 3% ของยอดหนี้ · รวมเงินที่ธนาคารเดิมเคยออกให้และต้องคืน · เปิด/ปิดที่สวิตช์ "สัญญาเดิมยังไม่พ้นระยะห้ามไถ่ถอน"</span></div>
        </div>`;
    },

    /** Sync toggles, disabled inputs and placeholders (auto amounts / %) with the state. */
    syncCostRows(s, r) {
      ITEMS.forEach(([k]) => {
        const item = $(`[data-fee-item="${k}"]`), none = k === 'mrta' && !s.on.mrta, free = isFree(s, k) && !none;
        item.classList.toggle('is-free', free);
        $$('[data-free]', item).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.free === '1') === isFree(s, k))));
        $('.free-tg', item).hidden = none;
        $('[data-fee-none]', item).hidden = !none;
        if (k === 'mrta') {
          $('[data-mrta-on]', item).checked = !!s.on.mrta;
          $('[data-mrta-body]', item).hidden = none;
          $('input[data-k="mrta"]', item).disabled = free;
        } else $$('input', item).forEach(el => { el.disabled = free; });
        const amt = $(`input[data-k="${k}"]`, item);
        if (amt) amt.placeholder = Math.round(r.val(k)).toLocaleString('en-US');
        if (PCT_FEES.includes(k)) {
          const p = $(`input[data-k="${k}Pct"]`, item);
          p.placeholder = s.f[k] !== '' ? (r.bal ? fmtPct(r.val(k) / r.bal * 100) : '—') : fmtPct(FH.feePct(s.f[k + 'Pct'], FH.FEE_PCT[k]));
        }
      });
      const pen = $('[data-fee-item="penalty"]');
      pen.hidden = !s.on.penalty;
      $('input[data-k="penalty"]', pen).placeholder = Math.round(r.val('penalty')).toLocaleString('en-US');
      // every [data-toggle="penalty"] switch on the page shows the same state
      $$('[data-toggle]').forEach(b => b.setAttribute('aria-checked', String(!!s.on[b.dataset.toggle])));
    },

    costTotalText: r => FH.baht(r.costs) + (r.waivedTotal ? ' (+ ฟรี ' + FH.baht(r.waivedTotal) + ')' : ''),

    /** Toggle / checkbox handlers; typing a % clears the amount and vice versa (runs before the field binding). */
    bindCostEvents(s, render) {
      document.addEventListener('input', e => {
        const el = e.target, k = el.dataset && el.dataset.k;
        if (!k || !el.hasAttribute('data-cost')) return;
        const pk = k.replace(/Pct$/, '');
        if (PCT_FEES.includes(pk)) {
          const other = k === pk ? pk + 'Pct' : pk;
          s.f[other] = '';
          const oEl = $(`input[data-k="${other}"]`);
          if (oEl) oEl.value = '';
        }
        if (k === 'mrta') s.mrtaMode = el.value.trim() ? 'manual' : 'estimate';
      }, true);
      document.addEventListener('click', e => {
        const tg = e.target.closest('[data-toggle]');
        if (tg) { const k = tg.dataset.toggle; s.on[k] = !s.on[k]; render(); return; }
        const fb = e.target.closest('[data-free-k]');
        if (fb) {
          const k = fb.dataset.freeK;
          s.paidBy[k] = fb.dataset.free === '1' ? 'bank' : 'me';
          if (k !== 'mrta') s.on[k] = true; // an old "off" switch is replaced by the ฟรี state
          render();
        }
      });
      document.addEventListener('change', e => {
        if (e.target.matches && e.target.matches('[data-mrta-on]')) { s.on.mrta = e.target.checked; render(); }
      });
    },

    /** Keep the page tabs carrying the current inputs. */
    syncPageTabs(s) {
      $$('[data-page-tab]').forEach(a => { a.href = FH.toolUrl(a.dataset.pageTab, s); });
    },

    hints(s, r) {
      const ph = $('#payHint');
      if (ph) {
        ph.hidden = !(r.bal && r.underwater);
        ph.textContent = 'ค่างวดต่ำกว่าดอกเบี้ยต่อเดือน หนี้จะไม่ลดลง ผลเปรียบเทียบอาจไม่ถูกต้อง ตรวจสอบยอดหนี้และค่างวดอีกครั้ง';
      }
      const nb = $('#newBankHint');
      if (nb) {
        const same = s.f.bank === s.f.newBank;
        nb.hidden = !same;
        nb.textContent = same ? 'ธนาคารใหม่เป็นธนาคารเดียวกับธนาคารปัจจุบัน — การขอลดดอกเบี้ยกับธนาคารเดิมคือ Retention' : '';
      }
    }
  };
})();
