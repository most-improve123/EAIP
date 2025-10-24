// ---------- Helpers ----------
const ipInput  = document.getElementById('ip');
const statusEl = document.getElementById('status');
const distEl   = document.getElementById('dist');
const badgeEl  = document.getElementById('badge');
const mstateEl = document.getElementById('mstate');

const btnRight = document.getElementById('btnRight');
const btnLeft  = document.getElementById('btnLeft');
const btnStop  = document.getElementById('btnStop');
const btnAuto  = document.getElementById('btnAuto');

function base(){ return (localStorage.getItem('arduino_base')||'').replace(/\/+$/,''); }
function setBase(v){ const clean=v.replace(/\/+$/,''); localStorage.setItem('arduino_base',clean); ipInput.value=clean; }

function setActive(el, on){ el.classList.toggle('is-active', !!on); }
function syncMotorUI(which){
  setActive(btnRight, which==='right');
  setActive(btnLeft,  which==='left');
  setActive(btnStop,  which==='stop');
}

// === NUEVO: sincroniza colores del botón Sensor (ON verde / OFF rojo)
function syncSensorUI(isOn){
  btnAuto.classList.toggle('is-on',  !!isOn);
  btnAuto.classList.toggle('is-off', !isOn);
}
function syncAutoUI(isOn){ syncSensorUI(isOn); }

function updateBadge(v){
  if (v==null || isNaN(v)){ badgeEl.textContent='Sin datos'; badgeEl.className='pill pill-warn'; return; }
  if (v>=10 && v<20){ badgeEl.textContent='Rango: DERECHA (10–20 cm)'; badgeEl.className='pill pill-ok'; }
  else if (v>=20 && v<=30){ badgeEl.textContent='Rango: IZQUIERDA (20–30 cm)'; badgeEl.className='pill pill-ok'; }
  else { badgeEl.textContent='Fuera de rango (STOP)'; badgeEl.className='pill pill-danger'; }
}

async function call(path){
  const b=base(); if(!b) throw new Error('Configura la IP del Arduino');
  const r=await fetch(b+path,{method:'GET'}); if(!r.ok) throw new Error('HTTP '+r.status);
  const t=await r.text(); try{ return JSON.parse(t); }catch{ return t; }
}

async function refresh(){
  try{
    const s=await call('/api/state');
    mstateEl.textContent=`Motor: ${s.motor||'—'} | Autopilot: ${s.autopilot?'ON':'OFF'}`;
    syncMotorUI(s.motor);
    syncSensorUI(s.autopilot);
  }catch(e){}

  try{
    const d=await call('/api/sensor');
    const v=(typeof d.distance_cm==='number')?d.distance_cm:null;
    distEl.textContent=(v==null)?'—':v.toFixed(1);
    updateBadge(v);
  }catch(e){ statusEl.textContent='Error leyendo sensor: '+e.message; }
}

// ---------- Eventos ----------
document.getElementById('btnSave').onclick=()=>{ if(ipInput.value.trim()){ setBase(ipInput.value.trim()); statusEl.textContent='IP guardada.'; } };

document.getElementById('btnTest').onclick=async()=>{ try{ const s=await call('/api/state'); statusEl.textContent='OK → '+JSON.stringify(s); syncMotorUI(s.motor); syncSensorUI(s.autopilot); await refresh(); }catch(e){ statusEl.textContent='Falla: '+e.message; } };

// === NUEVO: DERECHA con TOGGLE (derecha ↔ stop) y rojo neón en activo
btnRight.onclick = async () => {
  try{
    const s = await call('/api/state');
    if (s.motor === 'right'){
      await call('/api/motor/stop');
      setActive(btnRight,false); setActive(btnStop,true);
    }else{
      await call('/api/motor/right');
      setActive(btnRight,true); setActive(btnLeft,false); setActive(btnStop,false);
    }
    await refresh();
  }catch(e){ statusEl.textContent='Error: '+e.message; }
};

// === NUEVO: IZQUIERDA con TOGGLE (izquierda ↔ stop) y rojo neón en activo
btnLeft.onclick = async () => {
  try{
    const s = await call('/api/state');
    if (s.motor === 'left'){
      await call('/api/motor/stop');
      setActive(btnLeft,false); setActive(btnStop,true);
    }else{
      await call('/api/motor/left');
      setActive(btnLeft,true); setActive(btnRight,false); setActive(btnStop,false);
    }
    await refresh();
  }catch(e){ statusEl.textContent='Error: '+e.message; }
};

// STOP normal (resalta amarillo mientras esté en stop)
btnStop.onclick = async () => {
  try{ await call('/api/motor/stop'); setActive(btnStop,true); setActive(btnRight,false); setActive(btnLeft,false); await refresh(); }
  catch(e){ statusEl.textContent='Error: '+e.message; }
};

// === NUEVO: SENSOR con TOGGLE (ON→verde / OFF→rojo)
btnAuto.onclick = async () => {
  try{
    const s = await call('/api/state');
    if (s.autopilot){ await call('/api/autopilot/off'); syncSensorUI(false); }
    else            { await call('/api/autopilot/on');  syncSensorUI(true);  }
  }catch(_){}
  await refresh();
};

// ---------- Init ----------
ipInput.value=base();
setInterval(refresh,1000);
