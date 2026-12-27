/* Original vector sample for the local picker and its social artwork.
   All cloth prints, folds, pins, scissors and the spool are drawn here.
   No fonts, external images, user content or remote SVG resources. */
"use strict";
function fabricSample() {
  const repeat=(n,func)=>Array.from({length:n},(_,i)=>func(i)).join("");
  const path=(d,fill,extra="")=>`<path d="${d}" fill="${fill}" ${extra}/>`;
  const stroke=(d,color,w=2,opt="")=>path(d,"none",`stroke="${color}" stroke-width="${w}" ${opt}`);
  const ring=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const group=(transform,content,opt="")=>`<g transform="${transform}" ${opt}>${content}</g>`;
  const pattern=(name,w,h,items)=>`<pattern id="${name}" patternUnits="userSpaceOnUse" width="${w}" height="${h}">${items}</pattern>`;
  const flower=(x,y,size,fill,core)=>group(`translate(${x} ${y}) scale(${size})`,
    repeat(6,k=>group(`rotate(${k*60})`,'<ellipse rx="4.8" ry="10" cy="-10" fill="'+fill+'"/>'))+ring(0,0,5.2,core));
  const sprig=(x,y,angle,col)=>group(`translate(${x} ${y}) rotate(${angle})`,
    stroke("M0 38Q-2 4 1 -29",col,2.3)+path("M0 -12Q-18 -32 4 -43Q15 -23 0 -12Z",col)+
    path("M1 1Q-29 -3 -28 -22Q-5 -22 1 1ZM0 10Q30 6 26 -13Q7 -10 0 10Z",col)+
    path("M0 26Q-23 24 -27 4Q-4 3 0 26ZM0 34Q32 31 29 9Q9 10 0 34Z",col));
  const pin=(x,y,a,color)=>group(`translate(${x} ${y}) rotate(${a})`,
    stroke("M5 3L5 103","#62412d",5,'opacity=".3"')+stroke("M0 0V102","#686760",3.4)+
    stroke("M-1 4V102","#f9f2d7",1.7)+ring(4,5,13,"#532b2844")+ring(0,0,13,color)+ring(-4,-5,4,"#fff5d2"));
  const gold="url(#gold)";
  const scissors=group("translate(194 724) rotate(-23)",
    group("translate(9 14)",path("M-72 64Q-141 84 -150 37Q-147 -6 -70 -7Q-165 -27 -138 -73Q-88 -124 -24 -42L0 -18L207 -33L54 0L206 32L-15 16Z","#402720"),'opacity=".2"')+
    path("M-26 -11L216 -36Q197 -16 -12 13Z","#878b7f")+
    path("M-24 4L216 -36Q151 -9 -12 13Z","#e4e3d9")+
    path("M-37 10L216 32Q184 4 -21 -17Z","#b3b6aa")+
    path("M-18 3L216 32L44 1L-27 -12Z","#f8f0db")+
    repeat(2,i=>group("scale(1 "+(i?-1:1)+")",
      stroke("M0 0C-27 -5 -49 -73 -101 -72Q-154 -72 -146 -33C-134 23 -44 -16 -5 1","#865629",23,'stroke-linecap="round"')+
      stroke("M0 -3C-27 -8 -49 -76 -101 -75Q-154 -75 -146 -36C-134 20 -44 -19 -5 -2",gold,19,'stroke-linecap="round"')+
      stroke("M-35 -40Q-102 -112 -141 -60","#fff1bd",3.4)))+
    ring(0,0,23,"#82512a")+ring(-2,-2,20,gold)+ring(-3,-3,9,"#8e6234")+stroke("M-9 -2L3 -5","#ffdc9c",2.5));
  const spool=group("translate(1074 752) rotate(16)",
    '<ellipse cx="11" cy="64" rx="92" ry="66" fill="#264032" opacity=".28"/>'+
    '<rect x="-67" y="-77" width="134" height="168" rx="16" fill="#bf814f"/>'+
    '<rect x="-87" y="71" width="174" height="35" rx="13" fill="#a86c42"/>'+
    '<rect x="-87" y="67" width="174" height="27" rx="11" fill="#f3c280"/>'+
    '<rect x="-75" y="-72" width="150" height="142" rx="14" fill="#e05f46"/>'+
    repeat(26,i=>stroke(`M-73 ${-66+i*5}Q-1 ${-61+i*5} 73 ${-64+i*5}`,i%3===0?"#b34436":"#ff9474",2.1))+
    '<rect x="-75" y="-72" width="150" height="142" rx="14" fill="url(#cylinder)"/>'+
    '<rect x="-87" y="-102" width="174" height="36" rx="13" fill="#b67845"/>'+
    '<rect x="-87" y="-106" width="174" height="29" rx="11" fill="#f7ce8c"/>'+
    '<ellipse cx="-1" cy="-98" rx="28" ry="6" fill="#a16a40"/>');
  const prints=[
    ["gold-check","#e9ab41",pattern("gold-check",56,56,
      path("M0 0H29V56H0ZM0 0H56V29H0Z","#ffe0a2",'opacity=".28"')+
      stroke("M1 0V56M0 1H56","#c58433",2)+stroke("M28 0V56M0 28H56","#ffe7ab",2.5))],
    ["night","#174942",pattern("night",190,172,
      sprig(51,48,-21,"#346859")+sprig(144,123,21,"#326453")+
      flower(128,44,.86,"#f5d79e","#dd6c4c")+flower(60,124,.74,"#eb9072","#ffe2a3")+
      ring(102,146,3,"#dec07e")+ring(167,28,4,"#dec07e"))],
    ["oat","#fae9ca",pattern("oat",154,146,
      flower(45,39,1.23,"#fff9e4","#dc8a4b")+flower(119,112,1.06,"#fff8e6","#c66b4e")+
      group("translate(113 42) rotate(-18) scale(.52)",sprig(0,0,0,"#85a087"))+
      group("translate(42 110) rotate(26) scale(.45)",sprig(0,0,0,"#89a486")))],
    ["coral","#d5583d",pattern("coral",86,86,
      repeat(4,k=>group(`rotate(${90*k} 43 43)`,path("M43 43L15 15H43Z","#ec8061")+
        path("M43 43L43 15L71 15Z","#c94938")))+
      ring(43,43,5,"#ffbc81")+ring(3,3,2.4,"#ffc295"))],
    ["pink","#eca6a1",pattern("pink",39,39,ring(10,10,4.5,"#ffe0d5")+ring(29.5,29.5,4.5,"#ffe0d5"))],
    ["sage","#89b393",pattern("sage",104,104,
      path("M4 44Q9 4 45 6Q49 35 4 44ZM59 100Q63 59 100 59Q99 90 59 100Z","#b4d1a8")+
      path("M7 60Q47 57 47 98Q11 98 7 60ZM60 4Q101 8 100 46Q62 46 60 4Z","#699978")+
      stroke("M3 47L34 15M58 101L89 70M17 69L49 99M68 13L100 47","#528367",2.3))]
  ];
  const defs=`<defs>
    <linearGradient id="edge"><stop stop-color="#48241d" stop-opacity=".20"/>
      <stop offset=".035" stop-color="#ffffff" stop-opacity=".11"/><stop offset=".13" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset=".84" stop-color="#ffffff" stop-opacity="0"/><stop offset=".94" stop-color="#ffffff" stop-opacity=".1"/>
      <stop offset="1" stop-color="#542c22" stop-opacity=".25"/></linearGradient>
    <linearGradient id="crease" x2="0" y2="1"><stop stop-color="white" stop-opacity=".08"/>
      <stop offset=".29" stop-color="white" stop-opacity=".16"/><stop offset=".80" stop-color="#662d22" stop-opacity=".07"/>
      <stop offset="1" stop-color="#572217" stop-opacity=".23"/></linearGradient>
    <linearGradient id="gold" x2=".2" y2="1"><stop stop-color="#956336"/><stop offset=".32" stop-color="#f6be65"/>
      <stop offset=".56" stop-color="#ffdf98"/><stop offset="1" stop-color="#d09440"/></linearGradient>
    <linearGradient id="cylinder"><stop stop-color="#5e2111" stop-opacity=".4"/><stop offset=".31" stop-color="white" stop-opacity=".16"/>
      <stop offset=".65" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="#5e2111" stop-opacity=".45"/></linearGradient>
    ${prints.map(r=>r[2]).join("")}
    ${pattern("weave",7,7,stroke("M0 2H7M3 0V7","#fff",.85,'opacity=".15"'))}
  </defs>`;
  const face="M4 23Q5 4 29 4Q212 0 444 11Q462 13 461 34L462 475Q459 500 434 500L22 496Q2 496 3 473Z";
  const flap="M6 359Q114 346 218 358Q375 365 460 350V430Q373 441 218 437Q78 424 5 445Z";
  function cloth(x,y,angle,i) {
    const [print,color]=prints[i];
    return group(`translate(${x} ${y}) rotate(${angle} 230 250)`,
      group("translate(7 21)",path(face,"#412519"),'opacity=".28"')+
      group("translate(4 13)",path(face,color)+path(face,"#412519",'opacity=".26"'))+
      path(face,color)+path(face,"url(#"+print+")")+
      path(face,"url(#weave)")+path(face,"url(#edge)")+
      stroke("M6 364Q112 347 220 361Q427 365 460 353","#532e23",6,'opacity=".12"')+
      path(flap,"url(#crease)")+
      stroke("M6 445Q78 424 218 437Q373 441 460 430","#462619",2,'opacity=".18"')+
      stroke("M15 26Q70 6 227 15L444 21M18 478Q228 489 448 478","#fff1cf",2,
        'stroke-dasharray="4 7" opacity=".62" stroke-linecap="round"'));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">${defs}
  <rect width="1200" height="900" fill="#d5c4a8"/>
  ${cloth(-52,-82,-8,0)}${cloth(365,-49,2,1)}${cloth(798,-65,10,2)}
  ${cloth(-69,391,9,3)}${cloth(353,392,-6,4)}${cloth(777,423,8,5)}
  ${pin(92,101,-25,"#db5d43")}${pin(157,85,18,"#1b615c")}${pin(174,143,-11,"#fef2c9")}
  ${stroke("M1045 780C926 786 955 900 845 865C744 833 795 739 848 777C925 830 760 872 673 791","#b44c37",4,'stroke-linecap="round"')}
  ${spool}${scissors}</svg>`;
}
if(typeof module!=="undefined")module.exports=fabricSample;
