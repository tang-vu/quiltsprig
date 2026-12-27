/* Only this tab sees the reduced photo. A shared URL contains exactly six RGB values. */
(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const words=JSON.parse($("captions").textContent);
  const letters="ABCDEF", C=quiltColors, P=quiltPhoto;
  const t=(key,vars={})=>words[key].replace(/\{([a-z]+)\}/g,(_,k)=>vars[k]);
  const mat=$("mat"), canvas=$("image"), tool=$("tool");
  const buttons=Array.from(document.querySelectorAll("[data-slot]"));
  const links=Array.from(document.querySelectorAll("[data-colors],.languages a"));
  const home="https://tang-vu.github.io/quiltsprig/"+({en:"",de:"de/",fr:"fr/",vi:"vi/"})[document.documentElement.lang];
  const repaint=(node,hex)=>{node.style.backgroundColor="#"+hex;node.style.color=C.ink(hex)};
  const press=(node,on)=>node.setAttribute("aria-pressed",String(on));
  const external=colors=>colors?.map(hex=>({hex,kind:"shared",x:null,y:null}));
  let picture=null, palette=[], original=[], selected=0, swapping=false, mono=false, cursor=null;
  let pending=null, change=0, exporting=false;
  const undo=[],redo=[];
  const printHex=s=>"#"+s.hex.toUpperCase();
  const current=()=>palette[selected];
  const shareURL=()=>home+C.encode(palette);
  function message(text="",error=false){
    $("edit-status").textContent=text;
    $("edit-status").classList.toggle("bad",error);
  }
  function fail(text){
    $("failure").hidden=!text;
    $("failure").textContent=text||"";
  }
  function remember(){
    undo.push({palette,selected});
    if(undo.length>40)undo.shift();
    redo.length=0;
  }
  function commit(next,slot=selected){
    if(!next.every((s,i)=>s===palette[i]))remember();
    palette=next;
    selected=slot;
    render(true);
    message(t("changed"));
  }
  function restore(from,to){
    if(!from.length)return;
    to.push({palette,selected});
    ({palette,selected}=from.pop());
    render(true);
    message(t("changed"));
  }
  function setOne(s){
    const next=palette.slice();
    next[selected]=s;
    commit(next);
    message(t("saved",{letter:letters[selected],hex:printHex(s)}));
  }
  function editHex(){
    const value=C.clean($("hex").value);
    if(!value){
      $("hex").setAttribute("aria-invalid","true");
      message(t("invalid"),true);
      $("hex").focus();return;
    }
    if(value!==current().hex)setOne({hex:value,kind:"custom",x:null,y:null});
    else {render(false);message()}
  }
  function draw(){
    const values=palette.map(s=>mono?C.gray(s.hex):s.hex);
    // patchwork gets fixed-length, validated hex strings only.
    $("quilt").innerHTML=patchwork(values);
    press($("mono"),mono);
    press($("color"),!mono);
    const {a,b}=C.closest(palette);
    $("weak").textContent=t("similar")+" · "+a+" + "+b;
    Array.from($("pair").children).forEach((el,i)=>{
      const letter=i?b:a;
      el.textContent=letter;repaint(el,values[letters.indexOf(letter)]);
    });
  }
  function position(el,x,y,pad=0){
    const xPct=((picture.left+x+.5)/P.WIDTH*100).toFixed(4);
    const yPct=((picture.top+y+.5)/P.HEIGHT*100).toFixed(4);
    el.style.left="clamp("+pad+"px,"+xPct+"%,100% - "+pad+"px)";
    el.style.top="clamp("+pad+"px,"+yPct+"%,100% - "+pad+"px)";
  }
  function dots(){
    const marks=[];
    for(const [i,s] of palette.entries()){
      if(s.kind!=="pick")continue;
      const el=document.createElement("b");
      el.textContent=letters[i];
      el.classList.toggle("on",i===selected);
      position(el,s.x,s.y,16);
      repaint(el,s.hex);
      marks.push(el);
    }
    $("points").replaceChildren(...marks);
  }
  function render(update){
    change++;
    swapping=false;
    cursor=null;
    $("cross").hidden=true;
    press($("swap"),false);
    $("manual").hidden=true;
    $("manual").value="";
    $("notice").textContent="";
    $("hint").textContent=t("replace",{letter:letters[selected]});
    $("undo").disabled=!undo.length;
    $("redo").disabled=!redo.length;
    $("tones").hidden=!palette.some(s=>s.kind==="tone");
    for(const [i,s] of palette.entries()){
      const b=buttons[i];
      b.setAttribute("aria-label",t("fabric")+" "+letters[i]+" · "+printHex(s)+" · "+t(s.kind));
      b.title=t(s.kind);
      b.classList.toggle("tone",s.kind==="tone");
      press(b,i===selected);
      repaint(b.firstElementChild,s.hex);
      b.lastElementChild.textContent=printHex(s);
    }
    $("selection").textContent=t("fabric")+" "+letters[selected]+" · "+t(current().kind);
    $("native").value="#"+current().hex;
    $("hex").value=printHex(current());
    $("hex").removeAttribute("aria-invalid");
    const fragment=C.encode(palette);
    for(const link of links)link.hash=fragment;
    if(update&&location.hash!==fragment){
      try { history.replaceState(null,"",fragment); }
      catch { /* A local file viewer can disable history. Explicit links still work. */ }
    }
    dots();draw();
  }
  function select(i){
    if(swapping&&i!==selected){
      const next=palette.slice();
      [next[selected],next[i]]=[next[i],next[selected]];
      commit(next,i);
    }else{selected=i;render(false);message()}
  }
  function busy(promise){
    pending=promise;
    tool.inert=!!pending;
    tool.setAttribute("aria-busy",String(!!pending));
    $("cancel").hidden=!pending;
    $("sample").hidden=!!pending;
    $("choose").lastChild.textContent=t(pending?"loading":"choose");
  }
  function stop(){
    pending?.abort();
    busy(null);
  }
  async function load(file=null,carry=null){
    stop();
    const controller=new AbortController();
    busy(controller);
    fail("");
    try{
      const next=file?await P.fromFile(file,controller.signal):await P.demo(controller.signal);
      if(controller.signal.aborted)return;
      const picks=C.extract(next);
      if(!picks)throw {kind:"blank"};
      const first=!picture;
      picture=next;
      P.display(canvas,picture);
      original=picks;
      palette=carry||original;
      selected=0;
      undo.length=redo.length=0;
      $("remove").hidden=!file;
      $("photo-title").textContent=t(file?"photo":"source");
      canvas.setAttribute("aria-label",t(file?"userAlt":"sampleAlt"));
      tool.hidden=false;
      render(!first);
      message();
    }catch(e){
      if(!controller.signal.aborted)fail(t(Object.hasOwn(words,e?.kind)?e.kind:"damaged"));
    }finally{
      if(pending===controller)busy(null);
    }
  }
  function files(list){
    const file=list?.[0],count=list?.length;
    $("upload").value="";
    if(!count)return;
    if(count!==1){stop();fail(t("one"));return}
    load(file);
  }
  function sample(x,y){
    if(!picture||pending)return;
    const picked=C.sample(picture,x,y);
    if(!picked){message(t("empty"),true);return}
    setOne(picked);
  }
  $("choose").onclick=()=>$("upload").click();
  $("upload").onchange=event=>files(event.target.files);
  $("sample").onclick=()=>load();
  $("remove").onclick=()=>load(null,external(palette.map(s=>s.hex)));
  $("cancel").onclick=stop;
  document.addEventListener("dragover",e=>{
    if(!e.dataTransfer?.types.includes("Files"))return;
    e.preventDefault();
    e.dataTransfer.dropEffect="copy";
    mat.classList.add("over");
  });
  document.addEventListener("dragleave",e=>{if(!e.relatedTarget)mat.classList.remove("over")});
  document.addEventListener("drop",e=>{
    e.preventDefault();mat.classList.remove("over");files(e.dataTransfer?.files);
  });
  canvas.addEventListener("click",event=>{
    if(!event.detail&&cursor){sample(cursor.x,cursor.y);return}
    const bounds=canvas.getBoundingClientRect();
    const x=Math.floor((event.clientX-bounds.left)*P.WIDTH/bounds.width)-picture.left;
    const y=Math.floor((event.clientY-bounds.top)*P.HEIGHT/bounds.height)-picture.top;
    sample(x,y);
  });
  function locate(){
    const s=current();
    cursor={x:s.x??Math.floor(picture.width/2),y:s.y??Math.floor(picture.height/2)};
  }
  canvas.onkeydown=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const dir={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(!cursor)locate();
    if(e.key==="Enter"||e.key===" "){e.preventDefault();sample(cursor.x,cursor.y);return}
    if(!Object.hasOwn(dir,e.key))return;
    e.preventDefault();
    const [dx,dy]=dir[e.key],step=e.shiftKey?30:1;
    cursor.x=Math.max(0,Math.min(picture.width-1,cursor.x+dx*step));
    cursor.y=Math.max(0,Math.min(picture.height-1,cursor.y+dy*step));
    $("cross").hidden=false;
    position($("cross"),cursor.x,cursor.y);
    const s=C.sample(picture,cursor.x,cursor.y);
    message(s?printHex(s):t("empty"));
  };
  canvas.onblur=()=>{cursor=null;$("cross").hidden=true};
  buttons.forEach((b,i)=>b.onclick=()=>select(i));
  $("swap").onclick=()=>{
    swapping=!swapping;
    press($("swap"),swapping);
    message(swapping?t("swapHelp",{letter:letters[selected]}):"");
  };
  $("auto").onclick=()=>commit(original,0);
  $("balance").onclick=()=>{const p=C.balance(palette);commit(p,p.indexOf(current()))};
  $("sort").onclick=()=>{const p=C.lightFirst(palette);commit(p,p.indexOf(current()))};
  $("undo").onclick=()=>restore(undo,redo);
  $("redo").onclick=()=>restore(redo,undo);
  $("apply").onclick=editHex;
  $("native").onchange=()=>{$("hex").value=$("native").value;editHex()};
  $("hex").oninput=()=>{$("hex").removeAttribute("aria-invalid");message()};
  $("hex").onkeydown=e=>{
    if(e.key==="Enter"){e.preventDefault();editHex()}
    if(e.key==="Escape"){render(false);message()}
  };
  $("mono").onclick=()=>{mono=true;draw()};
  $("color").onclick=()=>{mono=false;draw()};
  $("copy-link").onclick=async()=>{
    const text=shareURL(),id=change;
    try {
      await navigator.clipboard.writeText(text);
      if(change===id)$("notice").textContent=t("copy");
    } catch {
      if(change!==id)return;
      const input=$("manual");
      input.value=text;input.hidden=false;input.focus();input.select();
      $("notice").textContent=t("manual");
    }
  };
  // The output is a freshly drawn quilt and legend. No pixels, file names,
  // EXIF data or sampling coordinates from the input photo are exported.
  async function exportPNG(values){
    const output=document.createElement("canvas");
    output.width=1600;output.height=1200;
    const ctx=output.getContext("2d");
    ctx.fillStyle="#faf7ef";ctx.fillRect(0,0,1600,1200);
    ctx.fillStyle="#174e43";ctx.fillRect(65,75,1050,1050);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="2000" viewBox="0 0 400 400">'+patchwork(values)+'</svg>';
    const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));
    try{
      img.src=url;await img.decode();ctx.drawImage(img,90,100,1000,1000);
    }finally{URL.revokeObjectURL(url)}
    ctx.fillStyle="#123e34";
    ctx.font="bold 60px Georgia, serif";ctx.fillText("QuiltSprig",1170,150);
    ctx.font="bold 36px system-ui, sans-serif";ctx.fillText("Orchard Stars",1170,212);
    for(const [i,hex] of values.entries()){
      const y=270+i*128;
      ctx.fillStyle="#"+hex;ctx.fillRect(1170,y,96,96);
      ctx.strokeStyle="#596b63";ctx.lineWidth=2;ctx.strokeRect(1170,y,96,96);
      ctx.fillStyle=C.ink(hex);ctx.textAlign="center";ctx.font="bold 42px system-ui, sans-serif";ctx.fillText(letters[i],1218,y+63);
      ctx.fillStyle="#123e34";ctx.textAlign="start";ctx.font="bold 39px monospace";ctx.fillText("#"+hex.toUpperCase(),1294,y+62);
    }
    ctx.font="23px system-ui, sans-serif";ctx.fillText("tang-vu.github.io/quiltsprig/",1170,1106,364);
    return new Promise((resolve,reject)=>output.toBlob(blob=>blob?resolve(blob):reject(new Error("PNG")),"image/png"));
  }
  $("save").onclick=async()=>{
    if(exporting)return;
    exporting=$("save").disabled=true;
    try{
      const blob=await exportPNG(palette.map(s=>s.hex));
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download="QuiltSprig-Orchard-Stars.png";
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{$("notice").textContent=t("fail")}
    finally{exporting=$("save").disabled=false}
  };
  window.addEventListener("hashchange",()=>{
    const values=C.decode(location.hash);
    if(values&&picture){stop();commit(external(values),0)}
  });
  $("controls").hidden=false;
  load(null,external(C.decode(location.hash)));
})();
