// ui.js — all DOM screens, HUD helpers and touch widgets.
import { symbolDataURL, SYMBOLS_UI } from './symbols.js';

const $ = (id) => document.getElementById(id);

const ICON = {
  key: '<svg viewBox="0 0 24 24" width="26" height="26"><circle cx="8.5" cy="8.5" r="4.2" fill="none" stroke="#d9b23a" stroke-width="2"/><path d="M11.6 11.6 L20 20 M17.2 17.2 L20 20" stroke="#d9b23a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  evidence: '<svg viewBox="0 0 24 24" width="26" height="26"><rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="#b8c6d8" stroke-width="1.8"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#b8c6d8" stroke-width="1.6" stroke-linecap="round"/></svg>',
  tool: '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M9 3h6l2 6v12H7V9z" fill="none" stroke="#cfc6b4" stroke-width="1.8"/><path d="M12 9v9" stroke="#f0d79a" stroke-width="2"/></svg>',
  file: '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M6 3h8l4 4v14H6z" fill="none" stroke="#d8b06a" stroke-width="1.8"/><path d="M14 3v4h4" fill="none" stroke="#d8b06a" stroke-width="1.8"/></svg>',
};

const SCREENS = ['scr-loading', 'scr-start', 'scr-chars', 'scr-settings', 'scr-pause',
  'scr-clues', 'scr-inventory', 'scr-dial', 'scr-keypad', 'scr-choice', 'scr-caught', 'scr-end', 'scr-credits'];

export const UI = {
  el: {},
  dialSel: ['moon', 'sun', 'hand', 'eye'],
  code: '',
  onDial: null,
  onKey: null,

  init(h) {
    const ids = ['hud', 'objectiveText', 'toast', 'subtitle', 'prompt', 'promptText', 'dirArrow',
      'joy', 'joyKnob', 'btnInteract', 'btnRun', 'btnCrouch', 'btnAbility', 'btnPause',
      'hidebar', 'btnUnhide', 'flash', 'tab-quests', 'tab-evidence', 'tab-symbols',
      'invgrid', 'invDetail', 'invXp', 'btnBag', 'xpChip', 'btnTorch', 'btnBottle', 'btnView',
      'dials', 'dialErr', 'btnDialOk', 'btnDialClose', 'keypad', 'codeView', 'keyErr',
      'starewrap', 'starefill', 'starelabel', 'pickwrap', 'pickfill', 'picklabel',
      'choiceTitle', 'choiceOpts', 'invActions',
      'btnKeyClose', 'endStats', 'btnContinue', 'btnStartGame'];
    for (const id of ids) this.el[id] = $(id);
    this.h = h;

    $('btnNew').onclick = () => h.onNew();
    this.el['btnContinue'].onclick = () => h.onContinue();
    $('btnSettingsFromMenu').onclick = () => h.onSettings();
    $('btnSettingsClose').onclick = () => h.onSettingsClose();
    $('btnCredits').onclick = () => this.show('scr-credits');
    $('btnCreditsClose').onclick = () => this.show('scr-settings');
    $('btnBackMenu').onclick = () => h.onBack();
    this.el['btnStartGame'].onclick = () => h.onStart();
    document.querySelectorAll('.charcard').forEach((c) => {
      c.onclick = () => {
        document.querySelectorAll('.charcard').forEach((x) => x.classList.remove('sel'));
        c.classList.add('sel');
        this.el['btnStartGame'].disabled = false;
        h.onPickChar(c.dataset.char);
      };
    });
    $('btnPause').onclick = () => h.onPause();
    $('btnResume').onclick = () => h.onResume();
    $('btnCluesFromPause').onclick = () => h.onClues();
    $('btnSettingsFromPause').onclick = () => h.onSettings();
    $('btnMenuFromPause').onclick = () => h.onMenu();
    $('btnCluesClose').onclick = () => h.onResume();
    document.querySelectorAll('.tab').forEach((t) => {
      t.onclick = () => {
        document.querySelectorAll('.tab').forEach((x) => x.classList.remove('on'));
        t.classList.add('on');
        ['quests', 'evidence', 'symbols'].forEach((k) => {
          $('tab-' + k).classList.toggle('hidden', k !== t.dataset.tab);
        });
      };
    });

    this.el.btnBag.onclick = () => h.onBag();
    this.el.btnTorch.onclick = () => h.onTorch();
    this.el.btnView.onclick = () => h.onView();
    this.el.btnBottle.onclick = () => h.onThrow();
    $('btnBagFromPause').onclick = () => h.onBag();
    $('btnInvClose').onclick = () => h.onResume();
    this.el.btnInteract.onclick = () => h.onInteract();
    this.el.btnAbility.onclick = () => h.onAbility();
    this.el.btnCrouch.onclick = () => h.onCrouch();
    this.el.btnRun.onclick = () => h.onRun();
    this.el.btnUnhide.onclick = () => h.onUnhide();
    $('btnRetry').onclick = () => h.onRetry();
    $('btnEndMenu').onclick = () => h.onMenu();

    // dial
    this.buildDial();
    this.el.btnDialOk.onclick = () => {
      const ok = this.onDial && this.onDial(this.dialSel.slice());
      if (!ok) { this.el.dialErr.textContent = 'الترتيب مش صح. جرّب تاني.'; }
    };
    this.el.btnDialClose.onclick = () => h.onDialClose();

    // keypad
    const kp = this.el.keypad;
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].forEach((k) => {
      const b = document.createElement('button');
      b.textContent = k;
      b.onclick = () => this.pressKey(k);
      kp.appendChild(b);
    });
    this.el.btnKeyClose.onclick = () => h.onKeyClose();

    // settings values
    const s = this.settings || {};
    $('setSens').value = s.sens ?? 1;
    $('setVol').value = s.vol ?? 0.9;
    $('setQuality').value = s.quality ?? 'mid';
    $('setVib').checked = s.vib ?? true;
    $('setFlash').checked = s.flash ?? false;
    $('setBtn').value = s.btnSize ?? 1;
    $('setHand').value = s.hand ?? 'right';
    $('setMusic').value = s.music ?? 0.6;
    $('setSfx').value = s.sfx ?? 1;
    $('setSudden').checked = s.sudden ?? false;
    const fire = () => h.onSettingsChange(this.readSettings());
    ['setSens', 'setVol', 'setQuality', 'setVib', 'setFlash', 'setBtn', 'setHand', 'setMusic', 'setSfx', 'setSudden'].forEach((id) => {
      $(id).oninput = fire; $(id).onchange = fire;
    });
  },

  readSettings() {
    return {
      sens: parseFloat($('setSens').value),
      vol: parseFloat($('setVol').value),
      quality: $('setQuality').value,
      vib: $('setVib').checked,
      flash: $('setFlash').checked,
      btnSize: parseFloat($('setBtn').value),
      hand: $('setHand').value,
      music: parseFloat($('setMusic').value),
      sfx: parseFloat($('setSfx').value),
      sudden: $('setSudden').checked,
    };
  },
  applySettings(s) { this.settings = s; },

  show(id) {
    for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  },
  showHud(on) { this.el.hud.classList.toggle('hidden', !on); },
  hudVisible() { return !this.el.hud.classList.contains('hidden'); },

  toast(msg, ms = 2600) {
    const t = this.el.toast;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => t.classList.remove('on'), ms);
  },
  subtitle(msg, ms = 4200) {
    const s = this.el.subtitle;
    s.textContent = msg;
    s.classList.add('on');
    clearTimeout(this._st);
    this._st = setTimeout(() => s.classList.remove('on'), ms);
  },
  objective(txt) { this.el.objectiveText.textContent = txt; },
  prompt(txt) {
    const p = this.el.prompt;
    const b = this.el.btnInteract;
    if (!txt) {
      p.classList.add('hidden'); b.classList.add('hidden');
      b.classList.remove('hot'); return;
    }
    this.el.promptText.textContent = txt;
    p.classList.remove('hidden');
    b.classList.remove('hidden');
    b.classList.add('hot');
    b.innerHTML = `<span class="ico"><svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="8" fill="none" stroke="#f0d9b5" stroke-width="1.8"/><path d="M12 8v8M8 12h8" stroke="#f0d9b5" stroke-width="1.8" stroke-linecap="round"/></svg></span><span class="lbl">تفاعل</span><span class="sub">${txt}</span>`;
  },
  hint(txt) {
    const h = $('hintBar');
    if (!txt) { h.classList.add('hidden'); return; }
    h.textContent = txt; h.classList.remove('hidden');
  },
  dirArrow(angle, dist) {
    const a = this.el.dirArrow;
    if (angle === null) { a.classList.add('hidden'); return; }
    a.classList.remove('hidden');
    a.style.transform = `rotate(${angle}rad)`;
    a.textContent = '▲';
  },
  flash(alpha) {
    this.el.flash.style.background = `rgba(150,20,20,${alpha})`;
  },

  torch(on) { this.el.btnTorch.classList.toggle('on', !!on); },
  bottle(show) { this.el.btnBottle.classList.toggle('hidden', !show); },
  setXp(xp) {
    const t = xp + ' نقطة';
    if (this.el.xpChip) this.el.xpChip.textContent = t;
    if (this.el.invXp) this.el.invXp.textContent = t;
  },

  invActions(actions) {
    const box = this.el.invActions;
    if (!box) return;
    box.innerHTML = '';
    (actions || []).forEach((a) => {
      const b = document.createElement('button');
      b.className = 'btn ghost';
      b.textContent = a.label;
      b.onclick = () => { if (this.h.onInvAction) this.h.onInvAction(a.id); };
      box.appendChild(b);
    });
  },

  choice(title, opts) {
    this.el.choiceTitle.textContent = title;
    const box = this.el.choiceOpts;
    box.innerHTML = '';
    (opts || []).forEach((o) => {
      const b = document.createElement('button');
      b.className = 'btn ' + (o.danger ? 'danger' : 'primary');
      b.textContent = o.label;
      b.onclick = () => { if (this.h.onChoice) this.h.onChoice(o.id); };
      box.appendChild(b);
    });
    this.show('scr-choice');
  },
  closeChoice() { this.show(null); },

  stare(frac, danger, label) {
    const w = this.el.starewrap;
    if (!w) return;
    if (frac === null) { w.classList.add('hidden'); return; }
    w.classList.remove('hidden');
    w.classList.toggle('break', !!danger);
    this.el.starefill.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%';
    if (label) this.el.starelabel.textContent = label;
  },
  pick(frac) {
    const w = this.el.pickwrap;
    if (!w) return;
    if (frac === null) { w.classList.add('hidden'); return; }
    w.classList.remove('hidden');
    this.el.pickfill.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%';
  },

  inventory(items, xp) {
    this.setXp(xp);
    const g = this.el.invgrid;
    g.innerHTML = '';
    this.invActions([]);
    if (!items.length) {
      g.innerHTML = '<div class="empty">مفيش حاجة في المخزون لسه.</div>';
      this.el.invDetail.textContent = 'دوس على أي حاجة تشوف وصفها.';
      return;
    }
    items.forEach((it) => {
      const b = document.createElement('button');
      b.className = 'invitem' + (it.used ? ' used' : '');
      b.innerHTML = `<span class="ic">${ICON[it.type] || ICON.tool}</span>
        <span class="nm">${it.title}</span>
        ${it.used ? '<span class="badge">استُخدم</span>' : ''}`;
      b.onclick = () => {
        g.querySelectorAll('.invitem').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        this.el.invDetail.innerHTML = `<b>${it.title}</b><div>${it.desc}</div>`
          + (it.used ? '<div class="usednote">العنصر ده استُخدم خلاص.</div>' : '');
        if (this.h.onClick) this.h.onClick();
      };
      g.appendChild(b);
    });
    const first = items[0];
    this.el.invDetail.innerHTML = `<b>${first.title}</b><div>${first.desc}</div>`;
  },

  clues(state) {
    const q = this.el['tab-quests'];
    q.innerHTML = '';
    state.quests.forEach((x) => {
      const d = document.createElement('div');
      d.className = 'qitem' + (x.done ? ' done' : '');
      d.innerHTML = `<span class="qmark">${x.done ? '✔' : '○'}</span><span>${x.text}</span>`;
      q.appendChild(d);
    });
    if (!state.quests.length) q.innerHTML = '<div class="empty">مفيش مهام.</div>';

    const ev = this.el['tab-evidence'];
    ev.innerHTML = '';
    if (!state.evidence.length) ev.innerHTML = '<div class="empty">لسه مجمعتش أدلة.</div>';
    state.evidence.forEach((e) => {
      const d = document.createElement('div');
      d.className = 'ev';
      d.innerHTML = `<div><div class="t">${e.title}</div><div class="d">${e.desc}</div></div>`;
      ev.appendChild(d);
    });

    const sy = this.el['tab-symbols'];
    sy.innerHTML = '';
    if (!state.symbols.length) sy.innerHTML = '<div class="empty">لسه ملقيتش رموز.</div>';
    state.symbols.forEach((s) => {
      const d = document.createElement('div');
      d.className = 'symrow';
      d.innerHTML = `<img class="g" src="${symbolDataURL(s.key, 64)}" width="34" height="34" alt="" />
        <div><b>${s.name}</b> — الرقم ${s.order}<div class="d">${s.where}</div></div>`;
      sy.appendChild(d);
    });
  },

  buildDial() {
    const box = this.el.dials;
    box.innerHTML = '';
    this.dialSlots = [];
    for (let i = 0; i < 4; i++) {
      const b = document.createElement('button');
      b.className = 'dial';
      b.onclick = () => {
        const order = ['moon', 'sun', 'hand', 'eye'];
        const cur = order.indexOf(this.dialSel[i]);
        this.dialSel[i] = order[(cur + 1) % 4];
        this.renderDial();
        if (this.h.onClick) this.h.onClick();
      };
      box.appendChild(b);
      this.dialSlots.push(b);
    }
    this.renderDial();
  },
  renderDial() {
    this.dialSlots.forEach((b, i) => {
      const k = this.dialSel[i];
      b.innerHTML = `<img src="${symbolDataURL(k, 72)}" width="42" height="42" alt="${SYMBOLS_UI[k].name}" />`;
    });
  },
  openDial() { this.el.dialErr.textContent = ''; this.show('scr-dial'); },
  closeDial() { this.el.dialErr.textContent = ''; this.show(null); },

  setCode(str) {
    this.code = str;
    const cells = [];
    for (let i = 0; i < 3; i++) cells.push(str[i] || '—');
    this.el.codeView.textContent = cells.join(' ');
  },
  openKeypad() { this.code = ''; this.el.keyErr.textContent = ''; this.setCode(''); this.show('scr-keypad'); },
  pressKey(k) {
    if (k === '⌫') this.code = this.code.slice(0, -1);
    else if (k === '✓') { if (this.onKey) this.onKey(this.code); }
    else if (this.code.length < 3) this.code += k;
    this.setCode(this.code);
    if (this.h.onClick) this.h.onClick();
    if (this.code.length === 3 && this.onKey) setTimeout(() => this.onKey(this.code), 220);
  },
  keyError() { this.el.keyErr.textContent = 'الكود غلط.'; this.code = ''; this.setCode(''); },

  end(stats) {
    const box = this.el.endStats;
    box.innerHTML = '';
    stats.forEach(([k, v]) => {
      const d = document.createElement('div');
      d.innerHTML = `<span>${k}</span><b>${v}</b>`;
      box.appendChild(d);
    });
    this.show('scr-end');
  },
};
