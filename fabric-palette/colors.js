/* Palette operations are independent of file handling and the DOM.
   Input is straight RGBA from a reduced canvas, in sRGB. Fully transparent
   areas do not contribute. Other pixels are composited on the white mat.
   OKLab definition https://bottosson.github.io/posts/oklab/
   Relative luminance https://www.w3.org/TR/WCAG22/#dfn-relative-luminance */
"use strict";
const quiltColors = (() => {
  const letters = "ABCDEF";
  // The four diagonal pairs, including their frequency in Orchard stars.
  const pairs = [[0,1,16],[0,3,16],[2,5,8],[4,5,8]];
  const clamp = (n,min,max)=>Math.min(max,Math.max(min,n));
  const channel = Array.from({length:256},(_,b)=>{
    const value=b/255;
    return value<=.04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
  });
  function clean(value) {
    if(typeof value!=="string" || value.length>16)return null;
    const code=value.trim().replace(/^#/,"").toLowerCase();
    if(/^[a-f0-9]{3}$/.test(code))return [...code].map(s=>s+s).join("");
    return /^[a-f0-9]{6}$/.test(code)?code:null;
  }
  const toHex = rgb=>rgb.map(x=>clamp(Math.round(x),0,255).toString(16).padStart(2,"0")).join("");
  const toRGB = hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  const decode = fragment=>typeof fragment==="string"&&/^#colors=[a-f0-9]{36}$/i.test(fragment)?
    fragment.slice(8).toLowerCase().match(/.{6}/g):null;
  function encode(slots) {
    if(!Array.isArray(slots)||slots.length!==6 || slots.some(slot=>!/^[a-f0-9]{6}$/.test(slot.hex)))throw new RangeError("colors");
    return "#colors="+slots.map(s=>s.hex).join("");
  }
  function lab(rgb) {
    const [r,g,b]=rgb.map(v=>channel[v]);
    const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
    const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
    const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
    return [
      .2104542553*l+.793617785*m-.0040720468*s,
      1.9779984951*l-2.428592205*m+.4505937099*s,
      .0259040371*l+.7827717662*m-.808675766*s
    ];
  }
  function luminance(hex) {
    const [r,g,b]=toRGB(hex);
    return .2126*channel[r]+.7152*channel[g]+.0722*channel[b];
  }
  function gray(hex) {
    const value=luminance(hex);
    const srgb=value<=.0031308?12.92*value:1.055*value**(1/2.4)-.055;
    return toHex(Array(3).fill(srgb*255));
  }
  const ink = hex=>luminance(hex)>.179?"#000000":"#ffffff";
  const distance = (a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  const ratio = (x,y)=>(Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  function closest(slots){
    const values=slots.map(s=>luminance(s.hex));
    return pairs.map(([a,b])=>({a:letters[a],b:letters[b],ratio:ratio(values[a],values[b])}))
      .sort((a,b)=>a.ratio-b.ratio)[0];
  }
  function lightFirst(slots) {
    return slots.slice().sort((a,b)=>luminance(b.hex)-luminance(a.hex));
  }
  function* orders(rest,base=[]) {
    if(!rest.length)yield base;
    for(const k of rest)yield* orders(rest.filter(n=>n!==k),[...base,k]);
  }
  const permutations=[...orders([0,1,2,3,4,5])];
  function better(candidate,current) {
    for(let i=0;i<candidate.length;i++){
      const gap=candidate[i]-current[i];
      if(Math.abs(gap)>1e-10)return gap>0;
    }
    return false;
  }
  function balance(slots) {
    if(slots.length!==6)throw new RangeError("six colors");
    const values=slots.map(s=>luminance(s.hex));
    const contrasts=values.map(a=>values.map(b=>ratio(a,b)));
    let best=null, winner=null;
    // Maximize the weakest seam first. Break ties using the weighted mean,
    // a light background and the fewest moves. No new colors are introduced.
    for(const order of permutations){
      let min=Infinity,sum=0;
      for(const [a,b,weight] of pairs){
        const contrast=contrasts[order[a]][order[b]];
        min=Math.min(min,contrast);
        sum+=weight*contrast;
      }
      const score=[min,sum,values[order[0]],order.filter((v,i)=>v===i).length];
      if(!best||better(score,best)){best=score;winner=order;}
    }
    return winner.map(i=>slots[i]);
  }

  // Small, center-weighted samples reduce one-pixel speckle from fabric
  // texture. The automatic and manual picker use the same sampler.
  function read(image,x,y) {
    const {width,height,data}=image;
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=width||y>=height)return null;
    const at=(y*width+x)*4;
    if(data[at+3]===0)return null;
    const radius=Math.min(2,Math.floor(Math.min(width,height)/160));
    let red=0,green=0,blue=0,mass=0;
    for(let row=Math.max(0,y-radius);row<=Math.min(height-1,y+radius);row++){
      for(let col=Math.max(0,x-radius);col<=Math.min(width-1,x+radius);col++){
        const i=4*(row*width+col);
        const alpha=data[i+3]/255;
        if(alpha===0)continue;
        const weight=1+2*radius-Math.abs(col-x)-Math.abs(row-y);
        red+=weight*(255+(data[i]-255)*alpha);
        green+=weight*(255+(data[i+1]-255)*alpha);
        blue+=weight*(255+(data[i+2]-255)*alpha);
        mass+=weight;
      }
    }
    return [Math.round(red/mass),Math.round(green/mass),Math.round(blue/mass)];
  }
  function sample(image,x,y) {
    const rgb=read(image,x,y);
    return rgb?{hex:toHex(rgb),x,y,kind:"pick"}:null;
  }
  function gather(image) {
    const {width,height,data}=image;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>1200*900||
       data?.length!==width*height*4)throw new RangeError("preview");
    const points=[],groups=new Map();
    const step=Math.max(1,Math.ceil(Math.sqrt(width*height/15000)));
    function add(x,y){
      const rgb=read(image,x,y);
      if(!rgb)return;
      const [r,g,b]=rgb;
      const key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
      const point={x,y,rgb,v:lab(rgb)};
      points.push(point);
      const group=groups.get(key);
      if(group){
        group.n++;
        for(let i=0;i<3;i++)group.v[i]+=(point.v[i]-group.v[i])/group.n;
      } else groups.set(key,{v:point.v.slice(),n:1});
    }
    for(let y=Math.min(height-1,Math.floor(step/2));y<height;y+=step){
      for(let x=Math.min(width-1,Math.floor(step/2));x<width;x+=step)add(x,y);
    }
    if(!points.length){
      for(let i=3;i<data.length;i+=4)if(data[i]){const k=(i-3)/4;add(k%width,Math.floor(k/width));break;}
    }
    return {points,bins:[...groups.values()]};
  }
  function groupColors(bins) {
    // Weighted farthest-point seeding, then up to eight Lloyd iterations.
    // Reserve more than six centroids so that fabric shadows can be merged.
    const centers=[];
    const nearest=bins.map(()=>Infinity);
    while(centers.length<Math.min(11,bins.length)){
      let best=-1,choice=null;
      for(const [i,b] of bins.entries()){
        const v=b.v;
        if(centers.length)nearest[i]=Math.min(nearest[i],distance(v,centers.at(-1)));
        const distinct=centers.length?nearest[i]:1;
        const score=distinct*Math.sqrt(b.n)*(1+2.5*Math.hypot(v[1],v[2]));
        if(score>best){choice=v;best=score;}
      }
      if(!choice||best<1e-7)break;
      centers.push(choice.slice());
    }
    let counts;
    for(let iter=0;iter<8;iter++){
      const sums=centers.map(()=>[0,0,0]);
      counts=centers.map(()=>0);
      let movement=0;
      for(const bin of bins){
        let d=Infinity,k=0;
        for(let i=0;i<centers.length;i++){
          const error=distance(centers[i],bin.v);
          if(error<d){k=i;d=error;}
        }
        counts[k]+=bin.n;
        for(let c=0;c<3;c++)sums[k][c]+=bin.n*bin.v[c];
      }
      for(let i=0;i<centers.length;i++){
        if(!counts[i])continue;
        const adjusted=sums[i].map(x=>x/counts[i]);
        movement+=distance(adjusted,centers[i]);
        centers[i]=adjusted;
      }
      if(movement<1e-8)break;
    }
    return centers.map((v,i)=>({v,n:counts[i]})).filter(c=>c.n>0);
  }
  function distinct(groups,size) {
    const chosen=[];
    const sensible=groups.filter(c=>c.n>=Math.max(1,size*.003));
    const options=sensible.length?sensible:groups;
    while(chosen.length<6){
      let winner=null,high=-1;
      for(const candidate of options){
        const gap=chosen.length?Math.min(...chosen.map(c=>distance(c.v,candidate.v))):1;
        if(gap<.0025)continue;
        const vivid=1+3*Math.hypot(candidate.v[1],candidate.v[2]);
        const score=Math.sqrt(candidate.n*gap)*vivid;
        if(score>high){winner=candidate;high=score;}
      }
      if(!winner)break;
      chosen.push(winner);
    }
    return chosen;
  }
  function representative(center,points,chosen,image){
    let best=Infinity,pick=null;
    for(const point of points){
      const error=distance(center.v,point.v);
      if(error>best)continue;
      const x=(point.x+.5)/image.width,y=(point.y+.5)/image.height;
      let score=error+.00045*((x-.5)**2+(y-.5)**2);
      if(x<.045||x>.955||y<.055||y>.945)score+=.0008;
      for(const s of chosen){
        const d=((point.x-s.x)/image.width)**2+((point.y-s.y)/image.height)**2;
        score+=Math.max(0,.018-d)*.035;
      }
      if(score<best){best=score;pick=point;}
    }
    return {x:pick.x,y:pick.y,hex:toHex(pick.rgb),kind:"pick"};
  }
  function addTones(selected) {
    // A flat color or a very sparse photo cannot yield six distinct
    // measurements. Explicitly label the additional tints and shades.
    const candidates=new Map();
    for(const slot of selected){
      const rgb=toRGB(slot.hex);
      for(const edge of [0,255])for(let i=1;i<=15;i++){
        const mix=rgb.map(c=>Math.round(c+(edge-c)*i/16));
        candidates.set(toHex(mix),lab(mix));
      }
    }
    const used=selected.map(s=>lab(toRGB(s.hex)));
    while(selected.length<6){
      let high=-1,choice=null;
      for(const [hex,v] of candidates){
        const score=Math.min(...used.map(p=>distance(v,p)));
        if(score>high){high=score;choice=hex;}
      }
      selected.push({hex:choice,x:null,y:null,kind:"tone"});
      used.push(candidates.get(choice));
      candidates.delete(choice);
    }
  }
  function extract(image) {
    const {points,bins}=gather(image);
    if(!points.length)return null;
    const combined=distinct(groupColors(bins),points.length);
    const selected=[];
    for(const center of combined){
      const item=representative(center,points,selected,image);
      if(!selected.some(s=>s.hex===item.hex))selected.push(item);
    }
    if(selected.length<6)addTones(selected);
    return balance(selected);
  }
  return Object.freeze({clean,toHex,toRGB,decode,encode,lab,luminance,gray,ink,closest,lightFirst,balance,sample,extract});
})();
if(typeof module!=="undefined")module.exports=quiltColors;
