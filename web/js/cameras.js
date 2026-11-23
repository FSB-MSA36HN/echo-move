
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => window.EchoAlerts ? EchoAlerts.esc(s) : String(s);
  const STATE = {
    online: ['Running', '#10b981'], connecting: ['Connecting', '#f59e0b'],
    reconnecting: ['Signal lost — retrying', '#ef4444'], stalled: ['Stalled', '#f59e0b'],
    stopped: ['Stopped', '#64748b'], idle: ['Idle', '#64748b'],
  };
  const C = {active: false, selected: null, ws: null, timer: null, list: []};

  function box() { return $('camBox'); }

  function offline() {
    box().innerHTML = `<div class="hint feature-guide">
      <b>Cameras — server-side stream monitor</b>
      <ul>
        <li>Shows an MJPEG grid of backend-managed cameras (RTSP / USB / file).</li>
        <li>Click a camera to drive the <b>3D worker</b>.</li>
        <li>The <b>⚙</b> button opens hazard zones and alert-rule config.</li>
        <li>Backend must be online. If disconnected, click retry below.</li>
      </ul>
      <div class="guide-actions"><button class="b" id="camRetry">↻ Retry connection</button></div>
    </div>`;
    $('camRetry').onclick = () => EchoBackend.connect().then(render);
  }

  function empty() {
    box().innerHTML = `<div class="hint feature-guide">
      <b>No cameras on the server</b>
      <ul>
        <li>This panel lists cameras configured on the backend, alongside the live feed.</li>
        <li>Set <code>ECHO_CAMERAS</code> then restart the backend.</li>
        <li>Example: <code>ECHO_CAMERAS="kho=rtsp://user:pass@192.168.1.10:554/stream1,cong=0"</code></li>
        <li>Source: RTSP/HTTP URL, USB webcam index (0, 1…), or a video file path.</li>
      </ul>
    </div>`;
  }

  function card(cam) {
    const [txt, col] = STATE[cam.state] || [cam.state, '#64748b'];
    const sel = C.selected === cam.id ? ' sel' : '';
    return `<div class="cam${sel}" data-id="${esc(cam.id)}">
      <div class="camimg"><img alt="${esc(cam.id)}" data-src="${esc(EchoBackend.url('/api/cameras/' + encodeURIComponent(cam.id) + '/stream'))}">
        <svg class="zdraw" viewBox="0 0 1 1" preserveAspectRatio="none"></svg></div>
      <div class="camh"><b>${esc(cam.id)}</b><span style="color:${col}">● ${txt}</span>
        <button class="b sm" data-cfg="${esc(cam.id)}" title="Hazard zones & alert rules">⚙</button></div>
      <div class="camm" data-meta>${meta(cam)}</div>
    </div>`;
  }

  function meta(cam) {
    const q = cam.quality != null ? ` · IQA ${Math.round(cam.quality)}` : '';
    const err = cam.error ? ` · <span style="color:#ef4444">${esc(cam.error)}</span>` : '';
    const z = (cam.zones || []).length ? ` · ${cam.zones.length} zones` : '';
    const off = (cam.disabled_rules || []).length ? ` · disabled ${cam.disabled_rules.map(esc).join(', ')}` : '';
    return `${esc(cam.source)}<br>${cam.fps} FPS · ${cam.persons} people${q}${z}${off} · reconnects ${cam.reconnects}${err}`;
  }

  
  const RULE_NAMES = {FALL: 'Fall', STANDING: 'Standing', SQUAT: 'Squat', STOOP: 'Stoop',
    PARTIAL: 'PARTIAL'};
  const ED = {id: null, zones: [], disabled: [], rules: [], drawing: null};

  async function openEditor(id) {
    let cfg;
    try { cfg = await EchoBackend.json('/api/cameras/' + encodeURIComponent(id) + '/config'); }
    catch (e) { return; }
    Object.assign(ED, {id, zones: cfg.zones, disabled: cfg.disabled_rules, rules: cfg.rules, drawing: null});
    paintEditor();
  }

  function closeEditor() {
    ED.id = null; ED.drawing = null;
    const p = $('camCfg'); if (p) p.remove();
    paintSvg();
  }

  function paintEditor() {
    let p = $('camCfg');
    if (!p) { p = document.createElement('div'); p.id = 'camCfg'; p.className = 'card camcfg'; box().appendChild(p); }
    const zones = ED.zones.map((z, i) => `<div class="zrow"><input data-zn="${i}" value="${esc(z.name)}" maxlength="40">
        <label>dwell <input data-zd="${i}" type="number" min="0" step="0.5" value="${z.dwell_s}"> s</label>
        <span class="evm">${z.points.length} points</span><button class="b sm" data-zx="${i}">✕</button></div>`).join('')
      || '<div class="evm">No zones yet.</div>';
    const rules = ED.rules.map(r => `<label class="rule"><input type="checkbox" data-rule="${r}" ${ED.disabled.includes(r) ? '' : 'checked'}> ${esc(RULE_NAMES[r] || r)}</label>`).join('');
    const drawing = ED.drawing
      ? `<div class="hint">Click the camera image <b>${esc(ED.id)}</b> to add points (${ED.drawing.length} points).
           <button class="b sm" id="zDone" ${ED.drawing.length < 3 ? 'disabled' : ''}>✓ Finish zone</button>
           <button class="b sm" id="zCancel">Cancel</button></div>`
      : '<button class="b sm" id="zNew">✏️ Draw new zone</button>';
    p.innerHTML = `<h4>⚙ Camera ${esc(ED.id)} — hazard zones & alert rules</h4>
      ${zones}${drawing}
      <div class="rules">${rules}</div>
      <div><button class="b" id="cfgSave">💾 Save</button> <button class="b" id="cfgClose">Close</button>
        <span class="evm" id="cfgMsg"></span></div>`;
    p.querySelectorAll('[data-zn]').forEach(el => { el.oninput = () => { ED.zones[el.dataset.zn].name = el.value; }; });
    p.querySelectorAll('[data-zd]').forEach(el => { el.oninput = () => { ED.zones[el.dataset.zd].dwell_s = +el.value || 0; }; });
    p.querySelectorAll('[data-zx]').forEach(el => { el.onclick = () => { ED.zones.splice(+el.dataset.zx, 1); paintEditor(); }; });
    p.querySelectorAll('[data-rule]').forEach(el => {
      el.onchange = () => {
        ED.disabled = ED.disabled.filter(r => r !== el.dataset.rule);
        if (!el.checked) ED.disabled.push(el.dataset.rule);
      };
    });
    if ($('zNew')) $('zNew').onclick = () => { ED.drawing = []; paintEditor(); };
    if ($('zCancel')) $('zCancel').onclick = () => { ED.drawing = null; paintEditor(); };
    if ($('zDone')) $('zDone').onclick = () => {
      ED.zones.push({name: 'Zone ' + (ED.zones.length + 1), points: ED.drawing, dwell_s: 1});
      ED.drawing = null; paintEditor();
    };
    $('cfgClose').onclick = closeEditor;
    $('cfgSave').onclick = save;
    paintSvg();
  }

  function paintSvg() {
    box().querySelectorAll('.cam').forEach(el => {
      const svg = el.querySelector('.zdraw');
      const on = el.dataset.id === ED.id;
      el.classList.toggle('editing', on && !!ED.drawing);
      if (!svg) return;
      if (!on) { svg.innerHTML = ''; return; }
      const poly = pts => pts.map(p => p.join(',')).join(' ');
      svg.innerHTML = ED.zones.map(z => `<polygon points="${poly(z.points)}" class="zp"/>`).join('') +
        (ED.drawing ? `<polyline points="${poly(ED.drawing)}" class="zn"/>` +
          ED.drawing.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r=".008" class="zc"/>`).join('') : '');
    });
  }

  async function save() {
    const msg = $('cfgMsg');
    try {
      await EchoBackend.json('/api/cameras/' + encodeURIComponent(ED.id) + '/config', {
        method: 'PUT', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({zones: ED.zones, disabled_rules: ED.disabled}),
      });
      msg.textContent = '✓ Saved — applied now';
      msg.style.color = '#10b981';
      refresh();
    } catch (e) { msg.textContent = 'Error: ' + e.message; msg.style.color = '#ef4444'; }
  }

  function addPoint(el, ev) {
    const r = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
    ED.drawing.push([+x.toFixed(4), +y.toFixed(4)]);
    paintEditor();
  }

  async function refresh() {
    if (!C.active) return;
    if (!EchoBackend.online) { offline(); return; }
    let cams;
    try { cams = await EchoBackend.json('/api/cameras'); } catch (e) { offline(); return; }
    const ids = cams.map(c => c.id).join('|');
    if (ids !== C.list.map(c => c.id).join('|') || !box().querySelector('.camgrid, .hint')) {
      C.list = cams;
      if (!cams.length) { empty(); return; }
      box().innerHTML = `<div class="camtip">Choose a camera to drive the 3D worker · ⚙ zones / rules</div>
        <div class="camgrid">${cams.map(card).join('')}</div>`;
      box().querySelectorAll('.cam').forEach(el => {
        el.onclick = ev => {
          const cfg = ev.target.closest('[data-cfg]');
          if (cfg) { ev.stopPropagation(); openEditor(cfg.dataset.cfg); return; }
          if (ED.drawing && ED.id === el.dataset.id && ev.target.closest('.camimg')) {
            addPoint(el.querySelector('.camimg'), ev); return;
          }
          select(el.dataset.id);
        };
      });
      streams(true);
      if (ED.id) paintEditor();
    } else {
      C.list = cams;
      cams.forEach(cam => {
        const el = box().querySelector(`.cam[data-id="${CSS.escape(cam.id)}"]`);
        if (!el) return;
        const [txt, col] = STATE[cam.state] || [cam.state, '#64748b'];
        el.querySelector('.camh span').textContent = '● ' + txt;
        el.querySelector('.camh span').style.color = col;
        el.querySelector('[data-meta]').innerHTML = meta(cam);
      });
    }
  }

  function streams(on) {
    box().querySelectorAll('.camimg img').forEach(img => {
      if (on) { if (!img.getAttribute('src')) img.src = img.dataset.src; }
      else img.removeAttribute('src');
    });
  }

  function activate() {
    if (C.active) { refresh(); return; }
    C.active = true;
    render();
    C.timer = setInterval(refresh, 3000);
  }

  function select(id) {
    if (C.selected === id) { release(); return; }
    release();
    C.selected = id;
    box().querySelectorAll('.cam').forEach(el => el.classList.toggle('sel', el.dataset.id === id));
    const url = EchoBackend.base.replace(/^http/, 'ws') + '/ws/camera/' + encodeURIComponent(id);
    try { C.ws = new WebSocket(url); } catch (e) { return; }
    C.ws.onmessage = e => {
      let d; try { d = JSON.parse(e.data); } catch (err) { return; }
      if (d.error || !window.EchoApp) return;
      EchoApp.drive(d, id);
    };
    C.ws.onclose = () => { if (C.selected === id) release(); };
  }

  function release() {
    const ws = C.ws;
    C.ws = null; C.selected = null;
    if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} }
    box().querySelectorAll('.cam.sel').forEach(el => el.classList.remove('sel'));
    if (window.EchoApp) EchoApp.release();
  }

  function render() {
    C.list = [];
    refresh();
  }

  document.addEventListener('echo:dashboard', activate);
  document.addEventListener('visibilitychange', () => {
    if (!C.active) return;
    if (document.hidden) streams(false);
    else streams(true);
  });
  if (window.EchoBackend) EchoBackend.on('status', () => { if (C.active) render(); });
  
  if (document.getElementById('camBox')) activate();
})();
