"use strict";
(() => {
  const byId = id => document.getElementById(id);
  const form = byId("measurements");
  const input = name => form.elements.namedItem(name);
  const lang = document.documentElement.lang;
  const metric = lang !== "en";
  const defaultUnit = metric ? "cm" : "in";
  const defaultHash = encodePlan(defaultPlan,defaultUnit);
  const defaults = () => ({unit:defaultUnit, data:{...defaultPlan}});
  const languages = Array.from(document.querySelectorAll(".languages a"), link => ({
    link, path:link.getAttribute("href")
  }));
  const canonical = document.querySelector('link[rel="canonical"]').href;
  const copy = {
    en: {
      fields:{width:"Top width", height:"Top length", overhang:"Extra per side",
        standard:"Regular fabric width", wide:"Wide backing width", binding:"Binding strip"},
      regular:"Regular", wide:"Wide", edge:"Straight-grain binding",
      copied:"Link copied", manual:"Copy the selected link",
      error:(field,range)=>field+" must be "+range+".",
      summary:(top,extra,back)=>"Top "+top+" · Add "+extra+" per side for a "+back+" backing.",
      cut:(n,size)=>(n===1?"Cut one panel measuring ":"Cut "+n+" panels, each ")+"<b>"+size+"</b>.",
      joins:(n,rotated)=>!n ? "No joins." :
        n+(rotated?" horizontal":" vertical")+(n===1?" seam.":" seams."),
      position:rotated=>rotated?"Turn the print 90°.":"Keep the print upright.",
      strips:(n,size,joined,needed)=>"Cut <b>"+n+(n===1?" strip</b>, ":" strips</b>, each ")+size+
        (n===1?".":". Join diagonally for "+joined+" of binding.")+" You need "+needed+" including tails."
    },
    vi: {
      fields:{width:"Chiều rộng mặt chăn",height:"Chiều dài mặt chăn",overhang:"Phần dư mỗi bên",
        standard:"Khổ vải thường",wide:"Khổ vải rộng",binding:"Cỡ dải viền"},
      regular:"Khổ thường",wide:"Khổ rộng",edge:"Viền cắt ngang khổ vải",
      copied:"Đã sao chép liên kết",manual:"Sao chép liên kết đã chọn.",
      error:(field,range)=>field+" phải nằm trong khoảng "+range+".",
      summary:(top,extra,back)=>"Mặt chăn "+top+" · Chừa "+extra+" mỗi bên để được tấm lưng "+back+".",
      cut:(n,size)=>"Cắt "+n+" tấm, mỗi tấm <b>"+size+"</b>.",
      joins:(n,rotated)=>n ? n+(rotated?" đường nối ngang.":" đường nối dọc.") : "Không cần nối vải.",
      position:rotated=>rotated?"Xoay họa tiết 90°.":"Giữ nguyên chiều họa tiết.",
      strips:(n,size,joined,needed)=>"Cắt <b>"+n+" dải</b> rộng "+size+". "+
        (n===1?"":"Nối chéo để được "+joined+" vải viền. ")+"Bạn cần "+needed+", gồm phần dư để nối hai đầu."
    },
    de: {
      fields:{width:"Breite des Tops", height:"Länge des Tops", overhang:"Überstand je Seite",
        standard:"Normalbreite", wide:"Überbreite", binding:"Streifenbreite"},
      regular:"Normalbreite", wide:"Überbreite", edge:"Einfassung aus Querstreifen",
      copied:"Link kopiert", manual:"Kopiere den markierten Link.",
      error:(field,range)=>"Gib für „"+field+"“ einen Wert im Bereich "+range+" ein.",
      summary:(top,extra,back)=>"Quilttop "+top+" · Mit "+extra+" Überstand je Seite brauchst du eine Rückseite von "+back+".",
      cut:(n,size)=>"Schneide "+(n===1?"eine Bahn von ":n+" Bahnen à ")+"<b>"+size+"</b> zu.",
      joins:(n,rotated)=>!n ? "Keine Verbindungsnaht." :
        n+(rotated?" waagerechte":" senkrechte")+(n===1?" Naht.":" Nähte."),
      position:rotated=>rotated?"Muster um 90° drehen.":"Musterrichtung beibehalten.",
      strips:(n,size,joined,needed)=>"Schneide <b>"+n+" Streifen</b> "+(n===1?"von ":"à ")+size+" zu. "+
        (n===1?"":"Diagonal verbunden ergeben sie "+joined+". ")+"Für die Einfassung brauchst du "+needed+" einschließlich der Zugabe zum Schließen."
    },
    fr: {
      fields:{width:"Largeur du dessus", height:"Longueur du dessus", overhang:"Débord par côté",
        standard:"Largeur standard", wide:"Grande largeur", binding:"Largeur de bande"},
      regular:"Largeur standard", wide:"Grande largeur", edge:"Bande de finition",
      copied:"Lien copié", manual:"Copiez le lien sélectionné.",
      error:(field,range)=>"Pour « "+field+" », saisissez une valeur dans la plage "+range+".",
      summary:(top,extra,back)=>"Dessus "+top+" · Avec "+extra+" de débord par côté, prévoyez un dos de "+back+".",
      cut:(n,size)=>"Coupez "+(n===1?"un lé de ":n+" lés de ")+"<b>"+size+"</b>.",
      joins:(n,rotated)=>!n ? "Aucune couture d’assemblage." :
        n+(n===1?" couture ":" coutures ")+(rotated?"horizontale":"verticale")+(n===1?".":"s."),
      position:rotated=>rotated?"Tournez le motif de 90°." : "Gardez le motif dans son sens d’origine.",
      strips:(n,size,joined,needed)=>"Coupez <b>"+n+(n===1?" bande":" bandes")+"</b> de "+size+". "+
        (n===1?"":"Après raccords en diagonale, vous obtenez "+joined+". ")+"Il vous faut "+needed+", marge de fermeture comprise."
    }
  }[lang];
  const units = document.querySelectorAll("[data-unit]");
  const hints = {standard:"width-help",wide:"width-help",overhang:"extras-help",binding:"extras-help"};
  const { preset, binding, rotate } = form.elements;
  let {unit,data} = defaults();
  const scale = () => unit==="cm" ? CM : INCH;
  const decimal = value => metric ? value.replace(".",",") : value;
  const number = value => decimal(String(Number((value/scale()).toFixed(4))));
  const length = value => number(value) + (unit==="cm" ? " cm" : "″");
  const size = (w,h) => number(w) + " × " + length(h);
  const buy = info => {
    const yd = yardage(info.eighths);
    const m = decimal((info.tenths/10).toFixed(metric ? 2 : 1))+" m";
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
    byId(id).innerHTML = '<h3>'+title+' <span>'+length(wof)+'</span></h3>'+
      '<div class="buy">'+buy(layout)+'</div>'+diagram(layout,result)+
      '<p>'+copy.cut(panels,size(wof,cut))+'</p>'+
      '<p class="small">'+copy.joins(panels-1,rotated)+' '+copy.position(rotated)+'</p>';
  }
  function populate() {
    units.forEach(b=>b.setAttribute("aria-pressed",String(unit===b.dataset.unit)));
    document.querySelectorAll(".unit").forEach(s=>s.textContent=metric && unit==="in" ? "″" : unit);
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
  function valid(edited) {
    const bad = [];
    for(const name of numeric) {
      const el = input(name);
      // Retain the exact value across unit switches until a user edits that field.
      const value = name==="binding" ? Number(el.value) :
        el!==edited && el.value===number(data[name]) ? data[name] : measure(el.value,scale());
      if(validDimension(name,value)) {
        el.removeAttribute("aria-invalid");
        if(hints[name]) el.setAttribute("aria-describedby",hints[name]);
        else el.removeAttribute("aria-describedby");
        data[name] = value;
      } else {
        el.setAttribute("aria-invalid","true");
        el.setAttribute("aria-describedby","error");
        const [lo,hi] = constraints[name];
        bad.push(copy.error(copy.fields[name],number(lo*INCH)+"–"+length(hi*INCH)));
      }
    }
    byId("error").textContent = bad.join(" ");
    byId("results").hidden = bad.length>0;
    form.querySelector(".jump").hidden = bad.length>0;
    data.rotate = rotate.checked;
    return bad.length===0;
  }
  function render(edited) {
    byId("manual").hidden = true;
    byId("manual").value = "";
    byId("status").textContent = "";
    const ready = valid(edited);
    // A fresh language visit starts in local units. Carry edits and shared plans
    // across languages using the exact micrometre values, never rounded strings.
    const shared = location.hash.startsWith("#v1=");
    const hash = ready ? encodePlan(data,unit) : "";
    const fragment = shared || hash!==defaultHash ? hash : "";
    for(const {link,path} of languages) link.setAttribute("href",path+fragment);
    if(!ready) return "";
    syncPreset();
    const result = plan(data);
    byId("summary").textContent = copy.summary(size(data.width,data.height),length(data.overhang),size(result.width,result.height));
    fillPanel("regular",copy.regular,result.standard,result);
    fillPanel("wide",copy.wide,result.wide,result);
    const edge = result.binding;
    byId("edge").innerHTML = '<div><h3>'+copy.edge+'</h3><div class="buy">'+buy(edge)+'</div></div>'+
      '<p>'+copy.strips(edge.strips,size(data.binding,data.standard),length(edge.joined),length(edge.needed))+'</p>';
    if(shared && hash!==location.hash) history.replaceState(null,"",hash);
    return hash;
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
    if(el.name && el.name!=="binding" && el.name!=="rotate") {
      el.addEventListener("input",()=>{
        if(metric && el.value.includes(".") && !el.value.includes(",")) {
          const caret = el.selectionStart;
          el.value = decimal(el.value);
          el.setSelectionRange(caret,caret);
        }
        render(el);
      });
    }
  }
  binding.addEventListener("change",()=>render());
  rotate.addEventListener("change",()=>render());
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
    const hash = render();
    if(!hash) return;
    const url = canonical+hash;
    try {
      await navigator.clipboard.writeText(url);
      if(!byId("results").hidden && hash===encodePlan(data,unit)) byId("status").textContent=copy.copied;
    } catch {
      if(byId("results").hidden || hash!==encodePlan(data,unit)) return;
      const box=byId("manual");
      box.hidden=false;box.value=url;box.focus();box.select();
      byId("status").textContent=copy.manual;
    }
  });
  byId("print").addEventListener("click",()=>{ if(render()) window.print(); });
  window.addEventListener("hashchange",()=>{ if(decodePlan(location.hash)) reset(location.hash); });
  reset(location.hash);
  document.documentElement.classList.add("calculator-active");
  document.querySelector(".workbench").hidden=false;
})();
