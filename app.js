(() => {
const cfg=window.BFA_CONFIG||{};
const client=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
const $=id=>document.getElementById(id);
let schools=[],exams=[],registrations=[],candidates=[],payments=[],subjects=[];
const money=n=>'NLe '+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function notice(msg,error=false){$('notice').textContent=msg;$('notice').classList.remove('hidden');$('notice').classList.toggle('error',error);setTimeout(()=>$('notice').classList.add('hidden'),5000)}
function formObj(form){return Object.fromEntries(new FormData(form).entries())}
function table(headers,rows){if(!rows.length)return '<div class="empty">No records yet.</div>';return `<table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`}
async function authorised(user){const {data,error}=await client.from('admin_accounts').select('display_name').eq('auth_user_id',user.id).maybeSingle();if(error||!data){await client.auth.signOut();throw new Error('This Google/email account is not authorised as the administrator.');}return data}
async function showApp(user){try{const a=await authorised(user);$('loginView').classList.add('hidden');$('appView').classList.remove('hidden');$('pageTitle').textContent='Overview';await loadAll();}catch(e){$('loginMessage').textContent=e.message;$('loginView').classList.remove('hidden');$('appView').classList.add('hidden')}}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginMessage').textContent='Signing in…';const {error,data}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error){$('loginMessage').textContent=error.message;return;}await showApp(data.user)});
$('logoutBtn').onclick=async()=>{await client.auth.signOut();$('appView').classList.add('hidden');$('loginView').classList.remove('hidden')};
client.auth.getSession().then(({data})=>{if(data.session)showApp(data.session.user)});
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>go(b.dataset.page));
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
function go(page){document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));$('page-'+page).classList.remove('hidden');document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('pageTitle').textContent=page[0].toUpperCase()+page.slice(1)}
async function loadAll(){
 const queries=await Promise.all([
 client.from('schools').select('*').order('school_name'),
 client.from('examinations').select('*').eq('is_active',true).order('code'),
 client.from('registrations').select('*, candidates(*), schools(school_name), examinations(code,name)').order('created_at',{ascending:false}),
 client.from('payments').select('*, registrations(registration_number,candidates(first_name,last_name))').order('payment_date',{ascending:false}),
 client.from('subjects').select('*, examinations(code)').order('subject_name')
 ]);
 const err=queries.find(q=>q.error);if(err)throw new Error(err.error.message);
 [schools,exams,registrations,payments,subjects]=queries.map(q=>q.data||[]);
 candidates=[...new Map(registrations.map(r=>[r.candidate_id,r.candidates])).values()];
 renderAll();
}
function renderAll(){
 $('statSchools').textContent=schools.length;$('statCandidates').textContent=candidates.length;
 const paid=payments.reduce((s,p)=>s+Number(p.amount),0),due=registrations.reduce((s,r)=>s+Number(r.amount_due),0);
 $('statPaid').textContent=money(paid);$('statBalance').textContent=money(Math.max(0,due-paid));
 for(const code of ['NPSE','BECE','WASSCE'])$(code.toLowerCase()+'Count').textContent=registrations.filter(r=>r.examinations?.code===code).length+' candidates';
 $('recentList').innerHTML=table(['Candidate','School','Exam','Year','Registration'],registrations.slice(0,8).map(r=>`<tr><td>${esc(r.candidates?.first_name)} ${esc(r.candidates?.last_name)}</td><td>${esc(r.schools?.school_name)}</td><td>${esc(r.examinations?.code)}</td><td>${r.examination_year}</td><td>${esc(r.registration_number)}</td></tr>`));
 $('schoolsList').innerHTML=table(['School','Code','Contact','Phone'],schools.map(s=>`<tr><td>${esc(s.school_name)}</td><td>${esc(s.school_code||'—')}</td><td>${esc(s.contact_person||'—')}</td><td>${esc(s.phone||'—')}</td></tr>`));
 $('candidateSchool').innerHTML='<option value="">Choose school</option>'+schools.map(s=>`<option value="${s.id}">${esc(s.school_name)}</option>`).join('');
 const examOptions=exams.map(x=>`<option value="${x.id}">${esc(x.code)}</option>`).join('');
 $('candidateExam').innerHTML='<option value="">Choose examination</option>'+examOptions;$('subjectExam').innerHTML=examOptions;
 $('candidatesList').innerHTML=table(['Candidate number','Candidate','School','Exam','Year','Fee'],registrations.map(r=>`<tr><td>${esc(r.candidates?.candidate_number)}</td><td>${esc(r.candidates?.first_name)} ${esc(r.candidates?.last_name)}</td><td>${esc(r.schools?.school_name)}</td><td>${esc(r.examinations?.code)}</td><td>${r.examination_year}</td><td>${money(r.amount_due)}</td></tr>`));
 $('paymentRegistration').innerHTML='<option value="">Choose registration</option>'+registrations.map(r=>`<option value="${r.id}">${esc(r.registration_number)} · ${esc(r.candidates?.first_name)} ${esc(r.candidates?.last_name)}</option>`).join('');
 $('paymentsList').innerHTML=table(['Date','Receipt','Candidate','Amount','Method'],payments.map(p=>`<tr><td>${new Date(p.payment_date).toLocaleDateString()}</td><td>${esc(p.receipt_number||'See receipt record')}</td><td>${esc(p.registrations?.candidates?.first_name)} ${esc(p.registrations?.candidates?.last_name)}</td><td>${money(p.amount)}</td><td>${esc(p.payment_method)}</td></tr>`));
 $('subjectsList').innerHTML=table(['Examination','Subject'],subjects.map(s=>`<tr><td>${esc(s.examinations?.code)}</td><td>${esc(s.subject_name)}</td></tr>`));
}
function randCode(prefix){return prefix+'-'+new Date().getFullYear()+'-'+Math.random().toString(36).slice(2,8).toUpperCase()}
$('schoolForm').onsubmit=async e=>{e.preventDefault();const v=formObj(e.target);['school_code','address','contact_person','phone','email'].forEach(k=>{if(!v[k])v[k]=null});const {error}=await client.from('schools').insert(v);if(error){notice(error.message,true);return;}e.target.reset();await loadAll();notice('School saved successfully.')};
$('candidateForm').onsubmit=async e=>{e.preventDefault();const f=e.target,v=formObj(f);let photoPath=null;const file=f.elements.photo.files[0];
 if(file){const path='candidate-photos/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const up=await client.storage.from('brighter-future-private').upload(path,file,{upsert:false});if(up.error){notice('Photo upload failed: '+up.error.message,true);return;}photoPath=path;}
 const candidate={candidate_number:randCode('BFA'),first_name:v.first_name,middle_name:v.middle_name||null,last_name:v.last_name,date_of_birth:v.date_of_birth||null,sex:v.sex||null,guardian_name:v.guardian_name||null,guardian_phone:v.guardian_phone||null,photo_path:photoPath};
 const c=await client.from('candidates').insert(candidate).select().single();if(c.error){notice(c.error.message,true);return;}
 const reg={candidate_id:c.data.id,school_id:v.school_id,examination_id:v.examination_id,examination_year:Number(v.examination_year),registration_number:randCode('REG'),amount_due:Number(v.amount_due),registration_status:'Registered'};
 const r=await client.from('registrations').insert(reg);if(r.error){notice('Candidate saved but registration failed: '+r.error.message,true);return;}
 f.reset();await loadAll();notice('Candidate registered successfully.');};
$('paymentForm').onsubmit=async e=>{e.preventDefault();const f=e.target,v=formObj(f);const reg=registrations.find(x=>x.id===v.registration_id);const already=payments.filter(p=>p.registration_id===v.registration_id).reduce((s,p)=>s+Number(p.amount),0);if(!reg){notice('Select a registration.',true);return;}if(already+Number(v.amount)>Number(reg.amount_due)){notice('Payment is greater than the remaining balance. Check the amount.',true);return;}
 const p=await client.from('payments').insert({registration_id:v.registration_id,amount:Number(v.amount),payment_method:v.payment_method,payment_reference:v.payment_reference||null,payment_date:v.payment_date?new Date(v.payment_date).toISOString():new Date().toISOString()}).select().single();if(p.error){notice(p.error.message,true);return;}
 const receiptNo=randCode('BFA-R');const rr=await client.from('receipts').insert({receipt_number:receiptNo,payment_id:p.data.id,issued_by:(await client.auth.getUser()).data.user.id});if(rr.error){notice('Payment saved, but receipt record failed: '+rr.error.message,true);return;}
 const paid=already+Number(v.amount),balance=Number(reg.amount_due)-paid;const cand=reg.candidates;
 const win=window.open('','_blank');if(win){win.document.write(`<html><head><title>${receiptNo}</title><style>body{font:15px Arial;padding:35px;color:#17243a}h1{color:#173a66}hr{border:1px solid #ddd}.row{padding:8px 0;border-bottom:1px solid #ddd}.total{font-size:20px;font-weight:bold;margin-top:18px}@media print{button{display:none}}</style></head><body><h1>BRIGHTER FUTURE ACADEMY</h1><h2>OFFICIAL PAYMENT RECEIPT</h2><p><b>Receipt:</b> ${receiptNo}</p><p><b>Date:</b> ${new Date().toLocaleString()}</p><hr><div class="row">Candidate: ${esc(cand?.first_name)} ${esc(cand?.last_name)}</div><div class="row">Registration: ${esc(reg.registration_number)}</div><div class="row">Amount received: ${money(v.amount)}</div><div class="row">Total paid to date: ${money(paid)}</div><div class="row">Outstanding balance: ${money(balance)}</div><p class="total">Thank you.</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`);win.document.close();}f.reset();await loadAll();notice('Payment recorded and receipt created. Use Print / Save as PDF in the receipt window.');};
$('subjectForm').onsubmit=async e=>{e.preventDefault();const v=formObj(e.target);const {error}=await client.from('subjects').insert({examination_id:v.examination_id,subject_name:v.subject_name.trim()});if(error){notice(error.message,true);return;}e.target.reset();await loadAll();notice('Subject added.')};
})();