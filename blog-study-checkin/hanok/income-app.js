/* Attach after the optional hanok UI. Leave the original album intact on load failure. */
(() => {
  'use strict';
  const awards = document.querySelector('.tabs-box [data-tab="awards"]');
  const menu = document.getElementById('hkMenu');
  const home = document.getElementById('tab-home');
  const village = document.getElementById('hkHome');
  if (!window.IncomeBook || !awards || !menu || !home || !village ||
      !getComputedStyle(document.documentElement).getPropertyValue('--income-loaded').trim()) return;

  // The existing API's JSONP fallback must never put records, photos or a PIN in a URL.
  async function post(payload) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch(SCRIPT_URL, {
        method:'POST', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
        body:JSON.stringify({...payload, nickname:state.me.nickname, pin:state.pin}), signal:ctrl.signal
      });
      if (!res.ok) throw Error('network');
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  const root = document.createElement('section');
  root.hidden = true;
  root.id = 'tab-income';
  root.setAttribute('aria-label','수익 인증');
  const strip = document.createElement('div');
  strip.id = 'income-strip';
  const tab = document.createElement('button');
  tab.className = 'tab';
  tab.type = 'button';
  tab.dataset.tab = 'income';
  tab.setAttribute('aria-controls',root.id);
  tab.innerHTML = IncomeBook.coin + '수익';
  tab.onclick = () => { switchTab('income'); window.scrollTo(0,0); };
  const demo = state.demo ? IncomeBook.sample() : null;
  const book = IncomeBook.mount({
    root, strip, demo:!!demo,
    viewer:() => state.me && state.pin ? state.me.nickname : '',
    request:payload => demo ? demo(state.me.nickname,payload) : post(payload),
    login:() => document.getElementById('topAuthBtn').click(),
    open:tab.onclick,
    face:name => {
      const m = state.summary?.members?.find(member => member.nickname === name);
      return m ? avFaceHtml(m) : '';
    }
  });
  home.after(root);
  village.before(strip);
  awards.before(tab);
  awards.classList.remove('tab','on');
  awards.classList.add('hk-button','ib-album');
  menu.append(awards);
  TAB_RENDERS.income = () => {};
  window.StudyIncome = book;
  // A sign-out or a different saved profile in a second tab also ends this view.
  window.addEventListener('storage',e=>{
    if ((e.key===LS_KEY || e.key===null) && state.me) {
      const saved=loadMe();
      if (saved?.me?.nickname!==state.me.nickname || saved?.pin!==state.pin) {
        book.signOut();
        location.reload();
      }
    }
  });
  book.sync(state.tab);
})();
