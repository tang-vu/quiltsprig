const palettes = [
  ["fff3d8","ef704d","f7b1a3","234c43","86ac87","efab39"],
  ["f6f1e4","327a95","8ccfcc","183453","5baca0","eb906b"],
  ["fbe5db","a84263","dd88a6","432344","927694","eaac56"]
];
const controls = document.querySelectorAll(".choices button");
const render = index => {
  const colors = palettes[index];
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
  document.getElementById("quilt").innerHTML = blocks.join("");
  controls.forEach((b,i) => b.setAttribute("aria-pressed",String(i===index)));
};
controls.forEach((b,i) => b.addEventListener("click",()=>render(i)));
render(0);
