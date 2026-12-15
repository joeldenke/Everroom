// The lab's panel: a bottom sheet with tabs for shape (β), pose, Filament layers, light and debug views.
export function buildUI(o) {
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const sheet = el('div', 'sheet');
  const head = el('div', 'sheet-head');
  const title = el('div', 'title', `<b>Vela</b><span>stjärnkartläggare · PBR-labb</span>`);
  const toggle = el('button', 'toggle', 'Panel');
  head.append(title, toggle);
  const tabs = el('div', 'tabs');
  const body = el('div', 'sheet-body');
  sheet.append(head, tabs, body);
  document.body.append(sheet);
  const views = el('div', 'views');
  for (const [id, label] of [['full', 'Helfigur'], ['face', 'Ansikte'], ['staff', 'Stav'], ['back', 'Rygg']]) {
    const b = el('button', 'chip', label); b.onclick = () => o.focus(id); views.append(b);
  }
  document.body.append(views);
  toggle.onclick = () => sheet.classList.toggle('open');

  const pages = {};
  const tab = (id, label) => {
    const b = el('button', 'tab', label);
    const page = el('div', 'page');
    b.onclick = () => {
      for (const t of tabs.children) t.classList.toggle('on', t === b);
      for (const p of Object.values(pages)) p.classList.toggle('on', p === page);
      sheet.classList.add('open');
    };
    tabs.append(b); body.append(page); pages[id] = page;
    return page;
  };
  const slider = (parent, label, min, max, step, get, set, fmt = (v) => v.toFixed(2)) => {
    const row = el('label', 'row');
    const name = el('span', 'name', label), val = el('span', 'val', fmt(get()));
    const input = el('input'); Object.assign(input, { type: 'range', min, max, step, value: get() });
    input.oninput = () => { set(+input.value); val.textContent = fmt(get()); };
    row.append(name, input, val); parent.append(row);
    return { input, val, refresh: () => { input.value = get(); val.textContent = fmt(get()); } };
  };
  const choice = (parent, items, get, set) => {
    const row = el('div', 'choices');
    const bs = items.map(([id, label]) => {
      const b = el('button', 'chip', label);
      b.onclick = () => { set(id); bs.forEach((x, i) => x.classList.toggle('on', items[i][0] === get())); };
      b.classList.toggle('on', id === get());
      row.append(b); return b;
    });
    parent.append(row);
  };
  const note = (parent, html) => parent.append(el('p', 'note', html));

  // Form
  const form = tab('form', 'Form');
  note(form, 'SMPL-stil: <i>V = W(T̄ + B<sub>S</sub>(β), J(β), θ)</i>. Varje β är en linjär blendshape; lederna regresseras från den formade meshen.');
  const sl = o.BETAS.map((b, i) => slider(form, `β${i + 1} ${b.label}`, -2.5, 2.5, 0.05, () => o.betas[i], (v) => { o.betas[i] = v; o.onShape(); }));
  const reset = el('button', 'chip', 'Nollställ β');
  reset.onclick = () => { o.betas.fill(0); sl.forEach((s) => s.refresh()); o.onShape(); };
  form.append(reset);

  // Pose
  const pose = tab('pose', 'Pose');
  note(pose, 'θ: axel-vinkel per led i SMPL-trädet (24 leder), linjär blend-skinning på GPU:n. Manteln och hästsvansen är fjäderkedjor med verlet-fysik och kroppskolliderare.');
  choice(pose, [['idle', 'Vila'], ['hero', 'Hjältepose'], ['walk', 'Gång'], ['wave', 'Vinka'], ['A', 'A-pose (vila)'], ['T', 'T-pose']], o.poseName, o.setPose);

  // Material
  const mat = tab('mat', 'Material');
  note(mat, 'Filaments lit-modell: basfärg, metallic, roughness, reflectance (f0 = 0.16·r²) och lagren nedan. Slå av ett lager för att se vad det gör.');
  const layers = [
    ['clearcoat', 'Clear coat (lack på stövlar, axelskydd, ögon)'],
    ['sheen', 'Sheen (sammet, linne – Filaments tygmodell)'],
    ['anisotropy', 'Anisotropi (hårets ljusring, borstat silver)'],
    ['iridescence', 'Iridescens (kristall, månsten)'],
    ['transmission', 'Transmission (kristallen i staven)'],
    ['subsurface', 'Subsurface (hudens ljusspridning)'],
  ];
  for (const [id, label] of layers) {
    const row = el('label', 'check');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = true;
    cb.onchange = () => o.setLayer(id, cb.checked);
    row.append(cb, el('span', null, label)); mat.append(row);
  }
  slider(mat, 'Baked AO', 0, 1, 0.05, () => o.labUniforms.aoStrength.value, (v) => { o.labUniforms.aoStrength.value = v; });
  {
    const row = el('label', 'check');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = true;
    cb.onchange = () => { o.labUniforms.grainOn.value = cb.checked ? 1 : 0; };
    row.append(cb, el('span', null, 'Struktur (träådring, läderns narv, hudporer)')); mat.append(row);
  }

  // Filament: every material and light property Filament's lit and cloth models expose, live
  const fil = tab('fil', 'Filament');
  note(fil, 'Alla egenskaper Filaments lit- och cloth-modell har, per material. Ändringarna syns direkt.');
  const pick = el('select', 'bone');
  for (const [id, label] of o.materialList) { const op = el('option', null, label); op.value = id; pick.append(op); }
  const pickRow = el('label', 'row'); pickRow.append(el('span', 'name', 'Material'), pick); fil.append(pickRow);
  const props = el('div');
  fil.append(props);
  const color = (parent, label, get, set) => {
    const row = el('label', 'row');
    const input = el('input'); input.type = 'color'; input.value = get();
    input.oninput = () => set(input.value);
    row.append(el('span', 'name', label), input, el('span', 'val', '')); parent.append(row);
  };
  const showMaterial = () => {
    props.replaceChildren();
    const m = o.materials[pick.value], f = m.userData.filament, U = m.userData.uniforms, kind = m.userData.kind;
    const hex = (c) => '#' + c.getHexString(o.SRGB);
    const set = (c, h) => c.setStyle(h, o.SRGB);
    note(props, `Skuggningsmodell: <b>${kind === 'cloth' ? 'cloth' : kind === 'subsurface' ? 'subsurface' : 'lit'}</b>`);
    color(props, 'baseColor', () => hex(m.color), (h) => set(m.color, h));
    if (kind !== 'cloth') {
      slider(props, 'metallic', 0, 1, 0.01, () => m.metalness, (v) => { m.metalness = v; });
      slider(props, 'reflectance', 0, 1, 0.01, () => f.reflectance ?? 0.5, (v) => { f.reflectance = v; m.ior = o.iorFromReflectance(v); });
    }
    slider(props, 'roughness', 0, 1, 0.01, () => m.roughness, (v) => { m.roughness = v; });
    if (kind !== 'cloth') {
      slider(props, 'clearCoat', 0, 1, 0.01, () => m.clearcoat, (v) => { m.clearcoat = v; });
      slider(props, 'clearCoatRoughness', 0, 1, 0.01, () => m.clearcoatRoughness, (v) => { m.clearcoatRoughness = v; });
      slider(props, 'anisotropy', 0, 1, 0.01, () => m.anisotropy, (v) => { m.anisotropy = v; });
      slider(props, 'anisotropyDirection', -3.14, 3.14, 0.01, () => m.anisotropyRotation, (v) => { m.anisotropyRotation = v; }, (v) => `${(v * 57.3).toFixed(0)}°`);
    }
    color(props, 'sheenColor', () => hex(m.sheenColor), (h) => { set(m.sheenColor, h); m.sheen = 1; });
    slider(props, 'sheenRoughness', 0, 1, 0.01, () => m.sheenRoughness, (v) => { m.sheenRoughness = v; });
    if (kind === 'cloth') color(props, 'subsurfaceColor', () => hex(U.clothSubsurface.value), (h) => set(U.clothSubsurface.value, h));
    if (kind === 'subsurface') {
      color(props, 'subsurfaceColor', () => hex(U.sssColor.value), (h) => set(U.sssColor.value, h));
      slider(props, 'thickness', 0, 1, 0.01, () => U.sssThickness.value, (v) => { U.sssThickness.value = v; });
      slider(props, 'subsurfacePower', 1, 24, 0.5, () => U.sssPower.value, (v) => { U.sssPower.value = v; });
    }
    if (kind !== 'cloth') {
      slider(props, 'iridescence', 0, 1, 0.01, () => m.iridescence, (v) => { m.iridescence = v; });
      slider(props, 'transmission', 0, 1, 0.01, () => m.transmission, (v) => { m.transmission = v; });
      slider(props, 'ior', 1, 2.333, 0.01, () => m.ior, (v) => { m.ior = v; });
      slider(props, 'thickness (refraktion)', 0, 0.1, 0.001, () => m.thickness, (v) => { m.thickness = v; }, (v) => `${(v * 100).toFixed(1)} cm`);
      color(props, 'absorption', () => hex(m.attenuationColor), (h) => set(m.attenuationColor, h));
    }
    color(props, 'emissive', () => hex(m.emissive), (h) => set(m.emissive, h));
    slider(props, 'emissive (nits)', 0, 4, 0.01, () => f.emissiveNits ?? 1, (v) => { f.emissiveNits = v; o.onCamera(); });
    if (f.grain) {
      note(props, `Struktur: <b>${{ wood: 'trä', leather: 'läder', pores: 'hud' }[f.grain.kind]}</b> (normal och roughness i kod, utan UV)`);
      slider(props, 'strukturdjup', 0, 4 * (f.grain.depth || 0.0002), (f.grain.depth || 0.0002) / 50, () => U.grainDepth.value, (v) => { U.grainDepth.value = v; }, (v) => (v / (f.grain.depth || 1)).toFixed(2) + '×');
      slider(props, 'strukturskala', 0.25, 4, 0.05, () => U.grainScale.value, (v) => { U.grainScale.value = v; });
      slider(props, 'strukturfärg', 0, 1, 0.01, () => U.grainColor.value, (v) => { U.grainColor.value = v; });
      slider(props, 'strukturroughness', 0, 2, 0.01, () => U.grainRough.value, (v) => { U.grainRough.value = v; });
    }
  };
  pick.onchange = showMaterial;
  showMaterial();

  // Light
  const lt = tab('light', 'Ljus');
  note(lt, 'Fysiska enheter som i Filament: solen i lux, himlen i cd/m², exponering från bländare, slutartid och ISO.');
  const ltSliders = [];
  choice(lt, [['golden', 'Gyllene timmen'], ['day', 'Dagsljus'], ['studio', 'Studio']], () => o.light.env, (v) => { o.setEnv(v); ltSliders.forEach((x) => x.refresh()); showEV(); });
  ltSliders.push(
    slider(lt, 'Solhöjd', 1, 85, 1, () => o.light.elevation, (v) => { o.light.elevation = v; o.onLight(); }, (v) => `${v.toFixed(0)}°`),
    slider(lt, 'Solriktning', -180, 180, 1, () => o.light.azimuth, (v) => { o.light.azimuth = v; o.onLight(); }, (v) => `${v.toFixed(0)}°`),
    slider(lt, 'Sol (illuminans)', 0, 120000, 500, () => o.light.sunLux, (v) => { o.light.sunLux = v; o.onCamera(); }, (v) => `${(v / 1000).toFixed(1)}k lx`),
    slider(lt, 'Solens färgtemperatur', 1800, 9000, 50, () => o.light.kelvin, (v) => { o.light.kelvin = v; o.onLight(); }, (v) => `${v.toFixed(0)} K`),
    slider(lt, 'Solens vinkelstorlek (skuggmjukhet)', 0.5, 8, 0.1, () => o.light.softness, (v) => { o.light.softness = v; o.onLight(); }, (v) => v.toFixed(1)),
    slider(lt, 'Himmel (luminans)', 0, 15000, 100, () => o.light.skyNits, (v) => { o.light.skyNits = v; o.onCamera(); }, (v) => `${(v / 1000).toFixed(1)}k nit`),
    slider(lt, 'Himlens värme', 0, 1, 0.01, () => o.light.warmth, (v) => { o.light.warmth = v; o.onLight(); }),
    slider(lt, 'IBL-intensitet', 0, 2, 0.01, () => o.light.iblScale, (v) => { o.light.iblScale = v; o.onCamera(); }),
  );
  const evRow = el('div', 'ev');
  const showEV = () => { evRow.textContent = `EV100 ${o.ev100().toFixed(2)}`; };
  const stops = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  const shutters = [1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15];
  ltSliders.push(slider(lt, 'Bländare', 0, stops.length - 1, 1, () => stops.indexOf(o.cam.aperture), (v) => { o.cam.aperture = stops[v]; o.onCamera(); showEV(); }, (v) => `f/${stops[v]}`));
  ltSliders.push(slider(lt, 'Slutartid', 0, shutters.length - 1, 1, () => shutters.indexOf(o.cam.shutter), (v) => { o.cam.shutter = shutters[v]; o.onCamera(); showEV(); }, (v) => `1/${Math.round(1 / shutters[v])}`));
  ltSliders.push(slider(lt, 'ISO', 100, 1600, 100, () => o.cam.iso, (v) => { o.cam.iso = v; o.onCamera(); showEV(); }, (v) => v.toFixed(0)));
  ltSliders.push(slider(lt, 'Exponeringskompensation', -3, 3, 0.1, () => o.cam.ec, (v) => { o.cam.ec = v; o.onCamera(); showEV(); }, (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} EV`));
  lt.append(evRow); showEV();
  const tm = [['neutral', 'PBR Neutral'], ['agx', 'AgX'], ['aces', 'ACES'], ['none', 'Linjär']];
  const TM = { neutral: 7, agx: 6, aces: 4, none: 0 };
  let tmCur = 'neutral';
  choice(lt, tm, () => tmCur, (v) => { tmCur = v; o.renderer.toneMapping = TM[v]; });

  // Expressions: presets, lip sync from text, every ARKit blendshape
  const ex = tab('expr', 'Uttryck');
  note(ex, 'Apples 52 ARKit-blendshapes som deformationsfält i ansiktet, och 15 visemer för läppsynk byggda av dem.');
  choice(ex, [['neutral', 'Neutral'], ['happy', 'Glad'], ['sad', 'Ledsen'], ['surprised', 'Förvånad'], ['angry', 'Arg'], ['thinking', 'Fundersam'], ['wink', 'Blinkar'], ['pout', 'Trutar']], () => o.exprPreset.value, (v) => { o.exprPreset.value = v; o.setExpression(v); exSliders.forEach((x) => x.refresh()); });
  const say = el('textarea', 'say');
  say.value = 'Hej! Jag heter Vela. Jag kartlägger stjärnorna över månen, en i taget.';
  say.rows = 2;
  ex.append(say);
  const sayRow = el('div', 'choices');
  const play = el('button', 'chip', 'Säg det');
  const speakRow = el('label', 'check');
  const speak = el('input'); speak.type = 'checkbox'; speak.checked = 'speechSynthesis' in window;
  speakRow.append(speak, el('span', null, 'Läs upp med webbläsarens svenska röst'));
  play.onclick = () => o.playLipSync(say.value, speak.checked);
  sayRow.append(play); ex.append(sayRow, speakRow);
  slider(ex, 'Läppsynkens styrka', 0, 1.5, 0.05, () => o.lip.strength, (v) => { o.lip.strength = v; });
  const vis = el('div', 'choices');
  for (const v of Object.keys(o.VISEMES)) { const b = el('button', 'chip', v); b.onclick = () => o.previewViseme(v); vis.append(b); }
  ex.append(el('p', 'note', 'Visemer (tryck för att se en):'), vis);
  const exSliders = [];
  const groups = [
    ['Ögon', /^eye/], ['Käke', /^jaw/], ['Mun', /^mouth/], ['Bryn', /^brow/], ['Kinder och näsa', /^(cheek|nose)/], ['Tunga', /^tongue/],
  ];
  for (const [label, re] of groups) {
    const d = el('details', 'group');
    d.append(el('summary', null, label));
    for (const n of o.ARKIT.filter((k) => re.test(k))) exSliders.push(slider(d, n, 0, 1, 0.01, () => o.expr.target[n], (v) => { o.expr.target[n] = v; }));
    ex.append(d);
  }

  // Debug views
  const dv = tab('view', 'Vy');
  note(dv, 'Materialkanaler och riggen. Vikter visar hur mycket vald led drar i varje vertex.');
  choice(dv, [['final', 'Slutbild'], ['baseColor', 'Basfärg'], ['roughness', 'Roughness'], ['metallic', 'Metallic'], ['normal', 'Normaler'], ['ao', 'AO'], ['weights', 'Vikter']], () => o.view.mode, (v) => { o.view.mode = v; o.onView(); });
  const sel = el('select', 'bone');
  for (const b of o.bones) { const op = el('option', null, b); op.value = b; if (b === o.view.bone) op.selected = true; sel.append(op); }
  sel.onchange = () => { o.view.bone = sel.value; if (o.view.mode === 'weights') o.onView(); };
  const selRow = el('label', 'row'); selRow.append(el('span', 'name', 'Led'), sel); dv.append(selRow);
  for (const [k, label] of [['wire', 'Trådmodell'], ['skeleton', 'Visa skelett']]) {
    const row = el('label', 'check');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = o.view[k];
    cb.onchange = () => { o.view[k] = cb.checked; o.onView(); };
    row.append(cb, el('span', null, label)); dv.append(row);
  }
  note(dv, `${(o.info.verts / 1000).toFixed(0)}k vertices · ${(o.info.tris / 1000).toFixed(0)}k trianglar · laddat på ${o.info.ms} ms. Allt är byggt i kod: signed distance fields → surface nets → skinning-vikter, blendshapes och bakad AO.`);

  tabs.firstChild.click();
  sheet.classList.remove('open');
}
