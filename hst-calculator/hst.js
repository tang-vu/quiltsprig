/* All calculations stay in this page. Only an explicit copy action writes
   a link. Its versioned fragment has five numeric settings, unit and method. */
"use strict";
(() => {
  const h = hstPlan;
  const id = key => document.getElementById(key);
  const text = (key, value) => { id(key).textContent = value; };
  const msg = JSON.parse(id("messages").textContent);
  const lang = document.documentElement.lang;
  const tool = id("tool");
  const units = [...id("units").querySelectorAll("button")];
  const methods = [...document.querySelectorAll("button[data-method]")];
  const groups = [...id("map-groups").querySelectorAll("button")];
  const allGroups = id("map-status").textContent;
  const locales = [...document.querySelectorAll(".languages a")].map(a=>[a, a.getAttribute("href")]);
  const defaultUnit = tool.dataset.unit;
  const shareHint = id("share-status").textContent;
  const keys = ["finished","a","b"];
  const sample = ["width","height"];
  const trial = {width: NaN, height: NaN};
  const data = {};
  let unit = defaultUnit, method = 2, custom = false, shared = false;
  let active = null, version = 0;
  let focusedGroup = "all";
  const dim = n => h.dimension(n,unit,lang);
  function showMeasure(key,n) {
    const value = dim(n);
    text(key,value.replace("\u00a0"," "));
    id(key).classList.toggle("long-number",value.split("\u00a0")[0].length >= 8);
  }
  const message = (key,values={}) => msg[key].replace(/\{(\w+)\}/g, (_,name)=>String(values[name]));
  const web = ["http:", "https:"].includes(location.protocol);

  // Parse only the edited control. Canonical physical measurements survive
  // a trip from centimetres to a rounded decimal inch display and back.
  function read(key) {
    const value = id(key).value.trim();
    if (key === "needed" || key === "extra") return key === "extra" && !value ? 0 : h.integer(value);
    return h.measure(value,unit);
  }
  function showValue(key,value) {
    if (!Number.isSafeInteger(value)) id(key).value = "";
    else id(key).value = h.input(value,unit,lang);
  }
  function setUnits() {
    for (const button of units) button.setAttribute("aria-pressed",String(button.dataset.unit === unit));
    tool.dataset.unit = unit;
    for (const tag of tool.querySelectorAll(".unit")) tag.textContent = unit === "in" ? msg.inch : "cm";
    for (const hint of document.querySelectorAll("[data-ruler]")) hint.hidden = hint.dataset.ruler !== unit;
    text("format", unit === "in" ? msg.hintIn : msg.hintCm);
    for (const key of keys) showValue(key,data[key]);
    for (const key of sample) showValue(key,trial[key]);
  }
  function setError(key, value) {
    id(key).setAttribute("aria-invalid", String(!!value));
    id(key+"-error").hidden = !value;
    text(key+"-error", value);
  }
  function validate() {
    let ok = true;
    for (const key of h.fields) {
      const valid = h.valid(key,data[key]);
      let error = "";
      if (!valid) {
        ok = false;
        if (key === "finished") error = message("errFinished",{min:dim(h.inch/2),max:dim(36*h.inch)});
        else if (key === "needed") error = msg.errCount;
        else if (key === "extra") error = msg.errExtra;
        else error = message("errWidth",{min:dim(h.inch),max:dim(156*h.inch)});
      }
      setError(key,error);
    }
    return ok;
  }
  function checkSample() {
    let complete = true, bad = false, entered = false;
    for (const key of sample) {
      const value = id(key).value.trim();
      const invalid = value && !h.valid("sample",trial[key]);
      entered ||= !!value;
      bad ||= !!invalid;
      complete &&= !!value;
      setError(key,invalid ? message("errTest",{max:dim(40*h.inch)}) : "");
    }
    let verdict = "", status = "";
    if (active && entered && !bad) {
      if (complete) {
        status = h.check(trial.width,trial.height,active.trim);
        verdict = message(status,{trim:dim(active.trim)});
      } else verdict = msg.missing;
    }
    text("verdict",verdict);
    id("verdict").dataset.result = status;
  }
  function shoppingLabels(fabric) {
    const yards = h.eighthsLabel(fabric.eighths)+"\u00a0yd";
    const metres = (fabric.tenths/10).toFixed(2).replace(".", lang==="en"?".":",")+"\u00a0m";
    return unit === "cm" ? [metres,yards] : [yards,metres];
  }
  function buy(key,fabric) {
    const [first,second] = shoppingLabels(fabric);
    const primary = document.createElement("strong");
    const secondary = document.createElement("span");
    primary.textContent = first;
    secondary.textContent = msg.or+" "+second;
    id(key+"-order").replaceChildren(primary,document.createTextNode(" "),secondary);
  }
  function showLastStrip(key,fabric) {
    // Draw the used part of the final strip and the open remainder. The
    // widths share the usable fabric width as their denominator.
    const ns = "http://www.w3.org/2000/svg";
    const rail = document.createElementNS(ns,"svg");
    rail.setAttribute("viewBox","0 0 200 16");
    rail.setAttribute("preserveAspectRatio","none");
    rail.setAttribute("aria-hidden","true");
    rail.setAttribute("focusable","false");
    const path = document.createElementNS(ns,"path");
    const used = 200*(fabric.width-fabric.left)/fabric.width;
    path.setAttribute("d","M0 0H"+used+"V16H0Z");
    path.setAttribute("fill","url(#trim-"+key+")");
    rail.append(path);
    if (fabric.last <= 32) {
      const cuts = document.createElementNS(ns,"path");
      let ticks = "";
      for (let n=1; n<=fabric.last; n++) ticks += "M"+(n*used/fabric.last)+" 0V16";
      cuts.setAttribute("d",ticks);
      cuts.setAttribute("stroke","#2d483f");
      cuts.setAttribute("stroke-width","1.7");
      rail.append(cuts);
    }
    showMeasure(key+"-left",fabric.left);
    id(key+"-left").append(rail);
  }
  function updateSheet(plan) {
    const {pairs,square,trim,made,spare,finished,needed,extra} = plan;
    const size = dim(square);
    const statement = message(pairs===1?"one":"many",{n:pairs,size});
    text("print-method",msg.methods[method===2?0:1]);
    text("instruction",statement);
    text("summary",statement+" "+message("total",{made,spare,trim:dim(trim)}));
    for (const [key,val] of Object.entries({needed,made,spare})) {
      text("value-"+key,val);
    }
    showMeasure("value-finished",finished);
    showMeasure("value-trim",trim);
    const seam = unit === "in" ? dim(h.seam) : dim(h.seam)+" (¼″)";
    text("sew-text",message("sew"+method,{seam}));
    text("cut-text",msg["cut"+method]);
    text("trim",dim(trim));
    text("target",dim(trim));
    text("strip-note",message("strip",{size}));
    text("margin","(+"+extra+(lang==="en"?"":"\u00a0")+"%)");
    for (const fabric of ["a","b"]) {
      const f = plan[fabric];
      for (const key of ["across","strips","last"]) text(fabric+"-"+key,f[key]);
      for (const key of ["width","length"]) showMeasure(fabric+"-"+key,f[key]);
      showLastStrip(fabric,f);
      buy(fabric,f);
    }
    id("approx").hidden = !keys.some(key => dim(data[key]).startsWith("≈"));
    text("exact",message("exact",{square:h.dimension(square,"cm",lang),trim:h.dimension(trim,"cm",lang)}));
  }
  function noFit(plan,small) {
    const both = !plan.a.fits && !plan.b.fits;
    const problem = message(both?"needBoth":"need", {
      mode:method,letters:plan.a.fits?"B":"A",size:dim(plan.square)
    });
    return problem+" "+(small.fits ? msg.offer : msg.smaller);
  }
  function showGroup(group) {
    focusedGroup = group;
    for (const button of groups) button.setAttribute("aria-pressed",String(button.dataset.group === group));
    for (const cells of id("map-figure").querySelectorAll("[data-cells]")) {
      cells.classList.toggle("muted",group !== "all" && cells.dataset.cells !== group);
      cells.classList.toggle("selected",cells.dataset.cells === group);
    }
    let status = allGroups;
    if (group !== "all") {
      const selection = groups.find(b=>b.dataset.group === group);
      const n = Number(selection.querySelector("strong").textContent);
      const label = selection.querySelector("span").textContent;
      const k = Math.ceil(n/method);
      status = message(k===1?"mapOne":"mapMany",{label,n,k});
    }
    if (id("map-status").textContent !== status) text("map-status",status);
  }
  function updateLink(fragment) {
    for (const [a,href] of locales) a.setAttribute("href",href+(custom ? fragment : ""));
    // Keep an already-shared plan honest when the reader edits it. Ordinary
    // edits on a fresh page never replace in-page navigation fragments.
    if (shared && location.hash.startsWith("#hst1=") && location.hash !== fragment && web) {
      try {
        history.replaceState(null,"",location.pathname+location.search+fragment);
      } catch { /* A sandbox may disallow history edits. Copy still works. */ }
    }
  }
  function render(notice="") {
    version++;
    text("plan-alert",notice);
    id("manual-link").hidden = true;
    id("manual").value = "";
    text("share-status",shareHint);
    tool.dataset.method = String(method);
    const valid = validate();
    const plans = valid ? [h.calculate(data,2),h.calculate(data,8)] : [];
    for (const [i,button] of methods.entries()) {
      const n = button.dataset.method;
      const plan = plans[i];
      button.disabled = !valid;
      button.setAttribute("aria-pressed",String(Number(n) === method));
      button.classList.toggle("narrow",!!plan && !plan.fits);
      if (plan) showMeasure("square-"+n,plan.square);
      else text("square-"+n,"—");
      text("pairs-"+n,plan ? (plan.fits ? message("pairs",{n:plan.pairs}) : msg.cant) : "");
      if (plan?.fits) {
        const a = shoppingLabels(plan.a)[0], b = shoppingLabels(plan.b)[0];
        text("compare-"+n,a === b ? message("sameBuy",{amount:a}) : message("twoBuy",{a,b}));
      } else text("compare-"+n,"");
    }
    const selected = plans[method === 2 ? 0 : 1];
    active = selected?.fits ? selected : null;
    id("sheet").hidden = !active;
    id("practice").hidden = !active;
    id("print").disabled = !active;
    id("copy").disabled = !active;
    id("unavailable").hidden = !!active;
    if (active) {
      text("unavailable","");
      updateSheet(active);
    } else {
      const reason = valid ? noFit(selected,plans[0]) : msg.invalid;
      text("unavailable",reason);
      text("summary",reason);
    }
    checkSample();
    showGroup(focusedGroup);
    updateLink(valid ? h.encode(data,method,unit) : "");
  }
  function load(plan,notice="") {
    shared = !!plan;
    custom = !!plan;
    focusedGroup = "all";
    method = plan?.method ?? 2;
    unit = plan?.unit ?? defaultUnit;
    Object.assign(data,plan?.data ?? h.orchard);
    trial.width = trial.height = NaN;
    id("needed").value = data.needed;
    id("extra").value = data.extra;
    setUnits();
    render(notice);
  }
  function readLink() {
    const hash = location.hash;
    const decoded = h.decode(hash);
    load(decoded,hash.startsWith("#hst") && !decoded ? msg.badLink : "");
  }

  for (const key of h.fields) id(key).addEventListener("input",()=>{
    data[key] = read(key);
    custom = true;
    render();
  });
  for (const key of sample) id(key).addEventListener("input",()=>{
    trial[key] = read(key);
    checkSample();
  });
  for (const button of units) button.addEventListener("click",()=>{
    if (button.dataset.unit === unit) return;
    const incomplete = [...keys,...sample].some(key=>id(key).value && Number.isNaN(read(key)));
    unit = button.dataset.unit;
    custom = true;
    setUnits();
    render(incomplete ? msg.changed : "");
  });
  for (const button of methods) button.addEventListener("click",()=>{
    custom = true;
    method = Number(button.dataset.method);
    render();
  });
  for (const button of groups) button.addEventListener("click",()=>showGroup(button.dataset.group));
  id("measurements").addEventListener("submit",event=>event.preventDefault());
  id("reset").addEventListener("click",()=>{
    if (web && location.hash.startsWith("#hst")) {
      try { history.replaceState(null,"",location.pathname+location.search); } catch { /* Optional. */ }
    }
    // Reset the project, keeping the reader's current ruler units.
    const selected = unit;
    load(null);
    if (unit !== selected) {
      unit = selected;
      custom = true;
      setUnits();
      render();
    }
  });
  id("print").addEventListener("click",()=>{ if (active) window.print(); });
  document.querySelector(".share").hidden = !web;
  id("copy").addEventListener("click",async ()=>{
    if (!active || !web) return;
    const current = version;
    const url = new URL(location.href);
    url.search = "";
    url.hash = h.encode(data,method,unit);
    try {
      await navigator.clipboard.writeText(url.href);
      if (current !== version) return;
      id("manual-link").hidden = true;
      text("share-status",msg.copied);
    } catch {
      if (current !== version) return;
      id("manual-link").hidden = false;
      id("manual").value = url.href;
      text("share-status",msg.manual);
      id("manual").focus();
      id("manual").select();
    }
  });
  window.addEventListener("hashchange",()=>{
    if (location.hash.startsWith("#hst")) readLink();
  });
  readLink();
  tool.hidden = false;
})();
