/* =========================================================
   KONFIGURASI
   API_URL : URL Web App Google Apps Script (berakhiran /exec).
             Biarkan kosong untuk mode demo (data di browser saja).
   ========================================================= */
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxhFU8SKqUi76nKjuhQ8-UQuzy22tlrBZgW3qnFIZu_PAuHhnYllsJeMa6rrd5BLAf71Q/exec',
  POLL_MS: 8000,
};

/* Daftar status. Untuk menambah status baru: tambahkan di sini,
   di CFG.STATUSES pada Code.gs, lalu tentukan lokasinya di zoneOf(). */
const STATUS = {
  kerja:     {label:'Kerja',          emoji:'💻', color:'#4cc38a'},
  istirahat: {label:'Istirahat',      emoji:'☕', color:'#ffb547'},
  keluar:    {label:'Lagi Keluar',    emoji:'🚶', color:'#38bdf8'},
  cuti:      {label:'Cuti',           emoji:'🌴', color:'#8a93a6'},
  pingpong:  {label:'Main Pingpong',  emoji:'🏓', color:'#4fb3ff'},
  ngobrol:   {label:'Ngobrol',        emoji:'💬', color:'#c58cff'},
  rapat:     {label:'Rapat',          emoji:'📋', color:'#ff7a59'},
  ngemil:    {label:'Minum / Ngemil', emoji:'🍪', color:'#ff8fb1'},
};
const STATUS_KEYS = Object.keys(STATUS);
/* Status yang membuat karakter tidak ada di ruangan */
const OUT = new Set(['keluar','cuti']);
/* Cuti hanya boleh dipilih kalau memang tidak hadir di kantor:
   sedang 'Lagi Keluar' / sudah 'Cuti', atau belum mengubah status sama sekali hari ini. */
function canCuti(u){
  if(!u) return false;
  if(u.status==='cuti'||u.status==='keluar') return true;
  const d0=new Date(); d0.setHours(0,0,0,0);
  return !u.updatedAt || new Date(u.updatedAt) < d0;
}
const CUTI_MSG='Cuti hanya bisa dipilih kalau tidak hadir di kantor (pilih "Lagi Keluar" dulu)';

/* ---------- Denah (koordinat dalam piksel gambar denah) ---------- */
const S = 0.03, OX = 682.5, OY = 379;           // 1 px = 3 cm
const mx = px => (px - OX) * S, mz = py => (py - OY) * S;
const FACE = {N:[0,-1], S:[0,1], E:[1,0], W:[-1,0]};

/* Meja tetap sesuai denah. Akun = meja. */
const SEATS = [
  {id:'agung',     name:'Agung',     gender:'L', style:'short', color:'#3b82c4', chair:[540,300], face:'E', desk:[568,305,22,60], neighbor:'raymount', skin:'#c98e62'},
  {id:'raymount',  name:'Raymount',  gender:'L', style:'short', color:'#e07a3f', chair:[605,416], face:'N', desk:[615,390,58,18], neighbor:'agung',    skin:'#b97a50'},
  {id:'darma',     name:'Darma',     gender:'L', style:'short', color:'#5a9e5a', chair:[600,446], face:'S', desk:[605,470,70,18], neighbor:'thareq',   skin:'#a86b45'},
  {id:'thareq',    name:'Thareq',    gender:'L', style:'short', color:'#2f3e63', chair:[612,566], face:'N', desk:[615,540,60,18], neighbor:'darma',    skin:'#c98e62', manager:true},
  {id:'khairudin', name:'Khairudin', gender:'L', style:'short', color:'#8e5bb5', chair:[562,664], face:'N', desk:[568,636,52,18], neighbor:'warsi',    skin:'#b97a50'},
  {id:'warsi',     name:'Warsi',     gender:'P', style:'long',  color:'#d9577a', chair:[628,664], face:'N', desk:[634,636,52,18], neighbor:'khairudin',skin:'#d9a37a'},
  {id:'primanita', name:'Primanita', gender:'P', style:'long',  color:'#2aa198', chair:[752,308], face:'W', desk:[727,305,22,58], neighbor:'ana',      skin:'#d9a37a'},
  {id:'ana',       name:'Ana',       gender:'P', style:'long',  color:'#e0a526', chair:[752,375], face:'W', desk:[727,372,22,58], neighbor:'primanita',skin:'#c98e62'},
  {id:'prima',     name:'Prima',     gender:'L', style:'short', color:'#c0453a', chair:[787,546], face:'W', desk:[761,540,22,72], extra:[[751,504,797,524]], neighbor:'ana', skin:'#a86b45'},
];
const SEAT = Object.fromEntries(SEATS.map(s => [s.id, s]));

/* Titik aktivitas: [x, y, arahPandang(x,y), anim] */
const PING_TABLE = [587,63];
const benchSpots=[];
for(const [ox,angs] of [[-21.7,[1.25,1.5,1.75]],[21.7,[0.25,0.5,0.75]]]) for(const an of angs){ const t=an*Math.PI, cx=715+ox, cy=63; benchSpots.push([cx+15*Math.cos(t), cy-15*Math.sin(t), [cx,cy],'sofa']); }
const SPOTS = {
  lounge: [...benchSpots,
    [702,140,[702,200],'sofa'], [726,140,[726,200],'sofa'], [750,140,[750,200],'sofa'],
    [690,182,[726,140],'stand'], [764,184,[726,140],'stand'], [726,196,[726,140],'stand'],
    [662,196,[700,150],'stand'], [792,196,[740,150],'stand'], [700,205,[726,140],'stand'],
  ],
  pantry: [
    [660,158,[660,128],'drink'], [810,165,[830,142],'drink'], [680,166,[660,128],'drink'],
    [790,172,[830,142],'drink'], [645,175,[660,128],'drink'], [810,190,[830,142],'drink'],
    [740,178,[660,140],'drink'], [770,195,[830,142],'drink'], [680,198,[660,128],'drink'],
  ],
  pingpong: [
    [532,63,PING_TABLE,'pingpong'], [642,63,PING_TABLE,'pingpong'],
    [550,98,PING_TABLE,'cheer'], [572,99,PING_TABLE,'cheer'], [594,99,PING_TABLE,'cheer'],
    [655,40,PING_TABLE,'cheer'], [655,88,PING_TABLE,'cheer'], [625,26,PING_TABLE,'cheer'], [560,26,PING_TABLE,'cheer'],
  ],
  meeting: [
    [748,650,[785,680],'meet'], [748,680,[785,680],'meet'], [748,710,[785,680],'meet'],
    [822,650,[785,680],'meet'], [822,680,[785,680],'meet'], [822,710,[785,680],'meet'],
    [785,616,[785,680],'meet'], [734,612,[785,680],'present'], [734,738,[785,680],'stand'],
  ],
};
const MEETING_CHAIRS = 7;
const SPAWN = [470,152], EXIT = [500,152];

/* ===================== UTIL ===================== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem(k); }catch(e){} },
};
function toast(msg, bad){ const t=$('#toast'); t.textContent=msg; t.className=bad?'show bad':'show'; clearTimeout(toast._t); toast._t=setTimeout(()=>t.className='',2600); }
function fmtSince(iso){
  if(!iso) return ''; const d=new Date(iso); if(isNaN(d)) return '';
  const now=new Date(); const hm=d.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
  if(d.toDateString()===now.toDateString()) return 'sejak '+hm;
  return 'sejak '+d.toLocaleDateString('id-ID',{day:'numeric',month:'short'})+' '+hm;
}
const lerpAngle=(a,b,t)=>{ let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI; return a+d*t; };

/* ===================== API ===================== */
let session = store.get('vo_session');
const DEMO = !CONFIG.API_URL;

async function api(action, payload={}){
  const body = Object.assign({action, token: session && session.token}, payload);
  if(DEMO) return demoApi(body);
  const r = await fetch(CONFIG.API_URL, {method:'POST', body: JSON.stringify(body)});
  const j = await r.json();
  if(!j.ok) throw new Error(j.error || 'Terjadi kesalahan');
  return j;
}

/* ---------- Backend demo (meniru Code.gs, disimpan di localStorage) ---------- */
let memDb = null;
function demoDb(){
  let db = store.get('vo_demo_db_v1') || memDb;
  if(!db){
    const init = ['kerja','istirahat','kerja','kerja','pingpong','kerja','ngemil','kerja','cuti'];
    db = {users: SEATS.map((s,i)=>({id:s.id,name:s.name,username:s.id,gender:s.gender,style:s.style,color:s.color,
          role:s.manager?'manager':'karyawan',status:init[i],note:init[i]==='cuti'?'Ada urusan keluarga':'',
          updatedAt:new Date(Date.now()-(i*13+5)*60000).toISOString(),updatedBy:s.name,password:'demo'})), sessions:{}};
  }
  return db;
}
function demoSave(db){ memDb=db; store.set('vo_demo_db_v1', db); }
const pub = u => ({id:u.id,name:u.name,gender:u.gender,style:u.style,color:u.color,role:u.role,status:u.status,note:u.note,updatedAt:u.updatedAt,updatedBy:u.updatedBy});
async function demoApi(b){
  await new Promise(r=>setTimeout(r,120));
  const db = demoDb(); const me = db.sessions[b.token] && db.users.find(u=>u.id===db.sessions[b.token]);
  const fail = m => { throw new Error(m); };
  switch(b.action){
    case 'state': return {ok:true, users:db.users.map(pub)};
    case 'login': {
      const u = db.users.find(u=>u.username.toLowerCase()===String(b.username||'').trim().toLowerCase());
      if(!u || u.password!==b.password) fail('Username atau password salah');
      const token = Math.random().toString(36).slice(2)+Date.now().toString(36);
      db.sessions[token]=u.id; demoSave(db); return {ok:true, token, user:pub(u)};
    }
    case 'logout': delete db.sessions[b.token]; demoSave(db); return {ok:true};
    case 'setStatus': {
      if(!me) fail('Sesi berakhir, silakan masuk lagi');
      const t = db.users.find(u=>u.id===b.userId); if(!t) fail('Akun tidak ditemukan');
      if(t.id!==me.id && me.role!=='manager') fail('Tidak punya akses');
      if(!STATUS[b.status]) fail('Status tidak dikenal');
      if(b.status==='cuti' && !canCuti(t)) fail(CUTI_MSG);
      t.status=b.status; t.note=String(b.note||'').slice(0,80); t.updatedAt=new Date().toISOString(); t.updatedBy=me.name;
      demoSave(db); return {ok:true, user:pub(t)};
    }
    case 'changePassword': {
      if(!me) fail('Sesi berakhir'); if(me.password!==b.oldPassword) fail('Password lama salah');
      if(String(b.newPassword||'').length<4) fail('Password minimal 4 karakter');
      me.password=b.newPassword; demoSave(db); return {ok:true};
    }
    case 'adminListUsers': if(!me||me.role!=='manager') fail('Khusus manager'); return {ok:true, users:db.users.map(u=>Object.assign(pub(u),{username:u.username}))};
    case 'adminSaveUser': {
      if(!me||me.role!=='manager') fail('Khusus manager');
      const x=b.user||{}; const t=db.users.find(u=>u.id===x.id); if(!t) fail('Akun tidak ditemukan');
      const un=String(x.username||'').trim().toLowerCase(); if(!/^[a-z0-9._-]{3,30}$/.test(un)) fail('Username 3–30 karakter (huruf kecil, angka, . _ -)');
      if(db.users.some(u=>u.id!==t.id && u.username===un)) fail('Username sudah dipakai');
      if(x.role!=='manager' && t.role==='manager' && db.users.filter(u=>u.role==='manager').length<2) fail('Minimal harus ada satu manager');
      Object.assign(t,{name:String(x.name||t.name).trim().slice(0,24),username:un,gender:x.gender==='P'?'P':'L',style:x.style||'short',color:x.color||t.color,role:x.role==='manager'?'manager':'karyawan'});
      if(x.password){ if(x.password.length<4) fail('Password minimal 4 karakter'); t.password=x.password; }
      demoSave(db); return {ok:true, user:pub(t)};
    }
  }
  fail('Aksi tidak dikenal');
}

/* ===================== THREE: SCENE ===================== */
let renderer;
try{
  renderer = new THREE.WebGLRenderer({antialias:true});
}catch(e){
  $('#loading').textContent='Browser ini tidak mendukung WebGL.'; throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('#scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171a22');
scene.fog = new THREE.Fog('#171a22', 45, 90);
const camera = new THREE.PerspectiveCamera(32, innerWidth/innerHeight, 0.1, 200);
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.32; controls.minDistance = 4; controls.maxDistance = 55;
controls.screenSpacePanning = false;

scene.add(new THREE.HemisphereLight('#fff3df', '#3b3226', 0.62));
const sun = new THREE.DirectionalLight('#ffe9c9', 1.05);
sun.position.set(-9, 18, 7); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left:-16,right:16,top:16,bottom:-16,near:1,far:50});
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
scene.add(sun);
const fill = new THREE.DirectionalLight('#9fb8ff', 0.25); fill.position.set(10,8,-8); scene.add(fill);

const world = new THREE.Group(); scene.add(world);

const MAT = {};
function m(color, o){ const k=color+(o?JSON.stringify(o):''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({color, roughness:.82, metalness:0, flatShading:true}, o||{}))); }
function box(parent,w,h,d,color,x,y,z,opt={}){
  const me = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), opt.mat || m(color));
  me.position.set(x,y,z); me.castShadow = opt.cast!==false; me.receiveShadow = true; parent.add(me); return me;
}
function cyl(parent,rt,rb,h,color,x,y,z,seg=10,opt={}){
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), opt.mat || m(color));
  me.position.set(x,y,z); me.castShadow = opt.cast!==false; me.receiveShadow = true; parent.add(me); return me;
}
function pxBox(parent,x1,y1,x2,y2,h,color,y0=0,opt){
  return box(parent,Math.abs(x2-x1)*S,h,Math.abs(y2-y1)*S,color,mx((x1+x2)/2),y0+h/2,mz((y1+y2)/2),opt);
}
const shade = (hex, l) => { const c=new THREE.Color(hex); c.offsetHSL(0,0,l); return '#'+c.getHexString(); };

/* ---------- obstacles for pathfinding ---------- */
const OBST = [];
function obstPx(x1,y1,x2,y2,pad=0.1){ OBST.push([mx(Math.min(x1,x2)),mz(Math.min(y1,y2)),mx(Math.max(x1,x2)),mz(Math.max(y1,y2)),pad]); }

/* ---------- textures ---------- */
function canvasTex(draw, size=512){
  const c=document.createElement('canvas'); c.width=c.height=size; draw(c.getContext('2d'), size);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.encoding=THREE.sRGBEncoding; t.anisotropy=renderer.capabilities.getMaxAnisotropy(); return t;
}
const plankTex = canvasTex((g,n)=>{
  const rows=8, h=n/rows; let seed=7; const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
  for(let r=0;r<rows;r++){
    let x=-rnd()*200;
    while(x<n){ const len=170+rnd()*170; g.fillStyle=shade('#c79a6a',(rnd()-.5)*.08); g.fillRect(x,r*h,len,h);
      g.fillStyle='rgba(70,40,15,.35)'; g.fillRect(x,r*h,2,h); x+=len; }
    g.fillStyle='rgba(70,40,15,.38)'; g.fillRect(0,r*h,n,2);
  }
  g.globalAlpha=.06; g.strokeStyle='#4a2a10';
  for(let i=0;i<260;i++){ const y=rnd()*n; g.beginPath(); g.moveTo(rnd()*n,y); g.lineTo(rnd()*n,y+(rnd()-.5)*3); g.stroke(); }
});
const tileTex = canvasTex((g,n)=>{
  g.fillStyle='#c2c4c8'; g.fillRect(0,0,n,n); const k=4, s=n/k;
  for(let i=0;i<k;i++)for(let j=0;j<k;j++){ g.fillStyle=shade('#cfd1d5',((i*7+j*3)%5-2)*.012); g.fillRect(i*s+2,j*s+2,s-4,s-4); }
});
function floor(x1,y1,x2,y2,tex,color,y=0,repeatM=2){
  const w=(x2-x1)*S, d=(y2-y1)*S; let mat;
  if(tex){ const t=tex.clone(); t.needsUpdate=true; t.repeat.set(w/repeatM,d/repeatM); mat=new THREE.MeshStandardMaterial({map:t,roughness:.75}); }
  else mat=new THREE.MeshStandardMaterial({color,roughness:.95});
  const p=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat); p.rotation.x=-Math.PI/2; p.position.set(mx((x1+x2)/2),y,mz((y1+y2)/2)); p.receiveShadow=true; world.add(p); return p;
}

/* ---------- walls ---------- */
const WALL_T = 0.1;
const GLASS=new THREE.MeshStandardMaterial({color:'#bfe4f2',transparent:true,opacity:.26,roughness:.05,metalness:.1,depthWrite:false});
function glassWall(x1,y1,x2,y2,h=1.0){
  const horiz=y1===y2, len=(horiz?Math.abs(x2-x1):Math.abs(y2-y1))*S+WALL_T;
  const cx=mx((x1+x2)/2), cz=mz((y1+y2)/2), w=horiz?len:WALL_T, d=horiz?WALL_T:len;
  box(world,w,.3,d,'#ece6db',cx,.15,cz);
  const gl=new THREE.Mesh(new THREE.BoxGeometry(horiz?len:.04,h-.3,horiz?.04:len),GLASS); gl.position.set(cx,.3+(h-.3)/2,cz); world.add(gl);
  box(world,w+.02,.04,d+.02,'#5d6270',cx,h+.02,cz,{cast:false});
  const n=Math.max(1,Math.round(len/1.1));
  for(let i=0;i<=n;i++){ const f=i/n-.5; box(world,horiz?.05:WALL_T,h-.3,horiz?WALL_T:.05,'#5d6270',horiz?cx+f*len:cx,.3+(h-.3)/2,horiz?cz:cz+f*len,{cast:false}); }
  OBST.push([cx-w/2,cz-d/2,cx+w/2,cz+d/2,0.16]);
}
function wall(x1,y1,x2,y2,h=1.0,color='#ece6db'){
  const horiz = y1===y2;
  const len=(horiz?Math.abs(x2-x1):Math.abs(y2-y1))*S+WALL_T;
  const cx=mx((x1+x2)/2), cz=mz((y1+y2)/2);
  const w=horiz?len:WALL_T, d=horiz?WALL_T:len;
  box(world,w,h,d,color,cx,h/2,cz);
  box(world,w+.02,.035,d+.02,'#a3998a',cx,h+.017,cz,{cast:false});
  OBST.push([cx-w/2,cz-d/2,cx+w/2,cz+d/2,0.16]);
}

/* ---------- furniture ---------- */
function officeChair(x,z,rot,color='#3b3f4a'){
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rot; world.add(g);
  box(g,.46,.07,.44,color,0,.38,0);
  box(g,.44,.48,.07,color,0,.68,-.22);
  cyl(g,.03,.03,.32,'#22252c',0,.2,0,6);
  box(g,.5,.04,.06,'#22252c',0,.04,0); box(g,.06,.04,.5,'#22252c',0,.04,0);
  return g;
}
const screens = {};
function deskFor(seat){
  const [cx,cy,w,h]=seat.desk; const X=mx(cx), Z=mz(cy), W=w*S, D=h*S;
  const g=new THREE.Group(); world.add(g);
  box(g,W,.05,D,'#ebe5d8',X,.72,Z);
  for(const sx of [-1,1]) for(const sz of [-1,1]) box(g,.05,.7,.05,'#5d6270',X+sx*(W/2-.05),.35,Z+sz*(D/2-.05));
  obstPx(cx-w/2,cy-h/2,cx+w/2,cy+h/2,0.08);
  for(const e of (seat.extra||[])){ pxBox(g,e[0],e[1],e[2],e[3],.05,'#ebe5d8',.695); obstPx(e[0],e[1],e[2],e[3],.08); }
  const f=FACE[seat.face];
  const rot=Math.atan2(-f[0],-f[1]);              // monitor faces chair
  const mon=new THREE.Group(); mon.position.set(X+f[0]*.14, .745, Z+f[1]*.14); mon.rotation.y=rot; g.add(mon);
  box(mon,.22,.02,.14,'#2a2d35',0,.01,0); box(mon,.04,.22,.04,'#2a2d35',0,.12,-.02);
  box(mon,.62,.38,.04,'#1c1f26',0,.38,0);
  const sm=new THREE.MeshStandardMaterial({color:'#0b0d12',emissive:'#5fa8ff',emissiveIntensity:0,roughness:.4});
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.56,.32),sm); scr.position.set(0,.38,.021); mon.add(scr);
  screens[seat.id]=sm;
  const kb=new THREE.Group(); kb.position.set(X-f[0]*.12,.75,Z-f[1]*.12); kb.rotation.y=rot; g.add(kb);
  box(kb,.42,.02,.13,'#2f323b',0,.01,0,{cast:false}); box(kb,.07,.02,.1,'#2f323b',.32,.01,0,{cast:false});
  // personal touch: mug or plant
  const side=[f[1],-f[0]]; const ox=X+side[0]*(Math.max(W,D)/2-.15), oz=Z+side[1]*(Math.max(W,D)/2-.15);
  if(seat.id.length%2){ cyl(g,.05,.04,.1,'#f2efe8',ox,.8,oz,8); }
  else { cyl(g,.07,.06,.12,'#b5643c',ox,.81,oz,8); box(g,.12,.16,.12,'#4f8a4b',ox,.95,oz); }
  officeChair(mx(seat.chair[0]),mz(seat.chair[1]),Math.atan2(f[0],f[1]));
}
function plant(px,py,s=1){
  const X=mx(px),Z=mz(py);
  cyl(world,.16*s,.12*s,.3*s,'#c66b3d',X,.15*s,Z,8);
  box(world,.36*s,.42*s,.36*s,'#4d8b4a',X,.48*s,Z); box(world,.26*s,.3*s,.26*s,'#5fa159',X+.04,.78*s,Z-.03);
  obstPx(px-6*s,py-6*s,px+6*s,py+6*s,0.06);
}

function buildOffice(){
  // ground + floors
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#101218',roughness:1}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-0.02; ground.receiveShadow=true; scene.add(ground);
  floor(520,8,845,750,tileTex,null,0,1.2);
  floor(440,0,520,758,tileTex,null,0,1.2);
  for(const r of [[520,8,845,120],[520,120,648,272],[712,592,845,750]]){ floor(r[0],r[1],r[2],r[3],plankTex).position.y=.004; }
  buildCorridor();

  // outer walls
  const OH=1.25, OC='#e9e2d4';
  wall(520,8,845,8,OH,OC); wall(845,8,845,750,OH,OC); wall(520,750,845,750,OH,OC);
  wall(520,8,520,125,OH,OC); glassWall(520,180,520,436,OH); glassWall(520,588,520,750,OH);   // x=520 antara 436-588 = loket (terbuka)
  // windows (right wall)
  for(const [a,b] of [[30,95],[255,330],[400,445],[495,575],[640,725]])
    box(world,.04,.55,(b-a)*S,'#9ccbe6',mx(845)+.06,.75,mz((a+b)/2),{mat:m('#9ccbe6',{transparent:true,opacity:.7,roughness:.1}),cast:false});
  // entrance doors (open)
  for(const [hy,dir] of [[125,1],[180,-1]]){
    const d=new THREE.Group(); d.position.set(mx(520),0,mz(hy)); world.add(d);
    box(d,.04,1.15,27*S,'#8a5a36',.02,.575,dir*27*S/2); d.rotation.y=dir*-1.35;
  }

  // interior walls
  const IH=1.0;
  wall(520,120,770,120,IH); wall(805,120,845,120,IH);                 // ruang santai
  glassWall(648,120,648,228,IH); glassWall(520,272,648,272,IH);                 // ruang depan
  wall(712,182,712,245,IH); wall(712,210,835,210,IH);                 // sekat T
  wall(712,335,712,405,IH); wall(712,340,830,340,IH);                 // Primanita/Ana
  wall(712,435,712,495,IH); wall(712,465,835,465,IH);                 // Ana/Prima
  wall(585,380,645,380,IH); wall(645,380,645,470,IH);                 // Raymount
  wall(520,432,645,432,IH);                                           // atas Darma
  wall(645,520,645,590,IH); wall(520,590,650,590,IH);                 // Thareq
  wall(570,622,632,622,IH); wall(600,625,600,750,IH);                 // Khairudin/Warsi
  glassWall(712,592,845,592,IH); glassWall(712,592,712,630,IH); glassWall(712,660,712,750,IH); // ruang rapat

  // desks
  SEATS.forEach(deskFor);
  officeChair(mx(732),mz(537),Math.PI/2,'#1d1d22'); officeChair(mx(732),mz(562),Math.PI/2,'#1d1d22');
  for(const [a,b,c2,d2] of [[740,247,792,267],[740,399,792,419],[592,272,645,295]]){ pxBox(world,a,b,c2,d2,.75,'#3a2a2a'); pxBox(world,a+4,b+4,a+20,b+9,.06,'#2f6f8c',.75); obstPx(a,b,c2,d2,.06); }
  officeChair(mx(762),mz(235),0,'#d04444'); officeChair(mx(770),mz(430),Math.PI,'#d04444');

  // ruang santai: ping-pong
  {
    const [cx,cy]=PING_TABLE, X=mx(cx), Z=mz(cy);
    box(world,90*S,.05,45*S,'#2a64c4',X,.76,Z);
    box(world,90*S,.006,.02,'#f4f4f4',X,.788,Z,{cast:false});
    box(world,90*S+.02,.02,45*S+.02,'#f4f4f4',X,.74,Z,{cast:false});
    box(world,.02,.15,45*S+.12,'#e9e9e9',X,.86,Z);
    for(const sx of [-1,1]) for(const sz of [-1,1]) box(world,.06,.74,.06,'#30333b',X+sx*1.2,.37,Z+sz*.55);
    obstPx(542,41,632,85,0.08);
  }
  // sofa melengkung (S) di ruang santai
  {
    const cx=mx(715), cz=mz(63), R=.62;
    const arc=(ox,a0,a1,color)=>{
      for(const [ri,h,col] of [[.22,.38,color],[.52,.78,shade(color,-.12)]]){
        const sh=new THREE.Shape(); sh.absarc(0,0,R,a0*Math.PI,a1*Math.PI,false); sh.absarc(0,0,ri,a1*Math.PI,a0*Math.PI,true);
        const me=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false,curveSegments:16}),m(col));
        me.rotation.x=-Math.PI/2; me.position.set(cx+ox,0,cz); me.castShadow=me.receiveShadow=true; world.add(me);
      }
    };
    arc(-.65,1,1.5,'#f0a030'); arc(-.65,1.5,2,'#a5cf7a'); arc(.65,0,.5,'#a5cf7a'); arc(.65,.5,1,'#f0a030');
    for(const ox of [-.65,.65]){ cyl(world,.15,.15,.5,'#f4f4f4',cx+ox,.25,cz,14); cyl(world,.04,.035,.07,'#d23a3a',cx+ox,.535,cz,8); }
    obstPx(693,49,737,77,0.02);
  }
  // lemari hitam, TV/PS, server
  pxBox(world,555,9,585,24,1.0,'#24262c'); obstPx(555,9,585,24,0.08);
  pxBox(world,597,9,627,24,1.0,'#24262c'); obstPx(597,9,627,24,0.08);
  pxBox(world,680,9,755,19,.5,'#4a2e22'); obstPx(680,9,755,19,.06);
  box(world,1.3,.72,.04,'#0a0b0f',mx(717),1.15,mz(11));
  { const tv=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.64),new THREE.MeshBasicMaterial({color:'#1b2c4d'})); tv.position.set(mx(717),1.15,mz(11)+.025); world.add(tv); }
  pxBox(world,822,12,834,38,1.7,'#1c1d22'); obstPx(822,12,834,38,.06);
  cyl(world,.12,.1,.4,'#24262c',mx(583),.2,mz(103),10); obstPx(579,99,587,107,0.05);
  // pantry counter
  pxBox(world,615,106,750,117,.88,'#d8c9ad'); obstPx(615,106,750,117,0.07);
  for(let i=0;i<5;i++) cyl(world,.04,.035,.09,['#f2efe8','#5fa8ff','#ff8f6b'][i%3],mx(630+i*24),.93,mz(111),8);
  // sofa
  pxBox(world,690,121,762,150,.38,'#6c7384'); pxBox(world,690,121,762,128,.85,'#5e6474');
  pxBox(world,690,121,697,150,.58,'#5e6474'); pxBox(world,755,121,762,150,.58,'#5e6474');
  for(let i=0;i<3;i++) pxBox(world,698+i*19,129,715+i*19,149,.08,'#7c8396',.38);
  obstPx(690,121,762,147,0.04);
  // dispenser + fridge
  pxBox(world,652,124,668,138,1.0,'#eef0f2'); cyl(world,.13,.13,.36,'#7fc4f0',mx(660),1.2,mz(131),12,{mat:m('#7fc4f0',{transparent:true,opacity:.85,roughness:.15})});
  obstPx(652,124,668,138,0.06);
  pxBox(world,815,126,842,156,1.75,'#d6dbe1'); box(world,.02,.5,.04,'#9aa1aa',mx(815)-.02,1.2,mz(150));
  obstPx(815,126,842,156,0.06);
  // ruang depan
  pxBox(world,525,258,615,270,.88,'#cdc5b6'); obstPx(525,258,615,270,0.07);
  pxBox(world,612,124,645,138,1.2,'#b4ab9b'); obstPx(612,124,645,138,0.07);
  // loket
  pxBox(world,520,436,547,588,1.0,'#6f737c'); pxBox(world,515,436,528,588,.05,'#a58560',1.0);   // meja loket + ambalan di sisi lorong
  pxBox(world,532,470,545,485,.18,'#e8e8e8',1.0); pxBox(world,532,540,545,552,.12,'#2b2e36',1.0);
  obstPx(515,436,547,588,0.07);
  officeChair(mx(560),mz(510),-Math.PI/2,'#d04444'); officeChair(mx(560),mz(560),-Math.PI/2,'#d04444');
  // filing cabinets
  for(const [a,b] of [[222,252],[352,388],[447,462]]){ pxBox(world,828,a,843,b,1.05,'#9aa0a8'); obstPx(828,a,843,b,0.06); }
  for(const [a,b] of [[540,592],[612,668],[760,830]]){ pxBox(world,a,740,b,748,.85,'#9aa0a8'); obstPx(a,740,b,748,0.06); }
  // meeting table + chairs + whiteboard
  {
    const t=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.06,28),m('#efe9dd')); t.scale.set(.68,1,1.42);
    t.position.set(mx(785),.74,mz(680)); t.castShadow=t.receiveShadow=true; world.add(t);
    cyl(world,.08,.12,.72,'#555a66',mx(785),.36,mz(655),8); cyl(world,.08,.12,.72,'#555a66',mx(785),.36,mz(705),8);
    obstPx(764,634,806,726,0.08);
    SPOTS.meeting.slice(0,MEETING_CHAIRS).forEach(([x,y,lk])=>officeChair(mx(x),mz(y),Math.atan2(mx(lk[0])-mx(x),mz(lk[1])-mz(y)),'#3f7a62'));
    box(world,.03,.62,2.2,'#f6f6f4',mx(845)-.07,.95,mz(680));
    box(world,.035,.66,2.24,'#8d939c',mx(845)-.055,.95,mz(680),{cast:false});
  }
  // plants
  plant(790,30); plant(832,100,.9); plant(832,605,.9); plant(700,738,.9); plant(530,420,.8);
  // ping-pong ball
  ball = new THREE.Mesh(new THREE.SphereGeometry(.03,8,6), m('#ffffff',{flatShading:false})); ball.castShadow=true; world.add(ball);
}
let ball;

/* ---------- room labels ---------- */
const ROOMS = [
  ['Ruang Santai & Istirahat',650,30], ['Ruang Rapat',785,604], ['Loket',534,512], ['Pintu Masuk',498,118],
  ['Lorong Gedung',480,420], ['Pantry',745,108],
];

/* ===================== PATHFINDING ===================== */
const G = 0.15; let GX0,GZ0,GC,GR,walk;
function buildGrid(){
  GX0=mx(436); GZ0=mz(2); GC=Math.ceil((mx(852)-GX0)/G); GR=Math.ceil((mz(758)-GZ0)/G);
  const free=new Uint8Array(GC*GR);
  for(let r=0;r<GR;r++) for(let c=0;c<GC;c++){
    const x=GX0+(c+.5)*G, z=GZ0+(r+.5)*G; let ok = x>mx(442) && x<mx(845) && z>mz(8) && z<mz(750);
    if(ok) for(const o of OBST){ if(x>o[0]-o[4]&&x<o[2]+o[4]&&z>o[1]-o[4]&&z<o[3]+o[4]){ ok=false; break; } }
    free[r*GC+c]=ok?1:0;
  }
  // keep only the area reachable from the office centre
  walk=new Uint8Array(GC*GR); const start=cellIdx(mx(680),mz(300)); const q=[start]; walk[start]=1;
  while(q.length){ const i=q.pop(), c=i%GC, r=(i/GC)|0;
    for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nc=c+dc,nr=r+dr; if(nc<0||nr<0||nc>=GC||nr>=GR) continue; const j=nr*GC+nc; if(free[j]&&!walk[j]){walk[j]=1;q.push(j);} } }
}
const cellIdx=(x,z)=>Math.min(GR-1,Math.max(0,Math.floor((z-GZ0)/G)))*GC+Math.min(GC-1,Math.max(0,Math.floor((x-GX0)/G)));
const cellPos=i=>({x:GX0+(i%GC+.5)*G, z:GZ0+(((i/GC)|0)+.5)*G});
function nearestWalk(x,z){ const i0=cellIdx(x,z); if(walk[i0]) return i0; let best=-1,bd=1e9;
  for(let i=0;i<walk.length;i++) if(walk[i]){ const p=cellPos(i), d=(p.x-x)**2+(p.z-z)**2; if(d<bd){bd=d;best=i;} } return best; }
function los(a,b){ const dx=b.x-a.x,dz=b.z-a.z, n=Math.ceil(Math.hypot(dx,dz)/(G*.4)); for(let k=1;k<n;k++){ if(!walk[cellIdx(a.x+dx*k/n,a.z+dz*k/n)]) return false; } return true; }
function findPath(from,to){
  const s=nearestWalk(from.x,from.z), g=nearestWalk(to.x,to.z);
  if(s<0||g<0) return [to];
  const N=GC*GR, gs=new Float32Array(N).fill(Infinity), came=new Int32Array(N).fill(-1), closed=new Uint8Array(N);
  const h=i=>{const a=cellPos(i),b=cellPos(g);const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);return Math.max(dx,dz)+.414*Math.min(dx,dz);};
  const heap=[]; const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
  gs[s]=0; push(h(s),s);
  while(heap.length){
    const [,i]=pop(); if(closed[i]) continue; closed[i]=1; if(i===g) break;
    const c=i%GC, r=(i/GC)|0;
    for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){ if(!dr&&!dc) continue;
      const nc=c+dc,nr=r+dr; if(nc<0||nr<0||nc>=GC||nr>=GR) continue; const j=nr*GC+nc; if(!walk[j]||closed[j]) continue;
      if(dr&&dc&&(!walk[r*GC+nc]||!walk[nr*GC+c])) continue;
      const ng=gs[i]+(dr&&dc?1.414:1); if(ng<gs[j]){gs[j]=ng;came[j]=i;push(ng+h(j)/G,j);} }
  }
  if(came[g]<0 && s!==g) return [cellPos(g), to];
  const cells=[]; for(let i=g;i!==-1;i=came[i]){ cells.push(cellPos(i)); if(i===s) break; } cells.reverse();
  // string pulling
  const out=[]; let anchor={x:from.x,z:from.z}, k=0;
  if(!los(anchor,cells[0])) { out.push(cells[0]); anchor=cells[0]; }
  while(k<cells.length-1){ let far=k+1; for(let j=cells.length-1;j>k;j--){ if(los(anchor,cells[j])){far=j;break;} } out.push(cells[far]); anchor=cells[far]; k=far; }
  out.push({x:to.x,z:to.z});
  return out;
}

/* ===================== CHARACTERS ===================== */
const chars = {};
function makeCharMesh(u, seat){
  const root=new THREE.Group(), body=new THREE.Group(); root.add(body);
  const isF=u.gender==='P', shirt=u.color||seat.color, skin=seat.skin, pants=isF?'#4f4462':'#2d3648', hair='#1c1512';
  const hipY=.5, P={legs:[],arms:[]};
  for(const s of [1,-1]){
    const thigh=new THREE.Group(); thigh.position.set(.09*s,hipY,0); body.add(thigh);
    box(thigh,.15,.27,.17,pants,0,-.13,0);
    const knee=new THREE.Group(); knee.position.set(0,-.26,0); thigh.add(knee);
    box(knee,.14,.2,.16,pants,0,-.1,0); box(knee,.15,.07,.24,'#2a2420',0,-.21,.035);
    P.legs.push({thigh,knee});
  }
  const torso=new THREE.Group(); torso.position.y=hipY; body.add(torso);
  box(torso,isF?.36:.4,.48,.23,shirt,0,.24,0);
  box(torso,isF?.365:.405,.05,.235,shade(shirt,-.18),0,.03,0);
  box(torso,.14,.035,.24,shade(shirt,.12),0,.47,0,{cast:false});
  for(const s of [1,-1]){
    const sh=new THREE.Group(); sh.position.set((isF?.235:.255)*s,.44,0); torso.add(sh);
    box(sh,.11,.24,.12,shirt,0,-.1,0);
    const el=new THREE.Group(); el.position.set(0,-.22,0); sh.add(el);
    box(el,.095,.24,.1,skin,0,-.12,0);
    P.arms.push({sh,el});
  }
  const head=new THREE.Group(); head.position.y=.48; torso.add(head);
  box(head,.12,.06,.12,skin,0,.02,0);
  box(head,.32,.31,.3,skin,0,.2,0);
  for(const s of [1,-1]) box(head,.05,.06,.02,'#1b1b22',.075*s,.2,.151,{cast:false});
  box(head,.08,.02,.02,shade(skin,-.15),0,.11,.151,{cast:false});
  const st=u.style||seat.style;
  if(st==='hijab'){
    const hc=shade(shirt,.18);
    box(head,.36,.08,.34,hc,0,.37,0); box(head,.36,.4,.08,hc,0,.18,-.15);
    for(const s of [1,-1]) box(head,.04,.38,.32,hc,.178*s,.19,.005);
    box(head,.34,.05,.04,hc,0,.345,.155); box(head,.46,.16,.3,hc,0,-.02,0);
  }else{
    box(head,.34,.09,.32,hair,0,.36,0); box(head,.34,.06,.05,hair,0,.33,.135);
    if(st==='long'){ box(head,.36,.52,.08,hair,0,.12,-.14); for(const s of [1,-1]) box(head,.04,.36,.26,hair,.175*s,.2,-.01); }
    else { box(head,.34,.22,.07,hair,0,.26,-.13); for(const s of [1,-1]) box(head,.03,.12,.26,hair,.168*s,.3,-.01); }
  }
  // props in right hand
  const rEl=P.arms[1].el;
  const cup=cyl(rEl,.045,.04,.1,'#f2efe8',0,-.25,.06,8); cup.visible=false;
  const paddle=new THREE.Group(); paddle.position.set(0,-.27,.03); rEl.add(paddle);
  box(paddle,.03,.1,.03,'#8a5a36',0,-.03,0); const pd=cyl(paddle,.08,.08,.015,'#d13b3b',0,-.14,0,14); pd.rotation.x=Math.PI/2;
  paddle.visible=false;
  const phone=box(rEl,.05,.1,.012,'#15171c',0,-.26,.07,{cast:false}); phone.visible=false;
  return {root,body,torso,head,P,cup,paddle,phone};
}

function ensureChar(u){
  const seat=SEAT[u.id]; if(!seat) return null;
  const key=[u.gender,u.style,u.color].join('|');
  let c=chars[u.id];
  if(c && c.key!==key){ world.remove(c.root); }
  if(!c || c.key!==key){
    const mesh=makeCharMesh(u,seat);
    const prev=c;
    c=Object.assign(prev||{id:u.id,path:[],anim:'stand',rot:0,seed:Math.random()*10,away:false,targetKey:null,first:true}, mesh, {key});
    if(prev){ c.root.position.copy(prev.pos); c.root.rotation.y=prev.rot; c.root.visible=!prev.away; }
    c.pos=c.root.position; world.add(c.root);
    chars[u.id]=c;
    if(!c.tag){ c.tag=document.createElement('div'); c.tag.className='tag'; c.tag.onclick=e=>{e.stopPropagation(); openPop(u.id);}; $('#labels').appendChild(c.tag); }
  }
  return c;
}

function computeTargets(){
  const zones={lounge:[],pantry:[],pingpong:[],meeting:[]}; const T={};
  for(const seat of SEATS){
    const u=byId[seat.id]; if(!u) continue;
    const st=u.status;
    if(OUT.has(st)){ T[u.id]={hidden:true}; continue; }
    if(st==='kerja'||st==='ngobrol'){
      const f=FACE[seat.face]; const x=mx(seat.chair[0])-f[0]*.04, z=mz(seat.chair[1])-f[1]*.04;
      let rot=Math.atan2(f[0],f[1]);
      if(st==='ngobrol'){ const nb=SEAT[seat.neighbor]; rot=Math.atan2(mx(nb.chair[0])-x, mz(nb.chair[1])-z); }
      T[u.id]={x,z,rot,anim:st==='kerja'?'type':'talk'}; continue;
    }
    const zone={istirahat:'lounge',ngemil:'pantry',pingpong:'pingpong',rapat:'meeting'}[st]||'lounge';
    zones[zone].push(u.id);
  }
  for(const [zone,ids] of Object.entries(zones)){
    ids.forEach((id,i)=>{ const sp=SPOTS[zone][i%SPOTS[zone].length]; const x=mx(sp[0]), z=mz(sp[1]);
      T[id]={x,z,rot:Math.atan2(mx(sp[2][0])-x, mz(sp[2][1])-z), anim:sp[3]}; });
  }
  return T;
}

function retarget(){
  const T=computeTargets();
  for(const [id,t] of Object.entries(T)){
    const c=chars[id]; if(!c) continue;
    const key=t.hidden?'away':[t.x.toFixed(2),t.z.toFixed(2),t.rot.toFixed(2),t.anim].join(',');
    if(key===c.targetKey) continue;
    c.targetKey=key; c.target=t;
    if(c.first){ // initial placement: no walking
      c.first=false;
      if(t.hidden){ c.away=true; c.root.visible=false; c.pos.set(mx(EXIT[0]),0,mz(EXIT[1])); }
      else { c.pos.set(t.x,0,t.z); c.rot=t.rot; c.root.rotation.y=t.rot; c.anim=t.anim; c.root.visible=true; c.away=false; }
      continue;
    }
    if(t.hidden){
      if(c.away) continue;
      c.path=findPath(c.pos,{x:mx(EXIT[0]),z:mz(EXIT[1])});
    }else{
      if(c.away){ c.pos.set(mx(SPAWN[0]),0,mz(SPAWN[1])); c.root.visible=true; c.away=false; }
      c.path=findPath(c.pos,{x:t.x,z:t.z});
    }
  }
}

/* ---------- poses ---------- */
const SIT=new Set(['type','talk','meet','sofa']);
function setPose(c,anim,t){
  const L=c.P.legs, A=c.P.arms;
  for(const l of L){ l.thigh.rotation.set(0,0,0); l.knee.rotation.set(0,0,0); }
  for(const a of A){ a.sh.rotation.set(0,0,0); a.el.rotation.set(0,0,0); }
  c.head.rotation.set(0,0,0); c.torso.rotation.set(0,0,0); c.body.position.set(0,0,0);
  c.cup.visible=false; c.paddle.visible=false; if(c.phone) c.phone.visible=false;
  const sd=c.seed;
  if(SIT.has(anim)){ for(const l of L){ l.thigh.rotation.x=-Math.PI/2; l.knee.rotation.x=Math.PI/2; } c.body.position.y=-.05; }
  switch(anim){
    case 'walk': { const s=Math.sin(t*9);
      L[0].thigh.rotation.x=s*.55; L[1].thigh.rotation.x=-s*.55; L[0].knee.rotation.x=Math.max(0,-s)*.7; L[1].knee.rotation.x=Math.max(0,s)*.7;
      A[0].sh.rotation.x=-s*.5; A[1].sh.rotation.x=s*.5; A[0].el.rotation.x=A[1].el.rotation.x=-.25;
      c.body.position.y=Math.abs(Math.cos(t*9))*.03; break; }
    case 'type':
      A[0].sh.rotation.x=A[1].sh.rotation.x=-1.0; A[0].sh.rotation.z=-.14; A[1].sh.rotation.z=.14;
      A[0].el.rotation.x=-.5+Math.sin(t*15)*.09; A[1].el.rotation.x=-.5+Math.sin(t*15+1.7)*.09;
      c.head.rotation.x=.1+Math.sin(t*.7+sd)*.04; c.head.rotation.y=Math.sin(t*.31+sd)*.12; break;
    case 'talk':
      A[0].sh.rotation.x=-.45; A[0].el.rotation.x=-.9;
      A[1].sh.rotation.x=-.7+Math.sin(t*3.1+sd)*.35; A[1].el.rotation.x=-.9+Math.sin(t*2.2)*.35;
      c.head.rotation.y=Math.sin(t*1.3+sd)*.22; c.head.rotation.x=Math.sin(t*4.2)*.05; break;
    case 'meet':
      A[0].sh.rotation.x=A[1].sh.rotation.x=-.75; A[0].el.rotation.x=A[1].el.rotation.x=-.7;
      c.head.rotation.y=Math.sin(t*.55+sd)*.4; break;
    case 'sofa': { c.torso.rotation.x=-.14; A[0].sh.rotation.x=-.25; A[0].sh.rotation.z=.12;
      const p=Math.max(0,Math.sin(t*.8+sd)); A[1].sh.rotation.x=-.5-.55*p; A[1].el.rotation.x=-.8-1.1*p; c.cup.visible=true; c.head.rotation.x=-.1*p; break; }
    case 'drink': { const p=Math.max(0,Math.sin(t*.8+sd));
      A[1].sh.rotation.x=-.45-.6*p; A[1].el.rotation.x=-.9-1.15*p; c.cup.visible=true; c.head.rotation.x=-.15*p;
      A[0].sh.rotation.z=.06; c.body.position.y=Math.sin(t*1.5)*.004; break; }
    case 'phone': A[1].sh.rotation.x=-1.15; A[1].el.rotation.x=-1.25; A[0].sh.rotation.z=.06; c.head.rotation.x=.35; c.head.rotation.y=Math.sin(t*.4+sd)*.1; c.phone.visible=true; c.body.position.y=Math.sin(t*1.5+sd)*.004; break;
    case 'lookscreen': { const q=Math.max(0,Math.sin(t*.7+sd));
      A[1].sh.rotation.x=-1.2-.3*q; A[1].el.rotation.x=-.25; A[0].sh.rotation.x=-.6; A[0].el.rotation.x=-1.5;
      c.head.rotation.x=-.12; c.head.rotation.y=Math.sin(t*.6+sd)*.25; c.body.position.y=Math.sin(t*1.4)*.004; break; }
    case 'stand': c.body.position.y=Math.sin(t*1.6+sd)*.005; A[0].sh.rotation.z=.06; A[1].sh.rotation.z=-.06; c.head.rotation.y=Math.sin(t*.5+sd)*.3; break;
    case 'present': A[1].sh.rotation.x=-1.2+Math.sin(t*2)*.2; A[1].el.rotation.x=-.3; A[0].sh.rotation.z=.06; c.head.rotation.y=Math.sin(t*.8)*.4; break;
    case 'cheer': { const p=Math.sin(t*6+sd);
      A[0].sh.rotation.x=A[1].sh.rotation.x=-.9; A[0].sh.rotation.z=-.3-.15*p; A[1].sh.rotation.z=.3+.15*p; A[0].el.rotation.x=A[1].el.rotation.x=-.4;
      c.head.rotation.y=Math.sin(t*1.4+sd)*.35; break; }
    case 'pingpong': { const s=Math.sin(t*4.2+sd);
      L[0].thigh.rotation.x=-.3; L[0].knee.rotation.x=.4; L[1].thigh.rotation.x=.2; L[1].knee.rotation.x=.25; c.body.position.y=-.035;
      c.torso.rotation.x=.18; c.torso.rotation.y=s*.25; A[1].sh.rotation.x=-.9; A[1].sh.rotation.z=.35+s*.45; A[1].el.rotation.x=-.6; A[0].sh.rotation.x=-.4;
      c.paddle.visible=true; break; }
  }
}

/* ===================== APP STATE / UI ===================== */
let users=[]; const byId={};
let selected=null;
const me=()=>session&&session.user?byId[session.user.id]||session.user:null;
const isMgr=()=>{ const u=me(); return !!u && u.role==='manager'; };
const canEdit=id=>{ const u=me(); return !!u && (u.id===id || u.role==='manager'); };

function applyUsers(list){
  list.forEach(u=>{ if(u.status==='izin') u.status='cuti'; });
  users=list.filter(u=>SEAT[u.id]).sort((a,b)=>SEATS.indexOf(SEAT[a.id])-SEATS.indexOf(SEAT[b.id]));
  for(const k in byId) delete byId[k];
  users.forEach(u=>byId[u.id]=u);
  if(session&&session.user&&byId[session.user.id]){ session.user=Object.assign(session.user,byId[session.user.id]); }
  users.forEach(ensureChar);
  for(const id in chars) if(!byId[id]){ world.remove(chars[id].root); chars[id].tag.remove(); delete chars[id]; }
  retarget(); render();
}

function render(){
  // summary
  const cnt={}; users.forEach(u=>cnt[u.status]=(cnt[u.status]||0)+1);
  $('#summary').innerHTML=STATUS_KEYS.filter(k=>cnt[k]).map(k=>`<div class="sum"><i style="background:${STATUS[k].color}"></i>${STATUS[k].label}<b>${cnt[k]}</b></div>`).join('');
  const present=users.filter(u=>u.status!=='cuti').length;
  $('#teamCount').textContent=`${present}/${users.length} hadir`;
  $('#sheetTitle').textContent=`Tim · ${present}/${users.length} hadir`;
  // auth area
  const u=me();
  $('#loginBtn').style.display=u?'none':''; $('#userBtn').style.display=u?'':'none'; $('#guest').style.display=u?'none':''; $('#vMe').style.display=u?'':'none';
  $('#mAcc').style.display=isMgr()?'':'none';
  if(u){
    $('#userBtn').innerHTML=`<span class="av" style="background:${u.color}">${esc(u.name[0])}</span>${esc(u.name)}`;
    const mine=$('#mine'); mine.style.display='';
    const noteFocused=document.activeElement&&document.activeElement.id==='myNote';
    if(!noteFocused){
      mine.innerHTML=`<div class="hd"><h3>Status saya</h3>${u.role==='manager'?'<span class="badge">MANAGER</span>':''}</div>
        <div class="grid">${STATUS_KEYS.map(k=>sBtn(k,u.status===k,u)).join('')}</div>
        <input class="note" id="myNote" maxlength="80" placeholder="Catatan (opsional), mis. rapat di rektorat" value="${esc(u.note||'')}">`;
      mine.querySelectorAll('.sbtn').forEach(b=>b.onclick=()=>setStatus(u.id,b.dataset.s,$('#myNote').value));
      $('#myNote').onkeydown=e=>{ if(e.key==='Enter'){ setStatus(u.id,u.status,e.target.value); e.target.blur(); } };
    }
  }else $('#mine').style.display='none';
  // list
  $('#list').innerHTML=users.map(x=>{ const s=STATUS[x.status]||STATUS.kerja;
    return `<div class="row ${selected===x.id?'sel':''}" data-id="${x.id}"><span class="av" style="background:${x.color}">${esc(x.name[0])}</span>
      <div class="meta"><div class="nm">${esc(x.name)}${x.role==='manager'?'<span class="badge">MGR</span>':''}${u&&u.id===x.id?'<span class="badge youb">KAMU</span>':''}</div>
      <div class="sub">${esc(fmtSince(x.updatedAt))}${x.note?' · '+esc(x.note):''}</div></div>
      <span class="chip" style="--c:${s.color}">${s.emoji} ${s.label}</span></div>`; }).join('');
  $('#list').querySelectorAll('.row').forEach(r=>r.onclick=()=>{ openPop(r.dataset.id); focusChar(r.dataset.id); });
  // tags
  for(const x of users){ const c=chars[x.id]; if(!c) continue; const s=STATUS[x.status]||STATUS.kerja;
    c.tag.className='tag'+(u&&u.id===x.id?' me':'')+(OUT.has(x.status)?' away':'')+(selected===x.id?' sel':'');
    c.tag.innerHTML=`<span class="em" style="background:${s.color}">${s.emoji}</span>${x.role==='manager'?'<span class="crown">★</span>':''}${esc(x.name)}`;
    const scr=screens[x.id]; if(scr) scr.emissiveIntensity=x.status==='kerja'?.9:OUT.has(x.status)?0:.15;
  }
  if(selected) renderPop();
}
const sBtn=(k,on,u)=>`<button class="sbtn ${on?'on':''}" data-s="${k}" ${k==='cuti'&&!on&&!canCuti(u)?'disabled title="Cuti hanya bisa kalau tidak hadir di kantor"':''} style="--c:${STATUS[k].color}"><span class="e">${STATUS[k].emoji}</span>${STATUS[k].label}</button>`;

async function setStatus(id,status,note){
  const u=byId[id]; if(!u) return;
  const prev={...u};
  if(status==='cuti'&&!canCuti(u)){ toast(CUTI_MSG,true); return; }
  Object.assign(u,{status,note:String(note||'').slice(0,80),updatedAt:new Date().toISOString(),updatedBy:me()?.name});
  retarget(); render();
  try{ await api('setStatus',{userId:id,status,note:u.note}); if(id!==me()?.id) toast(`${u.name}: ${STATUS[status].label}`); }
  catch(e){ Object.assign(u,prev); retarget(); render(); toast(e.message,true); if(/sesi/i.test(e.message)) logout(true); }
}

/* popover */
function openPop(id){ selected=id; renderPop(); render(); }
function closePop(){ selected=null; $('#pop').style.display='none'; render(); }
function renderPop(){
  const u=byId[selected]; if(!u) return closePop();
  const s=STATUS[u.status]||STATUS.kerja, p=$('#pop');
  p.innerHTML=`<div class="ph"><span class="av" style="background:${u.color}">${esc(u.name[0])}</span><div><div class="pn">${esc(u.name)}</div>
    <div class="ps">${s.emoji} ${s.label} · ${esc(fmtSince(u.updatedAt))}</div></div><button class="x" aria-label="Tutup">×</button></div>
    ${u.note?`<div class="ps">“${esc(u.note)}”</div>`:''}
    ${u.updatedBy&&u.updatedBy!==u.name?`<div class="ps">diatur oleh ${esc(u.updatedBy)}</div>`:''}
    ${canEdit(u.id)?`<div class="grid">${STATUS_KEYS.map(k=>sBtn(k,u.status===k,u)).join('')}</div>`:''}`;
  p.style.display='block';
  p.querySelector('.x').onclick=closePop;
  p.querySelectorAll('.sbtn').forEach(b=>b.onclick=()=>setStatus(u.id,b.dataset.s,u.note));
}
document.addEventListener('pointerdown',e=>{
  if(selected && !e.target.closest('#pop') && !e.target.closest('.tag') && !e.target.closest('.row')) { if(e.target===renderer.domElement) downAt=[e.clientX,e.clientY]; else closePop(); }
  if(!e.target.closest('#menu') && !e.target.closest('#userBtn')) $('#menu').style.display='none';
});
let downAt=null;
renderer.domElement.addEventListener('pointerup',e=>{ if(downAt && Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])<5) closePop(); downAt=null; });

/* modals */
function openModal(id){ $(id).classList.add('open'); const f=$(id).querySelector('input'); if(f) setTimeout(()=>f.focus(),50); }
document.querySelectorAll('.modal').forEach(md=>{ md.addEventListener('click',e=>{ if(e.target===md||e.target.hasAttribute('data-close')) md.classList.remove('open'); }); });
$('#loginBtn').onclick=$('#guestLogin').onclick=()=>{ $('#loginErr').textContent=''; openModal('#mLogin'); };
$('#fLogin').onsubmit=async e=>{
  e.preventDefault(); const f=e.target, b=f.querySelector('[type=submit]'); b.disabled=true; $('#loginErr').textContent='';
  try{ const r=await api('login',{username:f.username.value,password:f.password.value}); session={token:r.token,user:r.user}; store.set('vo_session',session);
       $('#mLogin').classList.remove('open'); f.reset(); toast(`Halo, ${r.user.name}!`); render(); }
  catch(err){ $('#loginErr').textContent=err.message; } finally{ b.disabled=false; }
};
$('#userBtn').onclick=()=>{ const mn=$('#menu'); mn.style.display=mn.style.display==='block'?'none':'block'; };
$('#menu').onclick=e=>{ const k=e.target.dataset.m; if(!k) return; $('#menu').style.display='none';
  if(k==='out') logout(); if(k==='pw'){ $('#pwErr').textContent=''; openModal('#mPw'); } if(k==='acc') openAccounts(); };
async function logout(silent){ try{ if(!silent) await api('logout'); }catch(e){} session=null; store.del('vo_session'); if(silent) toast('Sesi berakhir, silakan masuk lagi',true); render(); }
$('#fPw').onsubmit=async e=>{ e.preventDefault(); const f=e.target;
  try{ await api('changePassword',{oldPassword:f.old.value,newPassword:f.nw.value}); $('#mPw').classList.remove('open'); f.reset(); toast('Password diganti'); }
  catch(err){ $('#pwErr').textContent=err.message; } };

async function openAccounts(){
  $('#accErr').textContent=''; $('#accBody').innerHTML='<tr><td colspan="9" style="color:var(--muted)">Memuat…</td></tr>'; openModal('#mAccDlg');
  try{
    const r=await api('adminListUsers');
    $('#accBody').innerHTML=r.users.map(u=>`<tr data-id="${u.id}">
      <td style="color:var(--muted);font-size:12px">${esc(SEAT[u.id]?.name||u.id)}</td>
      <td><input class="inp" name="name" value="${esc(u.name)}" maxlength="24"></td>
      <td><input class="inp" name="username" value="${esc(u.username)}" maxlength="30"></td>
      <td><select class="inp" name="gender"><option value="L" ${u.gender==='L'?'selected':''}>L</option><option value="P" ${u.gender==='P'?'selected':''}>P</option></select></td>
      <td><select class="inp" name="style">${[['short','Pendek'],['long','Panjang'],['hijab','Hijab']].map(([v,l])=>`<option value="${v}" ${u.style===v?'selected':''}>${l}</option>`).join('')}</select></td>
      <td><input type="color" name="color" value="${esc(u.color)}"></td>
      <td><select class="inp" name="role"><option value="karyawan" ${u.role!=='manager'?'selected':''}>Karyawan</option><option value="manager" ${u.role==='manager'?'selected':''}>Manager</option></select></td>
      <td><input class="inp" name="password" type="text" placeholder="(tetap)" autocomplete="off"></td>
      <td><button class="btn primary" data-save>Simpan</button></td></tr>`).join('');
    $('#accBody').querySelectorAll('[data-save]').forEach(b=>b.onclick=async()=>{
      const tr=b.closest('tr'), q=n=>tr.querySelector(`[name=${n}]`).value; b.disabled=true; $('#accErr').textContent='';
      try{ await api('adminSaveUser',{user:{id:tr.dataset.id,name:q('name'),username:q('username'),gender:q('gender'),style:q('style'),color:q('color'),role:q('role'),password:q('password')}});
        tr.querySelector('[name=password]').value=''; toast('Akun disimpan'); poll(); }
      catch(err){ $('#accErr').textContent=err.message; } finally{ b.disabled=false; }
    });
  }catch(err){ $('#accErr').textContent=err.message; $('#accBody').innerHTML=''; }
}
$('#sheetHandle').onclick=()=>$('#side').classList.toggle('open');

/* ---------- sync ---------- */
let polling=false;
async function poll(){
  if(polling) return; polling=true;
  try{ const r=await api('state'); applyUsers(r.users); $('#syncDot').className='dot'; $('#syncDot').title='Tersinkron'; }
  catch(e){ $('#syncDot').className='dot bad'; $('#syncDot').title='Gagal sinkron: '+e.message; }
  finally{ polling=false; }
}
setInterval(()=>{ if(!document.hidden) poll(); }, CONFIG.POLL_MS);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) poll(); });

// demo: teman kantor "hidup" — status acak tiap ±20 detik
if(DEMO){
  $('#demo').style.display='block';
  $('#demoHint').style.display='block';
  $('#demoHint').innerHTML='Mode demo: username = nama meja huruf kecil (mis. <b>thareq</b> untuk manager, <b>ana</b>), password <b>demo</b>.';
  setInterval(()=>{
    const db=demoDb(); const pool=db.users.filter(u=>!session||u.id!==session.user.id); const u=pool[Math.floor(Math.random()*pool.length)];
    const w=['kerja','kerja','kerja','istirahat','ngemil','pingpong','ngobrol','rapat','keluar']; let s; do{ s=w[Math.floor(Math.random()*w.length)]; }while(s===u.status);
    u.status=s; u.note=''; u.updatedAt=new Date().toISOString(); u.updatedBy=u.name; demoSave(db); poll();
  }, 20000);
}

/* ===================== CAMERA ===================== */
let camAnim=null, view='iso';
function viewPose(v){
  const a=camera.aspect, tgt=new THREE.Vector3(0,0,0); let dir, dist;
  if(v==='top'){ if(a>=1){ dir=new THREE.Vector3(-.02,1,0); dist=33*Math.max(1,1.75/a); } else { dir=new THREE.Vector3(0,1,.02); dist=Math.max(42, 11/(a*.55)); } }
  else { if(a>=1){ dir=new THREE.Vector3(-.62,.78,.18); dist=35*Math.max(1,1.8/a); } else { dir=new THREE.Vector3(.12,.82,.58); dist=Math.max(36,12/(a*.55)); } }
  if(innerWidth>820 && a>=1) tgt.z += 0; // panel offset handled by setViewOffset
  return {pos:tgt.clone().add(dir.normalize().multiplyScalar(dist)), tgt};
}
function flyTo(pos,tgt,dur=.9){ camAnim={p0:camera.position.clone(),t0:controls.target.clone(),p1:pos,t1:tgt,k:0,dur}; }
function setView(v,instant){
  view=v; document.querySelectorAll('#views [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  if(v==='me'){ const u=me(); if(u) focusChar(u.id); return; }
  const p=viewPose(v); if(instant){ camera.position.copy(p.pos); controls.target.copy(p.tgt); } else flyTo(p.pos,p.tgt);
}
function focusChar(id){
  const c=chars[id]; const seat=SEAT[id]; if(!c&&!seat) return;
  const t=(c&&!c.away)?c.pos.clone():new THREE.Vector3(mx(seat.chair[0]),0,mz(seat.chair[1]));
  const off=camera.position.clone().sub(controls.target).normalize().multiplyScalar(13);
  flyTo(t.clone().add(off),t);
}
document.querySelectorAll('#views [data-v]').forEach(b=>b.onclick=()=>setView(b.dataset.v));
function layout(){
  renderer.setSize(innerWidth,innerHeight); camera.aspect=innerWidth/innerHeight;
  // shift the picture left so the side panel doesn't cover the office
  if(innerWidth>820) camera.setViewOffset(innerWidth,innerHeight,170,0,innerWidth,innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize',layout);

/* ===================== LORONG: layar info, NPC mahasiswa, kucing ===================== */
let screenCtx, screenTex, screenPage=-1;
const SCREEN_PAGES=[
  ['Jadwal Kuliah','Senin – Jumat','07.30 – 16.30','Cek jadwal per program studi'],
  ['Pengumuman','Pendaftaran wisuda dibuka','Seminar & sidang skripsi','Lihat papan pengumuman'],
  ['Layanan Loket','Surat aktif kuliah','Legalisir & transkrip','Silakan ke loket'],
];
function drawScreen(i){
  const g=screenCtx, W=512, H=320, pg=SCREEN_PAGES[i];
  g.fillStyle='#10233f'; g.fillRect(0,0,W,H);
  g.fillStyle='#ffb547'; g.fillRect(0,0,W,54);
  g.fillStyle='#2b1a00'; g.font='700 26px sans-serif'; g.fillText('INFORMASI KAMPUS',18,36);
  g.fillStyle='#ffffff'; g.font='700 34px sans-serif'; g.fillText(pg[0],24,112);
  g.fillStyle='#bcd3f5'; g.font='500 26px sans-serif'; g.fillText(pg[1],24,164); g.fillText(pg[2],24,204);
  g.fillStyle='#4cc38a'; g.fillRect(24,236,W-48,3);
  g.fillStyle='#8fb0e0'; g.font='500 22px sans-serif'; g.fillText(pg[3],24,278);
  for(let k=0;k<3;k++){ g.fillStyle=k===i?'#ffb547':'#2c466f'; g.beginPath(); g.arc(W-70+k*22,298,6,0,7); g.fill(); }
  screenTex.needsUpdate=true; screenPage=i;
}
function buildCorridor(){
  const wx=mx(440), len=758*S, cz=mz(379);
  const wm=new THREE.MeshStandardMaterial({color:'#e9e2d4',transparent:true,opacity:.16,roughness:.9,depthWrite:false});
  const w=new THREE.Mesh(new THREE.BoxGeometry(.1,2.2,len),wm); w.position.set(wx-.05,1.1,cz); world.add(w);
  box(world,.12,.05,len,'#a3998a',wx-.05,.025,cz,{cast:false});
  const c=document.createElement('canvas'); c.width=512; c.height=320; screenCtx=c.getContext('2d');
  screenTex=new THREE.CanvasTexture(c); screenTex.encoding=THREE.sRGBEncoding; drawScreen(0);
  const sm=new THREE.MeshBasicMaterial({map:screenTex}), sz=mz(LOKET_Y), sx=wx+.01;
  box(world,.05,.8,1.3,'#15171c',sx,1.45,sz);
  const p1=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.75),sm); p1.rotation.y=Math.PI/2; p1.position.set(sx+.03,1.45,sz); world.add(p1);
  const p2=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.75),sm); p2.rotation.y=-Math.PI/2; p2.position.set(sx-.03,1.45,sz); world.add(p2);
}
const LOKET_Y=512;
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)];

/* ---------- NPC mahasiswa ---------- */
const npcs=[]; let npcTimer=2;
const SHIRTS=['#e5e7eb','#60a5fa','#34d399','#f472b6','#fbbf24','#a78bfa','#f87171','#94a3b8','#2dd4bf','#fb923c'];
const SKINS=['#c98e62','#b97a50','#d9a37a','#a86b45','#e0b48c'];
function spawnNpc(frac){
  if(npcs.length>=7) return;
  const down=Math.random()<.5, dir=down?1:-1;
  const gender=Math.random()<.5?'L':'P';
  const u={gender, style:gender==='P'?(Math.random()<.35?'hijab':'long'):'short', color:pick(SHIRTS)};
  const mesh=makeCharMesh(u,{skin:pick(SKINS),style:u.style});
  if(Math.random()<.7) box(mesh.torso,.3,.34,.12,pick(['#2d3648','#7c2d12','#1e3a5f','#3f3f46']),0,.26,-.18);
  const yTop=6, yBot=752, y0=down?yTop:yBot, y1=down?yBot:yTop;
  const startY=frac==null?y0:y0+(y1-y0)*frac;
  const lane=rnd(458,500), stops=[];
  if(Math.random()<.55) stops.push({y:rnd(492,530),x:rnd(494,500),rot:Math.PI/2,anim:'stand',dwell:rnd(5,12)});     // di loket
  if(Math.random()<.5)  stops.push({y:rnd(496,528),x:rnd(458,463),rot:-Math.PI/2,anim:'lookscreen',dwell:rnd(6,12)}); // lihat layar
  if(Math.random()<.25) stops.push({y:rnd(60,700),x:rnd(462,498),rot:rnd(-3,3),anim:'phone',dwell:rnd(3,7)});
  const wp=stops.filter(s=>(s.y-startY)*dir>0).sort((a,b)=>(a.y-b.y)*dir)
    .map(s=>({x:mx(s.x),z:mz(s.y),rot:s.rot,anim:s.anim,dwell:s.dwell}));
  wp.push({x:mx(lane),z:mz(y1)});
  const n=Object.assign(mesh,{seed:Math.random()*10,rot:down?0:Math.PI,anim:'walk',speed:rnd(1.1,1.7),wp,wait:0});
  n.pos=n.root.position; n.pos.set(mx(lane),0,mz(startY)); n.root.rotation.y=n.rot;
  n.fm=[]; n.root.traverse(o=>{ if(o.isMesh){ o.material=o.material.clone(); o.material.transparent=true; n.fm.push(o.material); } });
  n.fade=frac==null?0:1; n.y0=y0; n.y1=y1;
  world.add(n.root); npcs.push(n);
}
function updateNpcs(dt,t){
  npcTimer-=dt; if(npcTimer<=0){ spawnNpc(); npcTimer=rnd(3,8); }
  for(let i=npcs.length-1;i>=0;i--){ const n=npcs[i];
    if(n.wait>0){ n.wait-=dt; if(n.wait<=0){ n.wp.shift(); n.anim='walk'; } }
    else if(n.wp.length){
      const wp=n.wp[0], dx=wp.x-n.pos.x, dz=wp.z-n.pos.z, d=Math.hypot(dx,dz), st=n.speed*dt;
      if(d<=st){ n.pos.x=wp.x; n.pos.z=wp.z; if(wp.dwell){ n.wait=wp.dwell; n.anim=wp.anim; n.rot=wp.rot; } else n.wp.shift(); }
      else { n.pos.x+=dx/d*st; n.pos.z+=dz/d*st; n.rot=Math.atan2(dx,dz); n.anim='walk'; }
    }
    if(!n.wp.length){ world.remove(n.root); npcs.splice(i,1); continue; }
    n.root.rotation.y=lerpAngle(n.root.rotation.y,n.rot,1-Math.exp(-dt*9));
    { const e=Math.min(Math.abs(mz(n.y0)-n.pos.z),Math.abs(mz(n.y1)-n.pos.z))/S/60; const o=Math.max(0,Math.min(1,e)); n.fm.forEach(mm=>{ mm.opacity=o; mm.depthWrite=o>.98; }); }
    setPose(n,n.anim,t);
  }
  const pg=Math.floor(t/6)%SCREEN_PAGES.length; if(pg!==screenPage) drawScreen(pg);
}

/* ---------- Kucing (voxel, hitam-putih) ---------- */
function makeCat(){
  const root=new THREE.Group(), body=new THREE.Group(); root.add(body);
  const K='#0b0b0e', W='#f4f4f4', PK='#e8a0b0'; root.scale.setScalar(1.3);
  const torso=new THREE.Group(); torso.position.set(0,.2,0); body.add(torso);
  box(torso,.17,.17,.36,K,0,0,0); box(torso,.1,.1,.1,W,0,-.03,.17); box(torso,.1,.02,.2,W,0,-.085,.05,{cast:false});
  const head=new THREE.Group(); head.position.set(0,.1,.22); torso.add(head);
  box(head,.18,.16,.15,K,0,.04,0); box(head,.1,.07,.04,W,0,-.01,.09,{cast:false}); box(head,.03,.025,.02,PK,0,.02,.108,{cast:false});
  for(const s of [1,-1]){ box(head,.035,.035,.01,'#e3c93c',.05*s,.07,.076,{cast:false}); box(head,.05,.07,.04,K,.065*s,.15,-.02); box(head,.025,.04,.02,PK,.065*s,.15,.0,{cast:false}); }
  const tail=new THREE.Group(); tail.position.set(0,.04,-.18); torso.add(tail);
  box(tail,.05,.05,.2,K,0,.0,-.09); box(tail,.05,.05,.06,W,0,.0,-.21);
  const legs=[];
  for(const [x,z] of [[.06,.13],[-.06,.13],[.06,-.13],[-.06,-.13]]){
    const lg=new THREE.Group(); lg.position.set(x,.18,z); lg.userData.z=z; body.add(lg);
    box(lg,.06,.16,.07,K,0,-.08,0); box(lg,.065,.035,.09,W,0,-.175,.01); legs.push(lg);
  }
  return {root,body,torso,head,tail,legs};
}
function setCatPose(c,anim,t){
  const {torso,head,tail,legs,body}=c, sd=c.seed;
  body.position.set(0,0,0); torso.position.set(0,.2,0); torso.rotation.set(0,0,0); torso.scale.set(1,1,1);
  head.position.set(0,.1,.22); head.rotation.set(0,0,0); tail.position.set(0,.04,-.18); tail.rotation.set(0,0,0);
  legs.forEach(l=>{ l.visible=true; l.rotation.set(0,0,0); l.scale.set(1,1,1); l.position.set(l.position.x,.18,l.userData.z); });
  if(anim==='walk'||anim==='run'){
    const f=anim==='run'?17:10, a=anim==='run'?1.0:.6, s=Math.sin(t*f);
    legs[0].rotation.x=s*a; legs[3].rotation.x=s*a; legs[1].rotation.x=-s*a; legs[2].rotation.x=-s*a;
    if(anim==='run'){ torso.rotation.x=Math.sin(t*f)*.1; body.position.y=Math.abs(Math.cos(t*f))*.05; tail.rotation.x=-.15; head.rotation.x=.1; }
    else { body.position.y=Math.abs(Math.cos(t*f))*.01; tail.rotation.x=-.55+Math.sin(t*3+sd)*.15; tail.rotation.y=Math.sin(t*2)*.2; head.rotation.y=Math.sin(t*1.5+sd)*.15; }
  }else if(anim==='sit'){
    torso.rotation.x=-.75; torso.position.set(0,.2,-.1); head.rotation.x=.75; head.rotation.y=Math.sin(t*.5+sd)*.5;
    legs[0].position.z=.08; legs[1].position.z=.08;
    for(const k of [2,3]){ legs[k].position.y=.1; legs[k].position.z=-.12; legs[k].rotation.x=-1.4; legs[k].scale.set(1,.7,1); }
    tail.position.set(0,.02,-.2); tail.rotation.x=.85; tail.rotation.y=Math.sin(t*1.6+sd)*.35;
  }else if(anim==='sleep'){
    body.position.y=-.09; legs.forEach(l=>l.visible=false);
    torso.scale.set(1.05,.85+.04*Math.sin(t*1.8+sd),.85); head.position.set(.02,.04,.2); head.rotation.x=.55; head.rotation.z=.35;
    tail.rotation.y=1.6; tail.position.set(.06,.0,-.15);
  }
}
const cat=Object.assign(makeCat(),{seed:3.7,rot:0,anim:'sit',state:'rest',timer:4,speed:0,target:null,after:'sit'});
cat.pos=cat.root.position;
const CAT_SLEEP=[[457,300],[503,640],[458,90],[503,420]];
function catNext(){
  const r=Math.random(), cz=cat.pos.z;
  const randPt=far=>{ let z=cz+rnd(-far,far); z=Math.min(mz(735),Math.max(mz(25),z)); return {x:mx(rnd(452,508)),z}; };
  if(r<.3){ cat.state='go'; cat.speed=.75; cat.anim='walk'; cat.target=randPt(9); cat.after='sit'; }
  else if(r<.48){ cat.state='go'; cat.speed=3.4; cat.anim='run'; cat.target=randPt(14); cat.after='sit'; }
  else if(r<.72){ cat.state='rest'; cat.anim='sit'; cat.timer=rnd(8,22); }
  else { const sp=pick(CAT_SLEEP); cat.state='go'; cat.speed=.8; cat.anim='walk'; cat.target={x:mx(sp[0]),z:mz(sp[1])}; cat.after='sleep'; }
}
function updateCat(dt,t){
  if(cat.state==='rest'){ cat.timer-=dt; if(cat.timer<=0) catNext(); }
  else if(cat.target){
    const dx=cat.target.x-cat.pos.x, dz=cat.target.z-cat.pos.z, d=Math.hypot(dx,dz), st=cat.speed*dt;
    if(d<=st){ cat.pos.x=cat.target.x; cat.pos.z=cat.target.z; cat.target=null; cat.state='rest'; cat.anim=cat.after;
      cat.timer=cat.after==='sleep'?rnd(25,55):rnd(8,20); cat.rot=rnd(-3,3); }
    else { cat.pos.x+=dx/d*st; cat.pos.z+=dz/d*st; cat.rot=Math.atan2(dx,dz); }
  }
  cat.root.rotation.y=lerpAngle(cat.root.rotation.y,cat.rot,1-Math.exp(-dt*8));
  setCatPose(cat,cat.anim,t);
}
function initLife(){
  world.add(cat.root); cat.pos.set(mx(480),0,mz(380));
  [.15,.4,.65].forEach(f=>spawnNpc(f));
}
function updateLife(dt,t){ updateNpcs(dt,t); updateCat(dt,t); }

/* ===================== LOOP ===================== */
const tmp=new THREE.Vector3(); const roomEls=[];
const clock=new THREE.Clock();
const SPEED=1.5;
function tick(){
  requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),.05), t=clock.elapsedTime;
  if(camAnim){ camAnim.k=Math.min(1,camAnim.k+dt/camAnim.dur); const e=1-Math.pow(1-camAnim.k,3);
    camera.position.lerpVectors(camAnim.p0,camAnim.p1,e); controls.target.lerpVectors(camAnim.t0,camAnim.t1,e); if(camAnim.k>=1) camAnim=null; }
  controls.target.x=THREE.MathUtils.clamp(controls.target.x,-8,6); controls.target.z=THREE.MathUtils.clamp(controls.target.z,-12,12); controls.target.y=0;
  controls.update();

  let pingers=[];
  for(const id in chars){ const c=chars[id];
    if(c.path.length){
      const wp=c.path[0], dx=wp.x-c.pos.x, dz=wp.z-c.pos.z, d=Math.hypot(dx,dz), st=SPEED*dt;
      if(d<=st){ c.pos.x=wp.x; c.pos.z=wp.z; c.path.shift();
        if(!c.path.length){ const tg=c.target; if(tg.hidden){ c.away=true; c.root.visible=false; } else { c.anim=tg.anim; c.rot=tg.rot; } } }
      else { c.pos.x+=dx/d*st; c.pos.z+=dz/d*st; c.rot=Math.atan2(dx,dz); c.anim='walk'; }
    }
    c.root.rotation.y=lerpAngle(c.root.rotation.y,c.rot,1-Math.exp(-dt*10));
    if(c.root.visible) setPose(c,c.anim,t);
    if(c.anim==='pingpong'&&!c.path.length) pingers.push(c);
    // tag
    const u=byId[id]; let anchor;
    if(c.away||!c.root.visible){ const s=SEAT[id]; anchor=tmp.set(mx(s.desk[0]),1.15,mz(s.desk[1])); }
    else anchor=tmp.set(c.pos.x, SIT.has(c.anim)?1.55:1.72, c.pos.z);
    anchor.project(camera);
    if(anchor.z>1||!u){ c.tag.style.display='none'; continue; }
    c.tag.style.display='';
    c.tag.style.transform=`translate(${(anchor.x*.5+.5)*innerWidth}px,${(-anchor.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`;
    if(selected===id){ const p=$('#pop'); if(innerWidth>820){ p.style.left=Math.min(innerWidth-262,Math.max(12,(anchor.x*.5+.5)*innerWidth-125))+'px'; p.style.top=Math.max(70,(-anchor.y*.5+.5)*innerHeight+14)+'px'; } }
  }
  updateLife(dt,t);
  // ping-pong ball
  if(pingers.length){ ball.visible=true; const a={x:mx(545),z:mz(63)}, b={x:mx(629),z:mz(63)}, ph=(t*.9)%2, k=ph<1?ph:2-ph;
    ball.position.set(a.x+(b.x-a.x)*k, .8+Math.abs(Math.sin(k*Math.PI*2))*.35, a.z+Math.sin(t*1.3)*.25); }
  else ball.visible=false;
  // room labels
  for(const r of roomEls){ tmp.set(r.x,.05,r.z).project(camera); r.el.style.display=tmp.z>1?'none':''; r.el.style.transform=`translate(${(tmp.x*.5+.5)*innerWidth}px,${(-tmp.y*.5+.5)*innerHeight}px) translate(-50%,-50%)`; }
  renderer.render(scene,camera);
}

/* clock */
function updClock(){ const d=new Date(); $('#clock').textContent=d.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
  $('#date').textContent=d.toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'}); }
setInterval(updClock,10000); updClock();

/* ===================== BOOT ===================== */
buildOffice(); buildGrid();
for(const [name,x,y] of ROOMS){ const el=document.createElement('div'); el.className='room'; el.textContent=name; $('#labels').appendChild(el); roomEls.push({el,x:mx(x),z:mz(y)}); }
initLife(); layout(); setView('iso',true); tick();
poll().finally(()=>{ $('#loading').style.opacity=0; setTimeout(()=>$('#loading').remove(),400); });
render();