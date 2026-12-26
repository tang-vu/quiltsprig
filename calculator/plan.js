/* QuiltSprig — pieced backing and straight-grain binding.
   Whole micrometres keep the joins and the exact-fit boundaries unambiguous. */
"use strict";
const INCH = 25400;
const CM = 10000;
const defaultPlan = Object.freeze({
  width:48*INCH, height:48*INCH, overhang:4*INCH,
  standard:42*INCH, wide:108*INCH, binding:2.5*INCH, rotate:true
});
const constraints = {
  width: [1,300], height:[1,300], overhang:[0,20],
  standard:[18,72], wide:[60,156], binding:[2,3]
};
const numeric = Object.keys(constraints);
function validDimension(name,value) {
  const [low, high] = constraints[name];
  return Number.isSafeInteger(value) && value>=low*INCH && value<=high*INCH &&
    (name!=="binding" || value%(INCH/8)===0);
}
function measure(value, scale) {
  const digits = String(value).trim().replace(",",".");
  if(!/^(?:\d+|\d*\.\d{1,4})$/.test(digits)) return NaN;
  return Math.round(Number(digits)*scale);
}
function lengthInfo(length) {
  return { length, eighths:Math.ceil(length/(4.5*INCH)), tenths:Math.ceil(length/(10*CM)) };
}
function cutPanels(span, cut, wof, rotated) {
  // Joining two panels with a half-inch seam consumes one inch in total.
  const panels = Math.max(1,Math.ceil((span-INCH)/(wof-INCH)));
  const joined = panels*wof - (panels-1)*INCH;
  return { panels, wof, cut, rotated, joined, excess:joined-span, ...lengthInfo(panels*cut) };
}
function plan(options) {
  for(const name of numeric) {
    if(!validDimension(name,options[name])) throw new RangeError(name);
  }
  if(typeof options.rotate!=="boolean") throw new RangeError("rotate");
  const width = options.width + 2*options.overhang;
  const height = options.height + 2*options.overhang;
  function backing(wof) {
    const down = cutPanels(width,height,wof,false);
    const across = cutPanels(height,width,wof,true);
    if(options.rotate && (across.length < down.length ||
      (across.length===down.length && across.panels < down.panels))) return across;
    return down;
  }
  const perimeter = 2*(options.width+options.height);
  const needed = perimeter + 12*INCH;
  const strips = Math.ceil((needed-options.binding)/(options.standard-options.binding));
  const joined = strips*options.standard - (strips-1)*options.binding;
  return {
    width,height,
    standard:backing(options.standard), wide:backing(options.wide),
    binding:{ perimeter, needed, joined, strips, ...lengthInfo(strips*options.binding) }
  };
}
function yardage(eighths) {
  const whole = Math.floor(eighths/8);
  return (whole || "") + ["","⅛","¼","⅜","½","⅝","¾","⅞"][eighths%8] + " yd";
}
function encodePlan(input,unit) {
  plan(input);
  return "#v1="+[unit,...numeric.map(k=>input[k]),Number(input.rotate)].join("-");
}
function decodePlan(hash) {
  if(!/^#v1=(in|cm)(-\d{1,7}){6}-[01]$/.test(hash)) return null;
  const [unit,...values] = hash.slice(4).split("-");
  const data = Object.fromEntries(numeric.map((key,i)=>[key,Number(values[i])]));
  data.rotate = values.at(-1)==="1";
  if(!numeric.every(k=>validDimension(k,data[k]))) return null;
  return {unit,data};
}
if(typeof module!=="undefined") module.exports={
  INCH,CM,defaultPlan,validDimension,measure,lengthInfo,plan,yardage,encodePlan,decodePlan
};
