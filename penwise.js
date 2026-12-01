/* Penwise plans, payments and ads — shared by PDFTools.html (Docs) and books.html (Books).
   Plans: Free (with ads) · Pro · Business. The server (penwise-billing / bookdesk-ai) enforces every limit;
   this file only shows plans, takes payment and shows ads to Free users on allowed screens. */
(function(){
'use strict';
const CFG = {
  supabaseUrl: 'https://xovychuglovhvdapbmvu.supabase.co',
  supabaseKey: 'sb_publishable_L28a0SrvPDg0cnTFTaKuoA_oKRErJkM',
  // Google AdSense: fill in after AdSense approves the site (Ads → By ad unit → Display ads).
  // While empty, Free users see a small Penwise Pro card in the same places instead of ads.
  adsenseClient: '',            // e.g. 'ca-pub-1234567890123456'
  adSlots: { home: '', tools: '', done: '' },
  // Prices shown on the website. The Play Store and App Store show their own local prices.
  webPrices: { penwise_pro_monthly: 3.99, penwise_pro_yearly: 39.99, penwise_business_monthly: 9.99, penwise_business_yearly: 99.99 },
  webCurrency: 'USD',
  playPackage: 'com.abdullahmuhy.penwise',
};
const PRODUCTS = ['penwise_pro_monthly','penwise_pro_yearly','penwise_business_monthly','penwise_business_yearly'];
const PLAN_INFO = {
  free: {name:'Free', limit:10, ws:1},
  pro: {name:'Pro', limit:150, ws:3},
  business: {name:'Business', limit:1000, ws:25},
};
const FEATURES = {
  free: ['All PDF tools, scanner, reader and signing','Read aloud','10 AI requests a month','1 Books workspace','Includes ads'],
  pro: ['No ads','150 AI requests a month','Draft contracts','Up to 3 Books workspaces','AI reads bank statements and invoices'],
  business: ['Everything in Pro','1,000 AI requests a month, shared with your team','Invite your team with roles','Up to 25 Books workspaces','For companies, shops and accountants'],
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const note = (m, ms) => (window.toast ? window.toast(m, ms) : alert(m));

// ── Session (shared with Books and the Docs AI tools) ──
const S = {
  get(){ try { return JSON.parse(localStorage.getItem('bookdesk.session')); } catch(e){ return null; } },
  set(s){ try { s ? localStorage.setItem('bookdesk.session', JSON.stringify(s)) : localStorage.removeItem('bookdesk.session'); } catch(e){} },
  async token(){
    const s = this.get(); if (!s) return null;
    if (Date.now()/1000 > (s.expires_at || 0) - 60){
      const r = await fetch(CFG.supabaseUrl + '/auth/v1/token?grant_type=refresh_token', {method:'POST', headers:{apikey:CFG.supabaseKey,'content-type':'application/json'}, body:JSON.stringify({refresh_token:s.refresh_token})}).catch(() => null);
      const j = r && await r.json().catch(() => null);
      if (!r || !r.ok || !j || !j.access_token){ if (r && r.status >= 400 && r.status < 500) this.set(null); return null; }
      this.set({access_token:j.access_token, refresh_token:j.refresh_token, expires_at:j.expires_at || Math.floor(Date.now()/1000) + (j.expires_in || 3600), user:j.user});
    }
    return this.get().access_token;
  },
};
async function billing(action, extra){
  const tok = await S.token(); if (!tok) throw Object.assign(new Error('Please sign in first.'), {signin:true});
  let r;
  try { r = await fetch(CFG.supabaseUrl + '/functions/v1/penwise-billing', {method:'POST', headers:{apikey:CFG.supabaseKey, Authorization:'Bearer ' + tok, 'content-type':'application/json'}, body:JSON.stringify(Object.assign({action}, extra || {}))}); }
  catch(e){ throw new Error('Could not reach Penwise. Check your internet connection.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ('Error ' + r.status));
  return j;
}

// ── iPhone app: connect the native StoreKit plugin (ios-app/native/PenwiseIAPPlugin.swift) ──
const CAP = window.Capacitor && window.Capacitor.Plugins;
if (!window.PenwiseIAP && CAP && CAP.PenwiseIAP){
  const P = CAP.PenwiseIAP;
  window.PenwiseIAP = {
    prices: async ids => (await P.products({ids})).prices || {},
    purchase: async id => {
      try { return await P.purchase({id, appAccountToken: (S.get() && S.get().user && S.get().user.id) || undefined}); }
      catch(e){ if (e && (e.code === 'CANCELLED' || /cancel/i.test(e.message || ''))){ const a = new Error('cancelled'); a.name = 'AbortError'; throw a; } throw e; }
    },
    restore: async () => (await P.restore()).transactions || [],
    manage: () => P.manage(),
  };
}

// ── Where the app is running ──
const ENV = (() => {
  if (window.PenwiseIAP || (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios')) return 'ios';
  if ('getDigitalGoodsService' in window || document.referrer.startsWith('android-app://') || sessionStorage.getItem('pw-twa') === '1') { try { sessionStorage.setItem('pw-twa','1'); } catch(e){} return 'play'; }
  return 'web';
})();

// ── Plan status (cached so pages can decide on ads without waiting) ──
let status = (() => { try { return JSON.parse(localStorage.getItem('penwise.plan')) || null; } catch(e){ return null; } })();
const listeners = [];
function setStatus(s){
  status = s; try { localStorage.setItem('penwise.plan', JSON.stringify(s)); } catch(e){}
  listeners.forEach(f => { try { f(s); } catch(e){} });
}
async function refresh(){
  if (!S.get()){ setStatus({plan:'free', signedIn:false, at:Date.now()}); return status; }
  try { const s = await billing('status'); setStatus(Object.assign(s, {signedIn:true, at:Date.now()})); }
  catch(e){ if (e.signin) setStatus({plan:'free', signedIn:false, at:Date.now()}); }
  return status;
}
const plan = () => (status && S.get() ? status.plan : 'free') || 'free';
const isPaid = () => plan() !== 'free';

// ── Google Play Billing (Android app) ──
let _dgs = null;
async function dgs(){
  if (_dgs !== null) return _dgs;
  try { _dgs = 'getDigitalGoodsService' in window ? await window.getDigitalGoodsService('https://play.google.com/billing') : false; } catch(e){ _dgs = false; }
  return _dgs;
}
async function storePrices(){
  const out = {};
  if (ENV === 'play'){ const svc = await dgs(); if (svc){ try { (await svc.getDetails(PRODUCTS)).forEach(d => { out[d.itemId] = fmtPrice(d.price.value, d.price.currency); }); } catch(e){} } }
  if (ENV === 'ios' && window.PenwiseIAP && window.PenwiseIAP.prices){ try { Object.assign(out, await window.PenwiseIAP.prices(PRODUCTS)); } catch(e){} }
  if (!Object.keys(out).length) PRODUCTS.forEach(p => out[p] = fmtPrice(CFG.webPrices[p], CFG.webCurrency));
  return out;
}
function fmtPrice(v, cur){ try { return new Intl.NumberFormat(undefined, {style:'currency', currency:cur}).format(Number(v)); } catch(e){ return cur + ' ' + v; } }
async function buyPlay(pid){
  const svc = await dgs(); if (!svc) throw new Error('Google Play billing is not available. Update the Penwise app from the Play Store.');
  const data = {sku: pid};
  if (status && status.source === 'play' && status.product_id && status.product_id !== pid){
    try { const old = (await svc.listPurchases()).find(p => p.itemId === status.product_id); if (old){ data.oldSku = old.itemId; data.purchaseToken = old.purchaseToken; } } catch(e){}
  }
  const req = new PaymentRequest([{supportedMethods:'https://play.google.com/billing', data}], {total:{label:'Total', amount:{currency:'USD', value:'0'}}});
  const res = await req.show();
  const token = res.details && res.details.purchaseToken;
  try { await billing('play_verify', {product_id: pid, token}); await res.complete('success'); }
  catch(e){ await res.complete('fail').catch(() => {}); throw e; }
}
async function restorePlay(){
  const svc = await dgs(); if (!svc) return false;
  const list = await svc.listPurchases().catch(() => []);
  let ok = false;
  for (const p of list) if (PRODUCTS.includes(p.itemId)){ try { const r = await billing('play_verify', {product_id:p.itemId, token:p.purchaseToken}); if (r.plan !== 'free') ok = true; } catch(e){} }
  return ok;
}
// ── App Store (iPhone app; window.PenwiseIAP is provided by the native shell) ──
async function buyApple(pid){
  const t = await window.PenwiseIAP.purchase(pid);
  if (!t || !t.transactionId) throw new Error('The purchase was not completed.');
  await billing('apple_verify', {transaction_id: t.originalTransactionId || t.transactionId});
}
async function restoreApple(){
  const list = await window.PenwiseIAP.restore();
  let ok = false;
  for (const t of list || []) { try { const r = await billing('apple_verify', {transaction_id: t.originalTransactionId || t.transactionId}); if (r.plan !== 'free') ok = true; } catch(e){} }
  return ok;
}
// ── Website (Paystack) ──
async function buyWeb(pid){
  if (!status || !status.web_checkout) throw new Error('Paying on the website is coming soon. You can subscribe in the Penwise app on Google Play.');
  const r = await billing('web_checkout', {product_id: pid, return_url: location.origin + location.pathname + '?paid=1'});
  location.href = r.url;
}

// ── Upgrade screen ──
let _period = 'yearly';
async function upgrade(opts){
  opts = opts || {};
  injectCss();
  if (!S.get()){
    if (window.PenwiseSignIn){ const ok = await window.PenwiseSignIn('Create a free Penwise account or sign in first. Your plan works on every device you sign in on.'); if (!ok) return; }
    else return note('Please sign in first.');
  }
  close();
  const m = document.createElement('div'); m.id = 'pw-plans'; m.innerHTML = `<div class="pwp-scrim"></div><div class="pwp-box" role="dialog" aria-modal="true" aria-label="Penwise plans"><div class="pwp-load">Loading plans…</div></div>`;
  document.body.appendChild(m); document.body.classList.add('pwp-open');
  m.querySelector('.pwp-scrim').onclick = close;
  await refresh();
  const prices = await storePrices();
  render(m.querySelector('.pwp-box'), prices, opts);
}
function render(box, prices, opts){
  const cur = plan(), st = status || {};
  const used = st.ai_used != null ? `${st.ai_used} of ${st.ai_limit} AI requests used this month` : '';
  const card = (p) => {
    const pid = `penwise_${p}_${_period}`, on = cur === p, mon = prices[`penwise_${p}_monthly`];
    const best = /Business/.test(opts.reason || '') ? p === 'business' : p === 'pro';
    return `<div class="pwp-card ${best ? 'best' : ''} ${on ? 'on' : ''}">
      ${best ? `<span class="pwp-tag">${p === 'pro' ? 'Most popular' : 'Best for teams'}</span>` : ''}
      <h3>Penwise ${PLAN_INFO[p].name}</h3>
      <div class="pwp-price"><b>${esc(prices[pid] || '')}</b><span>/${_period === 'yearly' ? 'year' : 'month'}</span></div>
      ${_period === 'yearly' && mon ? `<div class="pwp-sub">or ${esc(mon)} a month</div>` : '<div class="pwp-sub">&nbsp;</div>'}
      <ul>${FEATURES[p].map(f => `<li>${CHECK}${esc(f)}</li>`).join('')}</ul>
      <button class="pwp-btn ${on ? 'ghost' : ''}" data-buy="${pid}" ${on && st.product_id === pid ? 'disabled' : ''}>${on ? (st.product_id === pid ? 'Your plan' : 'Switch billing') : cur === 'business' && p === 'pro' ? 'Switch to Pro' : 'Get ' + PLAN_INFO[p].name}</button>
    </div>`;
  };
  const storeName = ENV === 'play' ? 'Google Play' : ENV === 'ios' ? 'your Apple ID' : 'your card';
  box.innerHTML = `
    <button class="pwp-x" aria-label="Close" data-close>${XI}</button>
    <div class="pwp-head"><div class="pwp-logo">${LOGO}</div><h2>${opts.title ? esc(opts.title) : cur === 'free' ? 'Upgrade Penwise' : 'Your Penwise plan'}</h2>
      ${opts.reason ? `<p class="pwp-reason">${esc(opts.reason)}</p>` : ''}
      <p class="pwp-now">You are on <b>${PLAN_INFO[cur].name}</b>${st.expires_at && cur !== 'free' ? ` · ${st.auto_renew ? 'renews' : 'ends'} ${new Date(st.expires_at).toLocaleDateString()}` : ''}${used ? ' · ' + used : ''}</p></div>
    <div class="pwp-seg"><button data-p="monthly" class="${_period === 'monthly' ? 'on' : ''}">Monthly</button><button data-p="yearly" class="${_period === 'yearly' ? 'on' : ''}">Yearly <i>2 months free</i></button></div>
    <div class="pwp-cards">${card('pro')}${card('business')}</div>
    <div class="pwp-free"><b>Free</b> · ${FEATURES.free.map(esc).join(' · ')}</div>
    <div class="pwp-err" role="alert"></div>
    <div class="pwp-foot">
      ${ENV !== 'web' ? '<button class="pwp-link" data-restore>Restore purchases</button>' : ''}
      ${cur !== 'free' ? '<button class="pwp-link" data-manage>Manage or cancel subscription</button>' : ''}
      <a class="pwp-link" href="./terms.html" target="_blank" rel="noopener">Terms</a><a class="pwp-link" href="./privacy.html" target="_blank" rel="noopener">Privacy</a>
    </div>
    <p class="pwp-small">Paid with ${storeName}. Subscriptions renew automatically at the price shown until you cancel; cancel at least 24 hours before the renewal date${ENV === 'play' ? ' in Google Play → Subscriptions' : ENV === 'ios' ? ' in Settings → your name → Subscriptions' : ' from this screen'}. ${ENV === 'web' ? 'Prices are in US dollars; your bank may convert them to your currency.' : ''} AI limits reset on the 1st of each month.</p>`;
  const err = box.querySelector('.pwp-err');
  box.querySelector('[data-close]').onclick = close;
  box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { _period = b.dataset.p; render(box, prices, opts); });
  box.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => {
    err.textContent = ''; const old = b.textContent; b.disabled = true; b.textContent = 'Please wait…';
    try {
      const pid = b.dataset.buy;
      if (ENV === 'play') await buyPlay(pid); else if (ENV === 'ios') await buyApple(pid); else { await buyWeb(pid); return; }
      await refresh(); close(); note('Welcome to Penwise ' + PLAN_INFO[plan()].name + '!', 4000);
    } catch(e){ if (e && e.name !== 'AbortError') err.textContent = e.message || String(e); b.disabled = false; b.textContent = old; }
  });
  const rs = box.querySelector('[data-restore]');
  if (rs) rs.onclick = async () => { rs.textContent = 'Checking…'; const ok = ENV === 'play' ? await restorePlay() : await restoreApple().catch(() => false); await refresh(); rs.textContent = 'Restore purchases'; if (ok){ close(); note('Your plan is restored.'); } else err.textContent = 'No active Penwise subscription was found for this ' + (ENV === 'play' ? 'Google account.' : 'Apple ID.'); };
  const mg = box.querySelector('[data-manage]');
  if (mg) mg.onclick = async () => {
    const src = st.source;
    if (src === 'play') return window.open(`https://play.google.com/store/account/subscriptions?sku=${encodeURIComponent(st.product_id || '')}&package=${CFG.playPackage}`, '_blank');
    if (src === 'apple') return window.PenwiseIAP && window.PenwiseIAP.manage ? window.PenwiseIAP.manage() : window.open('https://apps.apple.com/account/subscriptions', '_blank');
    if (src === 'web' && ENV === 'ios'){ err.textContent = 'This subscription was bought on the Penwise website. To change or cancel it, sign in on the Penwise website in a web browser.'; return; }
    if (src === 'play' && ENV === 'ios'){ err.textContent = 'This subscription was bought on Google Play. Manage it in the Play Store on your Android device.'; return; }
    if (src === 'web'){ try { const r = await billing('web_manage'); location.href = r.url; } catch(e){ err.textContent = e.message; } return; }
    err.textContent = 'This plan was added by Penwise support and does not renew.';
  };
}
function close(){ const m = $('#pw-plans'); if (m) m.remove(); document.body.classList.remove('pwp-open'); }

// ── Ads (Free plan only, never in the Android/iPhone stores' review builds without a consent setup) ──
let _adsLoaded = false;
function adHTML(slot){
  if (CFG.adsenseClient && CFG.adSlots[slot] && ENV !== 'ios'){
    if (!_adsLoaded){ _adsLoaded = true; const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CFG.adsenseClient; document.head.appendChild(s); }
    return `<div class="pw-ad-l">Advertisement</div><ins class="adsbygoogle" style="display:block" data-ad-client="${CFG.adsenseClient}" data-ad-slot="${CFG.adSlots[slot]}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
  }
  return `<button class="pw-house" type="button" onclick="Penwise.upgrade()"><span class="pw-house-ic">${LOGO}</span><span><b>Penwise Pro: no ads</b><i>150 AI requests a month, contract drafting and more</i></span><span class="pw-house-go">See plans</span></button>`;
}
function ad(el, slot){
  if (!el) return;
  injectCss();
  const draw = () => {
    if (isPaid()){ el.innerHTML = ''; el.style.display = 'none'; return; }
    if (el.dataset.adOn === slot) return;
    el.dataset.adOn = slot; el.style.display = ''; el.classList.add('pw-ad'); el.innerHTML = adHTML(slot);
    if (el.querySelector('ins.adsbygoogle')) { try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch(e){} }
  };
  draw();
  if (!el._pwl){ el._pwl = true; listeners.push(() => { el.dataset.adOn = ''; draw(); }); }
}

// ── Back from website checkout ──
async function afterCheckout(){
  const q = new URLSearchParams(location.search);
  if (!q.has('paid') && !q.has('reference')) return;
  history.replaceState(null, '', location.pathname + location.hash);
  note('Confirming your payment…', 3000);
  for (let i = 0; i < 10; i++){ await new Promise(r => setTimeout(r, 2000)); await refresh(); if (isPaid()){ note('Welcome to Penwise ' + PLAN_INFO[plan()].name + '!', 5000); return; } }
  note('Your payment is being processed. Your plan will switch on in a few minutes.', 6000);
}

// ── Styles ──
const CHECK = '<svg viewBox="0 0 24 24" class="pwp-ck"><polyline points="20 6 9 17 4 12"/></svg>';
const XI = '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const LOGO = '<svg viewBox="0 0 24 24"><path d="M12 21 7.5 11.5 9 3h6l1.5 8.5z"/><path d="M12 21v-8"/><circle cx="12" cy="11" r="1.5"/></svg>';
let _css = false;
function injectCss(){
  if (_css) return; _css = true;
  const st = document.createElement('style'); st.id = 'pw-css';
  st.textContent = `
#pw-plans{position:fixed;inset:0;z-index:9000;display:flex;align-items:flex-end;justify-content:center}
.pwp-scrim{position:absolute;inset:0;background:rgba(0,0,0,.55);backdrop-filter:blur(3px)}
.pwp-box{position:relative;width:100%;max-width:760px;max-height:94vh;overflow:auto;background:var(--bg,#0e1014);color:var(--text,#eef1f6);border-radius:24px 24px 0 0;padding:22px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.4);font-family:inherit}
@media(min-width:760px){#pw-plans{align-items:center}.pwp-box{border-radius:24px;padding:28px}}
body.pwp-open{overflow:hidden}
.pwp-load{padding:60px 0;text-align:center;color:var(--text2,#a2aab8)}
.pwp-x{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:12px;border:none;background:var(--surface2,#1f232b);color:var(--text,#fff);display:flex;align-items:center;justify-content:center;cursor:pointer}
.pwp-x svg,.pwp-ck,.pwp-logo svg,.pw-house-ic svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pwp-x svg{width:18px;height:18px}
.pwp-head{text-align:center;padding:4px 30px 0}
.pwp-logo{width:52px;height:52px;margin:0 auto 10px;border-radius:16px;background:linear-gradient(135deg,#ff7a4d,#e0402a);display:flex;align-items:center;justify-content:center;color:#fff}.pwp-logo svg{width:26px;height:26px}
.pwp-head h2{margin:0 0 6px;font-size:22px;letter-spacing:-.3px}
.pwp-reason{margin:0 auto 8px;max-width:520px;font-size:14px;color:var(--text,#fff);background:rgba(99,102,241,.12);border:1px solid rgba(99,102,241,.3);border-radius:12px;padding:9px 12px}
.pwp-now{margin:0;font-size:13px;color:var(--text2,#a2aab8)}
.pwp-seg{display:flex;max-width:340px;margin:16px auto 14px;background:var(--surface2,#1f232b);border-radius:14px;padding:4px}
.pwp-seg button{flex:1;border:none;background:none;color:var(--text2,#a2aab8);font:600 14px/1.2 inherit;font-family:inherit;padding:10px;border-radius:11px;cursor:pointer}
.pwp-seg button.on{background:var(--surface,#171a20);color:var(--text,#fff);box-shadow:0 1px 4px rgba(0,0,0,.2)}.pwp-seg i{font-style:normal;font-size:11px;color:var(--ok,#22c55e);margin-left:4px}
.pwp-cards{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:600px){.pwp-cards{grid-template-columns:1fr}}
.pwp-card{position:relative;background:var(--surface,#171a20);border:1px solid var(--border,#2a2f39);border-radius:18px;padding:18px 16px 16px;display:flex;flex-direction:column}
.pwp-card.best{border-color:var(--accent,#f0563a);box-shadow:0 0 0 1px var(--accent,#f0563a)}
.pwp-card.on{border-color:var(--ok,#22c55e);box-shadow:0 0 0 1px var(--ok,#22c55e)}
.pwp-tag{position:absolute;top:-10px;left:16px;background:var(--accent,#f0563a);color:#fff;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px}
.pwp-card h3{margin:0 0 6px;font-size:16px}
.pwp-price b{font-size:28px;letter-spacing:-.5px}.pwp-price span{color:var(--text2,#a2aab8);font-size:14px;margin-left:2px}
.pwp-sub{font-size:12px;color:var(--text3,#6c7483);margin:2px 0 10px}
.pwp-card ul{list-style:none;margin:0 0 14px;padding:0;flex:1}
.pwp-card li{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;line-height:1.4;margin:7px 0}
.pwp-ck{width:16px;height:16px;flex-shrink:0;margin-top:1px;color:var(--ok,#22c55e)}
.pwp-btn{width:100%;border:none;border-radius:13px;padding:13px;font:700 15px/1 inherit;font-family:inherit;cursor:pointer;background:var(--accent,#f0563a);color:#fff}
.pwp-btn.ghost{background:var(--surface2,#1f232b);color:var(--text,#fff)}.pwp-btn:disabled{opacity:.6;cursor:default}
.pwp-free{margin:14px 2px 0;font-size:12.5px;color:var(--text2,#a2aab8);line-height:1.5}
.pwp-err{color:var(--danger,#ef4444);font-size:13.5px;margin:10px 2px 0;min-height:1px}
.pwp-foot{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;margin-top:14px}
.pwp-link{background:none;border:none;color:var(--accent,#f0563a);font:600 13px/1.4 inherit;font-family:inherit;cursor:pointer;text-decoration:none;padding:4px 0}
.pwp-small{font-size:11.5px;color:var(--text3,#6c7483);line-height:1.5;margin:10px 0 0;text-align:center}
.pw-ad{margin:18px 18px 0}.pw-ad-l{font-size:10px;letter-spacing:.5px;text-transform:uppercase;color:var(--text3,#6c7483);margin:0 0 4px 2px}
.pw-house{width:100%;display:flex;align-items:center;gap:12px;text-align:left;background:var(--surface,#171a20);border:1px dashed var(--border,#2a2f39);border-radius:16px;padding:12px 14px;color:var(--text,#fff);cursor:pointer;font-family:inherit}
.pw-house-ic{width:38px;height:38px;border-radius:11px;flex-shrink:0;background:linear-gradient(135deg,#ff7a4d,#e0402a);color:#fff;display:flex;align-items:center;justify-content:center}.pw-house-ic svg{width:20px;height:20px}
.pw-house b{display:block;font-size:14px}.pw-house i{display:block;font-style:normal;font-size:12px;color:var(--text2,#a2aab8)}
.pw-house>span:nth-child(2){flex:1;min-width:0}.pw-house-go{font-size:13px;font-weight:700;color:var(--accent,#f0563a);flex-shrink:0}
.pw-planpill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--surface2,#1f232b);color:var(--text2,#a2aab8)}
.pw-planpill.paid{background:rgba(240,86,58,.14);color:var(--accent,#f0563a)}
#pw-plans button{min-height:0;box-shadow:none;text-transform:none;letter-spacing:normal}
#pw-plans .pwp-btn{background:var(--accent,#f0563a)!important;color:#fff!important;border:none!important;font-weight:700!important;font-size:15px!important;padding:13px!important;border-radius:13px!important;width:100%!important}
#pw-plans .pwp-btn.ghost{background:var(--surface2,#1f232b)!important;color:var(--text,#fff)!important}
#pw-plans .pwp-x{padding:0!important;border:none!important;background:var(--surface2,#1f232b)!important;width:38px!important;height:38px!important}
#pw-plans .pwp-x svg{width:18px!important;height:18px!important}
#pw-plans .pwp-seg button{border:none!important;background:none!important;padding:10px!important;font-weight:600!important;width:auto!important}
#pw-plans .pwp-seg button.on{background:var(--surface,#171a20)!important}
#pw-plans .pwp-link{border:none!important;background:none!important;padding:4px 0!important;width:auto!important;color:var(--accent,#f0563a)!important}
.pw-house{min-height:0!important}`;
  document.head.appendChild(st);
}

window.Penwise = {
  config: CFG, env: ENV, PLAN_INFO, products: PRODUCTS,
  status: () => status, refresh, plan, isPaid, upgrade, close, ad, isIOS: () => ENV === 'ios',
  onChange: f => listeners.push(f),
  // For pages: turn a server answer into the upgrade screen when it is about plans
  handleError(j, status){
    if (!j || !(status === 402 || j.code === 'limit' || j.code === 'plan_required' || /^PLAN_LIMIT/.test(j.message || j.error || ''))) return false;
    const msg = String(j.error || j.message || '').replace(/^PLAN_LIMIT:\s*/, '');
    if (j.code === 'limit' && j.own === false) return false;          // the workspace owner must upgrade, not this user
    if (j.code === 'limit' && j.plan === 'business') return false;    // nothing to upgrade to
    upgrade({reason: msg});
    return true;
  },
};
injectCss();
function iosSetup(){
  if (ENV !== 'ios' || !CAP) return;
  document.documentElement.classList.add('pw-ios');
  const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const shareNative = async (files) => {
    if (!CAP.Filesystem || !CAP.Share) return false;
    const urls = [];
    for (const f of files){
      const name = String(f.name || 'file').replace(/[\\/:*?"<>|]+/g, ' ');
      const r = await CAP.Filesystem.writeFile({path: name, data: await b64(f), directory: 'CACHE'});
      urls.push(r.uri);
    }
    try { await CAP.Share.share(urls.length === 1 ? {title: files[0].name, url: urls[0]} : {title: 'Files', files: urls}); }
    catch(e){ if (!/cancel/i.test(e && e.message || '')) throw e; }
    return true;
  };
  window.PenwiseShare = shareNative;
  // Docs: downloads and sharing
  if (typeof window.rawDownload === 'function') window.rawDownload = (blob, name) => { shareNative([new File([blob], name, {type: blob.type || ''})]).catch(e => note('Could not save: ' + e.message)); };
  if (typeof window.shareFiles === 'function') window.shareFiles = async (files) => { try { return await shareNative(files); } catch(e){ note('Could not share: ' + e.message); return false; } };
  // Books: exports
  if (typeof window.download === 'function' && !window.rawDownload) window.download = (name, text, mime) => { shareNative([new File([text], name, {type: mime || 'text/plain'})]).catch(e => note('Could not save: ' + e.message)); };
}
const onReady = () => { iosSetup(); afterCheckout(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady); else onReady();
// Keep the plan fresh (cheap call; also re-checks store renewals on the server)
if (S.get() && (!status || Date.now() - (status.at || 0) > 5 * 60 * 1000)) refresh();
})();
