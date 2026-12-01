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
  $('#app').innerHTML=`<div class="login"><form class="card" id="lf"><div class="lg"><span class="ms f" style="font-size:32px">folder_managed</span></div><h1 style="font-size:26px;font-weight:800">مشاريعي</h1><p class="muted">أدخل كلمة المرور للمتابعة</p>
  <input type="password" id="pw" placeholder="كلمة المرور" autocomplete="current-password" autofocus style="text-align:center;margin:14px 0;height:48px;border-radius:999px">
  <button class="btn" style="width:100%;height:48px;justify-content:center" type="submit">دخول</button>${msg?`<div class="err">${esc(msg)}</div>`:''}</form></div>`;
  $('#lf').onsubmit=async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword({email:EMAIL,password:$('#pw').value});
    if(error)loginView('كلمة المرور غير صحيحة');else{await loadAll();window.addEventListener('hashchange',render);render()}};
}
async function logout(){await sb.auth.signOut();location.hash='';location.reload()}

// ---------- shell
const ic=(n,c='')=>`<span class="ms ${c}">${n}</span>`;
const NAV=[['#/','grid_view','الرئيسية','الرئيسية'],['#/projects','layers','كل المشاريع','المشاريع'],['#/tasks','view_kanban','المهام وكانبان','المهام'],['#/stats','monitoring','التحليلات والإنجاز','التحليلات'],['#/settings','tune','الإعدادات والنسخ الاحتياطي','الإعدادات']];
function shell(content,active){
  const dark=document.documentElement.dataset.theme==='dark';
  return `<aside class="side"><div><div class="brand"><div class="lg">${ic('folder_managed','f')}</div><div><b>مشاريعي</b><small>لوحة الإدارة الشخصية</small></div></div>
  <nav class="nav">${NAV.map(n=>`<a href="${n[0]}" class="${active===n[0]?'on':''}">${ic(n[1])}<span>${n[2]}</span></a>`).join('')}</nav></div>
  <div class="sync">${ic('cloud_done','s')}<span>المزامنة مكتملة</span><i></i></div></aside>
  <div class="wrap">
  <header class="topbar"><div class="search">${ic('search','s')}<input id="gq" placeholder="بحث في المشاريع، المهام، الوسوم..." value="${esc(U.q)}"></div>
   <div class="tb-r"><button class="btn sm" data-act="quick">${ic('add','s')}مهمة سريعة</button><button class="circle" data-act="theme" aria-label="تبديل المظهر">${ic(dark?'light_mode':'dark_mode','s')}</button>
   <div class="user"><div><span>المطور</span><small>مساحة العمل</small></div><div class="av">${ic('person','s')}</div></div></div></header>
  <div class="mtop"><h1><span class="av">${ic('person','s')}</span>مشاريعي</h1><div class="row"><button class="circle" data-act="theme" aria-label="تبديل المظهر">${ic(dark?'light_mode':'dark_mode')}</button><button class="circle" data-act="logout" aria-label="خروج">${ic('lock')}</button></div></div>
  <main class="main">${content}</main></div>
  <nav class="bottom">${NAV.map(n=>`<a href="${n[0]}" class="${active===n[0]?'on':''}">${ic(n[1],active===n[0]?'f':'')}<span>${n[3]}</span></a>`).join('')}</nav>
  <button class="fab" id="fab" aria-label="مهمة سريعة">${ic('add')}</button>`;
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

// ---------- helpers
const PCLS=t=>t.priority==='high'?'chip y':'chip';
function taskRow(t,showProj=true){
  const late=t.status!=='done'&&t.due&&t.due<today();
  return `<div class="task ${t.status==='done'?'done':''} ${late?'lt':''}"><button class="chk ${t.status==='done'?'on':''}" data-act="toggle" data-id="${t.id}" aria-label="إنجاز"></button>
  <div class="t"><b>${esc(t.title)}</b><div class="tags">
   ${showProj?`<a class="chip d" href="#/p/${t.project_id}">${esc(pName(t.project_id))}</a>`:''}
   <span class="${PCLS(t)}">${PRIO[t.priority]}</span>
   ${t.due?`<span class="chip ${late?'e':''}">${ic(late?'schedule':'event','xs')}${late?'متأخرة · ':''}${fmtD(t.due)}</span>`:''}
   ${t.status==='doing'?'<span class="chip y">جارٍ</span>':''}</div></div>
  <button class="icon" data-act="edittask" data-id="${t.id}" aria-label="تعديل">${ic('more_vert','s')}</button></div>`;
}
function bar(p,big){return `<div class="bar ${big?'big':''}"><i style="width:${p}%"></i></div>`}
function weekChart(pid){
  const ws=weekStart();const wk=[];
  for(let i=7;i>=0;i--){const s=new Date(ws);s.setDate(s.getDate()-i*7);const e=new Date(s);e.setDate(e.getDate()+7);
    const n=S.tasks.filter(t=>t.done_at&&(!pid||t.project_id===pid)&&new Date(t.done_at)>=s&&new Date(t.done_at)<e).length;wk.push({s,n})}
  const mx=Math.max(1,...wk.map(w=>w.n));
  return `<div class="chart">${wk.map(w=>`<div class="b"><em>${w.n}</em><i style="height:${Math.round(w.n/mx*100)}px"></i><span class="muted">${fmtD(ymd(w.s))}</span></div>`).join('')}</div>`;
}
function dayPills(){
  const ws=weekStart();const names=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'];
  const ds=names.map((nm,i)=>{const s=new Date(ws);s.setDate(s.getDate()+i);const e=new Date(s);e.setDate(e.getDate()+1);
    return {nm,n:S.tasks.filter(t=>t.done_at&&new Date(t.done_at)>=s&&new Date(t.done_at)<e).length}});
  const mx=Math.max(1,...ds.map(d=>d.n));const best=ds.reduce((a,b)=>b.n>a.n?b:a,ds[0]);
  return {total:ds.reduce((a,d)=>a+d.n,0),best,html:`<div class="pills">${ds.map(d=>`<div class="p ${d.n===best.n&&d.n>0?'hi':''}"><em>${d.n}</em><div class="tr"><i style="height:${Math.max(8,Math.round(d.n/mx*100))}%"></i></div><span>${d.nm}</span></div>`).join('')}</div>`};
}
function stats(){
  const ws=weekStart(),td=today();
  const open=S.tasks.filter(t=>t.status!=='done');
  const all=S.tasks.length,done=all-open.length;
  return {open,all,done,pct:all?Math.round(done/all*100):0,
    doneWeek:S.tasks.filter(t=>t.done_at&&new Date(t.done_at)>=ws).length,
    doneToday:S.tasks.filter(t=>t.done_at&&t.done_at.slice(0,10)===td).length,
    active:S.projects.filter(p=>p.status==='active').length,
    late:open.filter(t=>t.due&&t.due<td),
    high:open.filter(t=>t.priority==='high').length,
    stale:S.projects.filter(p=>p.status==='active'&&Date.now()-new Date(p.updated_at)>7*864e5)};
}
function alertsHtml(st){
  const items=[];
  if(st.late.length)items.push(`<div class="alert">${ic('priority_high','s')}<span style="flex:1">لديك <b>${st.late.length}</b> مهام متأخرة</span><a class="btn sm dk" href="#/tasks">عرض</a></div>`);
  st.stale.forEach(p=>{const d=Math.floor((Date.now()-new Date(p.updated_at))/864e5);items.push(`<div class="alert y"><span style="flex:1"><b>${esc(p.name)}</b><br><small>لم يُحدَّث منذ ${d} يوماً</small></span><a class="btn sm dk" href="#/p/${p.id}">تحديث</a></div>`)});
  return items.join('');
}

// ---------- home
function homeView(){
  const st=stats();const td=today();const open=st.open;
  let todayL=open.filter(t=>t.due&&t.due<=td).sort((a,b)=>a.due.localeCompare(b.due)||PORD[a.priority]-PORD[b.priority]);
  if(todayL.length<6){const ids=new Set(todayL.map(t=>t.id));
    todayL=todayL.concat(open.filter(t=>!ids.has(t.id)&&(t.status==='doing'||t.priority==='high')).sort((a,b)=>PORD[a.priority]-PORD[b.priority]).slice(0,6-todayL.length))}
  todayL=todayL.slice(0,10);
  const types=Object.entries(TYPES).map(([k,v])=>{const ps=S.projects.filter(p=>p.type===k&&p.status!=='idea');return ps.length?{v,a:Math.round(ps.reduce((a,p)=>a+progress(p.id),0)/ps.length)}:null}).filter(Boolean).slice(0,4);
  const al=alertsHtml(st);
  const actIc={done:'task_alt'};
  return `<section class="hero"><div class="row between wrapx" style="align-items:flex-start"><div><span class="chip">نظرة عامة على الأداء</span><h1>مرحباً بك في مركز الإنتاجية</h1>
   <p>أنت تدير حالياً ${S.projects.length} مشروعاً، منها ${st.active} قيد التنفيذ. أنجزت ${st.doneWeek} مهمة هذا الأسبوع.</p></div>
   <button class="btn" data-act="quick">${ic('add_task','s')}إضافة مهمة عاجلة</button></div>
   <div class="meter"><div class="row between wrapx"><div class="row"><div class="ibub y">${ic('insights')}</div><div><b style="font-size:17px">نسبة الإنجاز الكلية للمشاريع</b><div class="muted" style="color:var(--on-dark-muted)">${st.done} من ${st.all} مهمة منجزة</div></div></div><div class="pct">${st.pct}%</div></div>
   <div style="margin-top:14px">${bar(st.pct,true)}</div><div class="seg">${types.map(t=>`<div><span>${t.v}</span><b>${t.a}%</b></div>`).join('')}</div></div></section>
  <div class="grid g4 sec">
   <div class="card stat"><div class="row between"><div class="ibub">${ic('folder_open')}</div><span class="muted">المشاريع</span></div><div class="num">${S.projects.length}</div><div class="sub">مشروعاً مسجلاً</div></div>
   <div class="card stat feat"><div class="row between"><div class="ibub y">${ic('bolt')}</div><span class="sub">المشاريع النشطة</span></div><div class="num">${st.active}</div><div class="sub">قيد التنفيذ الفعلي</div></div>
   <div class="card stat"><div class="row between"><div class="ibub">${ic('pending_actions')}</div><span class="muted">المهام المفتوحة</span></div><div class="num">${st.open.length}</div><div class="sub">${st.high} مهام ذات أولوية عالية</div></div>
   <div class="card stat soft"><div class="row between"><div class="ibub y">${ic('task_alt')}</div><span class="muted">المنجز هذا الأسبوع</span></div><div class="num">${st.doneWeek}</div><div class="sub">+${st.doneToday} اليوم</div></div>
  </div>
  ${al?`<div class="sec">${al}</div>`:''}
  <div class="grid g21 sec"><div><div class="sec-h" style="margin-top:0"><h2>ما يجب عمله اليوم</h2><span class="chip">${todayL.length} مهام</span></div>
   ${todayL.length?todayL.map(t=>taskRow(t)).join(''):'<div class="card empty">لا توجد مهام عاجلة</div>'}</div>
  <div><div class="sec-h"><h2>سجل النشاط والتحديثات</h2></div><div class="card soft" style="padding:14px 18px">${S.activity.slice(0,8).map(a=>`<div class="act"><div class="ibub ${/أنجز|اكتمل/.test(a.text)?'y':''}">${ic(/أنجز|اكتمل/.test(a.text)?'check':'edit_note','s')}</div><div><b style="font-weight:600">${esc(a.text)}</b><div class="muted">${a.project_id?esc(pName(a.project_id))+' · ':''}${fmtDT(a.created_at)}</div></div></div>`).join('')||'<div class="empty">لا نشاط بعد</div>'}</div></div></div>
  <div class="sec"><div class="sec-h"><h2>المشاريع (نظرة شاملة)</h2><a class="chip" href="#/projects">عرض الكل</a></div><div class="grid g3">${S.projects.slice(0,6).map(projCard).join('')}</div></div>`;
}

// ---------- projects
function projCard(p){
  const pr=progress(p.id);const fin=p.status==='done';
  const stale=p.status==='active'&&Date.now()-new Date(p.updated_at)>7*864e5;
  return `<a class="card pcard ${fin?'fin':''} ${stale?'stale':''}" href="#/p/${p.id}"><div class="row between"><span class="chip ${p.status==='active'?'y':(fin?'y':'')}">${PSTAT[p.status]}</span><span class="muted" style="${fin?'color:var(--on-dark-muted)':''}">${TYPES[p.type]}</span></div>
   <h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><div class="row between"><span class="muted" style="${fin?'color:var(--on-dark-muted)':''}">نسبة الإنجاز</span><b>${pr}%</b></div>${bar(pr)}</a>`;
}
function projectsView(){
  const cnt=k=>S.projects.filter(p=>p.type===k).length;
  let ps=S.projects.filter(p=>(!U.q||(p.name+p.description).includes(U.q))&&(!U.stat||p.status===U.stat)&&(!U.type||p.type===U.type));
  return `<div class="card row between wrapx" style="margin-top:8px"><div><h1 style="font-size:26px;font-weight:800">كل المشاريع</h1><div class="muted">${S.projects.length} مشروعاً مسجلاً</div></div>
  <div class="row"><button class="btn" data-act="newproject">${ic('add','s')}مشروع جديد</button></div></div>
  <div class="filters" style="grid-template-columns:2fr 1fr"><input id="q" class="search-f" placeholder="بحث في المشاريع..." value="${esc(U.q)}"><select id="fstat"><option value="">كل الحالات</option>${Object.entries(PSTAT).map(([k,v])=>`<option value="${k}" ${U.stat===k?'selected':''}>${v}</option>`).join('')}</select></div>
  <div class="chips" style="margin-bottom:16px"><button data-act="ftype" data-id="" class="${!U.type?'on':''}">الكل (${S.projects.length})</button>${Object.entries(TYPES).map(([k,v])=>`<button data-act="ftype" data-id="${k}" class="${U.type===k?'on':''}">${v} (${cnt(k)})</button>`).join('')}</div>
  <div class="grid g2">${ps.map(projCard).join('')||'<div class="card empty">لا مشاريع مطابقة.</div>'}</div>`;
}
function projectView(id){
  const p=pById(id);if(!p)return '<div class="empty">المشروع غير موجود</div>';
  const ts=S.tasks.filter(t=>t.project_id===id).sort((a,b)=>(a.status==='done')-(b.status==='done')||PORD[a.priority]-PORD[b.priority]||(a.due||'z').localeCompare(b.due||'z'));
  const pr=progress(id);const dn=ts.filter(t=>t.status==='done').length;
  const ms=S.milestones.filter(m=>m.project_id===id).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'));
  return `<div class="row between wrapx" style="margin:10px 0 14px"><div><a href="#/projects" class="muted">${ic('arrow_forward','xs')} كل المشاريع</a><h1 style="font-size:30px;font-weight:800">${esc(p.name)}</h1></div>
   <div class="row"><button class="btn ghost sm" data-act="editproject" data-id="${id}">تعديل</button><button class="btn ghost sm" data-act="delproject" data-id="${id}" style="color:var(--err)">حذف</button></div></div>
  <div class="card"><div class="row wrapx"><span class="chip y">${PSTAT[p.status]}</span><span class="chip">${TYPES[p.type]}</span></div>
   <p style="margin-top:12px">${esc(p.description)||'<span class="muted">بلا وصف</span>'}</p></div>
  <div class="hero sec" style="padding:22px"><div class="row between"><div class="row"><div class="ring" style="--p:${pr}"></div><div><div class="muted" style="color:var(--on-dark-muted)">نسبة الإنجاز الكلية</div><div style="color:var(--on-dark-muted)">${dn} من ${ts.length} مهام منجزة</div></div></div><div class="pct">${pr}%</div></div><div style="margin-top:14px">${bar(pr,true)}</div></div>
  <div class="row wrapx sec">${S.links.filter(l=>l.project_id===id).map(l=>`<a class="btn" style="background:var(--card);box-shadow:var(--shadow);color:var(--text)" href="${esc(l.url)}" target="_blank" rel="noopener">${ic('link','s')}${esc(l.title)}<span class="icon" data-act="dellink" data-id="${l.id}" style="padding:2px">${ic('close','xs')}</span></a>`).join('')}<button class="btn ghost sm" data-act="newlink" data-id="${id}">${ic('add','s')}رابط</button></div>
  <div class="sec"><div class="sec-h"><h2>المراحل</h2><button class="btn sm" data-act="newms" data-id="${id}">${ic('add','s')}مرحلة</button></div>
   ${ms.map((m,i)=>`<div class="ms-row ${m.done?'done':''}"><div class="ibub ${m.done?'':'y'}">${ic(m.done?'check':'science')}</div><div style="flex:1"><small class="muted">المرحلة ${i+1}${m.due?' · '+fmtD(m.due):''}</small><div style="font-weight:700">${esc(m.title)}</div></div><span class="chip ${m.done?'d':'y'}">${m.done?'مكتمل':'قيد التنفيذ'}</span><button class="icon" data-act="togglems" data-id="${m.id}">${ic('done_all','s')}</button><button class="icon" data-act="delms" data-id="${m.id}">${ic('delete','s')}</button></div>`).join('')||'<div class="card empty">لا مراحل</div>'}</div>
  <div class="sec"><div class="sec-h"><h2>قائمة المهام</h2><button class="btn sm" data-act="newtask" data-id="${id}">${ic('add','s')}مهمة</button></div>${ts.map(t=>taskRow(t,false)).join('')||'<div class="card empty">لا مهام</div>'}</div>
  <div class="sec"><div class="sec-h"><h2>الملاحظات والقرارات</h2><button class="btn sm" data-act="newnote" data-id="${id}">${ic('add','s')}إضافة</button></div><div class="card">
   ${S.notes.filter(n=>n.project_id===id).map(n=>`<div class="note"><div class="row between"><span class="chip ${n.kind==='decision'?'y':''}">${n.kind==='decision'?'قرار':'ملاحظة'} · ${fmtDT(n.created_at)}</span><button class="icon" data-act="delnote" data-id="${n.id}">${ic('delete','s')}</button></div><div style="margin-top:6px">${esc(n.body)}</div></div>`).join('')||'<div class="empty">لا ملاحظات</div>'}</div></div>
  <div class="grid g2 sec"><div class="card"><h2 style="font-size:19px">الإنجاز الأسبوعي</h2>${weekChart(id)}</div>
  <div class="card soft"><h2 style="font-size:19px">سجل التغييرات</h2>${S.activity.filter(a=>a.project_id===id).slice(0,25).map(a=>`<div class="act"><div class="ibub" style="width:12px;height:12px;margin-top:8px;background:var(--dark)"></div><div><b style="font-weight:600">${esc(a.text)}</b><div class="muted">${fmtDT(a.created_at)}</div></div></div>`).join('')||'<div class="empty">لا سجل</div>'}</div></div>`;
}

// ---------- tasks (kanban/list/week)
function filteredTasks(){
  return S.tasks.filter(t=>(!U.q||t.title.includes(U.q))&&(!U.proj||t.project_id===U.proj)&&(!U.prio||t.priority===U.prio)&&(!U.tstat||t.status===U.tstat));
}
function tasksView(){
  const ts=filteredTasks();const st=stats();
  const flt=`<div class="filters"><input id="q" class="search-f" placeholder="بحث في المهام..." value="${esc(U.q)}"><select id="fproj"><option value="">كل المشاريع</option>${S.projects.map(p=>`<option value="${p.id}" ${U.proj===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
  <select id="fprio"><option value="">كل الأولويات</option>${Object.entries(PRIO).map(([k,v])=>`<option value="${k}" ${U.prio===k?'selected':''}>${v}</option>`).join('')}</select>
  <select id="ftstat"><option value="">كل الحالات</option>${Object.entries(TSTAT).map(([k,v])=>`<option value="${k}" ${U.tstat===k?'selected':''}>${v}</option>`).join('')}</select></div>`;
  let body;
  if(U.view==='kanban'){
    body=`<div class="kan">${Object.entries(TSTAT).map(([k,v],i)=>{const c=ts.filter(t=>t.status===k).sort((a,b)=>PORD[a.priority]-PORD[b.priority]);
     return `<div class="kcol" data-col="${k}"><h3><span class="dot ${['','y','g'][i]}"></span>${v}<em>${c.length}</em></h3>${c.map(t=>kcard(t,i)).join('')}</div>`}).join('')}</div>`;
  }else if(U.view==='list'){
    body=`<div>${ts.sort((a,b)=>(a.status==='done')-(b.status==='done')||(a.due||'z').localeCompare(b.due||'z')).map(t=>taskRow(t)).join('')||'<div class="card empty">لا نتائج</div>'}</div>`;
  }else{
    const ws=weekStart();const days=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'];
    body=`<div class="week">${days.map((d,i)=>{const dt=new Date(ws);dt.setDate(dt.getDate()+i);const k=ymd(dt);const c=ts.filter(t=>t.due===k);
     return `<div class="day ${k===today()?'today':''}"><h4>${d} · ${fmtD(k)}</h4>${c.map(t=>`<div class="mini" data-act="edittask" data-id="${t.id}" style="${t.status==='done'?'text-decoration:line-through;opacity:.6':''}">${esc(t.title)}<div class="muted">${esc(pName(t.project_id))}</div></div>`).join('')||'<span class="muted">—</span>'}</div>`}).join('')}</div>`;
  }
  return `<section class="hero" style="margin-top:8px"><div class="row between wrapx"><div><span class="chip">الزخم اليومي</span><h1 style="font-size:26px">${st.doneToday} مهام أُنجزت اليوم</h1><p>${st.open.length} مهمة مفتوحة، منها ${st.late.length} متأخرة.</p></div><div class="pct">${st.pct}%</div></div></section>
  <div class="grid g3 k3 sec"><div class="card stat"><div class="sub">المفتوحة</div><div class="num">${st.open.length}</div></div><div class="card stat feat"><div class="sub">أولوية عالية</div><div class="num">${st.high}</div></div><div class="card stat ${st.late.length?'late':''}"><div class="sub">متأخرة</div><div class="num">${st.late.length}</div></div></div>
  <div class="row between wrapx sec"><div class="seg-c">${[['kanban','كانبان','view_kanban'],['list','قائمة','format_list_bulleted'],['week','أسبوعي','calendar_view_week']].map(([k,v,i])=>`<button data-act="view" data-id="${k}" class="${U.view===k?'on':''}">${ic(i,'s')}${v}</button>`).join('')}</div><button class="btn" data-act="newtask">${ic('add','s')}مهمة</button></div>${flt}${body}`;
}
function kcard(t,i){
  const late=t.status!=='done'&&t.due&&t.due<today();
  const ks=Object.keys(TSTAT);
  return `<div class="kc ${late?'lt':''}" draggable="true" data-drag="${t.id}"><div class="tags" style="margin:0 0 8px"><span class="${PCLS(t)}">${PRIO[t.priority]}</span>${t.due?`<span class="chip ${late?'e':''}">${ic(late?'schedule':'event','xs')}${late?'متأخر · ':''}${fmtD(t.due)}</span>`:''}</div>
  <div class="row between" style="align-items:flex-start"><b>${esc(t.title)}</b><button class="icon" data-act="edittask" data-id="${t.id}">${ic('more_vert','s')}</button></div>
  <div class="tags"><a class="chip d" href="#/p/${t.project_id}">${esc(pName(t.project_id))}</a></div>
  <div class="mv"><button class="btn ghost sm" ${i===0?'disabled style="opacity:.3"':''} data-act="move" data-id="${t.id}" data-to="${ks[i-1]||''}">${ic('arrow_forward','s')}</button><button class="btn ghost sm" ${i===2?'disabled style="opacity:.3"':''} data-act="move" data-id="${t.id}" data-to="${ks[i+1]||''}">${ic('arrow_back','s')}</button></div></div>`;
}

// ---------- stats
function statsView(){
  const st=stats();const dp=dayPills();
  const sorted=[...S.projects].sort((a,b)=>progress(b.id)-progress(a.id));
  return `<div class="grid g4" style="margin-top:8px">
   <div class="card stat"><div class="ibub y">${ic('donut_large')}</div><div class="sub">معدل الإنجاز</div><div class="num">${st.pct}%</div></div>
   <div class="card stat feat"><div class="ibub y">${ic('bolt')}</div><div class="sub">السرعة الأسبوعية</div><div class="num">${st.doneWeek}</div><div class="sub">مهمة هذا الأسبوع</div></div>
   <div class="card stat"><div class="ibub">${ic('database')}</div><div class="sub">المهام المسجلة</div><div class="num">${st.all}</div><div class="sub">محفوظة في قاعدة البيانات</div></div>
   <div class="card stat ${st.stale.length?'late':''}"><div class="ibub">${ic('hourglass_empty')}</div><div class="sub">المشاريع الراكدة</div><div class="num">${st.stale.length}</div></div></div>
  <div class="hero sec"><div class="row between"><div><h2 style="font-size:24px;font-weight:800">الإنجاز الأسبوعي</h2><div style="color:var(--on-dark-muted)">${dp.best.n?dp.best.nm+' كان الأكثر إنتاجية ('+dp.best.n+' مهام)':'لا مهام منجزة هذا الأسبوع بعد'}</div></div><span class="chip">${dp.total} مهمة</span></div>${dp.html}</div>
  <div class="card sec"><div class="row between wrapx"><h2 style="font-size:20px">اتجاه الإنجاز (آخر 8 أسابيع)</h2><select id="cproj" style="width:auto"><option value="">كل المشاريع</option>${S.projects.map(p=>`<option value="${p.id}" ${U.chartProj===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>${weekChart(U.chartProj)}</div>
  <div class="card sec"><div class="row between"><h2 style="font-size:20px">المشاريع التي لم تتحدث منذ مدة</h2>${ic('notifications','s')}</div><div style="margin-top:12px">${alertsHtml(st)||'<div class="empty">كل شيء محدّث</div>'}</div></div>
  <div class="card sec"><div class="row between"><h2 style="font-size:20px">تقدم كل مشروع</h2><span class="chip">${S.projects.length} مشروعاً</span></div>${sorted.map(p=>`<div style="margin:14px 0"><div class="row between"><a href="#/p/${p.id}"><b>${esc(p.name)}</b></a><b>${progress(p.id)}%</b></div>${bar(progress(p.id))}</div>`).join('')||'<div class="empty">لا مشاريع</div>'}</div>`;
}

// ---------- settings
function settingsView(){
  const dark=document.documentElement.dataset.theme==='dark';
  return `<div class="col" style="margin-top:8px">
  <div class="card soft"><h2 style="font-size:20px">تصدير البيانات والمظهر</h2><p class="muted">نسخة احتياطية فورية أو تبديل العرض.</p><div class="row wrapx" style="margin-top:12px"><button class="btn" data-act="exjson">${ic('data_object','s')}تصدير JSON</button><button class="btn dk" data-act="excsv">${ic('table_view','s')}تصدير CSV (المهام)</button><button class="btn dk" data-act="theme">${ic(dark?'light_mode':'dark_mode','s')}${dark?'الوضع الفاتح':'الوضع الليلي'}</button></div></div>
  <div class="card"><h2 style="font-size:20px">استيراد نسخة احتياطية</h2><p class="muted">ارفع ملف JSON سبق تصديره. يُضاف أو يُحدَّث ما فيه دون حذف بياناتك الحالية.</p><div class="row" style="margin-top:12px"><input type="file" id="imp" accept="application/json"></div></div>
  <div class="card"><h2 style="font-size:20px">الحساب والأمان</h2><label>كلمة المرور الجديدة (6 أحرف على الأقل)</label><input type="password" id="newpw" autocomplete="new-password"><div class="row wrapx" style="margin-top:12px"><button class="btn" data-act="changepw">حفظ</button><button class="btn ghost" data-act="logout">تسجيل الخروج</button></div></div>
  <div class="card soft"><h2 style="font-size:19px">أين تُحفظ بياناتك؟</h2><p class="muted">في قاعدة بيانات Supabase خاصة بك. تفتح من أي جهاز بكلمة المرور وتبقى محفوظة دائماً.</p></div></div>`;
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
  t?`<button class="btn ghost" type="button" id="mdel" style="margin-inline-start:auto">حذف</button>`:'');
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
   case 'quick':taskModal();break;
   case 'ftype':U.type=id;render();break;
  }
}
function bind(){
  document.querySelectorAll('[data-act]').forEach(el=>el.onclick=e=>{e.preventDefault();e.stopPropagation();act(el.dataset.act,el.dataset.id,el)});
  const hook=(sel,key)=>{const e=$(sel);if(e)e.oninput=e.onchange=()=>{U[key]=e.value;render()}};
  hook('#q','q');const g=$('#gq');if(g)g.oninput=()=>{U.q=g.value;const h=location.hash||'#/';if(h==='#/'||h==='#/stats'||h==='#/settings'||h.startsWith('#/p/'))location.hash='#/projects';else render()};const imp=$('#imp');if(imp)imp.onchange=importJson;hook('#fstat','stat');hook('#ftype','type');hook('#fproj','proj');hook('#fprio','prio');hook('#ftstat','tstat');hook('#cproj','chartProj');
  document.querySelectorAll('[data-drag]').forEach(c=>{c.ondragstart=e=>{e.dataTransfer.setData('text/plain',c.dataset.drag)}});
  document.querySelectorAll('[data-col]').forEach(c=>{c.ondragover=e=>{e.preventDefault();c.classList.add('over')};c.ondragleave=()=>c.classList.remove('over');
    c.ondrop=e=>{e.preventDefault();c.classList.remove('over');setStatus(e.dataTransfer.getData('text/plain'),c.dataset.col)}});
}
async function importJson(e){
  const f=e.target.files[0];if(!f)return;
  try{const d=JSON.parse(await f.text());
   for(const t of T){if(Array.isArray(d[t])&&d[t].length){const r=await sb.from(t).upsert(d[t]);if(r.error)throw r.error}}
   toast('تم الاستيراد');await refresh()}catch(err){toast('ملف غير صالح')}
}
boot();
