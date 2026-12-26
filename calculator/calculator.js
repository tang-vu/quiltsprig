"use strict";
(() => {
  const byId = id => document.getElementById(id);
  const form = byId("measurements");
  const input = name => form.elements.namedItem(name);
  const defaults = () => ({unit:"in", data:{...defaultPlan}});
  const label = {
    width:"Top width",height:"Top length",overhang:"Extra per side",
    standard:"Regular fabric width",wide:"Wide backing width",binding:"Binding strip"
  };
  const units = document.querySelectorAll("[data-unit]");
  const { preset, binding, rotate } = form.elements;
  let {unit,data} = defaults();
  const scale = () => unit==="cm" ? CM : INCH;
  const number = value => String(Number((value/scale()).toFixed(4)));
  const length = value => number(value) + (unit==="cm" ? " cm" : "″");
  const size = (w,h) => number(w) + " × " + length(h);
  const plural = (n,noun) => n+" "+noun+(n===1 ? "" : "s");
  const buy = info => {
    const yd = yardage(info.eighths);
    const m = (info.tenths/10).toFixed(1)+" m";
    const [primary,other] = unit==="cm" ? [m,yd] : [yd,m];
    return "<strong>"+primary+"</strong><span>"+other+"</span>";
  };
  function diagram(layout, result) {
    const {panels,rotated,joined,cut} = layout;
    const w = rotated ? cut : joined, h = rotated ? joined : cut;
    const factor = Math.min(192/w,110/h);
    const width = w*factor, height = h*factor;
    const x = (212-width)/2, y = (124-height)/2;
    const tw = result.width*factor, th = result.height*factor;
    const seam = INCH*factor;
    const line = (x1,y1,x2,y2) => '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="#fffff7" stroke-width="1.5" stroke-dasharray="3 2"/>';
    let joins = "";
    for(let i=1;i<panels;i++){
      const offset = i*(layout.wof*factor-seam)+seam/2;
      joins += rotated ? line(x,y+offset,x+width,y+offset) : line(x+offset,y,x+offset,y+height);
    }
    return '<svg viewBox="0 0 212 124" aria-hidden="true">'+
      '<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="currentColor"/>'+
      '<rect x="'+((212-tw)/2)+'" y="'+((124-th)/2)+'" width="'+tw+'" height="'+th+'" stroke="#183a34" fill="#fff" fill-opacity=".12" stroke-width="1.25"/>'+
      joins+'</svg>';
  }
  function fillPanel(id,title,layout,result) {
    const {panels,rotated,wof,cut} = layout;
    const direction = panels===1 ? "No joins" : plural(panels-1,rotated ? "horizontal seam" : "vertical seam");
    const placement = rotated ? "Turn the print 90°." : "Keep the print upright.";
    byId(id).innerHTML = '<h3>'+title+' · '+length(wof)+'</h3>'+
      '<div class="buy">'+buy(layout)+'</div>'+diagram(layout,result)+
      '<p>Cut '+plural(panels,"panel")+', each <b>'+size(wof,cut)+'</b>.</p>'+
      '<p class="small">'+direction+'. '+placement+'</p>';
  }
  function populate() {
    units.forEach(b=>b.setAttribute("aria-pressed",String(unit===b.dataset.unit)));
    document.querySelectorAll(".unit").forEach(s=>s.textContent=unit);
    for(const name of numeric) {
      if(name==="binding") continue;
      input(name).value = number(data[name]);
      input(name).removeAttribute("aria-invalid");
    }
    binding.replaceChildren(...Array.from({length:9},(_,i)=>{
      const value = (16+i)*INCH/8;
      return new Option(length(value),String(value));
    }));
    binding.value = String(data.binding);
    rotate.checked = data.rotate;
    for(const o of preset.options) {
      if(o.value==="custom") continue;
      const [w,h] = o.value.split("x").map(Number);
      o.textContent = o.textContent.split(" · ")[0]+" · "+size(w*INCH,h*INCH);
    }
  }
  function syncPreset() {
    const dimensions = [data.width/INCH,data.height/INCH].join("x");
    preset.value = [...preset.options].some(o=>o.value===dimensions) ? dimensions : "custom";
  }
  function valid() {
    const bad = [];
    for(const name of numeric) {
      const el = input(name);
      // Retain the exact value across unit switches until a user edits that field.
      const value = name==="binding" ? Number(el.value) :
        el.value===number(data[name]) ? data[name] : measure(el.value,scale());
      if(validDimension(name,value)) {
        el.removeAttribute("aria-invalid");
        el.removeAttribute("aria-describedby");
        data[name] = value;
      } else {
        el.setAttribute("aria-invalid","true");
        el.setAttribute("aria-describedby","error");
        const [lo,hi] = constraints[name];
        bad.push(label[name]+" must be "+number(lo*INCH)+"–"+length(hi*INCH)+".");
      }
    }
    byId("error").textContent = bad.join(" ");
    byId("results").hidden = bad.length>0;
    form.querySelector(".jump").hidden = bad.length>0;
    data.rotate = rotate.checked;
    return bad.length===0;
  }
  function render() {
    byId("manual").hidden = true;
    byId("status").textContent = "";
    if(!valid()) return;
    syncPreset();
    const result = plan(data);
    byId("summary").textContent = "Top "+size(data.width,data.height)+" · Add "+length(data.overhang)+
      " per side for a "+size(result.width,result.height)+" backing.";
    fillPanel("regular","Regular",result.standard,result);
    fillPanel("wide","Wide",result.wide,result);
    const edge = result.binding;
    byId("edge").innerHTML = '<div><h3>Straight-grain binding</h3><div class="buy">'+buy(edge)+'</div></div>'+
      '<p>Cut <b>'+plural(edge.strips,"strip")+'</b>, each '+size(data.binding,data.standard)+
      '. Join diagonally for '+length(edge.joined)+' of binding. You need '+length(edge.needed)+' including tails.</p>';
    if(location.hash.startsWith("#v1=")) {
      history.replaceState(null,"",encodePlan(data,unit));
    }
  }
  function reset(fragment) {
    ({unit,data} = decodePlan(fragment)||defaults());
    populate();
    render();
  }
  form.addEventListener("submit",e=>{e.preventDefault();render();});
  form.addEventListener("reset",e=>{
    e.preventDefault();
    history.replaceState(null,"",location.pathname+location.search);
    reset("");
  });
  for(const el of [...form.elements]) {
    if(el.name && el.name!=="binding" && el.name!=="rotate") el.addEventListener("input",render);
  }
  binding.addEventListener("change",render);
  rotate.addEventListener("change",render);
  preset.addEventListener("change",()=>{
    if(preset.value==="custom") return;
    const [w,h]=preset.value.split("x").map(Number);
    data.width=w*INCH; data.height=h*INCH;
    input("width").value=number(data.width);
    input("height").value=number(data.height);
    render();
  });
  units.forEach(button=>button.addEventListener("click",()=>{
    if(!valid()) { form.querySelector('[aria-invalid="true"]').focus();return; }
    unit=button.dataset.unit;
    populate();render();
  }));
  byId("copy").addEventListener("click",async()=>{
    if(!valid()) return;
    const url = location.origin+location.pathname+encodePlan(data,unit);
    try {
      await navigator.clipboard.writeText(url);
      byId("status").textContent="Link copied";
    } catch {
      const box=byId("manual");
      box.hidden=false;box.value=url;box.focus();box.select();
      byId("status").textContent="Copy the selected link";
    }
  });
  byId("print").addEventListener("click",()=>{ if(valid()) window.print(); });
  window.addEventListener("hashchange",()=>{ if(decodePlan(location.hash)) reset(location.hash); });
  reset(location.hash);
  document.querySelector(".workbench").hidden=false;
})();
