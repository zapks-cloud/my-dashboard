import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const SB_URL='https://nsohqrpxvutnvndbgxyj.supabase.co';
const SB_KEY='sb_publishable_0xfl8H5RUBaZ8DfJYPhEdw_4FK56sH3';
const EMAIL='owner@dashboard.app';
const sb=createClient(SB_URL,SB_KEY);

const TYPES={site:'موقع',app:'تطبيق',bot:'بوت',channel:'قناة',automation:'أتمتة'};
const PSTAT={idea:'فكرة',planning:'تخطيط',active:'قيد التنفيذ',paused:'متوقف',done:'مكتمل'};
const PRIO={high:'عالية',medium:'متوسطة',low:'منخفضة'};
const TSTAT={todo:'للعمل',doing:'جارٍ',done:'منجز'};
const PORD={high:0,medium:1,low:2};
const T=['projects','tasks','milestones','notes','links','activity'];
let S={projects:[],tasks:[],milestones:[],notes:[],links:[],activity:[]};
let U={q:'',proj:'',prio:'',stat:'',view:'kanban',chartProj:''};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>ymd(new Date());
const fmtD=s=>s?new Date(s+(s.length<=10?'T00:00:00':'')).toLocaleDateString('ar-u-nu-latn',{day:'numeric',month:'short'}):'';
const fmtDT=s=>new Date(s).toLocaleString('ar-u-nu-latn',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function weekStart(d=new Date()){const x=new Date(d);x.setHours(0,0,0,0);const w=(x.getDay()+6)%7;x.setDate(x.getDate()-w);return x}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2200)}
const pById=id=>S.projects.find(p=>p.id===id);
const pName=id=>pById(id)?.name||'—';
function progress(pid){const ts=S.tasks.filter(t=>t.project_id===pid);return ts.length?Math.round(ts.filter(t=>t.status==='done').length/ts.length*100):0}

async function loadAll(){
  const rs=await Promise.all(T.map(t=>sb.from(t).select('*').order('created_at',{ascending:false}).limit(5000)));
  rs.forEach((r,i)=>{if(r.error){toast('خطأ في التحميل');console.error(r.error)}else S[T[i]]=r.data});
}
async function db(fn){const r=await fn;if(r.error){toast('تعذر الحفظ: '+r.error.message);throw r.error}return r.data}
async function log(text,pid){await sb.from('activity').insert({text,project_id:pid||null})}
async function touch(pid){if(pid)await sb.from('projects').update({updated_at:new Date().toISOString()}).eq('id',pid)}
async function refresh(){await loadAll();render()}

// ---------- auth
async function boot(){
  const {data}=await sb.auth.getSession();
  if(data.session){await loadAll();window.addEventListener('hashchange',render);render()}
  else loginView();
}
function loginView(msg){
  $('#app').innerHTML=`<div class="login"><form class="card" id="lf"><div class="logo"></div><h1>لوحة مشاريعي</h1><p class="muted">أدخل كلمة المرور للمتابعة</p>
  <input type="password" id="pw" placeholder="كلمة المرور" autocomplete="current-password" autofocus style="text-align:center;margin:12px 0">
  <button class="btn" style="width:100%" type="submit">دخول</button>${msg?`<div class="err">${esc(msg)}</div>`:''}</form></div>`;
  $('#lf').onsubmit=async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword({email:EMAIL,password:$('#pw').value});
    if(error)loginView('كلمة المرور غير صحيحة');else{await loadAll();window.addEventListener('hashchange',render);render()}};
}
async function logout(){await sb.auth.signOut();location.hash='';location.reload()}

// ---------- shell
const NAV=[['#/','🏠','الرئيسية'],['#/projects','📁','المشاريع'],['#/tasks','✅','المهام'],['#/stats','📊','الإنجاز'],['#/settings','⚙️','الإعدادات']];
function shell(content,active){
  return `<div class="layout"><aside class="side"><div class="brand"><i></i>لوحة مشاريعي</div><nav class="nav">${NAV.map(n=>`<a href="${n[0]}" class="${active===n[0]?'on':''}"><span>${n[1]}</span>${n[2]}</a>`).join('')}</nav><div class="spacer"></div></aside>
  <main class="main">${content}</main></div>
  <nav class="bottom">${NAV.map(n=>`<a href="${n[0]}" class="${active===n[0]?'on':''}"><span>${n[1]}</span>${n[2]}</a>`).join('')}</nav>
  <button class="fab" id="fab" aria-label="مهمة سريعة">+</button>`;
}
function render(){
  const h=location.hash||'#/';
  let html,active;
  if(h.startsWith('#/p/')){html=projectView(h.slice(4));active='#/projects'}
  else if(h==='#/projects'){html=projectsView();active=h}
  else if(h==='#/tasks'){html=tasksView();active=h}
  else if(h==='#/stats'){html=statsView();active=h}
  else if(h==='#/settings'){html=settingsView();active=h}
  else{html=homeView();active='#/'}
  const keep=document.activeElement&&document.activeElement.id;
  $('#app').innerHTML=shell(html,active);
  $('#fab').onclick=()=>taskModal();
  bind();
  if(keep&&$('#'+keep)){const el=$('#'+keep);el.focus();try{el.setSelectionRange(el.value.length,el.value.length)}catch(e){}}
}

// ---------- helpers for views
function taskRow(t,showProj=true){
  const late=t.status!=='done'&&t.due&&t.due<today();
  return `<div class="task ${t.status==='done'?'done':''}"><button class="chk ${t.status==='done'?'on':''}" data-act="toggle" data-id="${t.id}" aria-label="إنجاز"></button>
  <div class="t"><b>${esc(t.title)}</b><div class="row wrap" style="gap:6px;margin-top:4px">
   ${showProj?`<a class="tag dark" href="#/p/${t.project_id}">${esc(pName(t.project_id))}</a>`:''}
   <span class="tag ${t.priority==='high'?'hi':''}">${PRIO[t.priority]}</span>
   ${t.due?`<span class="tag ${late?'late':''}">${late?'⚠ متأخرة · ':''}${fmtD(t.due)}</span>`:''}
   ${t.status==='doing'?'<span class="tag">جارٍ</span>':''}</div></div>
  <button class="icon" data-act="edittask" data-id="${t.id}" aria-label="تعديل">✏️</button></div>`;
}
function bar(p,big){return `<div class="bar ${big?'big':''}"><div style="width:${p}%"></div></div>`}
function weekChart(pid){
  const ws=weekStart();const wk=[];
  for(let i=7;i>=0;i--){const s=new Date(ws);s.setDate(s.getDate()-i*7);const e=new Date(s);e.setDate(e.getDate()+7);
    const n=S.tasks.filter(t=>t.done_at&&(!pid||t.project_id===pid)&&new Date(t.done_at)>=s&&new Date(t.done_at)<e).length;wk.push({s,n})}
  const mx=Math.max(1,...wk.map(w=>w.n));
  return `<div class="chart">${wk.map(w=>`<div class="b"><em>${w.n}</em><i style="height:${Math.round(w.n/mx*100)}px"></i><span class="muted">${fmtD(ymd(w.s))}</span></div>`).join('')}</div>`;
}

// ---------- home
function homeView(){
  const ws=weekStart();
  const open=S.tasks.filter(t=>t.status!=='done');
  const doneWeek=S.tasks.filter(t=>t.done_at&&new Date(t.done_at)>=ws).length;
  const active=S.projects.filter(p=>p.status==='active').length;
  const all=S.tasks.length,done=S.tasks.filter(t=>t.status==='done').length;
  const pct=all?Math.round(done/all*100):0;
  const td=today();
  let todayL=open.filter(t=>t.due&&t.due<=td).sort((a,b)=>a.due.localeCompare(b.due)||PORD[a.priority]-PORD[b.priority]);
  if(todayL.length<6){const ids=new Set(todayL.map(t=>t.id));
    todayL=todayL.concat(open.filter(t=>!ids.has(t.id)&&(t.status==='doing'||t.priority==='high')).sort((a,b)=>PORD[a.priority]-PORD[b.priority]).slice(0,6-todayL.length))}
  todayL=todayL.slice(0,10);
  const stale=S.projects.filter(p=>p.status==='active'&&Date.now()-new Date(p.updated_at)>7*864e5);
  const late=open.filter(t=>t.due&&t.due<td).length;
  return `<div class="top"><h1>مرحباً 👋</h1><button class="btn" data-act="newproject">+ مشروع جديد</button></div>
  <div class="grid g4"><div class="sum"><b>${S.projects.length}</b><span>المشاريع</span></div><div class="sum"><b>${active}</b><span>النشطة</span></div>
  <div class="sum"><b>${open.length}</b><span>مهام مفتوحة</span></div><div class="sum"><b>${doneWeek}</b><span>أُنجزت هذا الأسبوع</span></div></div>
  <div class="card section"><div class="row between"><h2>التقدم العام</h2><b>${pct}%</b></div><div style="margin-top:10px">${bar(pct,true)}</div><div class="muted" style="margin-top:6px">${done} من ${all} مهمة</div></div>
  ${(late||stale.length)?`<div class="card section stale"><h2>⚠ تنبيهات</h2>${late?`<div style="margin-top:6px">لديك <b>${late}</b> مهام متأخرة</div>`:''}${stale.map(p=>`<div style="margin-top:6px"><a href="#/p/${p.id}"><b>${esc(p.name)}</b></a> لم يُحدَّث منذ أكثر من أسبوع</div>`).join('')}</div>`:''}
  <div class="grid g2 section"><div class="card"><h2>ما يجب عمله اليوم</h2>${todayL.length?todayL.map(t=>taskRow(t)).join(''):'<div class="empty">لا توجد مهام عاجلة 🎉</div>'}</div>
  <div class="card"><h2>آخر التحديثات</h2>${S.activity.slice(0,10).map(a=>`<div class="task"><div class="t"><b>${esc(a.text)}</b><div class="muted">${a.project_id?esc(pName(a.project_id))+' · ':''}${fmtDT(a.created_at)}</div></div></div>`).join('')||'<div class="empty">لا نشاط بعد</div>'}</div></div>
  <div class="card section"><h2>الإنجاز الأسبوعي</h2>${weekChart('')}</div>`;
}

// ---------- projects
function projectsView(){
  let ps=S.projects.filter(p=>(!U.q||(p.name+p.description).includes(U.q))&&(!U.stat||p.status===U.stat)&&(!U.type||p.type===U.type));
  return `<div class="top"><h1>المشاريع</h1><button class="btn" data-act="newproject">+ مشروع جديد</button></div>
  <div class="filters"><input id="q" placeholder="بحث..." value="${esc(U.q)}"><select id="fstat"><option value="">كل الحالات</option>${Object.entries(PSTAT).map(([k,v])=>`<option value="${k}" ${U.stat===k?'selected':''}>${v}</option>`).join('')}</select>
  <select id="ftype"><option value="">كل الأنواع</option>${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${U.type===k?'selected':''}>${v}</option>`).join('')}</select></div>
  <div class="grid g3">${ps.map(p=>{const pr=progress(p.id),n=S.tasks.filter(t=>t.project_id===p.id&&t.status!=='done').length;
   return `<a class="card pcard" href="#/p/${p.id}"><div class="row between"><h3>${esc(p.name)}</h3><span class="tag dark">${TYPES[p.type]}</span></div><p>${esc(p.description)}</p>
   ${bar(pr)}<div class="row between" style="margin-top:8px"><span class="muted">${pr}% · ${n} مفتوحة</span><span class="tag ${p.status==='active'?'hi':''}">${PSTAT[p.status]}</span></div></a>`}).join('')||'<div class="empty">لا مشاريع. أضف أول مشروع بالزر أعلاه.</div>'}</div>`;
}
function projectView(id){
  const p=pById(id);if(!p)return '<div class="empty">المشروع غير موجود</div>';
  const ts=S.tasks.filter(t=>t.project_id===id).sort((a,b)=>(a.status==='done')-(b.status==='done')||PORD[a.priority]-PORD[b.priority]||(a.due||'z').localeCompare(b.due||'z'));
  const pr=progress(id);
  return `<div class="top"><div><a href="#/projects" class="muted">→ كل المشاريع</a><h1>${esc(p.name)}</h1></div><div class="row"><button class="btn ghost sm" data-act="editproject" data-id="${id}">تعديل</button><button class="btn danger sm" data-act="delproject" data-id="${id}">حذف</button></div></div>
  <div class="card"><div class="row wrap" style="gap:8px"><span class="tag dark">${TYPES[p.type]}</span><span class="tag hi">${PSTAT[p.status]}</span></div>
  <p style="margin:10px 0">${esc(p.description)||'<span class="muted">بلا وصف</span>'}</p><div class="row between"><b>نسبة التقدم</b><b>${pr}%</b></div>${bar(pr,true)}</div>
  <div class="card section"><div class="row between"><h2>المهام (${ts.length})</h2><button class="btn sm" data-act="newtask" data-id="${id}">+ مهمة</button></div>${ts.map(t=>taskRow(t,false)).join('')||'<div class="empty">لا مهام</div>'}</div>
  <div class="grid g2 section">
  <div class="card"><div class="row between"><h2>المراحل</h2><button class="btn sm" data-act="newms" data-id="${id}">+</button></div>
   ${S.milestones.filter(m=>m.project_id===id).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z')).map(m=>`<div class="task ${m.done?'done':''}"><button class="chk ${m.done?'on':''}" data-act="togglems" data-id="${m.id}"></button><div class="t"><b>${esc(m.title)}</b>${m.due?`<div class="muted">${fmtD(m.due)}</div>`:''}</div><button class="icon" data-act="delms" data-id="${m.id}">🗑</button></div>`).join('')||'<div class="empty">لا مراحل</div>'}</div>
  <div class="card"><div class="row between"><h2>الروابط</h2><button class="btn sm" data-act="newlink" data-id="${id}">+</button></div>
   ${S.links.filter(l=>l.project_id===id).map(l=>`<div class="task"><div class="t"><a href="${esc(l.url)}" target="_blank" rel="noopener"><b>🔗 ${esc(l.title)}</b></a><div class="muted" style="direction:ltr;text-align:right;overflow:hidden;text-overflow:ellipsis">${esc(l.url)}</div></div><button class="icon" data-act="dellink" data-id="${l.id}">🗑</button></div>`).join('')||'<div class="empty">لا روابط</div>'}</div></div>
  <div class="card section"><div class="row between"><h2>ملاحظات وقرارات</h2><button class="btn sm" data-act="newnote" data-id="${id}">+ إضافة</button></div>
   ${S.notes.filter(n=>n.project_id===id).map(n=>`<div class="note"><div class="row between"><span class="tag ${n.kind==='decision'?'hi':''}">${n.kind==='decision'?'قرار':'ملاحظة'} · ${fmtDT(n.created_at)}</span><button class="icon" data-act="delnote" data-id="${n.id}">🗑</button></div><div style="margin-top:6px">${esc(n.body)}</div></div>`).join('')||'<div class="empty">لا ملاحظات</div>'}</div>
  <div class="grid g2 section"><div class="card"><h2>الإنجاز الأسبوعي</h2>${weekChart(id)}</div>
  <div class="card"><h2>سجل التغييرات</h2>${S.activity.filter(a=>a.project_id===id).slice(0,25).map(a=>`<div class="task"><div class="t"><b>${esc(a.text)}</b><div class="muted">${fmtDT(a.created_at)}</div></div></div>`).join('')||'<div class="empty">لا سجل</div>'}</div></div>`;
}

// ---------- tasks (kanban/list/week)
function filteredTasks(){
  return S.tasks.filter(t=>(!U.q||t.title.includes(U.q))&&(!U.proj||t.project_id===U.proj)&&(!U.prio||t.priority===U.prio)&&(!U.tstat||t.status===U.tstat));
}
function tasksView(){
  const ts=filteredTasks();
  const flt=`<div class="filters"><input id="q" placeholder="بحث في المهام..." value="${esc(U.q)}"><select id="fproj"><option value="">كل المشاريع</option>${S.projects.map(p=>`<option value="${p.id}" ${U.proj===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
  <select id="fprio"><option value="">كل الأولويات</option>${Object.entries(PRIO).map(([k,v])=>`<option value="${k}" ${U.prio===k?'selected':''}>${v}</option>`).join('')}</select>
  <select id="ftstat"><option value="">كل الحالات</option>${Object.entries(TSTAT).map(([k,v])=>`<option value="${k}" ${U.tstat===k?'selected':''}>${v}</option>`).join('')}</select></div>`;
  let body;
  if(U.view==='kanban'){
    body=`<div class="kan">${Object.entries(TSTAT).map(([k,v],i)=>{const c=ts.filter(t=>t.status===k).sort((a,b)=>PORD[a.priority]-PORD[b.priority]);
     return `<div class="col" data-col="${k}"><h3>${v}<span class="tag">${c.length}</span></h3>${c.map(t=>kcard(t,i)).join('')}</div>`}).join('')}</div>`;
  }else if(U.view==='list'){
    body=`<div class="card">${ts.sort((a,b)=>(a.status==='done')-(b.status==='done')||(a.due||'z').localeCompare(b.due||'z')).map(t=>taskRow(t)).join('')||'<div class="empty">لا نتائج</div>'}</div>`;
  }else{
    const ws=weekStart();const days=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'];
    body=`<div class="week">${days.map((d,i)=>{const dt=new Date(ws);dt.setDate(dt.getDate()+i);const k=ymd(dt);const c=ts.filter(t=>t.due===k);
     return `<div class="day ${k===today()?'today':''}"><h4>${d} · ${fmtD(k)}</h4>${c.map(t=>`<div class="mini ${t.status==='done'?'done':''}" data-act="edittask" data-id="${t.id}" style="cursor:pointer;${t.status==='done'?'text-decoration:line-through;opacity:.6':''}">${esc(t.title)}<div class="muted">${esc(pName(t.project_id))}</div></div>`).join('')||'<span class="muted">—</span>'}</div>`}).join('')}</div>`;
  }
  return `<div class="top"><h1>المهام</h1><button class="btn" data-act="newtask">+ مهمة</button></div>
  <div class="tabs">${[['kanban','كانبان'],['list','قائمة'],['week','أسبوعي']].map(([k,v])=>`<button data-act="view" data-id="${k}" class="${U.view===k?'on':''}">${v}</button>`).join('')}</div>${flt}${body}`;
}
function kcard(t,i){
  const late=t.status!=='done'&&t.due&&t.due<today();
  const ks=Object.keys(TSTAT);
  return `<div class="kc" draggable="true" data-drag="${t.id}"><div class="row between"><b>${esc(t.title)}</b><button class="icon" data-act="edittask" data-id="${t.id}">✏️</button></div>
  <div class="row wrap" style="gap:6px;margin-top:6px"><a class="tag dark" href="#/p/${t.project_id}">${esc(pName(t.project_id))}</a><span class="tag ${t.priority==='high'?'hi':''}">${PRIO[t.priority]}</span>${t.due?`<span class="tag ${late?'late':''}">${late?'⚠ ':''}${fmtD(t.due)}</span>`:''}</div>
  <div class="mv"><button class="btn ghost sm" ${i===0?'disabled style="opacity:.3"':''} data-act="move" data-id="${t.id}" data-to="${ks[i-1]||''}">→</button><button class="btn ghost sm" ${i===2?'disabled style="opacity:.3"':''} data-act="move" data-id="${t.id}" data-to="${ks[i+1]||''}">←</button></div></div>`;
}

// ---------- stats
function statsView(){
  return `<div class="top"><h1>الإنجاز</h1></div>
  <div class="card"><div class="row between wrap"><h2>الإنجاز الأسبوعي (آخر 8 أسابيع)</h2><select id="cproj" style="width:auto"><option value="">كل المشاريع</option>${S.projects.map(p=>`<option value="${p.id}" ${U.chartProj===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>${weekChart(U.chartProj)}</div>
  <div class="card section"><h2>تقدم كل مشروع</h2>${S.projects.map(p=>`<div style="margin:12px 0"><div class="row between"><a href="#/p/${p.id}"><b>${esc(p.name)}</b></a><span>${progress(p.id)}%</span></div>${bar(progress(p.id))}</div>`).join('')||'<div class="empty">لا مشاريع</div>'}</div>`;
}

// ---------- settings
function settingsView(){
  const dark=document.documentElement.dataset.theme==='dark';
  return `<div class="top"><h1>الإعدادات</h1></div>
  <div class="card"><h2>المظهر</h2><div class="row" style="margin-top:10px"><button class="btn" data-act="theme">${dark?'☀️ التبديل إلى الفاتح':'🌙 التبديل إلى الداكن'}</button></div></div>
  <div class="card section"><h2>تصدير البيانات</h2><p class="muted">نسخة احتياطية من كل بياناتك.</p><div class="row wrap"><button class="btn" data-act="exjson">تصدير JSON</button><button class="btn ghost" data-act="excsv">تصدير CSV (المهام)</button></div></div>
  <div class="card section"><h2>تغيير كلمة المرور</h2><label>كلمة المرور الجديدة (6 أحرف على الأقل)</label><input type="password" id="newpw" autocomplete="new-password"><div class="row" style="margin-top:12px"><button class="btn" data-act="changepw">حفظ</button></div></div>
  <div class="card section"><h2>الحساب</h2><div class="row" style="margin-top:10px"><button class="btn ghost" data-act="logout">تسجيل الخروج</button></div></div>`;
}
function download(name,type,content){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove()}
function csv(rows){return '\ufeff'+rows.map(r=>r.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\r\n')}

// ---------- modals
function modal(title,fields,onSave,extra){
  const m=document.createElement('div');m.className='back';
  m.innerHTML=`<form class="modal"><h2>${title}</h2>${fields}<div class="row" style="margin-top:16px"><button class="btn" type="submit">حفظ</button><button class="btn ghost" type="button" id="mc">إلغاء</button>${extra||''}</div></form>`;
  $('#modal-root').appendChild(m);
  const close=()=>m.remove();
  m.querySelector('#mc').onclick=close;m.onclick=e=>{if(e.target===m)close()};
  const f=m.querySelector('form');const first=f.querySelector('input,textarea,select');first&&first.focus();
  f.onsubmit=async e=>{e.preventDefault();const fd=Object.fromEntries(new FormData(f));const b=f.querySelector('button[type=submit]');b.disabled=true;
    try{await onSave(fd);close();await refresh()}catch(err){b.disabled=false}};
  return {m,close};
}
const opts=(o,sel)=>Object.entries(o).map(([k,v])=>`<option value="${k}" ${sel===k?'selected':''}>${v}</option>`).join('');
function projectModal(p){
  modal(p?'تعديل المشروع':'مشروع جديد',`<label>الاسم</label><input name="name" required value="${esc(p?.name)}"><label>الوصف</label><textarea name="description">${esc(p?.description)}</textarea>
  <label>النوع</label><select name="type">${opts(TYPES,p?.type||'site')}</select><label>الحالة</label><select name="status">${opts(PSTAT,p?.status||'idea')}</select>`,
  async f=>{if(p){await db(sb.from('projects').update({...f,updated_at:new Date().toISOString()}).eq('id',p.id));if(f.status!==p.status)await log(`تغيّرت حالة المشروع إلى «${PSTAT[f.status]}»`,p.id)}
   else{const r=await db(sb.from('projects').insert(f).select().single());await log(`أُنشئ المشروع «${f.name}»`,r.id)}});
}
function taskModal(t,pid){
  if(!S.projects.length){toast('أنشئ مشروعاً أولاً');location.hash='#/projects';return}
  modal(t?'تعديل المهمة':'مهمة جديدة',`<label>العنوان</label><input name="title" required value="${esc(t?.title)}">
  <label>المشروع</label><select name="project_id">${S.projects.map(p=>`<option value="${p.id}" ${(t?.project_id||pid||U.proj)===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
  <label>الأولوية</label><select name="priority">${opts(PRIO,t?.priority||'medium')}</select><label>الحالة</label><select name="status">${opts(TSTAT,t?.status||'todo')}</select>
  <label>تاريخ الاستحقاق</label><input type="date" name="due" value="${t?.due||''}">`,
  async f=>{f.due=f.due||null;
   if(t){const wasDone=t.status==='done';f.done_at=f.status==='done'?(wasDone?t.done_at:new Date().toISOString()):null;await db(sb.from('tasks').update(f).eq('id',t.id));await touch(f.project_id);
     if(f.status==='done'&&!wasDone)await log(`أُنجزت المهمة «${f.title}»`,f.project_id)}
   else{f.done_at=f.status==='done'?new Date().toISOString():null;await db(sb.from('tasks').insert(f));await touch(f.project_id);await log(`أُضيفت المهمة «${f.title}»`,f.project_id)}},
  t?`<button class="btn danger" type="button" id="mdel" style="margin-inline-start:auto">حذف</button>`:'');
  const d=document.getElementById('mdel');if(d)d.onclick=async()=>{if(!confirm('حذف المهمة؟'))return;await db(sb.from('tasks').delete().eq('id',t.id));await log(`حُذفت المهمة «${t.title}»`,t.project_id);document.querySelector('.back').remove();refresh()};
}

// ---------- actions
async function setStatus(id,to){
  const t=S.tasks.find(x=>x.id===id);if(!t||t.status===to)return;
  await db(sb.from('tasks').update({status:to,done_at:to==='done'?new Date().toISOString():null}).eq('id',id));await touch(t.project_id);
  if(to==='done')await log(`أُنجزت المهمة «${t.title}»`,t.project_id);
  await refresh();
}
async function act(a,id,el){
  const byId=(arr)=>S[arr].find(x=>x.id===id);
  switch(a){
   case 'toggle':{const t=byId('tasks');await setStatus(id,t.status==='done'?'todo':'done');break}
   case 'move':await setStatus(id,el.dataset.to);break;
   case 'edittask':taskModal(byId('tasks'));break;
   case 'newtask':taskModal(null,id);break;
   case 'newproject':projectModal();break;
   case 'editproject':projectModal(byId('projects'));break;
   case 'delproject':if(confirm('حذف المشروع وكل ما فيه؟ لا يمكن التراجع.')){await db(sb.from('projects').delete().eq('id',id));location.hash='#/projects';await refresh()}break;
   case 'view':U.view=id;render();break;
   case 'newms':modal('مرحلة جديدة','<label>العنوان</label><input name="title" required><label>التاريخ</label><input type="date" name="due">',async f=>{f.due=f.due||null;f.project_id=id;await db(sb.from('milestones').insert(f));await touch(id);await log(`أُضيفت المرحلة «${f.title}»`,id)});break;
   case 'togglems':{const m=byId('milestones');await db(sb.from('milestones').update({done:!m.done}).eq('id',id));await touch(m.project_id);if(!m.done)await log(`اكتملت المرحلة «${m.title}»`,m.project_id);await refresh();break}
   case 'delms':if(confirm('حذف المرحلة؟')){await db(sb.from('milestones').delete().eq('id',id));await refresh()}break;
   case 'newlink':modal('رابط جديد','<label>العنوان (موقع، مستودع، استضافة، مستند...)</label><input name="title" required><label>الرابط</label><input name="url" type="url" required placeholder="https://" style="direction:ltr">',async f=>{f.project_id=id;await db(sb.from('links').insert(f));await touch(id);await log(`أُضيف الرابط «${f.title}»`,id)});break;
   case 'dellink':if(confirm('حذف الرابط؟')){await db(sb.from('links').delete().eq('id',id));await refresh()}break;
   case 'newnote':modal('ملاحظة أو قرار',`<label>النوع</label><select name="kind"><option value="note">ملاحظة</option><option value="decision">قرار مهم</option></select><label>النص</label><textarea name="body" required></textarea>`,async f=>{f.project_id=id;await db(sb.from('notes').insert(f));await touch(id);await log(f.kind==='decision'?'سُجّل قرار جديد':'أُضيفت ملاحظة',id)});break;
   case 'delnote':if(confirm('حذف الملاحظة؟')){await db(sb.from('notes').delete().eq('id',id));await refresh()}break;
   case 'theme':{const n=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('theme',n)}catch(e){}render();break}
   case 'exjson':download('dashboard-backup-'+today()+'.json','application/json',JSON.stringify(S,null,2));break;
   case 'excsv':download('tasks-'+today()+'.csv','text/csv',csv([['المشروع','المهمة','الأولوية','الحالة','الاستحقاق','تاريخ الإنجاز'],...S.tasks.map(t=>[pName(t.project_id),t.title,PRIO[t.priority],TSTAT[t.status],t.due||'',t.done_at||''])]));break;
   case 'changepw':{const v=$('#newpw').value;if(v.length<6){toast('6 أحرف على الأقل');break}const {error}=await sb.auth.updateUser({password:v});toast(error?'تعذر التغيير':'تم تغيير كلمة المرور');$('#newpw').value='';break}
   case 'logout':logout();break;
  }
}
function bind(){
  document.querySelectorAll('[data-act]').forEach(el=>el.onclick=e=>{e.preventDefault();e.stopPropagation();act(el.dataset.act,el.dataset.id,el)});
  const hook=(sel,key)=>{const e=$(sel);if(e)e.oninput=e.onchange=()=>{U[key]=e.value;render()}};
  hook('#q','q');hook('#fstat','stat');hook('#ftype','type');hook('#fproj','proj');hook('#fprio','prio');hook('#ftstat','tstat');hook('#cproj','chartProj');
  document.querySelectorAll('[data-drag]').forEach(c=>{c.ondragstart=e=>{e.dataTransfer.setData('text/plain',c.dataset.drag)}});
  document.querySelectorAll('[data-col]').forEach(c=>{c.ondragover=e=>{e.preventDefault();c.classList.add('over')};c.ondragleave=()=>c.classList.remove('over');
    c.ondrop=e=>{e.preventDefault();c.classList.remove('over');setStatus(e.dataTransfer.getData('text/plain'),c.dataset.col)}});
}
boot();
