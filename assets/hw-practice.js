/* hw-practice.js — движок грамматических домашек (Алёна: Be or Do?, Been There, Going There).
   Части: sort (две кнопки), choose (пропуск + варианты), pick (одно верное предложение),
   type (написать предложение), dialog (диалог с пропусками).
   ПРОГРЕСС СОХРАНЯЕТСЯ в localStorage этого браузера: все ответы записываются в журнал и
   при повторном открытии страницы проигрываются заново; недописанный текст тоже сохраняется.
   Подключение:
     <div id="bar"></div> <div id="parts"></div> <div id="hw-send"></div>
     <button id="copyBtn"></button> <textarea id="copyBox" hidden></textarea>
     <script src="../../assets/hw-submit.js"></script><script src="../../assets/hw-practice.js"></script>
     HWP.run({student, homework, title, parts:[...], tags:{key:[label,color]}, navPre:[[id,label]]});
*/
(function () {
  const $ = s => document.querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let REPLAY = false;
  const bump = e => { if (REPLAY) return; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  /* ---------- answer checking: short/long forms, case, punctuation, missing apostrophes ---------- */
  function base(s) {
    return (' ' + s.toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.?!,;:]/g, ' ') + ' ')
      .replace(/\bwon'?t\b/g, 'will not').replace(/\bcan'?t\b/g, 'can not').replace(/\bcannot\b/g, 'can not')
      .replace(/\b(is|are|was|were|do|does|did|have|has|had)n'?t\b/g, '$1 not')
      .replace(/\bim\b/g, 'i am').replace(/\b(i|you|we|they)ve\b/g, '$1 have').replace(/\b(you|we|they)re\b/g, '$1 are').replace(/^ ll $/, ' will ').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will')
      .replace(/\s+/g, ' ').trim();
  }
  function variants(s) { const b = base(s); return b.includes("'s") ? [b.replace(/'s\b/g, ' is'), b.replace(/'s\b/g, ' has')].map(x => x.replace(/\s+/g, ' ').trim()) : [b]; }
  function same(v, list) { const a = variants(v); return list.some(x => variants(x).some(y => a.includes(y))); }

  /* ---------- storage ---------- */
  let KEY = '', ST = { log: [], drafts: {} };
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.log)) ST = { log: v.log, drafts: v.drafts || {} }; } catch (e) {} };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };

  window.HWP = { same, run };

  function run(cfg) {
    KEY = 'hwp-' + cfg.homework;
    load();
    const PARTS = cfg.parts, TAGS = cfg.tags || {};
    const D = {}, LAST = {}, ACT = {};
    const first = (pid, i, q, a, correct, ok) => { (D[pid] ||= []); if (!D[pid][i]) D[pid][i] = { q, a, correct, ok }; LAST[pid + ':' + i] = a; };
    const log = (pid, i, v) => { if (REPLAY) return; ST.log.push([pid, i, v]); save(); };
    const tagHtml = k => TAGS[k] ? `<div class="fb" style="color:${TAGS[k][1]}">${TAGS[k][0]}</div>` : '';
    const tagColor = k => TAGS[k] ? TAGS[k][1] : 'var(--ok)';

    PARTS.forEach((P, pi) => {
      const s = el('section'); s.id = P.id;
      s.innerHTML = `<div class="sh"><span class="no-">Part ${pi + 1}</span><h2>${P.title}</h2></div><p class="inst">${P.inst}</p><div class="body"></div><div class="score" id="sc-${P.id}"></div>`;
      const body = s.querySelector('.body');
      const rows = [];

      if (P.type === 'sort') {
        body.className = 'body sort';
        P.items.forEach(([t, f], i) => {
          const plain = t.replace(/[\[\]]/g, '');
          const r = el('div', 'si ' + f, `<span class="t">${t.replace(/\[([^\]]+)\]/, '<u>$1</u>')}</span><span class="bt">${P.choices.map(([k, lab, col]) => `<button style="--c:${col}" data-f="${k}">${lab}</button>`).join('')}</span><span class="tag" style="--c:${P.choices.find(c => c[0] === f)[2]}">${P.choices.find(c => c[0] === f)[1]}</span>`);
          r.querySelectorAll('.bt button').forEach(b => b.onclick = () => ACT[P.id](i, b.dataset.f));
          rows.push(r); body.append(r);
        });
        ACT[P.id] = (i, v) => {
          const [t, f] = P.items[i], r = rows[i]; if (r.classList.contains('ok')) return;
          const b = r.querySelector(`.bt button[data-f="${v}"]`); if (!b) return;
          const lab = k => P.choices.find(c => c[0] === k)[1];
          log(P.id, i, v); first(P.id, i, t.replace(/[\[\]]/g, ''), lab(v), lab(f), v === f);
          if (v === f) r.classList.add('ok'); else { b.classList.add('no'); bump(r); }
        };
      }

      if (P.type === 'choose' || P.type === 'pick') {
        body.className = 'body ch' + (P.type === 'pick' ? ' pick' : '');
        P.items.forEach((it, i) => {
          const pick = P.type === 'pick';
          const t = pick ? 'Sentence ' + (i + 1) : it[0], opts = pick ? it[0] : it[1], f = pick ? it[1] : it[2], right = opts[0];
          const r = el('div', 'ci', pick
            ? `<div class="t">${t}</div><div class="opts">${shuffle(opts).map(o => `<button>${o}</button>`).join('')}</div><div class="ans">${right}</div>`
            : `<div class="t">${t.replace('___', `<span class="gap">${right}</span>`)}</div><div class="opts">${shuffle(opts).map(o => `<button>${o}</button>`).join('')}</div>${tagHtml(f)}`);
          r.style.setProperty('--c', tagColor(f));
          r.querySelectorAll('.opts button').forEach(b => b.onclick = () => ACT[P.id](i, b.textContent));
          rows.push(r); body.append(r);
        });
        ACT[P.id] = (i, v) => {
          const it = P.items[i], r = rows[i]; if (r.classList.contains('ok')) return;
          const pick = P.type === 'pick', opts = pick ? it[0] : it[1], right = opts[0];
          const b = [...r.querySelectorAll('.opts button')].find(x => x.textContent === v); if (!b) return;
          log(P.id, i, v); first(P.id, i, pick ? opts.join(' / ') : it[0], v, right, v === right);
          if (v === right) r.classList.add('ok'); else { b.classList.add('no'); bump(b); }
        };
      }

      if (P.type === 'type') {
        body.className = 'body ty';
        const tries = {};
        P.items.forEach(([p, acc, f], i) => {
          const r = el('div', 'ti', `<div class="p">${p}</div><input autocomplete="off" spellcheck="false" aria-label="${esc(p.replace(/<[^>]+>/g, ''))}"><div class="btns"><button class="sbtn">Check</button></div><div class="hint" hidden></div>`);
          const inp = r.querySelector('input'), dk = P.id + ':' + i;
          if (ST.drafts[dk]) inp.value = ST.drafts[dk];
          r.querySelector('.sbtn').onclick = () => { const v = inp.value.trim(); if (v) ACT[P.id](i, v); };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const v = inp.value.trim(); if (v) ACT[P.id](i, v); } });
          inp.addEventListener('input', () => { r.classList.remove('no'); ST.drafts[dk] = inp.value; save(); });
          rows.push(r); body.append(r);
        });
        ACT[P.id] = (i, v) => {
          const [p, acc, f] = P.items[i], r = rows[i]; if (r.classList.contains('ok')) return;
          const inp = r.querySelector('input'), hint = r.querySelector('.hint');
          inp.value = v; const ok = same(v, acc); tries[i] = (tries[i] || 0) + 1;
          log(P.id, i, v); first(P.id, i, p.replace(/<[^>]+>/g, ''), v, acc[0], ok); LAST[P.id + ':' + i] = v;
          r.classList.toggle('ok', ok); r.classList.toggle('no', !ok);
          if (ok) { hint.hidden = true; inp.readOnly = true; r.querySelector('.btns').innerHTML = ''; }
          else { hint.hidden = false; hint.innerHTML = tries[i] < 2 ? (P.hint ? P.hint(f) : 'Not quite. Try again.') : `Answer: <b>${acc[0]}</b>`; bump(inp); }
        };
      }

      if (P.type === 'dialog') {
        body.className = 'body dlg';
        let gi = 0; P.gaps = [];
        P.lines.forEach(([w, t]) => {
          const html = t.replace(/\{([^}]+)\}/g, (m, inner) => { P.gaps.push({ acc: inner.split('|'), line: t }); const n = gi++; return `<input class="g" data-g="${n}" autocomplete="off" spellcheck="false" aria-label="gap ${n + 1}">`; });
          const who = P.who[w];
          body.append(el('div', 'dl', `<span class="who" style="color:${who[1]}">${who[0]}</span><span>${html}</span>`));
        });
        const ctl = el('div', 'ctl', `<button class="sbtn">Check</button><button class="sbtn l">Show answers</button>`);
        s.querySelector('.score').before(ctl);
        const inputs = [...body.querySelectorAll('.g')];
        const q = g => g.line.replace(/\{([^}]+)\}/g, '___');
        inputs.forEach(inp => { const dk = P.id + ':' + inp.dataset.g; if (ST.drafts[dk]) inp.value = ST.drafts[dk]; inp.addEventListener('input', () => { inp.classList.remove('no'); ST.drafts[dk] = inp.value; save(); }); });
        const [chk, show] = ctl.querySelectorAll('button');
        chk.onclick = () => inputs.forEach(inp => { const v = inp.value.trim(); if (v && !inp.classList.contains('ok')) ACT[P.id](+inp.dataset.g, v); });
        show.onclick = () => inputs.forEach(inp => { if (!inp.classList.contains('ok')) ACT[P.id](+inp.dataset.g, '\u0000show'); });
        ACT[P.id] = (i, v) => {
          const g = P.gaps[i], inp = inputs[i]; if (inp.classList.contains('ok')) return;
          log(P.id, i, v);
          if (v === '\u0000show') { if (!(D[P.id] || [])[i]) first(P.id, i, q(g), '(shown)', g.acc[0], false); inp.value = g.acc[0]; inp.classList.add('ok'); inp.classList.remove('no'); inp.readOnly = true; return; }
          inp.value = v; const ok = same(v, g.acc);
          first(P.id, i, q(g), v, g.acc[0], ok); LAST[P.id + ':' + i] = v;
          inp.classList.toggle('ok', ok); inp.classList.toggle('no', !ok); if (ok) inp.readOnly = true;
        };
      }
      const act = ACT[P.id];
      ACT[P.id] = (i, v) => { act(i, v); score(P); updBar(); };
      $('#parts').append(s);
    });

    const total = P => P.type === 'dialog' ? P.gaps.length : P.items.length;
    const right1 = P => (D[P.id] || []).filter(x => x && x.ok).length;
    const done = P => (D[P.id] || []).filter(Boolean).length;
    function score(P) { const d = done(P); $('#sc-' + P.id).textContent = d ? `Right the first time: ${right1(P)} / ${total(P)}` : ''; }
    function updBar() {
      $('#bar').innerHTML = (cfg.navPre || []).map(([id, l]) => `<a href="#${id}">${l}</a>`).join('') +
        PARTS.map((P, i) => `<a href="#${P.id}" class="${done(P) >= total(P) ? 'done' : ''}">Part ${i + 1}</a>`).join('') + `<a href="#finish">Send</a>`;
    }

    /* replay saved answers */
    REPLAY = true;
    ST.log.forEach(([pid, i, v]) => { try { ACT[pid] && ACT[pid](i, v); } catch (e) {} });
    REPLAY = false;
    PARTS.forEach(score); updBar();
    const n = ST.log.length;
    const note = document.getElementById('savedNote');
    if (note) note.textContent = n ? 'Welcome back! Your answers are saved on this computer.' : 'Your answers are saved on this computer automatically.';

    /* copy + send */
    function answersText() {
      return cfg.title + ' (homework)\n' + PARTS.map((P, pi) => {
        const lines = [];
        for (let i = 0; i < total(P); i++) {
          const d = (D[P.id] || [])[i];
          lines.push(`${i + 1}. ${d ? d.q + ' -> ' + (LAST[P.id + ':' + i] || d.a) + (d.ok ? '' : '  (first try: ' + d.a + ')') : '—'}`);
        }
        return `\nPart ${pi + 1}. ${P.title} — ${done(P) ? right1(P) + '/' + total(P) : 'not done'}\n` + lines.join('\n');
      }).join('\n');
    }
    $('#copyBtn').onclick = () => {
      const box = $('#copyBox'); box.value = answersText(); box.hidden = false; box.select();
      try { navigator.clipboard.writeText(box.value); } catch (e) { try { document.execCommand('copy'); } catch (e2) {} }
    };
    if (window.HWSubmit) {
      HWSubmit.init({ student: cfg.student, homework: cfg.homework, title: cfg.title });
      HWSubmit.mount('hw-send', () => {
        const scores = {}, sections = [];
        PARTS.forEach((P, i) => {
          scores['Part ' + (i + 1)] = done(P) ? `${right1(P)}/${total(P)}` : 'not done';
          sections.push({ title: `Part ${i + 1}. ${P.title}`, topic: P.topic, skill: 'grammar', kind: 'quiz', items: (D[P.id] || []).filter(Boolean) });
        });
        return { scores, sections, text: answersText(), empty: PARTS.reduce((k, P) => k + (total(P) - done(P)), 0) };
      });
    }
    return { answersText, D };
  }
})();
