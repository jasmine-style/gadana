// ui.js — all DOM screens, HUD helpers and touch widgets.
import { symbolDataURL, SYMBOLS_UI } from './symbols.js';

const $ = (id) => document.getElementById(id);

const SCREENS = ['scr-loading', 'scr-start', 'scr-chars', 'scr-settings', 'scr-pause',
  'scr-clues', 'scr-dial', 'scr-keypad', 'scr-caught', 'scr-end'];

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
      'dials', 'dialErr', 'btnDialOk', 'btnDialClose', 'keypad', 'codeView', 'keyErr',
      'btnKeyClose', 'endStats', 'btnContinue', 'btnStartGame'];
    for (const id of ids) this.el[id] = $(id);
    this.h = h;

    $('btnNew').onclick = () => h.onNew();
    this.el['btnContinue'].onclick = () => h.onContinue();
    $('btnSettingsFromMenu').onclick = () => h.onSettings();
    $('btnSettingsClose').onclick = () => h.onSettingsClose();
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
    const fire = () => h.onSettingsChange(this.readSettings());
    ['setSens', 'setVol', 'setQuality', 'setVib', 'setFlash'].forEach((id) => {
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
    if (!txt) { p.classList.add('hidden'); this.el.btnInteract.classList.add('hidden'); return; }
    this.el.promptText.textContent = txt;
    p.classList.remove('hidden');
    this.el.btnInteract.classList.remove('hidden');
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
