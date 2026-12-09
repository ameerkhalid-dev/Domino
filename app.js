/* دومنة — local-first scorekeeper with optional account sync. */
(() => {
'use strict';
const KEY = 'domna.v3';
const WIN = 151;
const SCORE_CONFIRM_THRESHOLD = 50;
const APP_VERSION = 'V1.3';
const SCORE_JOKES = [
  'تره هذا حساب البوالة لو حساب الكهوة؟ 😂',
  'البول شاف الرقم وگال خل أرجع للصندوق! 🁢',
  'هاي النقاط لو عدد البوالة بكل المحل؟ 😅',
  'حتى دفتر الدومنة گال عدّها مرة ثانية! 😂',
  'شكلكم حاسبين نقاط القعدة الجاية هم وياها! 😄',
  'البوالة طلبت إعادة فرز قبل لا توافق! 🁢',
];
let lastScoreJoke = -1;
const $ = (sel, root=document) => root.querySelector(sel);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,9);
const now = () => new Date().toISOString();
const safe = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const digit = s => String(s ?? '').replace(/[٠-٩]/g, d=>String(d.charCodeAt(0)-1632)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776));
const point = v => { const t=digit(v).trim(); return /^\d{1,4}$/.test(t) ? Number(t) : null; };
const date = t => { try { return new Intl.DateTimeFormat('ar-IQ',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(t)); } catch {return '';}};
const JOKES = [
'حتى البوالة استحت من لعبكم يا {L}! 😂', 'تره مو كلمن يمسك بول يصير أستاذ دومنة يا {L}! 🁢',
'يا {L}، إنتو جايين تلعبون لو تتعلمون تصفطون البوالة؟ 😅', '{L}، هاي مو خسارة، هاي فضيحة دومناوية موثقة! 😂',
'{L}، حتى البول استحى من لعبكم!', '{L}، لو تلعبون ضد نفسكم هم تخسرون! 🤣',
'{L}، الخصم خلص الكيم وإنتو بعدكم تحمون!', 'يا {L}، الطاولة تريد تقدم شكوى عليكم!',
'{L}، تم تسجيل أسمائكم بقائمة ضحايا الدومنة!', '{L}، اليوم مو يومكم... وباچر هم مو مضمون! 😂',
'يا {L}، الدومنة إلها أسرار، بس إنتو حتى الباب ما لكيتوه!', '{L}، انصحكم تتركون البوالة تستريح يومين!',
'حتى أبو الكهوة گال: {L} خلّوها لغيركم!', '{L}، هاي مو نتيجة، هاي تقرير عن مستوى الكارثة!',
'يا {L}، شنو هالعدّ؟ چنكم تحسبون بالأصابع!', '{L}، البوالة تشتكي منكم للطاولة!',
'{L}، شنو هاي؟ تلعبون دومنة لو توزعون نقاط ببلاش؟', 'يا {L}، حتى الحظ طلب نقل من فريقكم!',
'يا {L}، روحوا اشربوا چاي وارجعوا، يمكن يتعدل الوضع!', '{L}، بعد هالكيم لا تحچون بالبطولات! 🤣',
'{W} طلعوا، و{L} بعدهم يدورون على الدوبل!', 'يا {L}، هالخسارة تحتاج محضر رسمي!',
'{L}، اللعب من القلب حلو بس القلب ما يعرف يعد!', '{L}، ماكو مشكلة، المهم الروح الرياضية... لأن النقاط راحت!',
'يا {L}، إذا البوالة تحچي جان عاتبتكم!', '{L}، طلعتم خبراء... بالخسارة!',
'{L}، تدريباتكم الجاية تبدي من شلون تمسكون البول!', 'يا {L}، نفتحلكم دورة دومنة مسائية؟',
'{L}، هاي بعد مو خسارة، هاي درس خصوصي على حساب {W}!', '{L}، البول الأبيض أذكى من خطتكم اليوم!',
'{L}، الدفتر تعب من كثر ما سجل للخصم!', 'يا {L}، هالكيم ندفنه وما نذكره بالقعدة!',
'{L}، الرجاء مراجعة أقرب مقهى لتعلم أساسيات الدومنة!', '{L}، تم إعلان الحداد على مستواكم لمدة ثلاث چايّات!',
'{L}، لا تفكرون هواية، النتيجة واضحة 😂', 'يا {L}، لو تنطوكم البول ذهب هم ما تفوزون!',
'{L}، تم تحويلكم رسمياً لقسم المبتدئين!', 'يا {L}، الجايات أكثر... خسارات طبعاً!'
];
const empty = () => ({version:3,theme:'dark', sessions:[],roster:[],activeId:null,lastJoke:-1});
const validSession = s => !!s && typeof s.id==='string' && ['single','set'].includes(s.mode) && ['solo','team'].includes(s.format) && Array.isArray(s.teams) && s.teams.length===2 && Array.isArray(s.games) && s.games.every(g=>Array.isArray(g.rows));
const CLOUD_ACCOUNT = KEY+'.account';
const CLOUD_LOGOUT = KEY+'.logout';
function stored(key) {
 try {return JSON.parse(localStorage.getItem(key)||'null');} catch {return null;}
}
function validState(obj) {
 return obj?.version===3 && Array.isArray(obj.sessions) && obj.sessions.every(validSession);
}
function deviceState() {
 const obj=stored(KEY);
 return validState(obj)?obj:empty();
}
const accountKey = uid => KEY+'.cloud.'+uid;
const rememberedAccount = stored(CLOUD_ACCOUNT);
let cloudUid = typeof rememberedAccount?.uid==='string'?rememberedAccount.uid:null;
let cloudEmail = cloudUid?rememberedAccount.email||'':'';
let cloudLocal = cloudUid?stored(accountKey(cloudUid)):null;
let state = validState(cloudLocal?.state)?cloudLocal.state:cloudUid?empty():deviceState();
let cloudApi=null,cloudLoading=null,cloudUser=null,cloudVerified=false,cloudBusy=false;
let cloudTimer,cloudAgain=false,cloudStatus='',cloudConflicts=false,cloudGeneration=0;
let page = 'home';
let setupMode='single',setupFormat='solo',setupPrefill=null,setupGroupId=null,setupSetLength=3;
let modal=!cloudUid&&navigator.onLine?{type:'cloud-welcome'}:null;
let inspectGameId=null, detailId=null, focusLater=false, toastTimeout;
const comparedPlayers = ['', ''];
const session = () => state.sessions.find(s=>s.id===state.activeId)||null;
const selected = () => session()?.games.find(g=>g.id===inspectGameId) || session()?.games.at(-1) || null;
const totals = rows => rows.reduce((a,r)=>[a[0]+r.points*(r.team===0),a[1]+r.points*(r.team===1)],[0,0]);
function gameWinner(rows) {let a=0,b=0;for(const r of rows){if(r.team===0)a+=r.points;else b+=r.points;if(a>=WIN)return 0;if(b>=WIN)return 1;}return null;}
const wins = s => s.games.reduce((w,g)=>{if(g.status!=='abandoned'){const i=gameWinner(g.rows);if(i!==null)w[i]++;}return w;},[0,0]);
const setLengthOf = s => s.setLength===5?5:3;
const winsNeeded = s => s.mode==='single'?1:(setLengthOf(s)+1)/2;
const winningSide = s => {const w=wins(s);const target=winsNeeded(s);return w[0]>=target?0:w[1]>=target?1:null;};
const setLabel = length => `سيت من ${length} كيمات`;
const GAME_STAGES = ['الكيم الأول','الكيم الثاني','الكيم الثالث','الكيم الرابع'];
function stageName(s,completed){
 if(s.mode==='single')return 'كيم واحد';
 return completed>=setLengthOf(s)-1?'المكالب 🔥':GAME_STAGES[completed];
}
const stage = s => stageName(s,wins(s).reduce((a,b)=>a+b,0));
function gameStage(s,index){let count=0;for(let i=0;i<index;i++){if(s.games[i].status!=='abandoned'&&gameWinner(s.games[i].rows)!==null)count++;}return stageName(s,count);}
const current = s => s.games.at(-1);
function seatSets(s) {const counts=[0,0];for(const x of state.sessions){if(x.groupId!==s.groupId||x.mode!=='set')continue;const wi=winningSide(x);if(wi===null)continue;const name=x.teams[wi].players.slice().sort().join('|');const i=s.teams.findIndex(t=>t.players.slice().sort().join('|')===name);if(i>=0)counts[i]++;}return counts;}
const teamName = (s,i) => s.teams[i].name || s.teams[i].players.join(' و ');
const label = (s,i) => s.teams[i].players.join(' و ');
const cacheSafeSave = () => {
  try {
    if (cloudUid) {
      cloudLocal={...cloudLocal,state};
      localStorage.setItem(accountKey(cloudUid),JSON.stringify(cloudLocal));
    } else localStorage.setItem(KEY,JSON.stringify(state));
    return true;
  }
  catch { alert('تنبيه: مساحة حفظ المتصفح ممتلئة أو الحفظ ممنوع. صدّر نسخة احتياطية قبل إغلاق التطبيق.'); return false; }
};
const save = () => {if(cacheSafeSave())queueCloudSync();render();};
function notify(t) {const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>el.classList.remove('show'),2800);}
function choosePhrase(s,wi) {
  let j=Math.floor(Math.random()*(JOKES.length-(state.lastJoke>=0?1:0)));if(state.lastJoke>=0&&j>=state.lastJoke)j++;
  state.lastJoke=j;
  return JOKES[j].replaceAll('{L}',label(s,1-wi)).replaceAll('{W}',label(s,wi));
}
function makeNewGame(s) {const g={id:uid(),rows:[],status:'playing',createdAt:now(),endedAt:null,phrase:null};s.games.push(g);return g;}
function newSession(mode,format,teams,groupId,setLength=3) {
 const s={id:uid(),mode,format,teams,groupId:groupId||uid(),title:`${teams[0].players.join(' و ')} ضد ${teams[1].players.join(' و ')}`,status:'active',createdAt:now(),endedAt:null,games:[]};
 if(mode==='set')s.setLength=setLength===5?5:3;
 makeNewGame(s);
 const old=session();if(old&&old.status==='active'){old.status='abandoned';old.endedAt=now();const g=current(old);if(g.status==='playing'||g.status==='paused')g.status='abandoned';}
 state.sessions.push(s);state.activeId=s.id;inspectGameId=null;modal=null;page='board';save();
}
function endRecalc(s,g) {
 const wi=gameWinner(g.rows);
 if(wi!==null && g.status!=='abandoned'){
   if(!g.phrase||g.phraseFor!==wi){g.phrase=choosePhrase(s,wi);g.phraseFor=wi;}
   g.status='won';g.endedAt=g.endedAt||now();
 } else if(g.status==='won') {g.status='playing';g.phrase=null;g.phraseFor=null;g.endedAt=null;}
 const mw=winningSide(s);
 if(mw!==null){s.status='complete';s.endedAt=now();}
 else if(s.status==='complete'){s.status='active';s.endedAt=null;}
}
function saveScore(i,raw) {
 const s=session(),g=s&&current(s),n=point(raw);
 if(!s||!g||g.status!=='playing'||gameWinner(g.rows)!==null) return notify('الكيم مقفول، تكدر بس تصحّح النقاط');
 if(n===null||n===0)return notify('اكتب عدد صحيح بين 1 و9999');
 g.rows.push({id:uid(),team:i,points:n});endRecalc(s,g);modal=null;save();
}
function changeScore(id,n,del=false) {
 const s=session(),g=s&&current(s);if(!g||g.status==='abandoned'||g.status==='paused')return;
 const r=g.rows.find(x=>x.id===id);if(!r)return;
 if(del)g.rows=g.rows.filter(x=>x.id!==id);
 else {const val=point(n);if(val===null)return notify('اكتب رقم صحيح بين 0 و9999');if(val===0)g.rows=g.rows.filter(x=>x.id!==id);else r.points=val;}
 endRecalc(s,g);modal=null;save();
}
function submitScore(raw) {
  const entry = modal;
  const value = point(raw);
  if (value >= SCORE_CONFIRM_THRESHOLD) {
    const count = SCORE_JOKES.length - (lastScoreJoke >= 0 ? 1 : 0);
    let index = Math.floor(Math.random() * count);
    if (lastScoreJoke >= 0 && index >= lastScoreJoke) index++;
    lastScoreJoke = index;
    modal = {type:'confirm-score', entry:{...entry, input:raw}, value, joke:SCORE_JOKES[index]};
    render();
    return;
  }
  if (entry.type === 'score') saveScore(entry.side, raw);
  else changeScore(entry.row, raw);
}
function convertToSet() {
 const s=session();
 if(!s||s.mode!=='single'||s.status!=='complete'||winningSide(s)===null)return;
 s.mode='set';
 s.setLength=3;
 s.status='active';
 s.endedAt=null;
 nextGame();
}
function nextGame() {
 const s=session();if(!s||s.mode==='single'||winningSide(s)!==null||gameWinner(current(s).rows)===null)return;
 makeNewGame(s);inspectGameId=null;save();
}
function abandonGame(){const s=session(),g=s&&current(s);if(!g)return;g.status='abandoned';g.endedAt=now();if(s.mode==='single'){s.status='abandoned';s.endedAt=now();}modal=null;save();}
function restartGame(){const s=session();if(!s||current(s).status!=='abandoned'||s.mode!=='set')return;makeNewGame(s);inspectGameId=null;save();}
function chooseMatchMode(mode,fromHome){
 if(mode==='set'){modal={type:'set-length',fromHome};render();return;}
 if(fromHome)newFlow(mode);
 else openNewOptions(mode);
}
function newFlow(mode,setLength=3){const s=session();if(s&&s.status==='active'&&winningSide(s)===null){modal={type:'confirm-new',mode,setLength};render();return;}
 openNewOptions(mode,setLength);
}
function openNewOptions(mode,setLength=3){const s=session();if(!s){page='setup';setupMode=mode;setupSetLength=setLength;setupFormat='solo';setupPrefill=null;setupGroupId=null;modal=null;render();return;}
 modal={type:'new-options',mode,setLength};render();}
function prepareSetup(mode,keep,setLength=3){const s=session();setupMode=mode;setupSetLength=setLength;setupFormat=s?.format||'team';setupPrefill=s?JSON.parse(JSON.stringify(s.teams)):null;setupGroupId=keep&&s?s.groupId:null;page='setup';modal=null;render();}
const icon = (name) => ({home:'⌂',history:'▤',stats:'◈',settings:'⚙',arrow:'←'}[name]||'');
function domTile(n=5,m=3){
 let dots=(count)=>{const slots=[[[50,50]],[[27,25],[73,75]],[[25,25],[50,50],[75,75]],[[27,25],[73,25],[27,75],[73,75]],[[27,25],[73,25],[50,50],[27,75],[73,75]],[[25,20],[75,20],[25,50],[75,50],[25,80],[75,80]]];let list=count>=1&&count<=6?slots[count-1]:[];return list.map(x=>`<circle cx="${x[0]}" cy="${x[1]}" r="8.5"/>`).join('');};
 return `<svg class="dom-tile" aria-hidden="true" viewBox="0 0 104 208"><rect x="2" y="2" width="100" height="204" rx="17" fill="#f7edd6" stroke="#c8ad78" stroke-width="4"/><g fill="#173f34">${dots(n)}</g><path d="M2 104H102" stroke="#194537" stroke-width="5"/><g fill="#173f34" transform="translate(0 104)">${dots(m)}</g></svg>`;
}
function masthead(sub='') {return `<header class="mast"><button type="button" class="brand" data-action="nav" data-page="home"><span class="brandmark"><span class="pip"></span><span class="pip"></span><span class="pip"></span><span class="pip"></span></span><span>دومنة</span></button>${sub?`<span class="mast-sub">${safe(sub)}</span>`:''}<button class="tiny" data-action="nav" data-page="settings" aria-label="الإعدادات">⚙</button></header>`;}
function nav() {return `<nav class="dock" aria-label="التنقل"><button data-action="nav" data-page="home" class="${page==='home'?'active':''}"><b>${icon('home')}</b><span>الرئيسية</span></button><button data-action="nav" data-page="board" class="${page==='board'?'active':''}" ${!session()?'disabled':''}><b>🁢</b><span>الكيم</span></button><button data-action="nav" data-page="history" class="${page==='history'?'active':''}"><b>${icon('history')}</b><span>السجل</span></button><button data-action="nav" data-page="stats" class="${page==='stats'?'active':''}"><b>${icon('stats')}</b><span>الإحصائيات</span></button></nav>`;}
function home() {const s=session(),unfinished=s&&s.status==='active';const hero=`<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="small-dot"></span> دفتر الدومنة العراقي</div><h1>يلا <span>دومنة!</span></h1><p>إنتو العبوا، والحساب علينا.<br>ولا نقطة تضيع... ولا خسارة تنستر 😏</p></div><div class="hero-art"><div class="art-glow"></div><div class="tile1">${domTile(5,3)}</div><div class="tile2">${domTile(6,4)}</div></div></section>`;
 return `${masthead()}<main class="content">${hero}${unfinished?`<button class="resume-card" data-action="nav" data-page="board"><span class="resume-ic">↩</span><span><strong>${current(s).status==='won'?'عندكم سيت بعده مفتوح':'عندكم كيم بعده مفتوح'}</strong><small>${safe(label(s,0))} ضد ${safe(label(s,1))} · ${safe(stage(s))}</small><small>دوس هنا حتى تكمّل القعدة</small></span><span class="chevron">←</span></button>`:s?`<button class="resume-card" data-action="nav" data-page="board"><span class="resume-ic">🏆</span><span><strong>آخر نتيجة</strong><small>${safe(s.title)}</small></span><span class="chevron">←</span></button>`:''}
 <div class="section-head"><h2>شنو تلعبون اليوم؟</h2><p>اختاروا نوع القعدة</p></div><div class="choices"><button class="choice choice-single" data-action="start" data-mode="single"><span class="choice-icon">🁢</span><span><strong>كيم واحد</strong><small>الكيم ينتهي أول ما واحد يطلع 151</small></span><span class="choice-arrow">↖</span></button><button class="choice choice-set" data-action="start" data-mode="set"><span class="choice-icon">🏆</span><span><strong>سيت كامل</strong><small>اختار سيت من 3 أو 5 كيمات</small></span><span class="choice-arrow">↖</span></button></div>${rosterSection()}<div class="small-highlight" dir="ltr">${APP_VERSION}</div></main>${nav()}`;
}
function setupPlayer(field, label, value, names) {
 const caption = `<label for="pick-${field}">${label}</label>`;
 const input = `<input id="${field}" name="${field}" required maxlength="26" placeholder="اكتب اسم اللاعب" aria-label="اسم ${label}" value="${safe(value)}">`;
 if (!names.length) return `<label for="${field}">${label}${input}</label>`;
 const saved = names.includes(value);
 const options = names.map(name => `<option value="${safe(name)}"${name===value?' selected':''}>${safe(name)}</option>`).join('');
 const guest = value && !saved;
 return `${caption}<select id="pick-${field}" name="pick-${field}" class="title-input" data-player-pick="${field}"><option value="" hidden></option>${options}<option value="" data-player-guest${guest?' selected':''}>اكتب اسم جديد</option></select><div${guest?'':' hidden'}>${input}</div>`;
}
function setup(){const team=setupFormat==='team';const a=setupPrefill||[{name:'',players:['','']},{name:'',players:['','']}];
 const names = rosterNames();
 return `${masthead(setupMode==='single'?'كيم واحد':setLabel(setupSetLength))}<main class="content"><div class="page-heading"><span class="eyebrow">الخطوة 01 / 02</span><h1>منو يلعب؟</h1><p>الأسماء راح تظهر فوك جدول النقاط</p></div><div class="format-switch"><button class="${!team?'sel':''}" data-action="format" data-format="solo">👤 لاعب ضد لاعب</button><button class="${team?'sel':''}" data-action="format" data-format="team">👥 فريق ضد فريق</button></div><form id="setup-form" data-form="setup" autocomplete="off" novalidate>${names.length?'':'<p class="notice">تكدر تضيف أسماءكم لقائمة اللاعبين الثابتين من الرئيسية.</p>'}<div class="setup-grids">${[0,1].map((i)=>`<fieldset class="name-card"><legend>الفريق ${i===0?'الأول':'الثاني'}</legend>${team?`<label>اسم الفريق (اختياري)<input name="team${i}" maxlength="35" placeholder="مثلاً النسور" value="${safe(a[i]?.name||'')}"></label>`:''}${setupPlayer(`p${i}a`,i===0?'اللاعب الأول':'اللاعب المقابل',a[i]?.players?.[0]||'',names)}${team?setupPlayer(`p${i}b`,'اللاعب الثاني',a[i]?.players?.[1]||'',names):''}</fieldset>`).join('')}</div><button type="button" data-action="begin-play" class="btn primary giant">ابدأ اللعب <span>←</span></button><p id="setup-error" role="alert" class="setup-error" hidden></p></form></main>${nav()}`;}
function rowsHtml(g,interactive){let html='';if(!g.rows.length)return `<div class="no-scores">${domTile(0,0)}<p>الدفتر بعده نظيف...<br>دوس على اسم الفريق وسجّل أول نقطة.</p></div>`;for(const [index,r] of g.rows.entries()){html+=`<div class="score-row"><button class="score-cell ${r.team===0?'has-score':''}" data-action="edit" data-row="${safe(r.id)}" ${!interactive||r.team!==0?'disabled':''} aria-label="${r.team===0?'تعديل '+r.points:'صفر'}"><span>${r.team===0?r.points:0}</span>${interactive&&r.team===0?'<em>✎</em>':''}</button><button class="score-cell ${r.team===1?'has-score':''}" data-action="edit" data-row="${safe(r.id)}" ${!interactive||r.team!==1?'disabled':''} aria-label="${r.team===1?'تعديل '+r.points:'صفر'}"><span>${r.team===1?r.points:0}</span>${interactive&&r.team===1?'<em>✎</em>':''}</button></div>`;}return html;}
function scoreGrid(s,g,interactive,showRemaining=false){const tot=totals(g.rows),wi=g.status==='abandoned'?null:gameWinner(g.rows);
 const remaining = score => {
   if (!showRemaining) return '';
   return `<small>باقيلكم ${WIN-score} نقطة</small>`;
 };
 return `<div class="scorebook"><div class="score-head"><button data-action="score-open" data-side="0" class="team-head" ${!interactive||wi!==null?'disabled':''} title="اضغط لتسجيل النقاط"><span class="team-over">الجهة الأولى ${wi===0?' · 🏆':''}</span><b>${safe(label(s,0))}</b>${s.teams[0].name?`<small>${safe(s.teams[0].name)}</small>`:''}${interactive&&wi===null?'<span class="head-hint">⊕ اضغط وسجّل</span>':''}</button><button data-action="score-open" data-side="1" class="team-head" ${!interactive||wi!==null?'disabled':''} title="اضغط لتسجيل النقاط"><span class="team-over">الجهة الثانية ${wi===1?' · 🏆':''}</span><b>${safe(label(s,1))}</b>${s.teams[1].name?`<small>${safe(s.teams[1].name)}</small>`:''}${interactive&&wi===null?'<span class="head-hint">⊕ اضغط وسجّل</span>':''}</button></div><div class="score-grid">${rowsHtml(g,interactive)}</div><div class="totals"><div class="total ${wi===0?'winner-total':''}"><small>المجموع</small><b>${tot[0]}</b>${remaining(tot[0])}</div><div class="total ${wi===1?'winner-total':''}"><small>المجموع</small><b>${tot[1]}</b>${remaining(tot[1])}</div></div></div>`;
}
function winPanel(s,g,wi){const w=wins(s),sw=winningSide(s),next=stage(s);return `<div class="win-panel"><div class="trophy">🏆</div><h2>طَلَع!</h2><p class="win-name">${safe(label(s,wi))}</p><div class="loser"><span>الخسران: <b>${safe(label(s,1-wi))}</b></span><p>${safe(g.phrase||'')}</p></div>${sw!==null?`<div class="set-summary">${s.mode==='set'?`السيت خلص · <b>${w[0]} — ${w[1]}</b>`:'الكيم خلص'} 🎉</div><div class="action-stack">${s.mode==='single'?'<button class="btn outline" data-action="convert-to-set">سوّيها سيت</button>':''}<button class="btn gold" data-action="new-options" data-mode="set">🏆 سيت جديد</button><button class="btn outline" data-action="new-options" data-mode="single">🁢 كيم واحد</button><button class="btn outline" data-action="pdf" data-id="${safe(s.id)}">↗ مشاركة النتيجة PDF</button></div>`:`<button class="btn gold" data-action="next">ابدأ ${safe(next)} ←</button>`}</div>`;}
function board() {const s=session();if(!s)return home();const g=selected(),last=current(s),inCurrent=g.id===last.id,wi=g.status==='abandoned'?null:gameWinner(g.rows),w=wins(s),ss=seatSets(s),editable=inCurrent && (g.status==='playing'||g.status==='won');return `${masthead(s.mode==='set'?setLabel(setLengthOf(s)):'كيم واحد')}<main class="content board-content"><div class="board-top"><div><span class="eyebrow">${s.mode==='set'?(winsNeeded(s)===3?'السباق إلى 3 كيمات':'السباق إلى كيمين'):'السباق إلى 151'}</span><h1>${safe(gameStage(s,s.games.indexOf(g)))}</h1></div><div class="badge-wins"><small>الكيمات</small><b>${w[0]} <span>:</span> ${w[1]}</b>${ss[0]+ss[1]>0?`<small class="session-score">السيتات ${ss[0]} : ${ss[1]}</small>`:''}</div></div><div class="tabs" role="tablist">${s.games.map((gg,i)=>`<button role="tab" aria-selected="${g.id===gg.id}" class="${g.id===gg.id?'on':''} ${gg.status==='abandoned'?'struck':''}" data-action="show-game" data-id="${safe(gg.id)}">${safe(gameStage(s,i))}${gg.status==='abandoned'?' (ملغى)':''}</button>`).join('')}</div>${g.status==='abandoned'?'<div class="notice paused">هذا الكيم انتهى بدون فائز، ونقاطه محفوظة.</div>':''}${g.status==='paused'?'<div class="notice paused">⏸ الكيم موقوف مؤقتاً · النقاط محفوظة</div>':''}${scoreGrid(s,g,editable,inCurrent && wi===null && g.status!=='abandoned')}${inCurrent&&wi!==null?winPanel(s,g,wi):''}
 ${inCurrent&&g.status==='paused'?`<button class="btn gold full" data-action="resume">↩ استئناف الكيم</button>`:''}${inCurrent&&g.status==='abandoned'&&s.mode==='set'?`<div class="action-stack"><button class="btn gold" data-action="restart">↺ ابدأ ${safe(stage(s))} من جديد</button><button class="btn outline" data-action="finish-set">إنهاء السيت غير مكتمل</button></div>`:''}
 ${inCurrent&&g.status==='playing'&&wi===null?`<div class="board-actions"><button class="btn secondary" data-action="exit-options">⏹ خلص الكيم</button><span>من توصلون 151 أو أكثر، يطلع الفائز</span></div>`:''}
 ${!inCurrent?'<p class="notice">هذا جدول كيم قديم للعرض فقط. ارجع للكيم الحالي حتى تسجل.</p>':''}
 ${s.status!=='active'&&wi===null?`<div class="action-stack"><button class="btn gold" data-action="new-options" data-mode="single">كيم جديد</button><button class="btn outline" data-action="new-options" data-mode="set">سيت جديد</button></div>`:''}</main>${nav()}`;}
function historyGames(s) {
 return s.games.filter(g => g.status !== 'abandoned' && (s.status === 'active' || gameWinner(g.rows) !== null));
}
function history() {const sessions=state.sessions.filter(s=>historyGames(s).length).reverse();return `${masthead('السجل')}<main class="content"><div class="page-heading"><span class="eyebrow">الكيمات والسيتات</span><h1>سجل المباريات</h1><p>شوف تفاصيل الكيمات ونتايجها</p></div>${!sessions.length?'<div class="empty">🁢<h2>ماكو مباريات بعد</h2><p>يلا افتح أول قعدة!</p></div>':`<div class="history-list">${sessions.map(s=>{const wi=winningSide(s),w=wins(s);return `<button class="history-card" data-action="open-detail" data-id="${safe(s.id)}"><span class="history-side"><strong>${safe(s.title)}</strong><small>${safe(date(s.createdAt))} · ${s.mode==='set'?'سيت كامل':'كيم واحد'}</small><small>${wi!==null?'🏆 الفائز: '+safe(label(s,wi)):s.status==='active'?'🟢 جاري اللعب':'⏹ غير مكتمل'}</small></span><span class="history-score">${w[0]}<small>:</small>${w[1]}<b>←</b></span></button>`;}).join('')}</div>`}</main>${nav()}`;}
function detail(){const s=state.sessions.find(s=>s.id===detailId);const games=s?historyGames(s):[];if(!games.length){page='history';return history();}const w=wins(s),sw=winningSide(s);return `${masthead('تفاصيل المباراة')}<main class="content"><div class="page-heading"><span class="eyebrow">${safe(date(s.createdAt))}</span><h1>${safe(s.title)}</h1><p>${s.mode==='set'?'سيت كامل':'كيم واحد'} · الكيمات ${w[0]} — ${w[1]} ${sw!==null?'· 🏆 '+safe(label(s,sw)):''}</p></div><div class="detail-buttons"><button class="btn outline" data-action="rename" data-id="${safe(s.id)}">✎ تسمية</button><button class="btn gold" data-action="pdf" data-id="${safe(s.id)}">↗ مشاركة PDF</button><button class="btn danger-outline" data-action="delete-session" data-id="${safe(s.id)}">حذف</button></div>${games.map(g=>`<section class="detail-game"><h2>${safe(gameStage(s,s.games.indexOf(g)))}</h2>${scoreGrid(s,g,false)}${g.phrase?`<p class="detail-joke">😂 ${safe(g.phrase)}</p>`:''}</section>`).join('')}</main>${nav()}`;}
function playerComparison(records) {
 const names = [...records.keys()].sort((a,b)=>a.localeCompare(b,'ar'));
 const pickers = comparedPlayers.map((selected, index) => {
   const label = index===0?'اللاعب الأول':'اللاعب الثاني';
   const options = names.filter(name=>name!==comparedPlayers[1-index]).map(name =>
     `<option value="${safe(name)}"${name===selected?' selected':''}>${safe(name)}</option>`).join('');
   return `<label class="name-card">${label}<select class="title-input" data-compare-player="${index}"><option value="">اختار اسم</option>${options}</select></label>`;
 }).join('');
 const results = comparedPlayers.every(name=>records.has(name)) ? `<div class="scorebook"><div class="totals">${comparedPlayers.map(name=>{
   const {wins,losses} = records.get(name);
   const total = wins+losses;
   const rate = total ? Math.round(100*wins/total)+'٪' : '—';
   return `<div class="total"><strong>${safe(name)}</strong><small>الكيمات ${total}</small><small>الفوز ${wins}</small><small>الخسارة ${losses}</small><small>نسبة الفوز ${rate}</small></div>`;
 }).join('')}</div></div>` : '';
 return `<section aria-label="مقارنة لاعبين"><div class="section-head"><h2>مقارنة لاعبين</h2></div>${names.length<2?'<p class="notice">تحتاج اسمين حتى تسوي مقارنة.</p>':`<div class="setup-grids">${pickers}</div>${results}`}</section>`;
}
function topPlayers(players) {
 let mostWins=0;
 let leaders=[];
 for (const [name,record] of players) {
   if (record.wins===0) continue;
   if (record.wins>mostWins) {
     mostWins=record.wins;
     leaders=[];
   }
   if (record.wins===mostWins) leaders.push(name);
 }
 const rows=leaders.sort((a,b)=>a.localeCompare(b,'ar')).map(name=>
   `<div class="rank"><span class="rank-n" aria-hidden="true">🏆</span><span><strong>${safe(name)}</strong></span><b>مرات الفوز: ${mostWins}</b></div>`).join('');
 return `<section aria-label="أكثر لاعب فايز"><div class="section-head"><h2>أكثر لاعب فايز</h2></div>${rows||'<p class="notice">بعد ماكو كيم منتهي بفائز.</p>'}</section>`;
}
function stats(){let played=0,sets=0,finished=0;const map=new Map();
 const players = new Map(rosterNames().map(name=>[name,{wins:0,losses:0}]));for(const s of state.sessions){let w=wins(s),wi=winningSide(s);played+=w[0]+w[1];if(s.mode==='set'&&wi!==null)sets++;if(wi!==null)finished++;for(let i=0;i<2;i++){
  for (const name of new Set(s.teams[i].players)) {
    if (typeof name !== 'string' || !name) continue;
    if (!players.has(name)) players.set(name,{wins:0,losses:0});
    const player = players.get(name);
    player.wins += w[i];
    player.losses += w[1-i];
  }
  const key=s.teams[i].players.slice().sort().join('|');if(!map.has(key))map.set(key,{key,name:label(s,i),wins:0,losses:0,sets:0});const rec=map.get(key);rec.wins+=w[i];rec.losses+=w[1-i];if(s.mode==='set'&&wi===i)rec.sets++;}}
 const sorted=[...map.values()].sort((a,b)=>b.sets-a.sets||b.wins-a.wins);return `${masthead('الإحصائيات')}<main class="content"><div class="page-heading"><span class="eyebrow">قعدة ورا قعدة</span><h1>منو ملك الدومنة؟ 👑</h1><p>الحساب على الكيمات المكتملة فقط</p></div><div class="stats-cards"><div><small>الكيمات</small><b>${played}</b></div><div><small>السيتات</small><b>${sets}</b></div><div><small>المباريات</small><b>${finished}</b></div></div>${topPlayers(players)}${playerComparison(players)}<div class="section-head"><h2>ترتيب اللاعبين والفرق</h2></div>${sorted.length?sorted.map((r,i)=>`<div class="rank"><span class="rank-n">${i===0?'👑':i+1}</span><span><strong>${safe(r.name)}</strong><small>فوز كيمات ${r.wins} · خسارات ${r.losses}</small></span><b>${r.sets} سيت</b></div>`).join(''):'<div class="empty">بعد ماكو نتائج، يلا العبوا أول كيم 🁢</div>'}</main>${nav()}`;}
function rosterNames() {
 return Array.isArray(state.roster)
   ? [...new Set(state.roster.filter(name => typeof name === 'string').map(name => name.trim()).filter(name => name && name.length <= 26))]
   : [];
}
function addRosterPlayer(raw) {
 const name = raw.trim();
 if (!name || name.length > 26) return notify('اكتب اسم اللاعب بحدود 26 حرف');
 const names = rosterNames();
 if (names.includes(name)) return notify('هالاسم موجود بالقائمة');
 state.roster = [...names, name];
 save();
 notify('انضاف اللاعب للقائمة');
}
function rosterSection() {
 const names = rosterNames();
 const list = names.map((name, index) => `<div class="setting-card"><strong>${safe(name)}</strong><button type="button" class="btn danger-outline" data-action="remove-roster-player" data-index="${index}" aria-label="شيل ${safe(name)} من قائمة اللاعبين">شيل الاسم</button></div>`).join('');
 return `<section aria-label="اللاعبين الثابتين"><div class="section-head"><h2>اللاعبين الثابتين</h2></div>
 <form class="setting-card" data-form="roster-add">
   <label>اسم اللاعب<input class="title-input" name="player" maxlength="26" required></label>
   <button class="btn gold" type="submit">ضيف اللاعب</button>
 </form>${list}</section>`;
}
function cloudSettings(welcome=false){
 const title=welcome?'':'<strong>الحساب والمزامنة</strong>';
 const status=cloudStatus?`<p class="notice" role="status">${safe(cloudStatus)}</p>`:'';
 if(cloudUid){
   const verify=cloudVerified?'':`<button class="btn outline" data-action="cloud-check">تأكد من تفعيل البريد</button><button class="btn text" data-action="cloud-resend">أرسل رسالة التأكيد من جديد</button>`;
   const conflict=cloudConflicts?`<p class="notice">بعض البيانات تغيّرت بجهازين. اختار النسخة اللي تعتمدها للتغييرات المتعارضة.</p><button class="btn outline" data-action="cloud-device">اعتمد نسخة هالجهاز</button><button class="btn outline" data-action="cloud-remote">اعتمد نسخة السحابة</button>`:'';
   return `<div class="setting-card"><div>${title}<small dir="ltr">${safe(cloudEmail)}</small></div><button class="btn secondary" data-action="cloud-logout">تسجيل خروج</button>${verify}${cloudVerified&&!cloudConflicts?`<button class="btn outline" data-action="cloud-sync">زامن هسه</button>`:''}${conflict}${status}</div>`;
 }
 const guest=deviceState();
 const hasData=guest.sessions.length||guest.roster?.length||guest.theme==='light';
 return `<form class="setting-card" data-form="cloud-auth">${welcome?'':`<div>${title}<small>احفظ كيماتك وإعداداتك بحسابك.</small></div>`}<label>البريد الإلكتروني<input id="cloud-email" class="title-input" type="email" name="email" dir="ltr" autocomplete="email" required></label><label>كلمة المرور<input class="title-input" type="password" name="password" dir="ltr" autocomplete="current-password" minlength="6" required></label>${hasData?'<label><input type="checkbox" name="merge" checked> زامن بيانات هالتلفون ويا حسابي</label>':''}<button class="btn gold" type="submit" value="login">ادخل بحسابك</button><button class="btn outline" type="submit" value="signup">سوّي حساب</button><button class="btn text" type="button" data-action="cloud-reset">نسيت كلمة المرور</button>${status}</form>`;
}
function settings(){return `${masthead('الإعدادات')}<main class="content"><div class="page-heading"><span class="eyebrow">على كيفك</span><h1>الإعدادات</h1><p>تگدر تلعب بدون حساب، أو تسجّل حتى تزامن بياناتك.</p></div><section id="cloud-settings">${cloudSettings()}</section><div class="setting-card"><div><strong>المظهر</strong><small>غيّر بين الليلي والنهاري</small></div><button class="switch-theme" data-action="theme">${state.theme==='dark'?'🌙 الوضع الليلي':'☀️ الوضع النهاري'}</button></div><div class="setting-card"><div><strong>نسخة احتياطية</strong><small>احفظ كل النقاط والسيتات بملف واحد</small></div><button class="btn outline" data-action="backup">تنزيل النسخة ↓</button></div><label class="upload-setting">↥ استرجاع نسخة احتياطية <input id="import-file" type="file" accept="application/json,.json" hidden></label><div class="offline-card"><span>📱</span><div><strong>نزّل «دومنة» على الشاشة الرئيسية</strong><p><b>الآيفون:</b> افتح الرابط بمتصفح Safari، اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية».<br><b>الأندرويد:</b> افتح الرابط بمتصفح Chrome، ومن القائمة اختر «تثبيت التطبيق».</p><p>بعد تثبيت التطبيق وفتح ملفاته أول مرة، يشتغل بدون إنترنت. احفظ نسخة احتياطية بين فترة وفترة؛ حذف بيانات المتصفح يمسح السجل.</p></div></div><button class="btn danger-outline full" data-action="delete-all">حذف جميع السجلات</button><p class="version">دومنة 🁢 · <bdi>${APP_VERSION}</bdi></p></main>${nav()}`;}
function overlay(){if(!modal)return '';let content='';const title=t=>`<div class="modal-title">${t}</div>`;
 if(modal.type==='cloud-welcome'){
   content=title('ادخل على دومنة')+`<p class="modal-sub">سجّل حتى ترجع كيماتك وإعداداتك من أي تلفون.</p><div id="cloud-welcome-entry">${cloudSettings(true)}</div><button class="btn secondary full" type="button" data-action="close-modal">كمّل بدون حساب</button>`;
 }
 else if(modal.type==='score'){const s=session(),i=modal.side;content=title('سجّل النقاط')+`<p class="modal-sub">${safe(label(s,i))}</p><form data-form="score"><input id="modal-input" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="4" value="${safe(modal.input ?? '')}" placeholder="0" aria-label="النقاط" class="points-input" required><button class="btn gold full" type="button" data-action="score-save">تم ✓</button></form><button class="btn text" data-action="close-modal">رجوع</button>`;}
 else if(modal.type==='edit'){content=title('تعديل الرقم')+`<p class="modal-sub">تكدر تعدله أو تحذفه إذا صار خطأ</p><form data-form="edit"><input id="modal-input" type="text" inputmode="numeric" enterkeyhint="done" maxlength="4" value="${safe(modal.input ?? modal.value)}" class="points-input" required><button class="btn gold full" type="submit">حفظ التعديل</button></form><button class="btn danger-outline full" data-action="ask-row-delete">حذف الرقم</button><button class="btn text" data-action="close-modal">رجوع</button>`;}
 else if(modal.type==='confirm-score'){content=title('متأكد من النقاط؟')+`<p class="modal-sub">راح تسجّل <strong>${modal.value}</strong> نقطة. ${safe(modal.joke)}</p><button class="btn gold full" data-action="confirm-score">إي، سجّلها</button><button class="btn text" data-action="revise-score">رجّعني أعدّل الرقم</button>`;}
 else if(modal.type==='delete-row'){content=title('تحذف الرقم؟')+`<p class="modal-sub">راح تنعاد حسبة المجموع مباشرة</p><button class="btn danger full" data-action="do-row-delete">نعم، احذف</button><button class="btn text" data-action="back-edit">لا، رجوع</button>`;}
 else if(modal.type==='exit'){content=title('خلص الكيم؟')+`<p class="modal-sub">شنو تريد تسوي بالنقاط اللي سجلتوها؟</p><button class="btn danger-outline full" data-action="abandon">إنهاء الكيم بدون فائز</button><button class="btn secondary full" data-action="pause">⏸ إيقاف مؤقت</button><button class="btn text" data-action="close-modal">رجوع للعب</button>`;}
 else if(modal.type==='new-options'){content=title('قعدة جديدة 🎮')+`<p class="modal-sub">تبقون نفس اللاعبين لو تبدلوهم؟</p><button class="btn gold full" data-action="new-keep" data-mode="${modal.mode}">👥 نفس اللاعبين</button><button class="btn secondary full" data-action="new-change" data-mode="${modal.mode}">🔄 تغيير اللاعبين</button><button class="btn text" data-action="close-modal">رجوع</button>`;}
 else if(modal.type==='set-length'){content=title('السيت من جم كيم؟')+`<button class="btn gold full" data-action="set-length" data-length="3">من 3 كيمات · فوزين</button><button class="btn outline full" data-action="set-length" data-length="5">من 5 كيمات · 3 انتصارات</button><button class="btn text" data-action="close-modal">رجوع</button>`;}
 else if(modal.type==='confirm-new'){content=title('بعدكم بنص الكيم!')+`<p class="modal-sub">إذا تبدي جديد، الكيم الجاري راح ينتهي بدون فائز.</p><button class="btn danger-outline full" data-action="confirm-new">ابدأ مباراة جديدة</button><button class="btn text" data-action="close-modal">خل نكمل الحالية</button>`;}
 else if(modal.type==='rename'){content=title('تسمية المباراة')+`<form data-form="rename"><input id="modal-input" class="title-input" maxlength="65" value="${safe(modal.value)}" required><button class="btn gold full" type="submit">حفظ الاسم</button></form><button class="btn text" data-action="close-modal">رجوع</button>`;}
 else if(modal.type==='delete-session'||modal.type==='delete-all'){content=title('متأكد من الحذف؟')+`<p class="modal-sub">هذا الحذف نهائي، إلا إذا عندك نسخة احتياطية.</p><button class="btn danger full" data-action="confirm-delete">نعم، احذف</button><button class="btn text" data-action="close-modal">إلغاء</button>`;}
 else if(modal.type==='import'){content=title('استيراد النسخة الاحتياطية')+`<p class="modal-sub">راح يستبدل كل بيانات الجهاز الحالية بمحتوى الملف. تأكد عندك نسخة احتياطية.</p><button class="btn gold full" data-action="confirm-import">نعم، استورد</button><button class="btn text" data-action="close-modal">إلغاء</button>`;}
 return `<div class="overlay" id="modal-overlay"><div class="modal" role="dialog" aria-modal="true" aria-label="إجراء">${content}</div></div>`;
}
function render(){document.documentElement.dataset.theme=state.theme;document.documentElement.setAttribute('dir','rtl');$('#app').innerHTML= page==='home'?home():page==='setup'?setup():page==='board'?board():page==='history'?history():page==='detail'?detail():page==='stats'?stats():settings();$('#overlay-root').innerHTML=overlay();$('#app').inert=modal?.type==='cloud-welcome';if(modal&&focusLater){focusLater=false;requestAnimationFrame(()=>$('#modal-input')?.focus());}}
function downloadBlob(blob,name){const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function importData(data){if(!data||data.version!==3||!Array.isArray(data.sessions)||data.sessions.length>3000||!data.sessions.every(s=>validSession(s)&&s.teams.every(t=>Array.isArray(t.players)&&t.players.length>0)&&s.games.every(g=>g.rows.every(r=>[0,1].includes(r.team)&&Number.isInteger(r.points)&&r.points>0&&r.points<=9999))))throw Error('ملف مو صالح');
 state={...empty(),...data,sessions:data.sessions,theme:data.theme==='light'?'light':'dark'};if(!state.sessions.some(s=>s.id===state.activeId))state.activeId=state.sessions.at(-1)?.id||null;page=state.activeId?'board':'home';modal=null;inspectGameId=null;save();notify('تم استرجاع المباريات بنجاح ✅');}
function act(action,d){let s=session(),g=s&&current(s);
 switch(action){
 case 'cloud-check': case 'cloud-resend': case 'cloud-reset': case 'cloud-logout':
 case 'cloud-sync': case 'cloud-device': case 'cloud-remote':
   cloudAction(action);break;
 case 'nav':if(d.page==='board'&&!s)return;page=d.page;modal=null;inspectGameId=null;render();break;
 case 'start':chooseMatchMode(d.mode,true);break;
 case 'set-length': {
   if(modal?.type!=='set-length'||!['3','5'].includes(d.length))break;
   const length=Number(d.length);
   if(modal.fromHome)newFlow('set',length);
   else openNewOptions('set',length);
   break;
 }
 case 'format':setupFormat=d.format;setupPrefill=null;render();break;
 case 'begin-play':beginPlay();break;
 case 'score-open':if(!g||g.status!=='playing'||gameWinner(g.rows)!==null||selected().id!==g.id)return;modal={type:'score',side:Number(d.side)};focusLater=true;render();break;
 case 'score-save':if(modal?.type==='score'){const input=$('#modal-input');if(input){try{submitScore(input.value);}catch(err){console.error('Score submission failed:',err);notify('صار خلل بتسجيل النقاط: '+(err?.message||'حاول مرة ثانية'));}}else notify('ما گدرت أقرأ النقاط، حاول مرة ثانية');}break;
 case 'confirm-score': {
   if (modal?.type !== 'confirm-score') break;
   const {entry, value} = modal;
   if (entry.type === 'score') saveScore(entry.side, value);
   else changeScore(entry.row, value);
   break;
 }
 case 'revise-score':
   if (modal?.type === 'confirm-score') {
     modal = modal.entry;
     focusLater = true;
     render();
   }
   break;
 case 'show-game':inspectGameId=d.id;render();break;
 case 'edit':if(!s||!g||selected().id!==g.id)return;{let r=g.rows.find(x=>x.id===d.row);if(r&&['playing','won'].includes(g.status)){modal={type:'edit',row:r.id,value:r.points};focusLater=true;render();}}break;
 case 'close-modal':modal=null;render();break;
 case 'ask-row-delete':modal={type:'delete-row',row:modal.row,value:modal.value};render();break;
 case 'back-edit':modal={type:'edit',row:modal.row,value:modal.value};focusLater=true;render();break;
 case 'do-row-delete':changeScore(modal.row,0,true);break;
 case 'convert-to-set':convertToSet();break;
 case 'next':nextGame();break;
 case 'exit-options':modal={type:'exit'};render();break;
 case 'abandon':abandonGame();break;
 case 'pause':if(g&&g.status==='playing'){g.status='paused';modal=null;save();}break;
 case 'resume':if(g&&g.status==='paused'){g.status='playing';save();}break;
 case 'restart':restartGame();break;
 case 'finish-set':if(s){s.status='abandoned';s.endedAt=now();save();}break;
 case 'confirm-new':if(modal?.type==='confirm-new')openNewOptions(modal.mode,modal.setLength);break;
 case 'new-options':chooseMatchMode(d.mode,false);break;
 case 'new-keep':if(s)newSession(d.mode,s.format,JSON.parse(JSON.stringify(s.teams)),s.groupId,modal?.setLength);else prepareSetup(d.mode,false,modal?.setLength);break;
 case 'new-change':prepareSetup(d.mode,false,modal?.setLength);break;
 case 'open-detail':detailId=d.id;page='detail';render();break;
 case 'rename':{const target=state.sessions.find(x=>x.id===d.id);if(target){modal={type:'rename',id:d.id,value:target.title};focusLater=true;render();}}break;
 case 'delete-session':modal={type:'delete-session',id:d.id};render();break;
 case 'remove-roster-player':
   state.roster = rosterNames().filter((_, index) => index !== Number(d.index));
   save();
   break;
 case 'delete-all':modal={type:'delete-all'};render();break;
 case 'confirm-delete':if(modal.type==='delete-all'){state={...empty(),roster:rosterNames()};state.theme=document.documentElement.dataset.theme;page='home';}else {state.sessions=state.sessions.filter(x=>x.id!==modal.id);if(state.activeId===modal.id)state.activeId=state.sessions.at(-1)?.id||null;page='history';}modal=null;save();break;
 case 'theme':state.theme=state.theme==='dark'?'light':'dark';save();break;
 case 'backup':downloadBlob(new Blob([JSON.stringify({app:'دومنة',exportedAt:now(),data:state},null,2)],{type:'application/json;charset=utf-8'}),'domna-backup-'+new Date().toISOString().slice(0,10)+'.json');notify('تم تنزيل النسخة الاحتياطية');break;
 case 'confirm-import':try{importData(modal.data);}catch{notify('النسخة الاحتياطية غير صالحة');modal=null;render();}break;
 case 'pdf':{const m=state.sessions.find(x=>x.id===d.id);if(m) sharePdf({...m,games:historyGames(m)}).catch(()=>notify('تعذر إنشاء PDF، حاول مرة ثانية'));}break;
 }
}
function beginPlay(){
 const f=$('#setup-form');
 if(!f){notify('رجاءً ارجع واختار نوع اللعبة');return;}
 const fields=[...f.querySelectorAll('input[required]')];
 const missing=fields.find(x=>!x.value.trim());
 const error=$('#setup-error');
 const report=(message,field)=>{
  if(error){error.textContent=message;error.hidden=false;}
  notify(message);field?.focus();
 };
 if(missing){
  const picker = f.elements.namedItem('pick-'+missing.name);
  report('لازم تختار أو تكتب أسماء كل اللاعبين حتى نبدأ',missing.parentElement.hidden ? picker : missing);
  return;
 }
 // Read the fields directly, for compatibility with embedded previews and local HTML files.
 const read=(name)=>String(f.elements.namedItem(name)?.value||'').trim();
 const team=setupFormat==='team';
 const teams=[0,1].map(i=>({
   name:team?read('team'+i).slice(0,35):'',
   players:[read('p'+i+'a').slice(0,26),...(team?[read('p'+i+'b').slice(0,26)]:[])]
 }));
 const all=teams.flatMap(x=>x.players);
 if(all.some(x=>!x)){report('لازم تكتب أسماء كل اللاعبين حتى نبدأ');return;}
 if(new Set(all).size!==all.length){report('اكو اسمين متشابهين؛ ميّزهم حتى ما يصير لخبطة');return;}
 try{newSession(setupMode,setupFormat,teams,setupGroupId,setupSetLength);}
 catch(err){console.error('Dumna start error',err);report('صار خطأ ببداية اللعب، حاول مرة ثانية. '+(err?.message||''));}
}
function form(e){
 const f=e.target.closest('form[data-form]');if(!f)return;
 e.preventDefault();
 if(f.dataset.form==='setup'){beginPlay();return;}
 if(f.dataset.form==='cloud-auth'){cloudLogin(f,e.submitter?.value==='signup');return;}
 if(f.dataset.form==='roster-add'){addRosterPlayer(f.elements.namedItem('player').value);return;}
 const m=modal;
 if ((f.dataset.form==='score' && m?.type==='score') || (f.dataset.form==='edit' && m?.type==='edit')) {
   submitScore($('#modal-input').value);
 }
 else if(f.dataset.form==='rename'&&m?.type==='rename'){
   const s=state.sessions.find(x=>x.id===m.id),val=$('#modal-input').value.trim();
   if(s&&val){s.title=val;modal=null;save();}
 }
}
document.addEventListener('click',e=>{const btn=e.target.closest('[data-action]');if(btn){e.preventDefault();act(btn.dataset.action,btn.dataset);}});
document.addEventListener('submit',form);
document.addEventListener('change', e => {
 const picker = e.target;
 const comparisonIndex = picker?.dataset?.comparePlayer;
 if (comparisonIndex === '0' || comparisonIndex === '1') {
   comparedPlayers[Number(comparisonIndex)] = picker.value;
   render();
   return;
 }
 const field = picker?.dataset?.playerPick;
 if (!field) return;
 const input = picker.form?.elements.namedItem(field);
 if (!input) return;
 const guest = picker.selectedOptions[0]?.hasAttribute('data-player-guest');
 input.value = picker.value;
 input.parentElement.hidden = !guest;
 if (guest) input.focus();
});
document.addEventListener('change',async e=>{if(e.target?.id!=='import-file')return;const file=e.target.files?.[0];if(!file)return;if(file.size>12*1024*1024)return notify('الملف كبير جداً');try{const raw=JSON.parse(await file.text()),data=raw?.data||raw;modal={type:'import',data};render();}catch{notify('ما گدرت أقرأ الملف');}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&modal?.type==='score'&&e.target?.id==='modal-input'){e.preventDefault();act('score-save',{});return;}if(e.key==='Escape'&&modal){modal=null;render();}});
function repaintCloud(){
 const section=$('#cloud-settings');
 if(section) section.innerHTML=cloudSettings();
 const welcome=$('#cloud-welcome-entry');
 if(welcome) welcome.innerHTML=cloudSettings(true);
}
function setCloudStatus(message){
 cloudStatus=message;
 repaintCloud();
}
function switchCloudAccount(user){
 const uid=user?.uid||null;
 const changed=uid!==cloudUid;
 if(changed){
   cloudGeneration++;
   clearTimeout(cloudTimer);
   cloudAgain=false;
   cloudConflicts=false;
   cloudStatus='';
   cloudBusy=false;
   cloudApi.sync.reset(uid);
   cloudUid=uid;
   cloudLocal=uid?stored(accountKey(uid)):null;
   state=uid?(validState(cloudLocal?.state)?cloudLocal.state:empty()):deviceState();
   if(page!=='settings') page='home';
   modal=null;
   inspectGameId=null;
   detailId=null;
 }
 cloudUser=user;
 cloudVerified=!!user?.emailVerified;
 cloudEmail=user?.email||'';
 try {
   if(uid) localStorage.setItem(CLOUD_ACCOUNT,JSON.stringify({uid,email:cloudEmail}));
   else localStorage.removeItem(CLOUD_ACCOUNT);
 } catch {}
 if(changed) render();
 else repaintCloud();
 if(cloudVerified) queueCloudSync();
}
function connectCloud(){
 if(cloudApi) return Promise.resolve(cloudApi);
 if(!cloudLoading){
   cloudLoading=import('./firebase-cloud.mjs').then(async api=>{
     if(stored(CLOUD_LOGOUT)){
       await api.logout();
       localStorage.removeItem(CLOUD_LOGOUT);
     }
     cloudApi=api;
     api.sync.reset(cloudUid);
     api.observe(switchCloudAccount);
     return api;
   }).catch(error=>{cloudLoading=null;throw error;});
 }
 return cloudLoading;
}
function queueCloudSync(){
 if(!cloudVerified||!cloudUid||!navigator.onLine)return;
 if(cloudBusy){cloudAgain=true;return;}
 clearTimeout(cloudTimer);
 cloudTimer=setTimeout(()=>syncCloud(),1800);
}
function importDeviceGames(){
 const guest=deviceState();
 const ids=new Set(state.sessions.map(s=>s.id));
 state={...state,
   sessions:[...state.sessions,...guest.sessions.filter(s=>!ids.has(s.id))],
   roster:[...new Set([...(state.roster||[]),...(guest.roster||[])])],
   activeId:state.activeId||guest.activeId,
   theme:cloudLocal?.baseline?.settings?state.theme:guest.theme,
 };
 if(!state.sessions.some(s=>s.id===state.activeId)) state.activeId=null;
 cloudLocal={...cloudLocal,merge:false};
 if(cacheSafeSave()) cloudAgain=true;
}
async function syncCloud(force=false,choice=null){
 if(!cloudUid||!cloudVerified||!navigator.onLine){
   if(force)setCloudStatus('المزامنة تحتاج نت وبريد مفعّل.');
   return;
 }
 if(cloudBusy){cloudAgain=true;return;}
 const uid=cloudUid,generation=cloudGeneration;
 cloudBusy=true;
 let changed=false;
 try{
   const result=await cloudApi.sync.sync(uid,{
     readState:()=>state,
     readBaseline:()=>cloudLocal?.baseline||{},
     commit(next,baseline){
       if(generation!==cloudGeneration||!validState(next)) throw Error('Invalid cloud state');
       changed=JSON.stringify(state)!==JSON.stringify(next);
       const snapshot={...cloudLocal,state:next,baseline};
       localStorage.setItem(accountKey(uid),JSON.stringify(snapshot));
       cloudLocal=snapshot;
       state=next;
     }
   },force,choice);
   if(generation!==cloudGeneration||!result)return;
   cloudConflicts=!!result.conflicts.length;
   if(cloudLocal?.merge&&!cloudConflicts){importDeviceGames();changed=true;}
   cloudStatus=cloudConflicts?'أكو تغييرات متعارضة. البيانات باقية محفوظة.':cloudAgain?'دا نزامن التغييرات…':'تمت المزامنة ✓';
   if(changed&&page!=='setup'&&!modal)render();
   else repaintCloud();
 }catch{
   if(generation===cloudGeneration)setCloudStatus('المزامنة ما تمت. بياناتك محفوظة على جهازك، ونجرب من يرجع النت.');
 }finally{
   if(generation===cloudGeneration){
     cloudBusy=false;
     if(cloudAgain){cloudAgain=false;queueCloudSync();}
   }
 }
}
function cloudError(error){
 switch(error?.code){
   case 'auth/email-already-in-use':return 'هالبريد إله حساب. جرّب تسجّل دخول أو تسترجع كلمة المرور.';
   case 'auth/invalid-credential':
   case 'auth/wrong-password':
   case 'auth/user-not-found':return 'تأكد من البريد وكلمة المرور.';
   case 'auth/weak-password':return 'اكتب كلمة مرور من 6 خانات أو أكثر.';
   case 'auth/too-many-requests':return 'محاولات هواية. جرّب بعدين.';
   default:return 'ما تمت العملية. تأكد من النت وجرّب مرة ثانية.';
 }
}
async function cloudLogin(form,signup){
 const fromWelcome=modal?.type==='cloud-welcome';
 const email=form.elements.namedItem('email').value.trim();
 const password=form.elements.namedItem('password').value;
 const merge=!!form.elements.namedItem('merge')?.checked;
 for(const button of form.querySelectorAll('button')) button.disabled=true;
 try{
   const api=await connectCloud();
   const credential=await (signup?api.signup(email,password):api.login(email,password));
   if(cloudUid!==credential.user.uid) switchCloudAccount(credential.user);
   if(fromWelcome&&(signup||!credential.user.emailVerified)){
     page='settings';
     modal=null;
     render();
   }
   if(merge){
     cloudLocal={...cloudLocal,merge:true};
     cacheSafeSave();
   }
   if(signup){
     try{
       await api.sendVerification();
       setCloudStatus('دزّينا رابط تأكيد لبريدك. افتحه وبعدها دوس «تأكد من تفعيل البريد».');
     } catch {
       setCloudStatus('حسابك انفتح. دوس «أرسل رسالة التأكيد من جديد».');
     }
   }else if(cloudVerified) queueCloudSync();
   else setCloudStatus('فعّل بريدك حتى تبدي المزامنة.');
 }catch(error){setCloudStatus(cloudError(error));}
}
async function cloudAction(action){
 const email=$('#cloud-email')?.value?.trim();
 try {
   if(action==='cloud-logout'){
     if(cloudApi) await cloudApi.logout();
     else {
       localStorage.setItem(CLOUD_LOGOUT,'true');
       const uid=cloudUid;
       cloudUid=null;
       cloudLocal=null;
       cloudEmail='';
       cloudVerified=false;
       localStorage.removeItem(CLOUD_ACCOUNT);
       state=deviceState();
       if(uid)render();
     }
     return;
   }
   if(action==='cloud-sync')return syncCloud(true);
   if(action==='cloud-device'||action==='cloud-remote'){
     if(!confirm(action==='cloud-device'?'تعتمد نسخة هالجهاز للتغييرات المتعارضة؟':'تعتمد نسخة السحابة للتغييرات المتعارضة؟'))return;
     localStorage.setItem(accountKey(cloudUid)+'.before-conflict',JSON.stringify({state,baseline:cloudLocal?.baseline}));
     return syncCloud(true,action==='cloud-device'?'device':'cloud');
   }
   const api=await connectCloud();
   if(action==='cloud-reset'){
     if(!email||!$('#cloud-email').checkValidity())return setCloudStatus('اكتب بريدك الإلكتروني أولاً.');
     try {await api.resetPassword(email);} catch(error){if(error?.code!=='auth/user-not-found')throw error;}
     setCloudStatus('إذا البريد مرتبط بحساب، يوصلك رابط تغيير كلمة المرور.');
   }else if(action==='cloud-resend'){
     await api.sendVerification();
     setCloudStatus('دزّينا رسالة التأكيد على بريدك.');
   }else if(action==='cloud-check'){
     cloudVerified=await api.refreshVerification();
     if(cloudVerified) return syncCloud(true);
     setCloudStatus('البريد بعده مو مفعّل. افتح رابط التأكيد اللي وصلك.');
   }
 }catch(error){setCloudStatus(cloudError(error));}
}
window.addEventListener('online',()=>connectCloud().then(()=>syncCloud(true)).catch(()=>{}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueCloudSync();});
if(navigator.onLine)connectCloud().catch(()=>{});
render();
if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost')) {
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
window.__DOMNA_TEST__={getState:()=>state,totals,gameWinner,wins,winningSide,point,newSession,saveScore,changeScore,nextGame,abandonGame,restartGame,render,choosePhrase,sharePdf,select:(id)=>{state.activeId=id;page='board';render();}};

/* High-resolution, Arabic-shaping-safe raster PDF. Every page is a local canvas; no network packages. */
async function sharePdf(s){
 const pages=[];const WIDTH=1190,HEIGHT=1684, left=94,right=1096;
 const NAME0=label(s,0),NAME1=label(s,1);
 function newPage(){const canvas=document.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;const c=canvas.getContext('2d');c.fillStyle='#fffaf0';c.fillRect(0,0,WIDTH,HEIGHT);c.direction='rtl';c.textBaseline='middle';c.fillStyle='#1e4738';c.fillRect(0,0,WIDTH,18);c.font='bold 78px system-ui, sans-serif';c.textAlign='right';c.fillText('دومنة',right,100);c.font='30px system-ui, sans-serif';c.fillStyle='#8b7752';c.fillText('دفتر النقاط العراقي',right,155);c.fillStyle='#b7a382';c.fillRect(left,192,right-left,2);pages.push({canvas,c,y:225});return pages.at(-1);}
 let p=newPage();
 function textLine(t,font='30px system-ui, sans-serif',color='#29382f',height=58){if(p.y+height>1575)p=newPage();p.c.textAlign='right';p.c.fillStyle=color;p.c.font=font;const lines=String(t).match(/.{1,60}(?:\s|$)/gu)||[String(t)];for(const text of lines){p.c.fillText(text,right,p.y);p.y+=height;} }
 const w=wins(s),sw=winningSide(s);
 textLine(s.title,'bold 39px system-ui, sans-serif','#214f3e',66);if(s.teams[0].name||s.teams[1].name)textLine(`${teamName(s,0)} ضد ${teamName(s,1)}`,'28px system-ui, sans-serif','#555c47',56);textLine(date(s.createdAt)+'  |  '+(s.mode==='set'?'سيت كامل':'كيم واحد'),'27px system-ui, sans-serif');textLine(`الكيمات: ${w[0]} - ${w[1]}   |   ${sw===null?'بدون فائز':`الفائز: ${label(s,sw)}`}`,'bold 30px system-ui, sans-serif','#91712e',70);
 for(let i=0;i<s.games.length;i++){
  const g=s.games[i],tt=totals(g.rows),gw=g.status==='abandoned'?null:gameWinner(g.rows);
  if(p.y>1325)p=newPage();p.c.fillStyle='#174d3a';p.c.fillRect(left,p.y,right-left,74);p.c.fillStyle='#fbecd2';p.c.font='bold 35px system-ui, sans-serif';p.c.textAlign='right';p.c.fillText(gameStage(s,i)+(g.status==='abandoned'?' (ملغى)':''),right-28,p.y+40);p.y+=92;
  // Each table can flow across as many pages as required.
  function colHead(){if(p.y+85>1575)p=newPage();p.c.fillStyle='#e8ddc5';p.c.fillRect(left,p.y,right-left,66);p.c.fillStyle='#1e4538';p.c.font='bold 28px system-ui, sans-serif';p.c.textAlign='center';p.c.fillText(NAME0,845,p.y+35);p.c.fillText(NAME1,345,p.y+35);p.y+=74;}
  colHead();
  for(const r of g.rows){if(p.y+55>1550){p=newPage();colHead();}const y=p.y;if(Math.floor((y-300)/54)%2===0){p.c.fillStyle='#f2ecd9';p.c.fillRect(left,y-8,right-left,52);}p.c.fillStyle='#2d4134';p.c.font='30px system-ui, sans-serif';p.c.textAlign='center';p.c.fillText(String(r.team===0?r.points:0),845,y+19);p.c.fillText(String(r.team===1?r.points:0),345,y+19);p.y+=56;}
  if(p.y+135>1550){p=newPage();colHead();}p.c.fillStyle='#e8ddc5';p.c.fillRect(left,p.y,right-left,72);p.c.fillStyle='#20533e';p.c.textAlign='center';p.c.font='bold 40px system-ui, sans-serif';p.c.fillText(String(tt[0]),845,p.y+39);p.c.fillText(String(tt[1]),345,p.y+39);p.y+=100;
  if(gw!==null){textLine('🏆 طلع: '+label(s,gw),'bold 32px system-ui, sans-serif','#886925');if(g.phrase)textLine(g.phrase,'26px system-ui, sans-serif','#71512b',47);}else textLine(g.status==='abandoned'?'الكيم منتهي بدون فائز':'الكيم غير منتهٍ','24px system-ui, sans-serif','#6c665c');p.y+=32;
 }
 for(const page of pages){const c=page.c;c.fillStyle='#b7a382';c.fillRect(left,1595,right-left,2);c.fillStyle='#87765b';c.font='23px system-ui, sans-serif';c.textAlign='center';c.fillText(`دومنة 🁢  •  ${pages.indexOf(page)+1} / ${pages.length}  •  الدفتر ما يجامل أحد 😂`,WIDTH/2,1633);}
 const jpeg=await Promise.all(pages.map(p=>new Promise((res,rej)=>p.canvas.toBlob(b=>b?b.arrayBuffer().then(res):rej(Error('canvas')),'image/jpeg',0.89))));
 // create image-only PDF with standard A4 pages: Arabic appears exactly as rendered by the device.
 const parts=[];let cursor=0,offsets=[0];const push=(bytes)=>{parts.push(bytes);cursor+=bytes.length};const enc=t=>new TextEncoder().encode(t);
 push(enc('%PDF-1.4\n'));const count=2+jpeg.length*3;
 function obj(i,content){offsets[i]=cursor;push(enc(`${i} 0 obj\n${content}\nendobj\n`));}
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');const refs=jpeg.map((_,i)=>3+i*3);obj(2,`<< /Type /Pages /Kids [${refs.map(x=>`${x} 0 R`).join(' ')}] /Count ${jpeg.length} >>`);
 jpeg.forEach((data,i)=>{const pageId=3+i*3,contentId=pageId+1,imageId=pageId+2;obj(pageId,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);const stream='q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';const sb=enc(stream);offsets[contentId]=cursor;push(enc(`${contentId} 0 obj\n<< /Length ${sb.length} >>\nstream\n`));push(sb);push(enc('endstream\nendobj\n'));offsets[imageId]=cursor;const bytes=new Uint8Array(data);push(enc(`${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${WIDTH} /Height ${HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`));push(bytes);push(enc('\nendstream\nendobj\n'));});
 const xref=cursor;push(enc(`xref\n0 ${count+1}\n0000000000 65535 f \n`));for(let i=1;i<=count;i++)push(enc(`${String(offsets[i]||0).padStart(10,'0')} 00000 n \n`));push(enc(`trailer\n<< /Size ${count+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`));
 const blob=new Blob(parts,{type:'application/pdf'}),fileName='domna-'+new Date(s.createdAt).toISOString().slice(0,10)+'.pdf';
 try {const file=new File([blob],fileName,{type:'application/pdf'});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'دومنة',text:s.title});notify('تمت مشاركة PDF');return;}}catch(err){if(err?.name==='AbortError')return;}
 downloadBlob(blob,fileName);notify('تم حفظ PDF، تكدر تدزه للأصدقاء 📤');
}
})();
