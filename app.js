const KEY='totoDiana.v2';
const emptyState={users:[],guests:[],predictions:{},settings:{dueDate:'',locked:false,featured:[]},actual:null,adminHash:'',session:null,adminSession:false};
const RETIRED_FIELDS=['firstNickname','snack'];
const ADMIN_PASSWORD_HASH='445e4bd87e16871dfa368b6c9ea3c684f51847c80e9b1d8fc71bfc5dd74fe8fb';
const ANSWER_LABELS={birthDate:'Data di nascita',birthTime:'Ora',weight:'Peso',length:'Lunghezza',laborHours:'Durata parto',weather:'Meteo',hair:'Capelli',looks:'Somiglianza',mood:'Prima espressione',firstCry:'Chi piangerà per primo',firstCalled:'Prima persona avvisata',firstBlurryPhoto:'Prima foto sfocata',dadPhrase:'Prima frase di papà',dogReaction:'Reazione di Artù',arturTreasure:'Cosa ruberà Artù',firstOutfit:'Prima tutina',forgottenItem:'Cosa verrà dimenticato',firstPhoto:'Chi manderà la prima foto',wildcard:'Colpo di scena'};
let state=load(); let deferredInstall; let selectedParticipant='self'; let sharedPredictions={}; let syncReady=false; let remoteAdmin=false;
let activeWishId = null;
let wishTimer;
let wishesVisible = false;
let wishesPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const sharedGame = !localPreview && Boolean(window.TotoSync?.enabled);
let resultDraft = null;
let publishingResult = false;
let predictionsLoaded = false;
let publicStateLoaded = false;
function predictionsClosed() {
  return true;
}
RETIRED_FIELDS.forEach(name=>$$(`[name="${name}"]`).forEach(field=>field.closest('label')?.remove()));
$$('select[name="hair"] option').forEach(option=>{if(option.textContent.includes('Quasi niente'))option.textContent=option.value='Pochissimi capelli (quasi pelatina)'});
const adminField=$('#adminLogin [name="pin"]');adminField.removeAttribute('inputmode');adminField.removeAttribute('pattern');adminField.closest('label').firstChild.textContent='Password regia';$('#adminLogin p').textContent='Inserisci la password fissa della regia.';
document.body.insertAdjacentHTML('beforeend','<dialog id="peekDialog" class="peek-dialog" aria-labelledby="peekDialogName"><button id="peekDialogClose" class="peek-close" type="button" aria-label="Chiudi">×</button><p class="peek-eyebrow" id="peekDialogLabel">TUTTE LE RISPOSTE</p><h2 id="peekDialogName"></h2><dl id="peekDialogAnswers" class="peek-answers"></dl><article id="peekDialogMessage" class="peek-card hidden"></article></dialog>');
const adminEditFields=$$('#predictionForm fieldset:not(.player-picker)').map(field=>field.outerHTML).join('');
document.body.insertAdjacentHTML('beforeend',`<dialog id="adminEditDialog" class="peek-dialog"><button id="adminEditClose" class="peek-close" type="button" aria-label="Chiudi">×</button><p class="peek-eyebrow">MODIFICA DALLA REGIA</p><h2 id="adminEditName"></h2><form id="adminEditForm" class="form-card">${adminEditFields}<button class="btn coral wide" type="submit">Salva questa giocata</button></form></dialog><dialog id="installWelcome" class="welcome"><button id="installClose" class="skip" type="button">Chiudi</button><div class="guide-slide active"><span>APP SUL TELEFONO</span><p>INSTALLA TOTO DIANA</p><h2>Un tocco e resta qui.</h2><div class="guide-visual ticket-demo"><b>ANDROID ⋮</b><b>IPHONE ↗</b><b>HOME</b></div><p id="installHelp">Su Android premi “Installa ora”. Su iPhone usa Condividi ↗ e poi “Aggiungi alla schermata Home”.</p><button id="installShared" class="btn coral wide" type="button">Installa ora</button></div></dialog>`);
function stripRetired(record){if(!record||typeof record!=='object')return record;const clean={...record};RETIRED_FIELDS.forEach(k=>delete clean[k]);if(clean.hair==='Quasi niente, grande presenza')clean.hair='Pochissimi capelli (quasi pelatina)';return clean}
function publicName(name){return String(name||'Giocatore').trim().toLowerCase()==='marco'?'Zio Marco':String(name||'Giocatore')}
function load(){try{const loaded={...structuredClone(emptyState),...JSON.parse(localStorage.getItem(KEY)||'{}')};loaded.users=(loaded.users||[]).map(u=>({...u,displayName:publicName(u.displayName)}));loaded.guests=(loaded.guests||[]).map(g=>({...g,name:publicName(g.name)}));loaded.predictions=Object.fromEntries(Object.entries(loaded.predictions||{}).map(([k,v])=>[k,stripRetired(v)]));loaded.actual=stripRetired(loaded.actual);return loaded}catch{return structuredClone(emptyState)}}
function save(){localStorage.setItem(KEY,JSON.stringify(state));render()}
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800)}
async function hash(value){const b=new TextEncoder().encode('toto-diana|'+value);const d=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function formData(form){return Object.fromEntries(new FormData(form).entries())}
function currentUser(){return state.users.find(u=>u.username===state.session)}
function go(id){if(id==='play'||id==='profile')id='ranking';if(id==='how'){go('home');setTimeout(()=>$('#how').scrollIntoView({behavior:'smooth'}),100);return}$$('.panel').forEach(x=>x.classList.toggle('active',x.id===id));$$('.tabs button').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));window.scrollTo({top:$('.tabs').offsetTop-10,behavior:'smooth'});if(id==='play'&&!currentUser()){toast('Prima crea il tuo profilo: ci vuole un minuto');setTimeout(()=>go('profile'),650)}}
$$('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$('#whatsappShare').onclick=()=>{const url='https://chetristezza1993-hue.github.io/Toto-Diana/?share=arrivo';const text='È nata Diana! 💛\nPresto su toto DIANA arriveranno i risultati e i pensierini della famiglia.\n\n📲 '+url;window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener,noreferrer')};
$('#registerForm').onsubmit=async e=>{e.preventDefault();const d=formData(e.target);const displayName=d.username.trim();const username=displayName.toLowerCase();if(state.users.some(u=>u.username===username))return toast('Questo nome è già in uso');state.users.push({username,displayName,pinHash:await hash(d.pin),createdAt:new Date().toISOString()});state.session=username;save();e.target.reset();toast('Profilo creato. Ora puoi giocare.')};
$('#loginForm').onsubmit=async e=>{e.preventDefault();const d=formData(e.target);const u=state.users.find(x=>x.username===d.username.trim().toLowerCase());if(!u||u.pinHash!==await hash(d.pin))return toast('Nome o PIN non corretto');state.session=u.username;save();e.target.reset();toast('Bentornato/a, '+u.displayName+'!')};
$('#logoutBtn').onclick=()=>{state.session=null;save();toast('A presto!')};
$('#predictionForm').onsubmit=async e=>{e.preventDefault();const u=currentUser();if(!u)return go('profile');if(predictionsClosed())return toast('Le giocate sono chiuse');let id=selectedParticipant;if(id==='__new__'){const name=$('#guestName').value.trim();if(!name)return toast('Scrivi il nome della persona per cui stai giocando');id=crypto.randomUUID?.()||String(Date.now());(state.guests||=[]).push({id,name,relation:$('#guestRelation').value.trim(),ownerUsername:u.username,createdAt:new Date().toISOString()})}const key=id==='self'?u.username:'guest:'+id;const guest=id==='self'?null:(state.guests||[]).find(g=>g.id===id&&g.ownerUsername===u.username);if(id!=='self'&&!guest)return toast('Giocatore non trovato');const predictionData={...formData(e.target),managedBy:u.username,updatedAt:new Date().toISOString()};state.predictions[key]=predictionData;selectedParticipant=id;save();if(syncReady){try{await TotoSync.savePrediction(key,id==='self'?u.displayName:guest.name,predictionData)}catch{toast('Giocata salvata sul telefono; sincronizzazione non riuscita')}}$('#guestName').value='';$('#guestRelation').value='';toast(id==='self'?'Pronostico confermato. Adesso non resta che aspettare.':'Giocata di '+guest.name+' registrata.');confetti(35)};
$('#adminLogin').onsubmit=async e=>{e.preventDefault();const passwordHash=await hash(formData(e.target).pin);if(passwordHash===ADMIN_PASSWORD_HASH){state.adminSession=true;save();toast('Regia aperta')}else toast('Password regia non corretta');e.target.reset()};
$('#settingsForm').onsubmit = async event => {
  event.preventDefault();
  const fields = formData(event.target);
  const settings = {...state.settings, dueDate: fields.dueDate || '', locked: true};
  try {
    if (sharedGame) await TotoSync.saveAdminState(settings);
    state.settings = settings;
    save();
    toast('Impostazioni salvate');
  } catch (error) {
    toast(error.message);
  }
};
const actualForm = $('#actualForm');
actualForm.querySelector('h3').textContent = 'Dati reali della nascita';
actualForm.querySelector('button[type="submit"], button:not([type])').textContent = 'Prepara anteprima';
actualForm.querySelectorAll('select, [name="firstCalled"], [name="laborHours"]').forEach(field => {
  field.required = false;
  if (field.tagName === 'SELECT') field.prepend(new Option('Salta questa domanda', '', true, true));
});
actualForm.querySelector('[name="laborHours"]').step = 'any';
actualForm.querySelector('[name="length"]').step = 'any';
actualForm.insertAdjacentHTML('afterend', `
  <section id="resultDraft" class="form-card finale-preview hidden">
    <h3 id="draftHeading" tabindex="-1">Anteprima privata della Regia</h3>
    <p>Controlla la data, i punteggi e i pensierini prima di sbloccare il verdetto.</p>
    <div id="draftContents"></div>
    <button id="publishResult" class="btn coral wide" type="button">Sblocca e pubblica il verdetto</button>
  </section>`);
if (!sharedGame) $('#publishResult').textContent = 'Sblocca il verdetto di prova';
actualForm.oninput = () => {
  resultDraft = null;
  $('#resultDraft').classList.add('hidden');
};
actualForm.onsubmit = event => {
  event.preventDefault();
  if (!state.adminSession || publishingResult) return;
  if (sharedGame && !predictionsLoaded) return toast('Attendi il caricamento delle giocate condivise');
  resultDraft = Object.fromEntries(Object.entries(formData(actualForm))
    .map(([key, value]) => [key, value.trim()]).filter(([, value]) => value !== ''));
  if (!hasBirthResult(resultDraft) || new Date(resultDraft.birthDate + 'T' + resultDraft.birthTime) > new Date()) {
    resultDraft = null;
    return toast('Controlla data e ora della nascita');
  }
  $('#draftContents').innerHTML = finaleMarkup(resultDraft, ranking(resultDraft));
  $('#resultDraft').classList.remove('hidden');
  $('#draftHeading').focus();
};
$('#publishResult').onclick = async () => {
  if (!state.adminSession || !resultDraft || publishingResult) return;
  if (sharedGame && (!syncReady || !remoteAdmin || !publicStateLoaded)) return toast('Collega prima l’admin privato Google');
  const actual = { ...resultDraft, declaredAt: new Date().toISOString() };
  const settings = { ...state.settings, locked: true };
  publishingResult = true;
  $('#publishResult').disabled = true;
  try {
    if (sharedGame) await TotoSync.saveAdminState(settings, actual);
    state.settings = settings;
    state.actual = actual;
    resultDraft = null;
    $('#resultDraft').classList.add('hidden');
    save();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) confetti(80);
    go('ranking');
  } catch (error) {
    toast(error.message || 'Impossibile sbloccare il verdetto. Riprova.');
  } finally {
    publishingResult = false;
    $('#publishResult').disabled = false;
  }
};
function setForm(form,data){if(!data)return;Object.entries(data).forEach(([k,v])=>{const el=form.elements[k];if(el)el.type==='checkbox'?el.checked=!!v:el.value=v})}
function minutes(date, time) {
  return Date.parse(date + 'T' + time + 'Z') / 60000;
}
function numericAnswer(value) {
  return String(value ?? '').trim() === '' ? NaN : Number(value);
}
function hasBirthResult(actual) {
  return Boolean(actual && Number.isFinite(minutes(actual.birthDate, actual.birthTime))
    && numericAnswer(actual.weight) > 0 && numericAnswer(actual.length) > 0);
}
function scorePrediction(prediction, actual) {
  const proximity = (guess, real, max, cost) =>
    Number.isFinite(guess) && Number.isFinite(real) ? Math.max(0, max - Math.abs(guess - real) * cost) : 0;
  const exactPoints = {weather:55,hair:45,looks:55,mood:50,firstCry:65,firstCalled:70,firstBlurryPhoto:65,dadPhrase:75,dogReaction:70,arturTreasure:80,firstOutfit:55,forgottenItem:80,firstPhoto:65,wildcard:120};
  const normalize = value => String(value ?? '').trim().toLowerCase();
  let score = proximity(minutes(prediction.birthDate, prediction.birthTime),
    minutes(actual.birthDate, actual.birthTime), 400, 35 / 1440);
  for (const [key, max, cost] of [['weight',180,.18], ['length',140,22], ['laborHours',90,12]]) {
    score += proximity(numericAnswer(prediction[key]), numericAnswer(actual[key]), max, cost);
  }
  for (const [key, points] of Object.entries(exactPoints)) {
    const answer = normalize(actual[key]);
    if (answer && normalize(prediction[key]) === answer) score += points;
  }
  return Math.round(score);
}
function ranking(actual = state.actual) {
  if (!hasBirthResult(actual)) return [];
  if (sharedGame && !predictionsLoaded) return [];
  const list = peekRows().map(row => ({...row, score: scorePrediction(row.p, actual)}))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'it') || a.id.localeCompare(b.id));
  let place = 0;
  return list.map((row, index) => {
    if (index === 0 || row.score !== list[index - 1].score) place = index + 1;
    return {...row, place};
  });
}
function wishLetters(wishes) {
  return [...wishes].sort((a, b) => a.name.localeCompare(b.name, 'it')).map(row =>
    `<figure><blockquote>${escapeHtml(String(row.p.message).trim())}</blockquote><figcaption>— ${escapeHtml(row.name)}</figcaption></figure>`).join('');
}
function downloadWishAlbum(actual, wishes) {
  const album = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>I pensierini per Diana · toto DIANA</title><style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #f3e9d5; color: #252119; font: 1rem/1.5 system-ui, sans-serif; }
  main { width: min(100% - 32px, 760px); margin: 30px auto; }
  header { background: #f6db69; border: 2px solid; border-radius: 18px; box-shadow: 4px 4px; padding: clamp(20px, 5vw, 38px); }
  header strong { display: inline-block; background: #ff947d; border: 2px solid; border-radius: 100px; padding: 4px 12px; }
  h1 { margin: 14px 0 6px; font-size: clamp(2.2rem, 8vw, 4rem); line-height: 1; letter-spacing: -.05em; }
  header p { margin: 8px 0 0; }
  .letters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr)); gap: 14px; margin-top: 24px; }
  figure { margin: 0; background: #fffaf0; padding: 20px; border: 1px solid #a49376; border-top: 6px solid #ff947d; border-radius: 6px 16px 6px 12px; overflow-wrap: anywhere; }
  figure:nth-child(3n+2) { border-top-color: #abbc70; }
  figure:nth-child(3n+3) { border-top-color: #b8a2e8; }
  blockquote { margin: 0 0 12px; font: 1.15rem/1.55 Georgia, serif; white-space: pre-wrap; }
  figcaption { font-weight: 800; }
  @media print {
    body { background: white; print-color-adjust: exact; }
    main { width: 100%; margin: 0; }
    header, figure { break-inside: avoid; }
    .letters { display: block; }
    figure { margin: 0 0 12px; }
  }
</style></head><body><main>
  <header><strong>toto DIANA</strong><h1>I pensierini per Diana</h1>
  <p>Da rileggere quando sarai grande.</p>
  <p>${escapeHtml(formatAnswer('birthDate', actual.birthDate))}</p></header>
  <section class="letters" aria-label="Pensierini firmati">${wishLetters(wishes)}</section>
</main></body></html>`;
  const url = URL.createObjectURL(new Blob([album], {type: 'text/html;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'toto-DIANA-pensierini.html';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
function finaleMarkup(actual, list, allowDownload = false) {
  const podium = list.filter(row => row.place <= 3);
  const last = list.at(-1);
  const farthest = last && last.score < list[0].score ? list.filter(row => row.score === last.score) : [];
  const wishes = list.filter(row => String(row.p.message ?? '').trim());
  const playerName = row => allowDownload
    ? `<button type="button" class="finale-link" data-ranking-player="${encodeURIComponent(row.id)}">${escapeHtml(row.name)}</button>`
    : escapeHtml(row.name);
  return `<div class="finale-banner">
    <h3>${allowDownload ? '<button type="button" class="finale-link" id="showActualAnswers">Benvenuta, Diana!</button>' : 'Benvenuta, Diana!'}</h3>
    ${allowDownload ? '<p class="finale-hint">Tocca il titolo per vedere le risposte ufficiali.</p>' : ''}
    <p>${escapeHtml(formatAnswer('birthDate', actual.birthDate))} · Ore ${escapeHtml(actual.birthTime)}</p>
    <p>${escapeHtml(formatAnswer('weight', actual.weight))} · ${escapeHtml(formatAnswer('length', actual.length))}</p>
  </div>
  ${podium.length ? `<div class="finale-podium" aria-label="Podio">
    ${podium.map(row => `<article class="finale-place place-${row.place}">
      <span class="finale-number" aria-hidden="true">${row.place}</span>
      <div><p>${row.place}° posto</p><h4>${playerName(row)}</h4><b>${row.score} punti</b></div>
    </article>`).join('')}
  </div>` : '<p class="finale-note">Nessuna giocata da classificare.</p>'}
  ${list.filter(row => row.place > 3).map(row =>
    `<div class="score-row"><b>${row.place}°</b><span>${playerName(row)}</span><b>${row.score} pt</b></div>`).join('')}
  ${farthest.length ? `<aside class="finale-award">
    <p>Premio di consolazione</p><h4>Ci sei andato lontanissimo</h4>
    <strong>${farthest.map(row => escapeHtml(row.name)).join(' · ')} · ${last.score} punti</strong>
    <p>Il pronostico ha fatto il giro largo. Per fortuna è arrivato a destinazione anche lui.</p>
  </aside>` : ''}
  ${wishes.length ? `<section class="finale-wishes"><h4>Pensierini per Diana</h4>
    <p>Da rileggere quando sarai grande.</p>
    ${allowDownload ? '<button class="btn outline finale-download" id="downloadWishes" type="button">Scarica l’album dei pensierini</button>' : ''}
    <div class="finale-letters">${wishLetters(wishes)}</div>
    </section>` : ''}`;
}
function renderRanking() {
  const ready = hasBirthResult(state.actual);
  const status = $('#arrivalStatus');
  if (status) status.textContent = ready ? 'Il verdetto è online. Scopri il podio e i pensierini per Diana.' : 'I pronostici sono chiusi. Presto pubblicheremo i dati definitivi e sveleremo chi ha vinto.';
  const list = ranking();
  const finale = $('#podium');
  $('#rankingEmpty').classList.toggle('hidden', ready);
  $('#shareWinners').classList.toggle('hidden', !list.length);
  finale.className = ready ? 'finale' : 'finale hidden';
  finale.innerHTML = ready ? finaleMarkup(state.actual, list, true) : '';
  const download = $('#downloadWishes', finale);
  if (download) download.onclick = () => downloadWishAlbum(state.actual,
    list.filter(row => String(row.p.message ?? '').trim()));
}
function peekRows(){if(predictionsLoaded)return Object.entries(sharedPredictions).map(([id,row])=>({id,name:publicName(row.displayName),p:stripRetired(row.prediction||{})}));return Object.entries(state.predictions).map(([key,p])=>{const guest=key.startsWith('guest:')?(state.guests||[]).find(g=>g.id===key.slice(6)):null;const u=state.users.find(x=>x.username===key);return {id:key,name:publicName(guest?.name||u?.displayName||key),p:stripRetired(p)}})}
function formatAnswer(key,value){if(value == null || value === '')return '—';if(key==='birthDate')return new Date(value+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'});if(key==='weight')return value+' g';if(key==='length')return value+' cm';if(key==='laborHours')return value+' ore';return String(value)}
function showAnswerDialog(title, answers, official = false) {
  $('#peekDialogLabel').textContent = official ? 'IL VERDETTO' : 'TUTTE LE RISPOSTE';
  $('#peekDialogName').textContent = title;
  $('#peekDialogAnswers').innerHTML = Object.entries(ANSWER_LABELS).map(([key, label]) => {
    const value = official && !String(answers[key] ?? '').trim() ? 'Non valutata' : formatAnswer(key, answers[key]);
    return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
  }).join('');
  const message = $('#peekDialogMessage');
  const wish = official ? '' : String(answers.message ?? '').trim();
  message.classList.toggle('hidden', !wish);
  message.innerHTML = wish ? `<b>Messaggio per Diana</b><p>${escapeHtml(wish)}</p>` : '';
  $('#peekDialog').showModal();
}
function openPeek(id) {
  const row = peekRows().find(item => item.id === id);
  if (row) showAnswerDialog('La giocata di ' + row.name, row.p);
}
function wishReadingTime(message) {
  const words = message.trim().split(/\s+/).length;
  return Math.max(18000, 7000 + words * 450);
}
function showWish(step = 0, manual = false) {
  clearTimeout(wishTimer);
  const rows = peekRows().filter(row => String(row.p.message ?? '').trim())
    .sort((a, b) => a.name.localeCompare(b.name, 'it') || a.id.localeCompare(b.id));
  $('#wishTicker').classList.toggle('hidden', rows.length === 0);
  if (!rows.length) {
    activeWishId = null;
    return;
  }
  const current = rows.findIndex(row => row.id === activeWishId);
  const index = (Math.max(0, current) + step + rows.length) % rows.length;
  const row = rows[index];
  const message = String(row.p.message).trim();
  activeWishId = row.id;
  $('#wishText').textContent = message;
  $('#wishAuthor').textContent = '— ' + row.name;
  $('#wishCount').textContent = `${index + 1} di ${rows.length}`;
  $('#wishControls').classList.toggle('hidden', rows.length < 2);
  $('#wishPause').textContent = wishesPaused ? 'Riprendi' : 'Pausa';
  $('#wishPause').setAttribute('aria-label', wishesPaused ? 'Riprendi lo scorrimento' : 'Metti in pausa lo scorrimento');
  if (manual) $('#wishAnnouncement').textContent = `Pensierino ${index + 1} di ${rows.length}, di ${row.name}. ${message}`;
  if (!wishesPaused && wishesVisible && !document.hidden && rows.length > 1) {
    wishTimer = setTimeout(() => showWish(1), wishReadingTime(message));
  }
}
function renderWishes() { showWish(); }
function renderPeeks(){const featured=new Set(state.settings.featured||[]),rows=peekRows().sort((a,b)=>Number(featured.has(b.id))-Number(featured.has(a.id))),empty=$('#peekEmpty'),list=$('#peekList');empty.classList.toggle('hidden',rows.length>0);list.innerHTML=rows.map(({id,name,p})=>{const when=p.birthDate?new Date(p.birthDate+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'}):'—',star=featured.has(id)?'<b class="featured-badge">IN EVIDENZA</b>':'';return `<article class="peek-card ${featured.has(id)?'featured':''}" role="button" tabindex="0" data-peek="${escapeHtml(id)}">${star}<div class="peek-name"><i>${escapeHtml(name.slice(0,2).toUpperCase())}</i><h4>${escapeHtml(name)}</h4></div><dl><div><dt>Arrivo</dt><dd>${escapeHtml(when)} · ${escapeHtml(p.birthTime||'—')}</dd></div><div><dt>Peso</dt><dd>${escapeHtml(p.weight||'—')} g</dd></div><div><dt>Artù</dt><dd>${escapeHtml(p.dogReaction||'—')}</dd></div><div><dt>Colpo di scena</dt><dd>${escapeHtml(p.wildcard||'—')}</dd></div></dl><span class="peek-more">Vedi tutte le risposte →</span></article>`}).join('');$$('[data-peek]',list).forEach(card=>{card.onclick=()=>openPeek(card.dataset.peek);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPeek(card.dataset.peek)}}});renderWishes()}

function renderFeaturedAdmin(){const box=$('#featuredList');if(!box)return;const featured=new Set(state.settings.featured||[]),rows=peekRows();box.innerHTML=rows.length?rows.map(({id,name})=>`<div class="feature-row"><span>${escapeHtml(name)}</span><button type="button" data-feature="${escapeHtml(id)}" class="text-btn">${featured.has(id)?'Togli evidenza':'Metti in evidenza'}</button></div>`).join(''):'<p>Le giocate compariranno qui appena arrivano.</p>';$$('[data-feature]',box).forEach(button=>button.onclick=async()=>{if(!remoteAdmin)return toast('Prima collega l’admin privato Google');const set=new Set(state.settings.featured||[]);set.has(button.dataset.feature)?set.delete(button.dataset.feature):set.add(button.dataset.feature);state.settings.featured=[...set];save();try{await TotoSync.saveAdminState({...state.settings, locked: true});toast('Ordine delle giocate aggiornato')}catch(error){toast(error.message)}})}
function escapeHtml(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML}
function clearPredictionFields(){const form=$('#predictionForm');[...form.elements].forEach(el=>{if(!el.name)return;if(el.tagName==='SELECT')el.selectedIndex=0;else if(el.type!=='button'&&el.type!=='submit')el.value=''})}
function chooseParticipant(value){selectedParticipant=value;$('#guestFields').classList.toggle('hidden',value!=='__new__');clearPredictionFields();const u=currentUser();if(value==='self'&&u)setForm($('#predictionForm'),state.predictions[u.username]);else if(value!=='__new__')setForm($('#predictionForm'),state.predictions['guest:'+value]);const guest=(state.guests||[]).find(g=>g.id===value);$('#playingAs').textContent=value==='self'&&u?'Gioca come '+u.displayName:value==='__new__'?'Nuovo giocatore':guest?'Giocata di '+guest.name:'Scegli chi gioca'}
$('#participantSelect').onchange=e=>chooseParticipant(e.target.value);
function renderParticipants(u){const select=$('#participantSelect'),guests=(state.guests||[]).filter(g=>g.ownerUsername===u?.username);select.innerHTML='<option value="self">Io, con il mio profilo</option><option value="__new__">Aggiungi un’altra persona</option>';guests.forEach(g=>{const o=document.createElement('option');o.value=g.id;o.textContent=g.name+(g.relation?' · '+g.relation:'');select.append(o)});if(selectedParticipant!=='self'&&selectedParticipant!=='__new__'&&!guests.some(g=>g.id===selectedParticipant))selectedParticipant='self';select.value=selectedParticipant;$('#guestFields').classList.toggle('hidden',selectedParticipant!=='__new__');const managed=guests.filter(g=>state.predictions['guest:'+g.id]);$('#managedBets').classList.toggle('hidden',managed.length===0);$('#managedList').innerHTML=managed.map(g=>`<div class="managed-person"><i>${escapeHtml(g.name.slice(0,2).toUpperCase())}</i><span><b>${escapeHtml(g.name)}</b><small>${escapeHtml(g.relation||'Giocata ospite')}</small></span><button type="button" data-guest="${g.id}">Modifica</button></div>`).join('');$$('[data-guest]',$('#managedList')).forEach(b=>b.onclick=()=>{select.value=b.dataset.guest;chooseParticipant(b.dataset.guest);window.scrollTo({top:$('#predictionForm').offsetTop-90,behavior:'smooth'})})}
function render(){const u=currentUser();$('#authArea').classList.toggle('hidden',!!u);$('#profileArea').classList.toggle('hidden',!u);$('#playingAs').textContent=u?'Gioca come '+u.displayName:'Accedi per giocare';if(u){$('#profileName').textContent=u.displayName;$('#profileMeta').textContent=u.displayName+' · dati salvati localmente';renderParticipants(u);if(selectedParticipant==='self')setForm($('#predictionForm'),state.predictions[u.username])}$('#predictionForm').querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=predictionsClosed());$('#adminLogin').classList.toggle('hidden',state.adminSession);$('#adminArea').classList.toggle('hidden',!state.adminSession);if(state.adminSession){setForm($('#settingsForm'),state.settings);renderFeaturedAdmin()}const due=state.settings.dueDate;if(due){const days=Math.ceil((new Date(due+'T12:00')-new Date())/86400000);$('#countdown div').textContent=days>0?`${days} giorni alla data prevista`:days===0?'La data prevista è oggi.':'Diana può arrivare da un momento all’altro.';$('#countdown p').textContent='Data prevista: '+new Date(due+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'})}renderRanking();renderPeeks()}
$('#shareWinners').onclick=async()=>{const r=ranking();if(!r.length)return toast('Il podio non è ancora disponibile');const text='🏆 toto DIANA\n'+r.filter(x=>x.place<=3).map(x=>`${x.place}. ${x.name} — ${x.score} punti`).join('\n');try{if(navigator.share)await navigator.share({title:'Vincitori toto DIANA',text});else{await navigator.clipboard.writeText(text);toast('Podio copiato')}}catch{}}
$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({app:'toto-diana',version:2,exportedAt:new Date().toISOString(),data:state},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='toto-diana-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(a.href);toast('Backup esportato')};
$('#importInput').onchange=async e=>{try{const parsed=JSON.parse(await e.target.files[0].text());if(parsed.app!=='toto-diana'||!parsed.data?.users||!parsed.data?.predictions)throw Error();if(!confirm('Importare il backup e sostituire i dati presenti su questo dispositivo?'))return;state={...structuredClone(emptyState),...parsed.data,actual:sharedGame?state.actual:parsed.data.actual,adminSession:true};save();toast('Backup importato')}catch{toast('File di backup non valido')}e.target.value=''};
async function notifyLocal(title,body){if('Notification'in window&&Notification.permission==='granted')new Notification(title,{body,icon:'./icon.svg'})}
$('#requestNotifications').onclick=async()=>{if(!('Notification'in window))return toast('Avvisi non supportati su questo browser');const p=await Notification.requestPermission();toast(p==='granted'?'Avvisi locali attivati':'Permesso non concesso')};
$('#peekDialogClose').onclick=()=>$('#peekDialog').close();
$('#podium').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'showActualAnswers' && hasBirthResult(state.actual)) {
    showAnswerDialog('Le risposte ufficiali', state.actual, true);
  } else if (button.dataset.rankingPlayer) {
    openPeek(decodeURIComponent(button.dataset.rankingPlayer));
  }
});
$('#wishPrev').onclick = () => showWish(-1, true);
$('#wishNext').onclick = () => showWish(1, true);
$('#wishPause').onclick = () => {
  wishesPaused = !wishesPaused;
  showWish();
};
document.addEventListener('visibilitychange', renderWishes);
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    wishesVisible = entry.isIntersecting;
    renderWishes();
  });
  observer.observe($('#wishTicker h2'));
} else {
  wishesVisible = true;
}
$('#adminEditClose').onclick=()=>$('#adminEditDialog').close();
$('#adminEditForm').onsubmit = event => { event.preventDefault(); toast('Le giocate sono definitive'); };
$('#installClose').onclick=()=>$('#installWelcome').close();
$('#installShared').onclick=async()=>{if(deferredInstall){await deferredInstall.prompt();deferredInstall=null;$('#installWelcome').close()}else toast('Usa il menu del browser: Aggiungi alla schermata Home')};
$('#googleAdminLogin').onclick=async()=>{try{if(!await TotoSync.adminSignIn())throw Error("Connessione alla regia in corso");remoteAdmin=true;$('#googleAdminLogin').textContent='Admin Google collegato';$('#googleAdminLogin').disabled=true;renderFeaturedAdmin();toast('Accesso admin riuscito')}catch(error){toast(error.message||'Accesso Google non riuscito')}};
function confetti(n){const box=$('#confetti'),colors=['#f06e4b','#e4d56d','#56613b','#1745d1'];for(let i=0;i<n;i++){const c=document.createElement('i');c.className='confetto';c.style.left=Math.random()*100+'%';c.style.background=colors[i%colors.length];c.style.animationDelay=Math.random()*1.2+'s';c.style.transform=`rotate(${Math.random()*360}deg)`;box.append(c);setTimeout(()=>c.remove(),5000)}}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('#installBtn').classList.remove('hidden')});$('#installBtn').onclick=async()=>{deferredInstall?.prompt();deferredInstall=null;$('#installBtn').classList.add('hidden')};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'));
let guide=0;function showGuide(n){guide=n;$$('.guide-slide').forEach((x,i)=>x.classList.toggle('active',i===n));$$('.guide-dots i').forEach((x,i)=>x.classList.toggle('active',i===n))}function closeGuide(){localStorage.setItem('totoDiana.welcome','seen');$('#welcome').close()}$$('.guide-next').forEach(b=>b.onclick=()=>showGuide(Math.min(2,guide+1)));$('#skipWelcome').onclick=closeGuide;$('#startBtn').onclick=()=>{closeGuide();go('profile')};
async function initSync() {
  if (!sharedGame) return;
  state.actual = null;
  $('#googleAdminLogin').classList.remove('hidden');
  const result = await TotoSync.init({
    onPredictions: rows => {
      sharedPredictions = Object.fromEntries(Object.entries(rows).map(([id, row]) =>
        [id, {...row, prediction: stripRetired(row.prediction || {})}]));
      predictionsLoaded = true;
      renderRanking();
      renderPeeks();
      if (resultDraft) $('#draftContents').innerHTML = finaleMarkup(resultDraft, ranking(resultDraft));
      if (state.adminSession) renderFeaturedAdmin();
    },
    onState: remote => {
      publicStateLoaded = true;
      if (remote.settings) state.settings = {...state.settings, ...remote.settings};
      state.actual = stripRetired(remote.actual ?? null);
      if (hasBirthResult(state.actual)) state.settings.locked = true;
      render();
    },
    onError: () => toast('Connessione condivisa non disponibile')
  });
  if (result.enabled) {
    syncReady = true;
    render();
  }
}
if (sharedGame) state.actual = null;
render();
initSync();
