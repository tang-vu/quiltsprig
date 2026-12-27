const palettes = [
  ["fff3d8","ef704d","f7b1a3","234c43","86ac87","efab39"],
  ["f6f1e4","327a95","8ccfcc","183453","5baca0","eb906b"],
  ["fbe5db","a84263","dd88a6","432344","927694","eaac56"]
];
const patchwork = colors => {
  const corners = ["0,0","50,0","50,50","0,50"];
  const blocks = [];
  for (let y=0; y<8; y++) for (let x=0; x<8; x++) {
    const a = (x<4) === (y<4) ? 1 : 3;
    const b = a+1;
    const cell = [
      [0],[a,0,3],[a,0,2],[0],
      [a,0,1],[b,5,2],[b,5,3],[a,0,0],
      [a,0,2],[b,5,1],[b,5,0],[a,0,3],
      [0],[a,0,0],[a,0,1],[0]
    ][(y%4)*4+x%4];
    const [fg,bg,corner] = cell;
    const polygon = bg === undefined ? "" :
      '<polygon points="'+[3,0,1].map(i=>corners[(corner+i)%4]).join(" ")+'" fill="#'+colors[fg]+'"/>';
    blocks.push('<g transform="translate('+x*50+' '+y*50+')"><rect width="50" height="50" fill="#'+colors[bg??fg]+'"/>'+polygon+
      '<rect x="2" y="2" width="46" height="46" fill="none" stroke="white" stroke-width=".6" stroke-dasharray="2 2" opacity=".46"/></g>');
  }
  return blocks.join("");
};

function decodePalette(hash) {
  const match = /^#colors=([0-9a-f]{36})$/i.exec(hash);
  return match ? match[1].toLowerCase().match(/.{6}/g) : palettes[0].slice();
}

function mount() {
  const lang = document.documentElement?.lang;
  const t = lang === "de" ?
    ["Stoff","Link kopiert","Markierten Link kopieren"] :
    lang === "fr" ? ["Tissu","Lien copié","Copiez le lien sélectionné"] :
    lang === "vi" ? ["Vải","Đã sao chép liên kết","Sao chép liên kết đã chọn"] :
    ["Fabric","Link copied","Copy the selected link"];
  const swatchCard = document.getElementById("swatch-card");
  const picker = document.getElementById("fabric-palette");
  const local = location.protocol === "file:";
  const controls = document.querySelectorAll(".choices button");
  const status = document.getElementById("status");
  const manual = document.getElementById("manual");
  const demo = document.getElementById("demo-description");
  if (demo) {
    const box = demo.closest("details");
    box.addEventListener("toggle",()=>{ if (!box.open) box.querySelector("video").pause(); });
  }
  const inputs = Array.from("ABCDEF", letter => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "color";
    input.setAttribute("aria-label",t[0]+" "+letter);
    label.append(input,letter);
    document.getElementById("swatches").append(label);
    return input;
  });
  const current = () => inputs.map(input=>input.value.slice(1));
  const render = (colors, updateLink=false) => {
    inputs.forEach((input,i)=>{ if(input.value !== "#"+colors[i]) input.value = "#"+colors[i]; });
    document.getElementById("quilt").innerHTML = patchwork(colors);
    controls.forEach((b,i) => b.setAttribute("aria-pressed",String(colors.join("")===palettes[i].join(""))));
    manual.hidden = true;
    status.textContent = "";
    const fragment = "#colors="+colors.join("");
    if(swatchCard) swatchCard.hash = fragment;
    for(const link of document.querySelectorAll("footer nav a[lang]")) {
      link.hash = updateLink || location.hash.startsWith("#colors=") ? fragment : "";
    }
    if(picker) picker.hash=updateLink||location.hash.startsWith("#colors=")||
      colors.join("")!==palettes[0].join("")?fragment:"";
    if(updateLink){
      try { history.replaceState(null,"",fragment); }
      catch { /* Explicit color links still work in file viewers without history access. */ }
    }
  };
  for (const input of inputs) {
    input.addEventListener("input",()=>render(current()));
    input.addEventListener("change",()=>render(current(),true));
  }
  controls.forEach((b,i) => b.addEventListener("click",()=>render(palettes[i],true)));
  document.getElementById("copy").addEventListener("click",async () => {
    const base = local ? document.querySelector('link[rel="canonical"]').href : location.origin+location.pathname;
    const url = base+"#colors="+current().join("");
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = t[1];
    } catch {
      manual.value = url;
      manual.hidden = false;
      manual.focus();
      manual.select();
      status.textContent = t[2];
    }
  });
  window.addEventListener("hashchange",()=>{
    if(location.hash.startsWith("#colors=")) render(decodePalette(location.hash));
  });
  render(decodePalette(location.hash));
}

if (typeof document !== "undefined" && document.getElementById("swatches")) mount();
if (typeof module !== "undefined") module.exports = {patchwork,decodePalette,palettes};
