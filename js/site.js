// Every form (contact, flight requests, reservations) is delivered by FormSubmit (formsubmit.co)
// to this address, which is also the one shown to visitors. After changing it, the first
// submission triggers a one-time activation mail from FormSubmit to the new inbox.
const CONTACT_EMAIL = 'info@dutchjet.nl';
// Back-up: when FormSubmit is down or does not answer in time, the same message goes to
// Web3Forms (web3forms.com), which mails it to the inbox the access key below was made for.
// The key is meant to be in the page (it can only send mail to that one inbox). Empty: no back-up.
const WEB3FORMS_KEY = '7196c82f-3d46-4bb0-ab84-08597abbea25';
const FORMSUBMIT_WAIT_MS = 12000;

// Visitor counts: GoatCounter (goatcounter.com). No cookies and no personal data, so no cookie banner.
// The dashboard is at https://<code>.goatcounter.com. Empty code: nothing is counted.
// It does not count on localhost, so testing here never shows up in the numbers.
const GOATCOUNTER_CODE = 'dutchjet';
if (GOATCOUNTER_CODE) {
  const gc = document.createElement('script');
  gc.async = true;
  gc.src = 'https://gc.zgo.at/count.v5.js';
  // the browser only runs it if it is exactly this published version
  gc.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
  gc.crossOrigin = 'anonymous';
  gc.dataset.goatcounter = 'https://' + GOATCOUNTER_CODE + '.goatcounter.com/count';
  document.head.appendChild(gc);
}
// An action worth counting (a flight opened, a WhatsApp click, a form sent). Shows up in GoatCounter
// under "Events" with this name, e.g. "vlucht-bekeken/ebaw-leib-1229".
function track(name, title){
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: name, title: title || name, event: true }); }
  catch (e) { /* counting must never break the site */ }
}
// clicks on contact links, wherever they are on the page
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  const href = a.getAttribute('href');
  const where = a.closest('.wa-float') || a.classList.contains('wa-float') ? 'zwevende-knop'
    : a.closest('.together') ? 'vlieg-je-samen' : a.closest('.dt-share-menu') ? 'deel-menu'
    : a.closest('footer') ? 'footer' : a.closest('.seo-text') ? 'empty-legs-vragen' : 'pagina';
  if (/^https:\/\/wa\.me\//.test(href)) track('whatsapp-klik/' + where, 'WhatsApp-klik (' + where + ')');
  else if (/whatsapp\.com\/channel/.test(href)) track('whatsapp-kanaal-klik/' + where, 'WhatsApp-kanaal (' + where + ')');
  else if (/^tel:/.test(href)) track('bel-klik/' + where, 'Telefoon-klik (' + where + ')');
  else if (/^mailto:/.test(href)) track('mail-klik/' + where, 'E-mail-klik (' + where + ')');
  else if (/instagram\.com/.test(href)) track('instagram-klik/' + where, 'Instagram-klik (' + where + ')');
}, true);
// a form someone starts filling in (once per form per page view)
document.addEventListener('input', e => {
  const form = e.target.form;
  if (!form || form.dataset.tracked || e.target.name === '_honey') return;
  const kind = form.id === 'contactForm' ? 'contact' : form.id === 'groupForm' ? 'groepscharter'
    : form.classList.contains('req-body') ? 'aanvraag-popup' : form.id === 'signupForm' ? 'deal-alert' : '';
  if (!kind) return;
  form.dataset.tracked = '1';
  track('formulier-gestart/' + kind, 'Formulier gestart: ' + kind);
}, true);

// Sent as plain form data, not JSON: that way the browser does not first ask for permission
// (a separate round trip that can take FormSubmit half a minute). keepalive lets the message go
// out even when the visitor closes the page right after the confirmation appears.
function postForm(url, data, waitMs){
  const ctrl = waitMs && typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl && setTimeout(() => ctrl.abort(), waitMs);
  return fetch(url, { method: 'POST', headers: { 'Accept': 'application/json' }, body: new URLSearchParams(data), keepalive: true, signal: ctrl ? ctrl.signal : undefined })
    .then(r => r.json())
    .then(d => { if (String(d.success) !== 'true') throw new Error(d.message || 'Versturen mislukt'); return d; })
    .finally(() => clearTimeout(timer));
}
function sendRequest(subject, fields){
  // spam trap filled in: a bot. Pretend it worked, send nothing.
  if (honeyValue) return Promise.resolve({ success: true });
  // counted only once it really went out; the title is the kind of form, never names or e-mail addresses
  return deliverRequest(subject, fields).then(d => { const kind = requestKind(subject); track('aanvraag-verstuurd/' + kind, 'Aanvraag verstuurd: ' + kind); return d; });
}
const requestKind = subject =>
  /^Nieuwe vluchtaanvraag/.test(subject) ? 'vluchtaanvraag' : /^Empty leg reserveren/.test(subject) ? 'empty-leg'
  : /^Retour empty legs/.test(subject) ? 'retour-empty-legs' : /^Contactformulier/.test(subject) ? 'contact'
  : /^Groepscharter/.test(subject) ? 'groepscharter' : /deal-alert/.test(subject) ? 'deal-alert' : 'overig';

function deliverRequest(subject, fields){
  const viaFormSubmit = () => postForm('https://formsubmit.co/ajax/' + CONTACT_EMAIL,
    Object.assign({ _subject: subject, _template: 'table', _captcha: 'false', _honey: "" }, fields), FORMSUBMIT_WAIT_MS);
  if (!WEB3FORMS_KEY) return viaFormSubmit();
  // same fields; Web3Forms calls the reply address "replyto" and the subject "subject"
  const backup = Object.assign({ access_key: WEB3FORMS_KEY, subject, from_name: 'Dutch Jet website' }, fields);
  if (backup._replyto) { backup.replyto = backup._replyto; delete backup._replyto; }
  return viaFormSubmit().catch(err => {
    if (window.console) console.warn('Dutch Jet: FormSubmit failed, sending through Web3Forms.', err);
    return postForm('https://api.web3forms.com/submit', backup);
  });
}

// Private jets may no longer fly to or from Eindhoven Airport. As soon as a route field mentions it,
// a notice appears (the request can still be sent: we then suggest an airport nearby).
const NO_PRIVATE_JETS = /eindhoven|\bEHEH\b|\bEIN\b/i;
function watchClosedAirports(inputs, place){
  inputs = inputs.filter(Boolean);
  if (!inputs.length) return;
  const note = document.createElement('p');
  note.className = 'route-note';
  note.setAttribute('role', 'status');
  note.hidden = true;
  note.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v6M12 16.5v.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg><span></span>';
  note.querySelector('span').textContent = t('noEindhoven');
  place(note);
  const check = () => { note.hidden = !inputs.some(i => NO_PRIVATE_JETS.test(i.value)); };
  inputs.forEach(i => ['input', 'change'].forEach(type => i.addEventListener(type, check)));
  check();
}

// Required fields get an orange * after their label ("NAAM *"). Every form label gets the star;
// CSS shows it only while the field inside is required, so a field that becomes required later
// (the return date once "return flight" is ticked) gets its star by itself. Forms in pop-ups are
// built later, so new content is watched too.
function markRequired(root){
  root.querySelectorAll('.req-fields label').forEach(label => {
    if (label.querySelector('.lbl')) return;
    const text = [...label.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if (!text || !label.querySelector('input:not([type="checkbox"]):not([type="radio"]), select, textarea')) return;
    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = text.textContent.trim();
    lbl.insertAdjacentHTML('beforeend', '<span class="req-star" aria-hidden="true">*</span>');
    text.replaceWith(lbl);
  });
}
markRequired(document);
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) markRequired(n.parentNode || n); })))
  .observe(document.body, { childList: true, subtree: true });

// Spam trap: every form gets a field that people never see (off screen, skipped by Tab and
// screen readers) but spam bots fill in. A message with that field filled is not sent; the bot
// still gets the normal "thank you". FormSubmit also throws away anything with "_honey" filled.
let honeyValue = '';
function addHoney(root){
  (root.matches && root.matches('form') ? [root] : [...root.querySelectorAll('form')]).forEach(form => {
    if (form.querySelector('input[name="_honey"]')) return;
    const trap = document.createElement('input');
    Object.assign(trap, { type: 'text', name: '_honey', tabIndex: -1, autocomplete: 'off' });
    trap.setAttribute('aria-hidden', 'true');
    trap.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    form.prepend(trap);
  });
}
addHoney(document);
new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) addHoney(n); })))
  .observe(document.body, { childList: true, subtree: true });
document.addEventListener('submit', e => {
  const trap = e.target.querySelector && e.target.querySelector('input[name="_honey"]');
  honeyValue = trap ? trap.value : '';
}, true);


// Homepage and charter page on phones and tablets: the header photo ends where the request form starts (see .hero-bg in style.css)
document.querySelectorAll('.hero, .page-hero').forEach(hero => {
  const card = hero.querySelector('.trip-card, .gc-start');
  if (!card || !hero.querySelector('.hero-bg, .page-hero-bg')) return;
  const size = () => hero.style.setProperty('--hero-photo-h', Math.round(card.getBoundingClientRect().top - hero.getBoundingClientRect().top) + 'px');
  size();
  new ResizeObserver(size).observe(hero);
  window.addEventListener('load', size);
});
// WhatsApp icon, used in the share menu of a deal
const WHATSAPP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11 11 0 0 0 3.4 17.1L2 22l5-1.3A11 11 0 0 0 20.5 3.5zm-8.5 17a9 9 0 0 1-4.6-1.3l-.3-.2-3 .8.8-2.9-.2-.3A9 9 0 1 1 12 20.5zm5-6.7c-.3-.1-1.6-.8-1.8-.9s-.4-.1-.6.1-.7.9-.8 1-.3.2-.6.1a7.3 7.3 0 0 1-3.6-3.2c-.3-.5.3-.4.8-1.4a.5.5 0 0 0 0-.5l-.8-2c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.6-.7 1.8-1.3s.2-1.2.2-1.3-.2-.2-.5-.3z" fill="currentColor" stroke="none"/></svg>';

// Form checks ("Please fill in this field") in the page's language instead of the browser's
document.addEventListener('invalid', e => {
  const el = e.target, v = el.validity;
  el.setCustomValidity('');
  let msg = t('vInvalid');
  if (v.valueMissing) msg = el.tagName === 'SELECT' ? t('vSelect') : el.type === 'checkbox' ? t('vCheck') : t('vRequired');
  else if (v.typeMismatch && el.type === 'email') msg = t('vEmail');
  else if (v.rangeUnderflow && el.type === 'number') msg = LANG === 'nl' ? `Vul minimaal ${el.min} in.` : `Enter at least ${el.min}.`;
  else if (v.rangeOverflow && el.type === 'number') msg = LANG === 'nl' ? `Vul maximaal ${el.max} in.` : `Enter at most ${el.max}.`;
  else if (v.rangeUnderflow && el.min) msg =t('vDateMin', { date: new Date(el.min + 'T00:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) });
  el.setCustomValidity(msg);
}, true);
['input', 'change'].forEach(type => document.addEventListener(type, e => {
  if (e.target.setCustomValidity) e.target.setCustomValidity('');
}, true));

(function(){
  const form = document.getElementById('signupForm');
  if(!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const btn = form.querySelector('button[type=submit]');
    const email = form.elements.email.value.trim();
    const from = form.elements.from ? form.elements.from.value.trim() : '';
    const to = form.elements.to ? form.elements.to.value.trim() : '';
    // the mail to Dutch Jet stays in Dutch, whatever language the visitor uses
    const route = (from || to) ? (from || 'Overal') + ' → ' + (to || 'Overal') : 'Alle routes';
    btn.disabled = true; btn.textContent = t('send');
    sendRequest('Nieuwe deal-alert: ' + route, { 'Route': route, 'Taal': LANG.toUpperCase(), 'E-mail': email, _replyto: email })
      .then(() => {
        btn.textContent = t('signedUp');
        [...form.elements].forEach(el => { el.disabled = true; });
      })
      .catch(() => { btn.disabled = false; btn.textContent = t('retry'); });
  });
})();

// "Back to top": #top is the sticky header, which is always in view, so the browser
// would hardly scroll. Scroll to the very top instead, without adding #top to the address.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href="#top"]');
  if (!a) return;
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

(function(){
  const header = document.getElementById('top');
  const toggle = document.getElementById('menuToggle');
  if(!header || !toggle) return;
  function setOpen(open){
    header.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  toggle.addEventListener('click', ()=> setOpen(!header.classList.contains('open')));
  document.querySelectorAll('#menu a').forEach(a => a.addEventListener('click', ()=> setOpen(false)));
})();

// Language choice: the page has two plain links (NL, EN); they become a button with the flag of
// the current language and a small menu with both languages.
document.querySelectorAll('.lang-switch').forEach(box => {
  const link = code => box.querySelector(`a[hreflang="${code}"]`);
  const nl = link('nl'), en = link('en');
  if (!nl || !en) return;
  const cur = document.documentElement.lang === 'en' ? 'en' : 'nl';
  const item = (a, code, name) =>
    `<a href="${a.getAttribute('href')}" hreflang="${code}" lang="${code}" role="menuitem"${code === cur ? ' aria-current="true"' : ''}><span class="flag flag-${code}" aria-hidden="true"></span>${name}</a>`;
  box.removeAttribute('role');
  box.innerHTML = `
    <button type="button" class="lang-btn" aria-haspopup="menu" aria-expanded="false" aria-label="${cur === 'en' ? 'Language: English' : 'Taal: Nederlands'}">
      <span class="flag flag-${cur}" aria-hidden="true"></span>${cur.toUpperCase()}
      <svg class="dd-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <div class="lang-menu" role="menu" hidden>${item(nl, 'nl', 'Nederlands')}${item(en, 'en', 'English')}</div>`;
  const btn = box.querySelector('.lang-btn'), menu = box.querySelector('.lang-menu');
  const setOpen = open => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => {
    setOpen(menu.hidden);
    if (!menu.hidden) (menu.querySelector('[aria-current]') || menu.querySelector('a')).focus();
  });
  document.addEventListener('click', e => { if (!box.contains(e.target)) setOpen(false); });
  box.addEventListener('keydown', e => {
    const items = [...menu.querySelectorAll('a')], i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { setOpen(false); btn.focus(); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !menu.hidden) {
      e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  });
});
// switching language keeps the search filters and an open flight (#deal=…)
document.querySelectorAll('.lang-switch a').forEach(a => a.addEventListener('click', () => {
  a.href = a.href.split(/[?#]/)[0] + location.search + (location.hash.startsWith('#deal=') ? location.hash : '');
}));

DEALS_READY.then(function(){  // waits for the flights (Google Sheet or back-up list)
  const track = document.getElementById('dealsTrack');
  const prevBtn = document.getElementById('dealsPrev');
  const nextBtn = document.getElementById('dealsNext');
  const dotsWrap = document.getElementById('dealsDots');
  if(!track || !prevBtn) return;
  const cards = Array.from(track.querySelectorAll('.deal-card'));
  if(!cards.length) return;

  // Pages are counted in whole cards, so arrows and dots always land on a card edge.
  function cardStep(){
    return cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
  }
  function perPage(){
    const gap = cardStep() - cards[0].offsetWidth;
    return Math.max(1, Math.round((track.clientWidth + gap) / cardStep()) || 1);
  }
  function pageCount(){
    return Math.max(1, Math.ceil(cards.length / perPage()));
  }
  function firstVisible(){
    return Math.round(track.scrollLeft / cardStep());
  }
  function currentPage(){
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) return pageCount() - 1;
    return Math.min(pageCount() - 1, Math.round(firstVisible() / perPage()));
  }
  function goTo(page){
    const p = Math.max(0, Math.min(pageCount() - 1, page));
    const idx = Math.min(p * perPage(), Math.max(0, cards.length - perPage()));
    track.scrollTo({ left: cards[idx].offsetLeft - cards[0].offsetLeft, behavior: 'smooth' });
    setActive(p);
  }
  // the dots are only rebuilt when the number of pages changes; rebuilding them every time
  // made the arrows and dots flicker on phones
  function buildDots(){
    if (dotsWrap.children.length === pageCount()) { updateDots(); return; }
    dotsWrap.innerHTML = '';
    for(let i = 0; i < pageCount(); i++){
      const dot = document.createElement('span');
      dot.addEventListener('click', ()=> goTo(i));
      dotsWrap.appendChild(dot);
    }
    updateDots();
  }
  let page = 0;
  function setActive(active){
    page = active;
    Array.from(dotsWrap.children).forEach((el,i)=> el.classList.toggle('active', i===active));
    prevBtn.classList.toggle('is-off', active === 0);
    nextBtn.classList.toggle('is-off', active === pageCount() - 1);
  }
  function updateDots(){ setActive(currentPage()); }

  prevBtn.addEventListener('click', ()=> goTo(page - 1));
  nextBtn.addEventListener('click', ()=> goTo(page + 1));

  // Desktop: hold the mouse button down on the deals and move left or right to scroll.
  // Touch screens already swipe natively, so this only listens to the mouse.
  let drag = null;       // { x, left, moved, lastX, lastT, speed }
  let justDragged = false;
  track.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.photo-nav')) return;
    drag = { x: e.clientX, left: track.scrollLeft, moved: false, lastX: e.clientX, lastT: e.timeStamp, speed: 0 };
    track.classList.add('is-pressed');   // grabbing hand while the button is down
  });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;   // a tiny wobble is still a click
    if (!drag.moved) { drag.moved = true; track.classList.add('is-dragging'); }
    track.scrollLeft = drag.left - dx;
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.speed = (e.clientX - drag.lastX) / dt;   // px per ms, for a little flick at the end
    drag.lastX = e.clientX; drag.lastT = e.timeStamp;
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    track.classList.remove('is-pressed');
    if (!d.moved) return;
    track.classList.remove('is-dragging');
    // land on a whole card, a bit further in the direction of a quick flick
    const target = track.scrollLeft - d.speed * 180;
    const idx = Math.max(0, Math.min(cards.length - 1, Math.round(target / cardStep())));
    track.scrollTo({ left: cards[idx].offsetLeft - cards[0].offsetLeft, behavior: 'smooth' });
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 0);
  });
  // the click that ends a drag must not open the card under the mouse
  track.addEventListener('click', e => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  track.addEventListener('dragstart', e => e.preventDefault());

  let scrollTimer;
  track.addEventListener('scroll', ()=>{
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(updateDots, 60);
  });
  // Phones fire "resize" while you scroll the page (the address bar slides in and out).
  // Only a change in width matters here.
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', ()=>{
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(buildDots, 150);
  });

  buildDots();
});

/* =====================================================================
   Requests: new-flight pop-up, empty-leg pop-up, detail pop-up, search bar,
   trip card and the "All empty legs" list. Every part checks that its
   elements exist, so the same file works on every page and in both languages.
   Texts come from js/i18n.js (t), flights from js/deals.js (LEGS).
   ===================================================================== */
DEALS_READY.then(function(){  // waits for the flights (Google Sheet or back-up list)
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today = new Date().toISOString().slice(0, 10);
  const niceDate = iso => new Date(iso + 'T00:00').toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

  // the pop-up lives at the end of <body> on every page
  let modal = $('reqModal');
  if (!modal) {
    modal = document.createElement('dialog');
    modal.className = 'req-modal'; modal.id = 'reqModal';
    modal.setAttribute('aria-labelledby', 'reqTitle');
    document.body.appendChild(modal);
  }
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
  // one dialog serves every pop-up; the detail view is wider
  function show(detail){
    modal.classList.toggle('is-detail', !!detail);
    modal.scrollTop = 0;
    if (!modal.open) modal.showModal();
  }

  /* ---------- empty legs come from js/deals.js ---------- */
  const legs = typeof LEGS !== 'undefined' ? LEGS : [];
  const hit = (q, l, side) => !q || (side === 'from' ? l.fromSearch : l.toSearch).includes(q);
  const daysApart = (leg, iso) => Math.round(Math.abs(leg.date - new Date(iso + 'T00:00')) / 864e5);
  function findLegs(q){
    const qf = (q.from || '').toLowerCase(), qt = (q.to || '').toLowerCase(), pax = +q.pax || 0;
    return legs.filter(l =>
      hit(qf, l, 'from') && hit(qt, l, 'to') &&
      (!pax || l.seats >= pax) && (!q.date || daysApart(l, q.date) <= 3)
    ).sort((a, b) => a.priceNum - b.priceNum);
  }

  /* ---------- city suggestions ---------- */
  const POPULAR_FROM = t('popularFrom');
  const POPULAR_TO = t('popularTo');
  // From: Dutch and Belgian airports first, then the destinations (for the way back).
  // To: the popular destinations first, then the Dutch and Belgian airports.
  // The lists keep this order; the dropdown only moves cities that start with the typed text to the top.
  const FROM_CITIES = t('fromCities'), TO_CITIES = t('toCities');
  // More cities with an airport for private jets, as [English, Dutch]. They come after the lists
  // above. A name in the other language is found too (typing "London" on the Dutch site shows "Londen").
  const MORE_CITIES = [
    // Netherlands, Belgium, Luxembourg
    ['Maastricht', 'Maastricht'], ['Groningen', 'Groningen'], ['Lelystad', 'Lelystad'], ['Twente', 'Twente'],
    ['Liège', 'Luik'], ['Kortrijk', 'Kortrijk'], ['Ostend', 'Oostende'], ['Charleroi', 'Charleroi'], ['Luxembourg', 'Luxemburg'],
    // Germany
    ['Düsseldorf', 'Düsseldorf'], ['Cologne', 'Keulen'], ['Frankfurt', 'Frankfurt'], ['Munich', 'München'], ['Hamburg', 'Hamburg'],
    ['Berlin', 'Berlijn'], ['Stuttgart', 'Stuttgart'], ['Hanover', 'Hannover'], ['Nuremberg', 'Neurenberg'], ['Bremen', 'Bremen'],
    ['Leipzig', 'Leipzig'], ['Dresden', 'Dresden'], ['Münster', 'Münster'], ['Dortmund', 'Dortmund'], ['Friedrichshafen', 'Friedrichshafen'],
    ['Sylt', 'Sylt'], ['Mönchengladbach', 'Mönchengladbach'],
    // United Kingdom and Ireland
    ['London', 'Londen'], ['London Luton', 'Londen Luton'], ['London Farnborough', 'Londen Farnborough'], ['London Biggin Hill', 'Londen Biggin Hill'],
    ['London Stansted', 'Londen Stansted'], ['London City', 'Londen City'], ['Manchester', 'Manchester'], ['Birmingham', 'Birmingham'],
    ['Edinburgh', 'Edinburgh'], ['Glasgow', 'Glasgow'], ['Bristol', 'Bristol'], ['Leeds', 'Leeds'], ['Southampton', 'Southampton'],
    ['Oxford', 'Oxford'], ['Cambridge', 'Cambridge'], ['Jersey', 'Jersey'], ['Guernsey', 'Guernsey'], ['Isle of Man', 'Isle of Man'],
    ['Dublin', 'Dublin'], ['Shannon', 'Shannon'], ['Cork', 'Cork'], ['Belfast', 'Belfast'],
    // France and Monaco
    ['Paris Le Bourget', 'Parijs Le Bourget'], ['Lyon', 'Lyon'], ['Marseille', 'Marseille'], ['Bordeaux', 'Bordeaux'], ['Toulouse', 'Toulouse'],
    ['Nantes', 'Nantes'], ['Lille', 'Lille'], ['Strasbourg', 'Straatsburg'], ['Montpellier', 'Montpellier'], ['Biarritz', 'Biarritz'],
    ['Saint-Tropez', 'Saint-Tropez'], ['Toulon', 'Toulon'], ['Avignon', 'Avignon'], ['Deauville', 'Deauville'], ['La Rochelle', 'La Rochelle'],
    ['Le Touquet', 'Le Touquet'], ['Courchevel', 'Courchevel'], ['Chambéry', 'Chambéry'], ['Megève', 'Megève'], ['Ajaccio', 'Ajaccio'],
    ['Calvi', 'Calvi'], ['Figari', 'Figari'], ['Bastia', 'Bastia'], ['Monaco', 'Monaco'],
    // Switzerland and Austria
    ['Basel', 'Bazel'], ['Bern', 'Bern'], ['Lugano', 'Lugano'], ['St. Moritz', 'St. Moritz'], ['Gstaad', 'Gstaad'],
    ['Vienna', 'Wenen'], ['Salzburg', 'Salzburg'], ['Innsbruck', 'Innsbruck'], ['Graz', 'Graz'], ['Linz', 'Linz'], ['Klagenfurt', 'Klagenfurt'],
    // Italy and Malta
    ['Rome', 'Rome'], ['Venice', 'Venetië'], ['Florence', 'Florence'], ['Pisa', 'Pisa'], ['Naples', 'Napels'], ['Bologna', 'Bologna'],
    ['Turin', 'Turijn'], ['Verona', 'Verona'], ['Bergamo', 'Bergamo'], ['Genoa', 'Genua'], ['Cagliari', 'Cagliari'], ['Catania', 'Catania'],
    ['Palermo', 'Palermo'], ['Bari', 'Bari'], ['Brindisi', 'Brindisi'], ['Lamezia Terme', 'Lamezia Terme'], ['Trieste', 'Triëst'], ['Malta', 'Malta'],
    // Spain, Portugal and the Canary Islands
    ['Madrid', 'Madrid'], ['Barcelona', 'Barcelona'], ['Valencia', 'Valencia'], ['Seville', 'Sevilla'], ['Alicante', 'Alicante'],
    ['Bilbao', 'Bilbao'], ['San Sebastián', 'San Sebastián'], ['Girona', 'Girona'], ['Menorca', 'Menorca'], ['Marbella', 'Marbella'],
    ['Gran Canaria', 'Gran Canaria'], ['Tenerife', 'Tenerife'], ['Lanzarote', 'Lanzarote'], ['Fuerteventura', 'Fuerteventura'],
    ['Lisbon', 'Lissabon'], ['Porto', 'Porto'], ['Faro', 'Faro'], ['Madeira', 'Madeira'], ['Azores', 'Azoren'],
    // Greece, Cyprus, Croatia, Montenegro and Turkey
    ['Athens', 'Athene'], ['Thessaloniki', 'Thessaloniki'], ['Santorini', 'Santorini'], ['Crete', 'Kreta'], ['Heraklion', 'Heraklion'],
    ['Chania', 'Chania'], ['Rhodes', 'Rhodos'], ['Corfu', 'Corfu'], ['Kos', 'Kos'], ['Zakynthos', 'Zakynthos'], ['Kefalonia', 'Kefalonia'],
    ['Paros', 'Paros'], ['Skiathos', 'Skiathos'], ['Larnaca', 'Larnaca'], ['Paphos', 'Paphos'],
    ['Split', 'Split'], ['Dubrovnik', 'Dubrovnik'], ['Zagreb', 'Zagreb'], ['Pula', 'Pula'], ['Zadar', 'Zadar'], ['Brač', 'Brač'],
    ['Tivat', 'Tivat'], ['Podgorica', 'Podgorica'], ['Istanbul', 'Istanboel'], ['Antalya', 'Antalya'], ['Bodrum', 'Bodrum'], ['Dalaman', 'Dalaman'],
    // Scandinavia, the Baltics and Iceland
    ['Copenhagen', 'Kopenhagen'], ['Billund', 'Billund'], ['Aarhus', 'Aarhus'], ['Stockholm', 'Stockholm'], ['Gothenburg', 'Göteborg'],
    ['Malmö', 'Malmö'], ['Oslo', 'Oslo'], ['Bergen', 'Bergen'], ['Tromsø', 'Tromsø'], ['Helsinki', 'Helsinki'], ['Rovaniemi', 'Rovaniemi'],
    ['Reykjavik', 'Reykjavik'], ['Riga', 'Riga'], ['Tallinn', 'Tallinn'], ['Vilnius', 'Vilnius'],
    // Central and Eastern Europe
    ['Prague', 'Praag'], ['Budapest', 'Boedapest'], ['Warsaw', 'Warschau'], ['Krakow', 'Krakau'], ['Gdansk', 'Gdańsk'],
    ['Bratislava', 'Bratislava'], ['Ljubljana', 'Ljubljana'], ['Bucharest', 'Boekarest'], ['Sofia', 'Sofia'], ['Belgrade', 'Belgrado'],
    // Further away
    ['Marrakech', 'Marrakech'], ['Casablanca', 'Casablanca'], ['Tangier', 'Tanger'], ['Agadir', 'Agadir'], ['Tunis', 'Tunis'],
    ['Cairo', 'Caïro'], ['Sharm el-Sheikh', 'Sharm-el-Sheikh'], ['Tel Aviv', 'Tel Aviv'], ['Dubai', 'Dubai'], ['Abu Dhabi', 'Abu Dhabi'],
    ['Doha', 'Doha'], ['Riyadh', 'Riyad'], ['Jeddah', 'Jeddah'], ['New York', 'New York'], ['Miami', 'Miami'], ['Curaçao', 'Curaçao'],
    ['Aruba', 'Aruba'], ['Bonaire', 'Bonaire'], ['St. Maarten', 'Sint Maarten'], ['St. Barths', 'Saint-Barthélemy']
  ];
  const NL_SITE = (document.documentElement.lang || '').startsWith('nl');
  const MORE = MORE_CITIES.map(p => NL_SITE ? p[1] : p[0]);
  // the other language's name of a city, used only to find it (London ↔ Londen)
  const OTHER_NAME = {};
  MORE_CITIES.forEach(([en, nl]) => { if (en !== nl) OTHER_NAME[NL_SITE ? nl : en] = NL_SITE ? en : nl; });
  [['Antwerp', 'Antwerpen'], ['Brussels', 'Brussel'], ['Geneva', 'Genève'], ['Paris', 'Parijs'], ['Milan', 'Milaan'], ['Zurich', 'Zürich']]
    .forEach(([en, nl]) => { OTHER_NAME[NL_SITE ? nl : en] = NL_SITE ? en : nl; });
  const fillCities = (id, cities) => {
    let list = $(id);
    if (!list) { list = document.createElement('datalist'); list.id = id; document.body.appendChild(list); }
    list.innerHTML = [...new Set(cities)].map(c => `<option value="${esc(c)}"${OTHER_NAME[c] ? ` data-alt="${esc(OTHER_NAME[c])}"` : ''}>`).join('');
  };
  fillCities('cityFromList', [...FROM_CITIES, ...TO_CITIES, ...MORE]);
  fillCities('cityToList', [...TO_CITIES, ...FROM_CITIES, ...MORE]);

  function closeButton(){
    modal.querySelector('.req-close').addEventListener('click', () => modal.close());
  }
  // Confirmation after a request or reservation: a thank-you, a summary of what was sent,
  // what happens next, and the way out. o = { title, thanks, legend, rows: [[label, value]], next: [3 lines], link? }
  function showDone(o){
    modal.innerHTML = `
      <div class="req-done">
        <div class="done-head">
          <button type="button" class="req-close" aria-label="${t('close')}">×</button>
          <div class="done-tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>
          <h3 id="reqTitle">${esc(o.title)}</h3>
          <p>${esc(o.thanks)}</p>
        </div>
        <div class="done-body">
          <span class="req-legend">${esc(o.legend)}</span>
          <dl class="done-summary">${o.rows.filter(r => r[1]).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          <span class="req-legend">${t('doneNext')}</span>
          <ol class="done-steps">${o.next.map((s, i) => `<li><b>${i + 1}</b><span>${esc(s)}</span></li>`).join('')}</ol>
          <div class="done-actions">
            <button type="button" class="req-ok">${t('close')}</button>
            ${o.link ? `<a href="${esc(o.link.href)}" class="done-link">${esc(o.link.text)}</a>` : ''}
          </div>
        </div>
      </div>`;
    modal.querySelectorAll('.req-ok, .req-close').forEach(b => b.addEventListener('click', () => modal.close()));
  }
  // FormSubmit can take many seconds to answer, so the confirmation shows straight away and the
  // message is sent in the background. If sending fails after all, the pop-up (opened again if the
  // visitor already closed it) says so and offers to try again; a later success shows the confirmation.
  function sendInBackground(subject, fields, done){
    showDone(done);
    const attempt = () => sendRequest(subject, fields)
      .then(() => { if (modal.querySelector('.send-error')) showDone(done); })
      .catch(() => showSendError(attempt));
    attempt();
  }
  function showSendError(retry){
    modal.innerHTML = `
      <div class="req-done send-error">
        <div class="done-head">
          <button type="button" class="req-close" aria-label="${t('close')}">×</button>
          <div class="done-tick is-error" aria-hidden="true">!</div>
          <h3 id="reqTitle">${t('sendFailedTitle')}</h3>
          <p>${esc(t('sendFailed', { email: CONTACT_EMAIL }))}</p>
        </div>
        <div class="done-body">
          <div class="done-actions">
            <button type="button" class="req-ok">${t('close')}</button>
            <button type="button" class="req-retry">${t('retry')}</button>
          </div>
        </div>
      </div>`;
    modal.querySelectorAll('.req-ok, .req-close').forEach(b => b.addEventListener('click', () => modal.close()));
    const again = modal.querySelector('.req-retry');
    again.addEventListener('click', () => { again.disabled = true; again.textContent = t('send'); retry(); });
    show(false);
  }

  /* ---------- pop-up: new flight request ---------- */
  // passengers 1 to max (19 for a new flight; for an empty leg, the seats on that jet)
  const paxOptions = (sel, max = 19) => Array.from({ length: max }, (_, i) => String(i + 1))
    .map(n => `<option value="${n}" ${n === String(sel) ? 'selected' : ''}>${n}</option>`).join('');
  const seatsOf = l => (l && l.seats > 0 ? l.seats : 19);

  function openRequest(q){
    track('formulier-geopend/vluchtaanvraag', 'Formulier geopend: vluchtaanvraag');
    q = q || {};
    modal.innerHTML = `
      <div class="req-head">
        <span class="req-badge">${t('newRequest')}</span>
        <h3 id="reqTitle">${t('buildOwn')}</h3>
        <p>${t('buildOwnLead')}</p>
        <button type="button" class="req-close" aria-label="${t('close')}">×</button>
      </div>
      <form class="req-body" novalidate>
        <span class="req-legend">${t('yourTrip')}</span>
        <div class="req-fields">
          <label>${t('fFrom')}<input name="from" required list="cityFromList" placeholder="${t('phFrom')}" value="${esc(q.from || '')}"></label>
          <label>${t('fTo')}<input name="to" required list="cityToList" placeholder="${t('phTo')}" value="${esc(q.to || '')}"></label>
          <label>${t('fDeparture')}<input name="date" type="date" required min="${today}" value="${esc(q.date || '')}" data-time="time"><input type="hidden" name="time" value="${esc(q.time || '')}"></label>
          <label>${t('fPax')}<input name="pax" type="number" inputmode="numeric" min="1" max="300" required placeholder="${t('phPax')}" value="${esc(q.pax || '')}"></label>
          <label class="req-check full"><input type="checkbox" name="return" ${q.returnDate ? 'checked' : ''}> ${t('wantReturn')}</label>
          <label class="full req-return" ${q.returnDate ? '' : 'hidden'}>${t('fReturn')}<input name="returnDate" type="date" min="${today}" value="${esc(q.returnDate || '')}" ${q.returnDate ? 'required' : ''} data-time="returnTime"><input type="hidden" name="returnTime" value="${esc(q.returnTime || '')}"></label>
        </div>

        <span class="req-legend">${t('yourDetails')}</span>
        <div class="req-fields">
          <label>${t('fName')}<input name="name" required placeholder="${t('phName')}" autocomplete="name"></label>
          <label>${t('fEmail')}<input name="email" type="email" required placeholder="${t('phEmail')}" autocomplete="email"></label>
          <label class="full">${t('fPhone')}<input name="phone" type="tel" placeholder="${t('phPhone')}" autocomplete="tel"></label>
          <label class="full">${t('fNote')}<textarea name="message" placeholder="${t('phNote')}"></textarea></label>
        </div>
        <button type="submit" class="req-submit">${t('sendRequest')}</button>
        <p class="req-note">${t('requestNote')}</p>
      </form>`;

    const f = modal.querySelector('form');
    watchClosedAirports([f.elements.from, f.elements.to], note => f.querySelector('.req-fields').after(note));
    const ret = f.querySelector('.req-return');
    f.elements.return.addEventListener('change', () => {
      ret.hidden = !f.elements.return.checked;
      f.elements.returnDate.required = f.elements.return.checked;
    });
    f.elements.date.addEventListener('change', () => { f.elements.returnDate.min = f.elements.date.value || today; });
    closeButton();
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!f.reportValidity()) return;
      const v = n => f.elements[n].value.trim();
      const route = v('from') + ' → ' + v('to');
      const pax = paxText(v('pax'));
      // date plus the chosen time, e.g. "vr 12 december 2026 · 14:30"
      const when = (d, tm) => niceDate(d) + (timeText(tm) ? ' · ' + timeText(tm) : '');
      const out = when(v('date'), v('time')), back = when(v('returnDate'), v('returnTime'));
      const trip = f.elements.return.checked
        ? t('roundTrip') + ' · ' + t('out') + ' ' + out + ' · ' + t('back') + ' ' + back
        : t('oneWay') + ' · ' + out;
      const email = v('email');
      const ret = f.elements.return.checked;
      sendInBackground('Nieuwe vluchtaanvraag: ' + route + ' (' + pax + ')', {
        'Soort': 'Nieuwe vlucht', 'Taal': LANG.toUpperCase(), 'Route': route, 'Reis': trip,
        'Tijdstip heen': timeText(v('time')) || 'geen voorkeur',
        ...(ret ? { 'Tijdstip terug': timeText(v('returnTime')) || 'geen voorkeur' } : {}),
        'Passagiers': pax,
        'Naam': v('name'), 'E-mail': email,
        'Telefoon': v('phone') || '-', 'Opmerking': v('message') || '-',
        _replyto: email
      }, {
        title: t('requestSent'), thanks: t('doneThanksRequest', { name: v('name').split(' ')[0] }), legend: t('doneYourRequest'),
        rows: [[t('dRoute'), route], [t('dTrip'), ret ? t('roundTrip') : t('oneWay')],
               [ret ? t('dOut') : t('dDeparture'), out], [t('dBack'), ret ? back : ''],
               [t('dPax'), pax], [t('dEmail'), email]],
        next: t('doneNextRequest'),
        link: { href: ROOT + (LANG === 'en' ? 'en/' : '') + 'empty-legs', text: t('doneSeeLegs') }
      });
    });
    show(false);
    const firstEmpty = ['from', 'to', 'date', 'pax', 'name'].map(n => f.elements[n]).find(el => !el.value);
    (firstEmpty || f.elements.name).focus();
  }

  /* ---------- pop-up: reserve an empty leg ---------- */
  function openLegs(q, list){
    q = q || {};
    const found = list || findLegs(q);
    const paxLabel = paxText(+q.pax || 1);
    const extras = list && list.length === 1
      ? list[0].when + ' · ' + list[0].plane
      : [q.date ? niceDate(q.date) : t('anyDate'), paxLabel].join(' · ');
    const title = list && list.length === 1
      ? list[0].from + ' → ' + list[0].to
      : (q.from || t('anywhere')) + ' → ' + (q.to || t('anywhere'));
    const head = `
      <div class="req-head">
        <span class="req-badge">${t('emptyLeg')}</span>
        <h3 id="reqTitle">${esc(title)}</h3>
        <p>${esc(extras)}</p>
        <button type="button" class="req-close" aria-label="${t('close')}">×</button>
      </div>`;

    if (!found.length) {
      modal.innerHTML = head + `
        <div class="req-body">
          <div class="req-empty"><strong>${t('noLegFound')}</strong>${t('noLegText')}</div>
          <button type="button" class="req-submit" data-to-new>${t('requestNew')}</button>
        </div>`;
      modal.querySelector('[data-to-new]').addEventListener('click', () => { modal.close(); openRequest(q); });
      closeButton();
      show(false);
      modal.querySelector('[data-to-new]').focus();
      return;
    }

    modal.innerHTML = head + `
      <form class="req-body" novalidate>
        <span class="req-legend">${found.length === 1 ? t('yourFlight') : t('legsFound', { n: found.length })}</span>
        <div class="req-options">
          ${found.map((l, i) => `
            <label class="req-option">
              <input type="radio" name="choice" value="${i}" ${i === 0 ? 'checked' : ''}>
              <span class="o-main">${esc(l.from)} → ${esc(l.to)}<small>${esc(l.when)} · ${esc(l.plane)} · ${esc(l.cap)}</small></span>
              <span class="o-price">${esc(l.price)}</span>
            </label>`).join('')}
        </div>
        <span class="req-legend">${t('yourDetails')}</span>
        <div class="req-fields">
          <label>${t('fName')}<input name="name" required placeholder="${t('phName')}" autocomplete="name"></label>
          <label>${t('fEmail')}<input name="email" type="email" required placeholder="${t('phEmail')}" autocomplete="email"></label>
          <label>${t('fPhone')}<input name="phone" type="tel" placeholder="${t('phPhone')}" autocomplete="tel"></label>
          <label>${t('fPax')}<select name="pax" required>${paxOptions(Math.min(+q.pax || 1, seatsOf(found[0])), seatsOf(found[0]))}</select></label>
          <label class="full">${t('fNote')}<textarea name="message" placeholder="${t('phNoteLeg')}"></textarea></label>
        </div>
        <button type="submit" class="req-submit">${t('reserveLeg')}</button>
        <p class="req-note">${t('reserveNote')}</p>
      </form>`;
    const f = modal.querySelector('form');
    closeButton();
    // another flight chosen: the passenger list goes up to the seats on that jet
    f.querySelectorAll('input[name="choice"]').forEach(r => r.addEventListener('change', () => {
      const sel = f.elements.pax, max = seatsOf(found[+r.value]);
      const keep = Math.min(+sel.value || 1, max);
      sel.innerHTML = paxOptions(keep, max);
      sel.value = String(keep);
    }));
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!f.reportValidity()) return;
      const l = found[+f.elements.choice.value];
      const route = l.from + ' → ' + l.to;
      const pax = paxText(f.elements.pax.value);
      if (l.seats && +f.elements.pax.value > l.seats) {
        const note = f.querySelector('.req-note');
        note.classList.add('error');
        note.textContent = t('tooMany', { n: l.seats });
        return;
      }
      const details = [l.when, l.plane, pax, l.price].join(' · ');
      const email = f.elements.email.value.trim();
      sendInBackground('Empty leg reserveren: ' + route + ' (' + l.when + ')', {
        'Soort': 'Empty leg', 'Taal': LANG.toUpperCase(), 'Route': route, 'Details': details,
        'Naam': f.elements.name.value.trim(), 'E-mail': email,
        'Telefoon': f.elements.phone.value.trim() || '-',
        'Opmerking': f.elements.message.value.trim() || '-',
        _replyto: email
      }, {
        title: t('reservationSent'), thanks: t('doneThanksReservation', { name: f.elements.name.value.trim().split(' ')[0] }), legend: t('doneYourReservation'),
        rows: [[t('dRoute'), route], [t('dDeparture'), l.when], [t('dPlane'), l.plane], [t('dPax'), pax], [t('dPrice'), l.price], [t('dEmail'), email]],
        next: t('doneNextReservation')
      });
    });
    show(false);
    f.elements.name.focus();
  }

  /* ---------- return trips: an empty leg out and one back on the same route ---------- */
  const COMBO_DAYS = 14;
  const combos = [];
  legs.forEach(a => legs.forEach(b => {
    const days = (b.date - a.date) / 864e5;
    if (a.fromCode === b.toCode && a.toCode === b.fromCode && days > 0 && days <= COMBO_DAYS) combos.push([a, b]);
  }));
  combos.sort((x, y) => x[0].date - y[0].date);
  const comboSeats = ([a, b]) => Math.min(a.seats || 99, b.seats || 99);
  const comboPrice = ([a, b]) => a.priceNum + b.priceNum;
  const comboOld = ([a, b]) => (a.oldNum || a.priceNum) + (b.oldNum || b.priceNum);

  function comboCardHtml(c, i){
    const [a, b] = c, seats = comboSeats(c), price = comboPrice(c), old = comboOld(c);
    const pct = Math.round((1 - price / old) * 100);
    return `
      <div class="combo-card" data-combo="${i}" role="button" tabindex="0" aria-label="${esc(a.from + ' ⇄ ' + a.to + ', ' + euro(price))}">
        <div class="combo-img"><img src="${esc(smallSrc(a.img))}" data-full="${esc(a.img)}" alt="${esc(a.plane)}" loading="lazy" draggable="false">${pct > 0 ? `<span class="dt-discount">−${pct}%</span>` : ''}</div>
        <div class="combo-body">
          <div class="combo-route">${esc(a.from)} <span aria-hidden="true">⇄</span> ${esc(a.to)}</div>
          <div class="combo-legs">
            <div><small>${t('comboOut')}</small><strong>${esc(a.when)}</strong></div>
            <div><small>${t('comboBack')}</small><strong>${esc(b.when)}</strong></div>
          </div>
          <div class="combo-foot">
            <div><div class="cap">${esc(a.plane)} · ${esc(t('upToPax', { n: seats }))}</div><div class="pp">${esc(t('ppCard', { price: euro(price / seats) }))}</div></div>
            <div class="price-block">${old > price ? `<div class="price-old">${euro(old)}</div>` : ''}<div class="price">${euro(price)}</div><div class="whole">${esc(t('wholePlane'))}</div></div>
          </div>
          <span class="reserve" aria-hidden="true">${t('comboReserve')}</span>
        </div>
      </div>`;
  }
  function openCombo(c){
    const [a, b] = c, seats = comboSeats(c), price = comboPrice(c);
    modal.innerHTML = `
      <div class="req-head">
        <span class="req-badge">${t('comboBadge')}</span>
        <h3 id="reqTitle">${esc(a.from)} ⇄ ${esc(a.to)}</h3>
        <p>${esc(t('comboLead', { price: euro(price), n: seats }))}</p>
        <button type="button" class="req-close" aria-label="${t('close')}">×</button>
      </div>
      <form class="req-body" novalidate>
        <span class="req-legend">${t('comboYourTrip')}</span>
        <div class="req-options">
          ${c.map((l, i) => `
            <div class="req-option is-fixed">
              <span class="o-step">${i ? t('comboBack') : t('comboOut')}</span>
              <span class="o-main">${esc(l.from)} → ${esc(l.to)}<small>${esc(l.when)} · ${esc(l.plane)}</small></span>
              <span class="o-price">${esc(l.price)}</span>
            </div>`).join('')}
        </div>
        <span class="req-legend">${t('yourDetails')}</span>
        <div class="req-fields">
          <label>${t('fName')}<input name="name" required placeholder="${t('phName')}" autocomplete="name"></label>
          <label>${t('fEmail')}<input name="email" type="email" required placeholder="${t('phEmail')}" autocomplete="email"></label>
          <label>${t('fPhone')}<input name="phone" type="tel" placeholder="${t('phPhone')}" autocomplete="tel"></label>
          <label>${t('fPax')}<select name="pax" required>${paxOptions('1', seats < 99 ? seats : 19)}</select></label>
          <label class="full">${t('fNote')}<textarea name="message" placeholder="${t('phNoteLeg')}"></textarea></label>
        </div>
        <button type="submit" class="req-submit">${t('comboSubmit', { price: euro(price) })}</button>
        <p class="req-note">${t('reserveNote')}</p>
      </form>`;
    const f = modal.querySelector('form');
    closeButton();
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!f.reportValidity()) return;
      if (+f.elements.pax.value > seats) {
        const note = f.querySelector('.req-note');
        note.classList.add('error'); note.textContent = t('tooMany', { n: seats });
        return;
      }
      const route = a.from + ' ⇄ ' + a.to, pax = paxText(f.elements.pax.value);
      const email = f.elements.email.value.trim();
      sendInBackground('Retour empty legs reserveren: ' + route, {
        'Soort': 'Retour (2 empty legs)', 'Taal': LANG.toUpperCase(), 'Route': route,
        'Heen': a.from + ' → ' + a.to + ' · ' + a.when + ' · ' + a.price,
        'Terug': b.from + ' → ' + b.to + ' · ' + b.when + ' · ' + b.price,
        'Passagiers': pax, 'Totaal': euro(price),
        'Naam': f.elements.name.value.trim(), 'E-mail': email,
        'Telefoon': f.elements.phone.value.trim() || '-',
        'Opmerking': f.elements.message.value.trim() || '-',
        _replyto: email
      }, {
        title: t('reservationSent'), thanks: t('doneThanksReservation', { name: f.elements.name.value.trim().split(' ')[0] }), legend: t('doneYourReservation'),
        rows: [[t('dRoute'), route], [t('dOut'), a.when], [t('dBack'), b.when], [t('dPax'), pax], [t('dTotal'), euro(price)], [t('dEmail'), email]],
        next: t('doneNextReservation')
      });
    });
    show(false);
    f.elements.name.focus();
  }

  /* ---------- pop-up: details of one empty leg ---------- */
  const toRad = d => d * Math.PI / 180, toDeg = r => r * 180 / Math.PI;
  function distanceNm(a, b){
    const dLat = toRad(b[0] - a[0]), dLon = toRad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * 3440.065 * Math.asin(Math.sqrt(h));
  }
  // points along the great circle, so long routes curve like on a real flight map
  function greatCircle(a, b, n){
    const [φ1, λ1, φ2, λ2] = [a[0], a[1], b[0], b[1]].map(toRad);
    const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
    if (d === 0) return [a, b];
    return Array.from({ length: n + 1 }, (_, i) => {
      const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
      const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
      const z = A * Math.sin(φ1) + B * Math.sin(φ2);
      return [toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), toDeg(Math.atan2(y, x))];
    });
  }

  // the map library is only downloaded the first time someone opens a detail pop-up
  let leaflet;
  function loadLeaflet(){
    if (window.L) return Promise.resolve();
    if (!leaflet) leaflet = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      // integrity: the browser only uses the file if it is exactly Leaflet 1.9.4 as published
      css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; css.crossOrigin = '';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      js.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; js.crossOrigin = '';
      js.onload = resolve; js.onerror = () => { leaflet = null; reject(); };
      document.head.appendChild(js);
    });
    return leaflet;
  }
  const PLANE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="#1E2E3D" stroke="#fff" stroke-width="1" d="M21,16v-2l-8-5V3.5C13,2.67,12.33,2,11.5,2S10,2.67,10,3.5V9l-8,5v2l8-2.5V19l-2.5,1.5V22L11.5,21l3.5,1.5v-1.5L12.5,19v-4.5L21,16z"/></svg>';

  function drawMap(el, a, b){
    const map = L.map(el, { scrollWheelZoom: false, zoomControl: false, attributionControl: true });
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    const path = greatCircle(a, b, 64);
    L.polyline(path, { color: '#1E2E3D', weight: 2.5, opacity: 0.85 }).addTo(map);
    const pin = color => L.divIcon({ className: '', html: `<span class="dt-pin" style="background:${color}"></span>`, iconSize: [16, 16], iconAnchor: [8, 8] });
    L.marker(a, { icon: pin('#1E2E3D'), keyboard: false }).addTo(map);
    L.marker(b, { icon: pin('#F06C25'), keyboard: false }).addTo(map);
    map.fitBounds(L.latLngBounds(path), { padding: [36, 36] });
    // plane halfway, turned along the line as it looks on screen
    const mid = Math.floor(path.length / 2);
    const p1 = map.latLngToLayerPoint(path[mid - 1]), p2 = map.latLngToLayerPoint(path[mid + 1]);
    const angle = toDeg(Math.atan2(p2.y - p1.y, p2.x - p1.x)) + 90;
    L.marker(path[mid], { keyboard: false, interactive: false, icon: L.divIcon({
      className: '', iconSize: [22, 22], iconAnchor: [11, 11],
      html: `<span class="dt-plane-icon" style="transform: rotate(${angle}deg)">${PLANE_SVG}</span>`
    }) }).addTo(map);
    setTimeout(() => map.invalidateSize(), 50);
  }

  /* ---------- photo viewer: one photo large, on top of the detail pop-up ---------- */
  let lightbox;
  // Swipe left or right with a finger to go to the next or previous photo. A sideways swipe
  // does not also count as a tap (which would open the large photo viewer); up and down
  // still scrolls the page.
  function onSwipe(el, go){
    let x = null, y = null, swiped = false;
    el.addEventListener('touchstart', e => { const p = e.touches[0]; x = p.clientX; y = p.clientY; swiped = false; }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x === null) return;
      const p = e.changedTouches[0], dx = p.clientX - x, dy = p.clientY - y; x = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { swiped = true; go(dx < 0 ? 1 : -1); }
    }, { passive: true });
    el.addEventListener('click', e => { if (swiped) { e.stopPropagation(); e.preventDefault(); swiped = false; } }, true);
  }
  function openLightbox(images, start, title){
    if (!lightbox) {
      lightbox = document.createElement('dialog');
      lightbox.className = 'lightbox';
      lightbox.setAttribute('aria-label', t('photos'));
      document.body.appendChild(lightbox);
      lightbox.addEventListener('click', e => { if (e.target === lightbox || e.target.classList.contains('lb-stage')) lightbox.close(); });
    }
    let i = start;
    lightbox.innerHTML = `
      <div class="lb-stage">
        <img class="lb-photo" src="${esc(images[i])}" alt="${esc(title)}">
      </div>
      <button type="button" class="lb-close" aria-label="${t('close')}">×</button>
      ${images.length > 1 ? `
        <button type="button" class="lb-nav prev" aria-label="${t('prevPhoto')}">‹</button>
        <button type="button" class="lb-nav next" aria-label="${t('nextPhoto')}">›</button>
        <span class="lb-count">${i + 1} / ${images.length}</span>` : ''}`;
    const img = lightbox.querySelector('.lb-photo');
    const go = step => {
      i = (i + step + images.length) % images.length;
      img.src = images[i];
      lightbox.querySelector('.lb-count').textContent = (i + 1) + ' / ' + images.length;
    };
    lightbox.querySelector('.lb-close').addEventListener('click', () => lightbox.close());
    if (images.length > 1) {
      lightbox.querySelector('.lb-nav.prev').addEventListener('click', () => go(-1));
      lightbox.querySelector('.lb-nav.next').addEventListener('click', () => go(1));
      onSwipe(lightbox.querySelector('.lb-stage') || img, go);
      lightbox.onkeydown = e => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      };
    } else {
      lightbox.onkeydown = null;
    }
    lightbox.showModal();
  }

  function openDetail(l){
    const a = l.fromPos, b = l.toPos;
    const nm = a && b ? Math.round(distanceNm(a, b)) : null;
    const pct = l.oldNum ? Math.round((1 - l.priceNum / l.oldNum) * 100) : 0;
    const images = l.images.length ? l.images : [l.img];
    // floor plans are shown whole instead of cropped
    const isPlan = src => /plattegrond|layout|floorplan/i.test(src);
    const fmt = n => n.toLocaleString(LOCALE);
    const upTo = t('upTo', { n: l.seats || '?' });
    // price per person when the plane is full: flight price divided by the maximum passengers
    const perPerson = l.seats ? euro(l.priceNum / l.seats) : '';

    modal.innerHTML = `
      <div class="dt">
        <div class="dt-top">
          <div class="dt-gallery${isPlan(images[0]) ? ' is-plan' : ''}">
            <img class="dt-photo ${esc(l.imgClass)}" src="${esc(images[0])}" alt="${esc(l.plane)}">
            <button type="button" class="dt-close req-close-btn" aria-label="${t('close')}">×</button>
            <button type="button" class="dt-share" aria-label="${t('shareLabel')}" aria-haspopup="menu" aria-expanded="false">${SHARE_ICON}<span>${t('share')}</span></button>
            ${images.length > 1 ? `
              <button type="button" class="dt-nav prev" aria-label="${t('prevPhoto')}">‹</button>
              <button type="button" class="dt-nav next" aria-label="${t('nextPhoto')}">›</button>
              <span class="dt-count">1 / ${images.length}</span>` : ''}
            <span class="dt-tag">${esc(l.plane)} · ${esc(l.cls)}</span>
            ${l.superDeal ? SUPER_DEAL_HTML : ''}
            ${pct ? `<span class="dt-discount">−${pct}%</span>` : ''}
          </div>
          <div class="dt-info">
            <div class="dt-route">
              <div><span class="dt-code">${esc(l.fromCode)}</span><strong>${esc(l.from)}</strong><small>${esc(l.fromRegion)}</small></div>
              <div class="dt-mid route-mid"><div class="dur">${esc(l.duration)}</div><div class="dots"></div></div>
              <div class="dest"><span class="dt-code">${esc(l.toCode)}</span><strong>${esc(l.to)}</strong><small>${esc(l.toRegion)}</small></div>
            </div>
            <div class="dt-facts">
              <div>
                <span class="dt-label">${t('departure')} ${l.flexible ? `<em class="dt-flex">${t('flexible')}</em>` : ''}</span>
                <strong><svg class="ic dt-clock" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg> ${esc(l.when)}</strong>
              </div>
              <div class="right">
                <span class="dt-label">${t('paxLabel')}</span>
                <strong>${esc(upTo)}</strong>
              </div>
            </div>
            <div class="dt-map" id="dtMap">${nm ? `<span class="dt-dist">● ${fmt(nm)} nm</span>` : ''}</div>
          </div>
        </div>

        <div class="dt-section">
          <span class="dt-label">${t('aboutFlight')}</span>
          <div class="dt-specs">
            ${[
              [t('aircraft'), esc(l.plane)],
              [t('cls'), esc(l.cls)],
              [t('passengers').replace(/^./, c => c.toUpperCase()), esc(upTo)],
              l.duration ? [t('duration'), esc(l.duration)] : null,
              nm ? [t('distance'), fmt(nm) + ' nm · ' + fmt(Math.round(nm * 1.852)) + ' km'] : null,
              l.oldPrice ? [t('normalPrice'), '<s>' + esc(l.oldPrice) + '</s>'] : null,
              pct ? [t('youSave'), '<span class="accent">' + pct + '%</span>'] : null,
              perPerson ? [t('perPerson'), perPerson + '<em>' + t('withPax', { n: l.seats }) + '</em>', 'is-pp'] : null
            ].filter(Boolean).map(([k, v, cls]) => `<div${cls ? ` class="${cls}"` : ''}><small>${k}</small><strong>${v}</strong></div>`).join('')}
          </div>
        </div>

        ${l.seats > 1 ? `
        <div class="dt-section dt-split">
          <details class="split-card">
            <summary>
              <span class="split-icon" aria-hidden="true"></span>
              <span class="split-title">${t('splitSummary')}</span>
              <span class="split-from">${esc(t('splitFrom', { price: euro(l.priceNum / l.seats) }))}</span>
              <span class="split-chev" aria-hidden="true"></span>
            </summary>
          <div class="split-box">
            <div class="split-people" aria-hidden="true">${Array.from({ length: l.seats }, (_, i) => `<span data-n="${i + 1}"></span>`).join('')}</div>
            <input type="range" class="split-range" min="1" max="${l.seats}" value="${l.seats}" aria-label="${t('fPax')}">
            <div class="split-out">
              <span class="split-count"></span>
              <strong class="split-pp"></strong>
              <small>${esc(t('splitNote', { price: l.price }))}</small>
            </div>
          </div>
          </details>
          <div class="together">
            <span class="tg-icon" aria-hidden="true">${WHATSAPP_ICON}</span>
            <div class="tg-text"><strong>${t('togetherTitle')}</strong><small class="tg-sub"></small></div>
            <a class="tg-btn" href="#" target="_blank" rel="noopener">${WHATSAPP_ICON}<span>${t('togetherBtn')}</span></a>
          </div>
        </div>` : ''}

        <div class="dt-section">
          <span class="dt-label">${t('terms')}</span>
          <ul class="dt-terms">
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>
              <p><strong>${t('term1Title')}</strong> ${t('term1')}</p>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>
              <p><strong>${t('term2Title')}</strong> ${t('term2')}</p>
            </li>
          </ul>
        </div>

        <div class="dt-bar">
          <div>
            <div class="dt-price"><strong>${esc(l.price)}</strong>${l.oldPrice ? `<s>${esc(l.oldPrice)}</s>` : ''}</div>
            <small class="dt-whole">${esc(t('wholePlane').replace(/^./, c => c.toUpperCase()))}</small>
            <small><span>${esc(t('upToPax', { n: l.seats || '?' }).replace(/^./, c => c.toUpperCase()))}</span>${perPerson ? `<span class="dt-pp"><i> · </i>${t('perPersonShort', { price: perPerson })}</span>` : ''}</small>
          </div>
          <button type="button" class="dt-book">${t('reserve')}</button>
        </div>
      </div>`;

    modal.querySelector('.dt-close').addEventListener('click', () => modal.close());
    modal.querySelector('.dt-book').addEventListener('click', () => { track('reserveer-klik/' + l.slug, 'Reserveer-klik: ' + l.from + ' → ' + l.to); openLegs({ pax: '1' }, [l]); });
    let i = 0;
    const gallery = modal.querySelector('.dt-gallery'), count = modal.querySelector('.dt-count');
    const photo = gallery.querySelector('.dt-photo');
    if (images.length > 1) {
      const go = step => {
        i = (i + step + images.length) % images.length;
        photo.src = images[i];
        gallery.classList.toggle('is-plan', isPlan(images[i]));
        count.textContent = (i + 1) + ' / ' + images.length;
      };
      modal.querySelector('.dt-nav.prev').addEventListener('click', () => go(-1));
      modal.querySelector('.dt-nav.next').addEventListener('click', () => go(1));
      onSwipe(gallery, go);
    }
    // clicking the photo opens it large, starting at the photo that is showing
    photo.addEventListener('click', () => openLightbox(images, i, l.plane));
    modal.querySelector('.dt-share').addEventListener('click', e => { track('deel-klik/' + l.slug, 'Deel-klik: ' + l.from + ' → ' + l.to); shareDeal(l, e.currentTarget); });
    // split the cost: move the slider to see what each passenger pays
    const range = modal.querySelector('.split-range');
    if (range) {
      const update = () => {
        const n = +range.value;
        modal.querySelector('.split-count').textContent = t('splitWith', { n: paxText(n) });
        modal.querySelector('.split-pp').textContent = t('perPersonShort', { price: euro(l.priceNum / n) });
        modal.querySelectorAll('.split-people span').forEach(s => s.classList.toggle('on', +s.dataset.n <= n));
        range.style.setProperty('--fill', ((n - 1) / Math.max(1, l.seats - 1) * 100) + '%');
        // "flying together?": the WhatsApp message carries the price per person for this group size
        const tg = modal.querySelector('.together'), pp = euro(l.priceNum / n);
        tg.querySelector('.tg-sub').textContent = t('togetherSub', { n: paxText(n), price: pp });
        tg.querySelector('.tg-btn').href = 'https://wa.me/?text=' + encodeURIComponent(t('togetherMsg', {
          route: l.from + ' → ' + l.to, when: l.when, plane: l.plane, n: paxText(n), pp, price: l.price, url: dealLink(l)
        }));
      };
      range.addEventListener('input', update);
      modal.querySelectorAll('.split-people span').forEach(s => s.addEventListener('click', () => { range.value = s.dataset.n; update(); }));
      update();
    }
    show(true);
    // the address bar now points at this flight, so it can be copied or bookmarked as well
    history.replaceState(null, '', '#deal=' + l.slug);
    track('vlucht-bekeken/' + l.slug, 'Vlucht bekeken: ' + l.from + ' → ' + l.to);
    modal.querySelector('.dt-book').focus({ preventScroll: true });

    const mapEl = modal.querySelector('#dtMap');
    if (a && b) {
      loadLeaflet().then(() => { if (mapEl.isConnected) drawMap(mapEl, a, b); })
        .catch(() => { mapEl.classList.add('is-off'); mapEl.insertAdjacentHTML('beforeend', `<p>${t('mapFailed')}</p>`); });
    } else {
      mapEl.classList.add('is-off');
    }
  }

  /* ---------- share one flight: a link that opens its detail pop-up ---------- */
  const SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  const LINK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>';
  // every flight has a share page next to the pages of its language (deal/<slug>.html) with its own
  // title, price and photo for WhatsApp and LinkedIn; it sends visitors on to the flight here
  const dealLink = l => new URL('deal/' + l.slug, location.href).href;
  const dealText = l => `${l.from} → ${l.to} · ${l.when} · ${l.price}${l.oldPrice ? ' (' + t('normally', { price: l.oldPrice }) + ')' : ''} · ${l.plane}`;

  function shareDeal(l, btn){
    const url = dealLink(l), text = dealText(l);
    // phones and tablets: the system share sheet (WhatsApp, Instagram, Messages, …)
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      navigator.share({ title: 'Empty leg ' + l.from + ' → ' + l.to, text, url }).catch(() => {});
      return;
    }
    const gallery = btn.parentElement;
    const old = gallery.querySelector('.dt-share-menu');
    if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    const menu = document.createElement('div');
    menu.className = 'dt-share-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = `
      <a role="menuitem" href="https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}" target="_blank" rel="noopener">${WHATSAPP_ICON}${t('shareWhatsApp')}</a>
      <button type="button" role="menuitem" data-copy>${LINK_ICON}<span>${t('copyLink')}</span></button>
      ${navigator.share ? `<button type="button" role="menuitem" data-native>${SHARE_ICON}${t('moreOptions')}</button>` : ''}`;
    gallery.appendChild(menu);
    btn.setAttribute('aria-expanded', 'true');
    menu.querySelector('[data-copy]').addEventListener('click', e => {
      const label = e.currentTarget.querySelector('span');
      const done = () => { label.textContent = t('linkCopied'); setTimeout(() => menu.remove(), 1200); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt(t('copyThisLink'), url));
      else prompt(t('copyThisLink'), url);
    });
    const native = menu.querySelector('[data-native]');
    if (native) native.addEventListener('click', () => { navigator.share({ title: 'Empty leg', text, url }).catch(() => {}); menu.remove(); });
    // close the menu when clicking elsewhere in the pop-up
    setTimeout(() => modal.addEventListener('click', function off(e){
      if (!menu.contains(e.target) && e.target !== btn) { menu.remove(); btn.setAttribute('aria-expanded', 'false'); modal.removeEventListener('click', off); }
    }), 0);
  }

  // closing the pop-up takes "#deal=…" off the address again (Esc and backdrop via the close event,
  // the buttons via close() itself)
  const clearDealHash = () => {
    if (location.hash.startsWith('#deal=')) history.replaceState(null, '', location.pathname + location.search);
  };
  modal.addEventListener('close', clearDealHash);
  const nativeClose = modal.close.bind(modal);
  modal.close = value => { clearDealHash(); nativeClose(value); };
  // a shared link (…#deal=eham-egss-1202) opens that flight straight away
  function openFromHash(){
    const m = location.hash.match(/^#deal=([\w-]+)/);
    const l = m && legs.find(x => x.slug === m[1].toLowerCase());
    if (l) openDetail(l);
  }
  window.addEventListener('hashchange', openFromHash);
  setTimeout(openFromHash, 0);

  /* ---------- buttons anywhere on the page ---------- */
  document.addEventListener('click', e => {
    const dealBtn = e.target.closest('[data-deal]');
    if (dealBtn) { const l = legs[+dealBtn.dataset.deal]; if (l) openDetail(l); return; }
    const reqBtn = e.target.closest('[data-open-request]');
    if (reqBtn) { e.preventDefault(); openRequest({ from: reqBtn.dataset.from || '', to: reqBtn.dataset.to || '', date: reqBtn.dataset.date || '', pax: reqBtn.dataset.pax || '' }); }
  });

  /* ---------- search bar (homepage section "Plan your flight") ---------- */
  const form = $('flightSearch');
  if (form) {
    const fromIn = $('sbFrom'), toIn = $('sbTo'), whenIn = $('sbWhen'), paxIn = $('sbPax');
    const popular = $('popularList');
    if (popular) {
      popular.innerHTML = POPULAR_TO.map(to =>
        `<button type="button" class="chip" data-to="${esc(to)}">${esc(POPULAR_FROM)} → ${esc(to)}</button>`).join('');
      popular.addEventListener('click', e => {
        const chip = e.target.closest('.chip'); if (!chip) return;
        fromIn.value = POPULAR_FROM; toIn.value = chip.dataset.to;
        form.requestSubmit();
      });
    }
    // date field shows a placeholder until it is used
    whenIn.addEventListener('focus', () => { whenIn.type = 'date'; });
    whenIn.addEventListener('blur', () => { if (!whenIn.value) whenIn.type = 'text'; });
    paxIn.addEventListener('change', () => paxIn.classList.toggle('empty', !paxIn.value));
    $('sbSwap').addEventListener('click', () => { [fromIn.value, toIn.value] = [toIn.value, fromIn.value]; });
    watchClosedAirports([fromIn, toIn], note => { note.classList.add('is-below-bar'); form.after(note); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      openRequest({
        from: fromIn.value.trim(), to: toIn.value.trim(),
        date: whenIn.type === 'date' ? whenIn.value : '', pax: paxIn.value,
        // time of day picked under the calendar (hidden field added by dropdowns.js)
        time: whenIn.type === 'date' && whenIn.value && form.elements.time ? form.elements.time.value : ''
      });
    });
  }

  /* ---------- trip card (data-mode on the form picks the starting tab; "new" on the homepage and the charter page) ---------- */
  document.querySelectorAll('.trip-card').forEach(trip => {
    let mode = trip.dataset.mode || 'leg';
    const date = trip.elements.date, back = trip.elements.returnDate;

    // date fields show their placeholder until used, like the search and filter bars
    [date, back].forEach(el => {
      el.addEventListener('focus', () => { el.type = 'date'; el.min = el === back && date.value ? date.value : today; });
      el.addEventListener('blur', () => { if (!el.value) el.type = 'text'; });
    });
    const dateValue = el => el.type === 'date' ? el.value : '';

    function setMode(m){
      mode = m;
      trip.classList.toggle('is-new', m === 'new');
      trip.querySelectorAll('.trip-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
      trip.querySelectorAll('[data-only]').forEach(el => { el.hidden = el.dataset.only !== m; });
      trip.querySelector('.trip-go').textContent = m === 'new' ? t('requestFlight') : t('searchLegs');
      // the date button shows the time of day only for a new request (empty legs have a fixed time)
      [date, back].forEach(el => el.dispatchEvent(new Event('change')));
    }
    trip.querySelectorAll('.trip-switch button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    setMode(mode);

    trip.querySelector('.trip-swap').addEventListener('click', () => {
      [trip.elements.from.value, trip.elements.to.value] = [trip.elements.to.value, trip.elements.from.value];
    });
    watchClosedAirports([trip.elements.from, trip.elements.to], note => trip.querySelector('.trip-go').before(note));

    trip.addEventListener('submit', e => {
      e.preventDefault();
      const q = {
        from: trip.elements.from.value.trim(), to: trip.elements.to.value.trim(),
        date: dateValue(date), pax: trip.elements.pax.value,
        returnDate: mode === 'new' ? dateValue(back) : '',
        // time of day picked under the calendar (hidden fields added by dropdowns.js)
        time: mode === 'new' && dateValue(date) && trip.elements.time ? trip.elements.time.value : '',
        returnTime: mode === 'new' && dateValue(back) && trip.elements.returnTime ? trip.elements.returnTime.value : ''
      };
      if (mode === 'new') { openRequest(q); return; }
      // empty legs: show the results on the empty legs page with these filters
      const params = new URLSearchParams();
      ['from', 'to', 'date', 'pax'].forEach(k => { if (q[k]) params.set(k, q[k]); });
      location.href = 'empty-legs' + (params.toString() ? '?' + params : '') + '#results';
    });
  });

  /* ---------- empty legs page: grid with filters ---------- */
  const list = document.querySelector('[data-deals="list"]');
  if (list && typeof dealCardHtml === 'function') {
    const fFrom = $('flFrom'), fTo = $('flTo'), fDate = $('flDate'), fPax = $('flPax'), fSort = $('flSort'), count = $('flCount');
    const WINDOW_DAYS = 7;
    const DAY = 864e5;
    const longDate = d => d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
    const shortDate = d => d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
    // the date field shows "Any time" until it is used, like the search bar on the homepage
    fDate.addEventListener('focus', () => { fDate.type = 'date'; });
    fDate.addEventListener('blur', () => { if (!fDate.value) fDate.type = 'text'; });
    fDate.min = today;
    const chosenDate = () => fDate.type === 'date' && fDate.value ? new Date(fDate.value + 'T00:00') : null;

    // biggest discount first: lowest share of the original price
    const share = l => l.oldNum ? l.priceNum / l.oldNum : 1;
    function sortRows(rows, target){
      const byDate = target
        ? (a, b) => Math.abs(a.date - target) - Math.abs(b.date - target) || a.date - b.date  // closest to your date first
        : (a, b) => a.date - b.date;
      if (fSort.value === 'price') return rows.slice().sort((a, b) => a.priceNum - b.priceNum);
      if (fSort.value === 'discount') return rows.slice().sort((a, b) => share(a) - share(b));
      return rows.slice().sort(byDate);
    }
    const cards = rows => rows.map(l => dealCardHtml(l, l.index)).join('');
    const group = (title, sub) => `<div class="legs-group"><h3>${esc(title)}</h3>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;

    /* one way or return: return trips are two empty legs out and back on the same route */
    let view = new URLSearchParams(location.search).get('view') === 'return' ? 'return' : 'oneway';
    const viewSwitch = document.querySelector('.legs-view');
    if (viewSwitch) {
      viewSwitch.hidden = !combos.length;
      viewSwitch.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; render(); }));
    }
    list.addEventListener('click', e => { const c = e.target.closest('[data-combo]'); if (c) openCombo(combos[+c.dataset.combo]); });
    list.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-combo]')) { e.preventDefault(); e.target.click(); }
    });

    function renderReturns(qf, qt, pax, target){
      // a return trip matches a search in either direction (London → Amsterdam finds Amsterdam ⇄ London)
      const fits = c => c.some(l => hit(qf, l, 'from') && hit(qt, l, 'to')) && (!pax || comboSeats(c) >= pax) &&
        (!target || Math.abs(c[0].date - target) <= WINDOW_DAYS * DAY);
      const rows = combos.map((c, i) => ({ c, i })).filter(x => fits(x.c));
      const by = {
        price: (x, y) => comboPrice(x.c) - comboPrice(y.c),
        discount: (x, y) => comboPrice(x.c) / comboOld(x.c) - comboPrice(y.c) / comboOld(y.c),
        date: target ? (x, y) => Math.abs(x.c[0].date - target) - Math.abs(y.c[0].date - target) : (x, y) => x.c[0].date - y.c[0].date
      };
      rows.sort(by[fSort.value] || by.date);
      const filtered = !!(qf || qt || pax || target);
      count.innerHTML = `<strong>${rows.length}</strong> ${rows.length === 1 ? t('returns1') : t('returnsN')}${filtered ? t('ofTotal', { n: combos.length }) : ''}`;
      $('flReset').hidden = !filtered && fSort.value === 'date';
      list.innerHTML = rows.length
        ? rows.map(x => comboCardHtml(x.c, x.i)).join('')
        : `<div class="legs-empty"><strong>${esc(t('noReturns'))}</strong><p>${t('noLegsLead')}</p>
           <button type="button" data-open-request data-from="${esc(fFrom.value.trim())}" data-to="${esc(fTo.value.trim())}" data-date="${target ? fDate.value : ''}" data-pax="${pax || ''}">${t('requestAFlight')}</button></div>`;
    }

    function render(){
      const qf = fFrom.value.trim().toLowerCase(), qt = fTo.value.trim().toLowerCase(), pax = +fPax.value || 0;
      const target = chosenDate();
      if (viewSwitch) viewSwitch.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
      if (view === 'return') { renderReturns(qf, qt, pax, target); return; }
      const rows = legs.filter(l => hit(qf, l, 'from') && hit(qt, l, 'to') && (!pax || l.seats >= pax));
      let html = '', shown = 0;

      if (target) {
        // 1. flights on the chosen day, 2. flights up to a week before or after it
        const days = l => Math.round((l.date - target) / DAY);
        const exact = sortRows(rows.filter(l => days(l) === 0), target);
        const near = sortRows(rows.filter(l => days(l) !== 0 && Math.abs(days(l)) <= WINDOW_DAYS), target);
        shown = exact.length + near.length;
        const from = new Date(+target - WINDOW_DAYS * DAY), to = new Date(+target + WINDOW_DAYS * DAY);
        if (exact.length) html += group(t('on', { date: longDate(target) }), exact.length === 1 ? t('flight1') : t('flightsN', { n: exact.length })) + cards(exact);
        else if (near.length) html += `<div class="legs-note">${esc(t('noLegsOnDay', { date: longDate(target) }))}</div>`;
        if (near.length) html += group(t('weekAround'), shortDate(from) + ' – ' + shortDate(to)) + cards(near);
      } else {
        const sorted = sortRows(rows);
        shown = sorted.length;
        html = cards(sorted);
      }

      const filtered = !!(qf || qt || pax || target);
      count.innerHTML = `<strong>${shown}</strong> ${shown === 1 ? t('legs1') : t('legsN')}${filtered ? t('ofTotal', { n: legs.length }) : ''}`;
      // only offer "Clear filters" when something is set
      $('flReset').hidden = !filtered && fSort.value === 'date';
      list.innerHTML = shown
        ? html
        : `<div class="legs-empty"><strong>${esc(!legs.length ? t('noLegsNow') : target ? t('noLegsAround', { date: longDate(target) }) : t('noLegsRoute'))}</strong><p>${t('noLegsLead')}</p>
           <button type="button" data-open-request data-from="${esc(fFrom.value.trim())}" data-to="${esc(fTo.value.trim())}" data-date="${target ? fDate.value : ''}" data-pax="${pax || ''}">${t('requestAFlight')}</button></div>`;
    }
    [fFrom, fTo, fDate, fPax, fSort].forEach(el => { el.addEventListener('input', render); el.addEventListener('change', render); });
    $('flReset').addEventListener('click', () => {
      fFrom.value = ''; fTo.value = ''; fDate.value = ''; fDate.type = 'text'; fPax.value = ''; fSort.value = 'date'; render();
    });
    if ($('flSwap')) $('flSwap').addEventListener('click', () => { [fFrom.value, fTo.value] = [fTo.value, fFrom.value]; render(); });
    // filters handed over by the search on the homepage: empty-legs?from=…&to=…&date=…&pax=…
    const params = new URLSearchParams(location.search);
    if (params.get('from')) fFrom.value = params.get('from');
    if (params.get('to')) fTo.value = params.get('to');
    if (/^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '')) { fDate.type = 'date'; fDate.value = params.get('date'); }
    if (params.get('pax') && [...fPax.options].some(o => o.value === params.get('pax'))) fPax.value = params.get('pax');
    render();
  }
});

/* ---------- contact page form ---------- */
(function(){
  const form = document.getElementById('contactForm');
  if(!form) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const v = n => form.elements[n].value.trim();
    const btn = form.querySelector('.req-submit'), note = form.querySelector('.req-note');
    // the thank-you shows straight away (FormSubmit can be slow to answer); the filled-in form
    // stays hidden underneath, so it comes back with an error note if sending fails after all
    const fieldsShown = [...form.children];
    fieldsShown.forEach(el => { el.hidden = true; });
    const done = document.createElement('div');
    done.className = 'form-done';
    done.innerHTML = `
      <div class="tick">✓</div>
      <h3>${t('messageSent')}</h3>
      <p>${esc(t('thanks', { name: v('name'), email: v('email') }))}</p>`;
    form.appendChild(done);
    sendRequest('Contactformulier: ' + v('topic') + ' (' + v('name') + ')', {
      'Soort': 'Contactformulier', 'Taal': LANG.toUpperCase(), 'Onderwerp': v('topic'),
      'Naam': v('name'), 'E-mail': v('email'), 'Telefoon': v('phone') || '-',
      'Bericht': v('message'), _replyto: v('email')
    }).then(() => {
      fieldsShown.forEach(el => el.remove());
    }).catch(() => {
      done.remove();
      fieldsShown.forEach(el => { el.hidden = false; });
      btn.disabled = false; btn.textContent = t('retry');
      note.classList.add('error');
      note.textContent = t('sendFailed', { email: CONTACT_EMAIL });
    });
  });
})();

/* ---------- group charter page: request form with one or more flights ---------- */
// "Retour" shows one flight with a return date, "Enkele reis" one flight, "Meerdere bestemmingen"
// lets the visitor add up to 6 flights. The request is mailed like the contact form.
(function(){
  const form = document.getElementById('groupForm');
  if (!form) return;
  const NL = LANG === 'nl';
  const L = NL
    ? { flight: 'VLUCHT', from: 'VAN', to: 'NAAR', date: 'DATUM', ret: 'RETOURDATUM', phFrom: 'Vertrek', phTo: 'Bestemming', remove: 'Verwijder vlucht',
        sent: 'Aanvraag verstuurd', thanks: 'Bedankt, {name}. We sturen je zo snel mogelijk een voorstel via {email}.' }
    : { flight: 'FLIGHT', from: 'FROM', to: 'TO', date: 'DATE', ret: 'RETURN DATE', phFrom: 'Departure', phTo: 'Destination', remove: 'Remove flight',
        sent: 'Request sent', thanks: 'Thank you, {name}. We will send you a proposal as soon as possible at {email}.' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const legs = document.getElementById('gcLegs'), add = document.getElementById('gcAdd');
  const today = new Date().toISOString().slice(0, 10);
  const MAX_LEGS = 6;
  const type = () => form.elements.tripType.value;
  const multi = () => /Meerdere|Multiple/.test(type());

  function addLeg(){
    const n = legs.children.length + 1;
    const leg = document.createElement('div');
    leg.className = 'gc-leg';
    leg.innerHTML = `
      <div class="gc-leg-head"><span class="req-legend">${L.flight} ${n}</span>${n > 1 ? `<button type="button" class="gc-remove" aria-label="${L.remove} ${n}">×</button>` : ''}</div>
      <div class="req-fields">
        <label>${L.from}<input name="from${n}" required list="cityFromList" placeholder="${L.phFrom}"></label>
        <label>${L.to}<input name="to${n}" required list="cityToList" placeholder="${L.phTo}"></label>
        <label>${L.date}<input name="date${n}" type="date" required min="${today}" data-time="time${n}"><input type="hidden" name="time${n}"></label>
        ${n === 1 ? `<label class="gc-return">${L.ret}<input name="returnDate" type="date" min="${today}" data-time="returnTime"><input type="hidden" name="returnTime"></label>` : ''}
      </div>`;
    legs.appendChild(leg);
    const rm = leg.querySelector('.gc-remove');
    if (rm) rm.addEventListener('click', () => { leg.remove(); renumber(); });
    // the next flight starts where the previous one ended
    if (n > 1) {
      const prevTo = form.elements['to' + (n - 1)];
      if (prevTo && prevTo.value) leg.querySelector('input[name^="from"]').value = prevTo.value;
    }
    update();
  }
  function renumber(){
    [...legs.children].forEach((leg, i) => {
      const n = i + 1;
      leg.querySelector('.req-legend').textContent = `${L.flight} ${n}`;
      const rm = leg.querySelector('.gc-remove');
      if (rm) rm.setAttribute('aria-label', `${L.remove} ${n}`);
      leg.querySelectorAll('input[name]').forEach(inp => { if (inp.name !== 'returnDate') inp.name = inp.name.replace(/\d+$/, n); });
    });
    update();
  }
  function update(){
    const isMulti = multi();
    // only the first flight stays when leaving "multiple destinations"
    if (!isMulti) [...legs.children].slice(1).forEach(l => l.remove());
    legs.classList.toggle('is-multi', isMulti);
    const ret = legs.querySelector('.gc-return');
    if (ret) {
      const on = type() === 'Retour' || type() === 'Return';
      ret.hidden = !on;
      ret.querySelector('input').required = on;
    }
    add.hidden = !isMulti || legs.children.length >= MAX_LEGS;
  }
  // a destination filled in later becomes the departure of the next flight, if that is still empty
  legs.addEventListener('change', e => {
    const m = e.target.name && e.target.name.match(/^to(\d+)$/);
    const next = m && form.elements['from' + (+m[1] + 1)];
    if (next && !next.value) next.value = e.target.value;
  });
  form.elements.tripType.addEventListener('change', () => {
    if (multi() && legs.children.length < 2) addLeg(); else update();
  });
  add.addEventListener('click', () => {
    addLeg();
    const last = legs.lastElementChild.querySelector('input[name^="to"]');
    if (last) last.focus();
  });
  addLeg();

  // the short form at the top of the page: its answers go into the full form below, which then scrolls into view
  const start = document.getElementById('gcStart');
  if (start) {
    const s = start.elements;
    start.querySelector('.trip-swap').addEventListener('click', () => { [s.from.value, s.to.value] = [s.to.value, s.from.value]; });
    start.addEventListener('submit', e => {
      e.preventDefault();
      const put = (name, val) => {
        const el = form.elements[name];
        if (!el || !val) return;
        el.value = val;
        ['input', 'change'].forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
      };
      put('from1', s.from.value.trim());
      put('to1', s.to.value.trim());
      // the time first: the date button shows it as soon as the date is set
      put('time1', s.date.value && s.time ? s.time.value : '');
      put('date1', /^\d{4}-\d{2}-\d{2}$/.test(s.date.value) ? s.date.value : '');
      put('pax', s.pax.value.trim());
      openModal();
    });
  }

  // The full form opens in a pop-up (from the short form at the top and the buttons marked data-gc-open).
  // It is the same form as further down the page: it moves into the pop-up and back when the pop-up closes.
  const home = document.createComment('group form');
  form.before(home);
  let dlg = null;
  function openModal(){
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'req-modal gc-modal';
      dlg.setAttribute('aria-labelledby', 'gcTitle');
      dlg.innerHTML = NL
        ? `<div class="req-head"><span class="req-badge">GROEPSCHARTER</span><h3 id="gcTitle">Vraag een <em>groepsofferte</em> aan</h3><p>Vul in wat je weet. Je ontvangt eerst een vrijblijvend voorstel.</p><button type="button" class="req-close" aria-label="${t('close')}">×</button></div>`
        : `<div class="req-head"><span class="req-badge">GROUP CHARTER</span><h3 id="gcTitle">Request a <em>group quote</em></h3><p>Fill in what you know. You receive a proposal first, free of obligation.</p><button type="button" class="req-close" aria-label="${t('close')}">×</button></div>`;
      document.body.appendChild(dlg);
      dlg.querySelector('.req-close').addEventListener('click', () => dlg.close());
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('close', () => home.after(form));
    }
    dlg.appendChild(form);
    dlg.scrollTop = 0;
    if (!dlg.open) dlg.showModal();
    // straight to the first field that still needs an answer
    const next = ['from1', 'to1', 'pax'].map(n => form.elements[n]).find(el => el && !el.value);
    if (next) next.focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-gc-open]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openModal(); }));

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const v = n => (form.elements[n] ? form.elements[n].value.trim() : '');
    const d = n => v(n).split('-').reverse().join('-');  // 2027-05-01 -> 01-05-2027
    const fields = { 'Soort': 'Groepscharter', 'Taal': LANG.toUpperCase(), 'Soort reis': v('tripType') };
    [...legs.children].forEach((leg, i) => {
      const n = i + 1;
      fields['Vlucht ' + n] = `${v('from' + n)} → ${v('to' + n)} · ${d("date" + n)}${v('time' + n) ? ' ' + v('time' + n) : ''}`;
    });
    if (!legs.querySelector('.gc-return').hidden) fields["Retourdatum"] = d("returnDate") + (v('returnTime') ? ' ' + v('returnTime') : '');
    const extras = [...form.querySelectorAll('input[name="extras"]:checked')].map(c => c.value);
    Object.assign(fields, {
      'Aantal personen': v('pax'), 'Soort groep': v('groupType'), 'Bagage': v('baggage'),
      'Extra wensen': extras.join(', ') || '-',
      'Naam': v('name'), 'Bedrijf': v('company') || '-', 'E-mail': v('email'), 'Telefoon': v('phone') || '-',
      'Opmerkingen': v('message') || '-', _replyto: v('email')
    });
    const btn = form.querySelector('.req-submit'), note = form.querySelector('.req-note');
    const fieldsShown = [...form.children];
    fieldsShown.forEach(el => { el.hidden = true; });
    const done = document.createElement('div');
    done.className = 'form-done';
    done.innerHTML = `
      <div class="tick">✓</div>
      <h3>${L.sent}</h3>
      <p>${esc(L.thanks.replace('{name}', v('name')).replace('{email}', v('email')))}</p>`;
    form.appendChild(done);
    if (dlg && dlg.open) dlg.scrollTop = 0; else form.scrollIntoView({ block: 'start' });
    sendRequest(`Groepscharter: ${v('pax')} personen, ${v('from1')} → ${v('to1')} (${v('name')})`, fields)
      .then(() => { fieldsShown.forEach(el => el.remove()); })
      .catch(() => {
        done.remove();
        fieldsShown.forEach(el => { el.hidden = false; });
        update();
        btn.disabled = false; btn.textContent = t('retry');
        note.classList.add('error');
        note.textContent = t('sendFailed', { email: CONTACT_EMAIL });
      });
  });
})();

/* ---------- empty legs page: the search and filters fold away behind one button on phones ---------- */
(function(){
  const box = document.getElementById('legsFilter');
  if (!box) return;
  const btn = box.querySelector('.filter-toggle'), hint = btn.querySelector('small');
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  // the button shows what is being searched for, so it is clear without opening it
  function summary(){
    const from = val('flFrom'), to = val('flTo'), date = val('flDate'), pax = document.getElementById('flPax');
    const parts = [];
    if (from || to) parts.push((from || t('anywhere')) + ' → ' + (to || t('anywhere')));
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) parts.push(new Date(date + 'T00:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }));
    if (pax && pax.value) parts.push(pax.options[pax.selectedIndex].text);
    hint.textContent = parts.length ? parts.join(' · ') : hint.dataset.hint;
  }
  btn.addEventListener('click', () => {
    const open = !box.classList.contains('is-open');
    // folding away: leave the field, so an open city or date list closes with it
    if (!open && box.contains(document.activeElement)) document.activeElement.blur();
    box.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  });
  box.addEventListener('input', summary);
  box.addEventListener('change', summary);
  summary();
  // filters handed over from the homepage search are filled in after this script: summarise again
  DEALS_READY.then(() => setTimeout(summary, 0));
})();

/* ---------- WhatsApp: floating button bottom right on every page ---------- */
// Opens a chat with 020 550 0532 with a greeting already typed in the visitor's language.
(function(){
  const link = document.querySelector('.footer-social .wa-link');
  if (!link) return;
  const a = document.createElement('a');
  a.className = 'wa-float';
  a.href = link.getAttribute('href');
  a.target = '_blank'; a.rel = 'noopener';
  const label = LANG === 'nl' ? 'Stuur ons een WhatsApp-bericht' : 'Send us a WhatsApp message';
  a.setAttribute('aria-label', label); a.title = label;
  a.innerHTML = link.querySelector('svg').outerHTML;
  document.body.appendChild(a);
  // On phones and tablets the button would sit on top of the request block at the top of the page
  // (home, private jet, group charter), so it steps aside while that block is on screen.
  const blocks = [...document.querySelectorAll('.page-hero .trip-card, .hero .trip-card, .gc-start')];
  if (blocks.length && 'IntersectionObserver' in window) {
    const small = window.matchMedia('(max-width: 900px)');
    const seen = new Set();
    const update = () => a.classList.toggle('is-hidden', small.matches && seen.size > 0);
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      update();
    });
    blocks.forEach(b => io.observe(b));
    small.addEventListener('change', update);
  }
})();
