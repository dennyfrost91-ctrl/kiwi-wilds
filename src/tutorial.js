/* A skippable tutorial taught by Tama the kiwi. Plays once on first Play; the Tutorial button brings him back. */
(function (G) {
  const Evo = (G.Evo = G.Evo || {});
  const KEY = 'evo.tutorialDone';

  const STEPS = [
    { text: "Kia ora! I'm Tama the kiwi. Welcome to Kiwi Wilds! Press Next and I'll show you around, or Skip to explore on your own." },
    { target: 'stage', text: 'This is the forest. The animals live their own lives here: they eat, drink, find mates and raise babies. Drag to look around and scroll to zoom.' },
    { target: 'tools', text: 'These are your tools. Pick one, then click the map: add animals and plants, place traps, or choose Inspect and click any animal to learn all about it.' },
    { target: 'topbar', text: 'Up here you can pause, speed up time, save your world, open your mailbox, or switch to Zoo mode and build your own wildlife park.' },
    { target: 'goalsBox', text: 'Want a mission? The Quest Board has small challenges, and scenarios tell bigger stories. Winning earns Mauri to spend in the Sanctuary Shop.' },
    { target: 'side', text: 'This panel keeps count of every species. Watch the graphs: over many generations the animals evolve to see further and run faster!' },
    { text: "That's everything! Look after the kiwi for me. If you ever want me back, press the Tutorial button at the top. Ka kite!" },
  ];

  const KIWI =
    '<svg viewBox="0 0 120 104" width="90" height="78" aria-label="Tama the kiwi">' +
    '<ellipse cx="52" cy="62" rx="33" ry="26" fill="#6b4f2a"/>' +
    '<circle cx="80" cy="34" r="15" fill="#7a5c33"/>' +
    '<path d="M93 32 Q118 36 117 40 Q116 44 92 40 Z" fill="#c9a26b"/>' +
    '<circle cx="84" cy="30" r="3.4" fill="#201408"/><circle cx="85.3" cy="28.8" r="1.1" fill="#fff"/>' +
    '<path d="M30 52 Q18 58 25 70 M38 46 Q28 54 33 66" stroke="#54401f" stroke-width="3" fill="none"/>' +
    '<path d="M44 87 l0 10 m-5 0 l10 0" stroke="#c9a26b" stroke-width="3.5" fill="none"/>' +
    '<path d="M62 87 l0 10 m-5 0 l10 0" stroke="#c9a26b" stroke-width="3.5" fill="none"/>' +
    '</svg>';

  Evo.tutorial = {
    i: 0,
    open: false,
    box: null,
    STEPS,
    seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } },
    build() {
      if (this.box) return;
      const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
      const box = (this.box = el('div'));
      box.id = 'tutor';
      const kiwi = el('div', 'tutorKiwi');
      kiwi.innerHTML = KIWI;
      const card = el('div', 'tutorCard');
      const name = el('b', 'tutorName');
      name.textContent = 'Tama the kiwi';
      this.bubble = el('div', 'tutorText');
      this.count = el('span', 'tutorCount');
      const row = el('div', 'tutorBtns');
      this.btnSkip = el('button');
      this.btnSkip.textContent = 'Skip';
      this.btnSkip.onclick = () => this.finish();
      this.btnNext = el('button', 'on');
      this.btnNext.onclick = () => this.next();
      row.appendChild(this.count); row.appendChild(this.btnSkip); row.appendChild(this.btnNext);
      card.appendChild(name); card.appendChild(this.bubble); card.appendChild(row);
      box.appendChild(kiwi); box.appendChild(card);
      document.body.appendChild(box);
    },
    glow(on) {
      const s = STEPS[this.i];
      if (!s || !s.target) return;
      const t = document.getElementById(s.target);
      if (t) t.classList.toggle('tutorGlow', on);
    },
    show() {
      const last = this.i === STEPS.length - 1;
      this.bubble.textContent = STEPS[this.i].text;
      this.count.textContent = (this.i + 1) + ' / ' + STEPS.length;
      this.btnNext.textContent = last ? 'Done' : 'Next';
      this.btnSkip.style.display = last ? 'none' : '';
      this.glow(true);
    },
    start() {
      this.build();
      this.glow(false);
      this.i = 0;
      this.open = true;
      this.box.classList.add('open');
      this.show();
    },
    next() {
      if (this.i >= STEPS.length - 1) return this.finish();
      this.glow(false);
      this.i++;
      this.show();
    },
    finish() {
      this.glow(false);
      this.open = false;
      if (this.box) this.box.classList.remove('open');
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* storage blocked */ }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
