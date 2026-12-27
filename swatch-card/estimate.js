/* The free Orchard stars chart cuts each square size from its own strips.
   Work in whole micrometres. Round each fabric for the shop, then round its
   line cost to one minor currency unit (one đồng for VND). Skipping a
   fabric never changes the cutting chart. */
"use strict";
const starFabrics = (() => {
  const sizes = typeof module !== "undefined" ? require("../calculator/plan.js") :
    { INCH, validDimension, lengthInfo };
  const counts = [[16,16],[0,8],[0,4],[0,8],[0,4],[0,8]];
  const units = {yd:8, m:10};
  function cents(input,currency) {
    const raw=String(input).trim().replace(",",".");
    if(!raw) return null;
    if(currency==="VND")return /^\d{1,7}$/.test(raw) ? Number(raw) : NaN;
    if(!/^(?:\d{1,5}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw)) return NaN;
    const [major,minor=""] = raw.split(".");
    return Number(major)*100+Number(minor.padEnd(2,"0"));
  }
  function cuts(width) {
    if(!sizes.validDimension("standard",width)) throw new RangeError("usable width");
    const plain = sizes.INCH*13/2, starter = sizes.INCH*7;
    const plainAcross = Math.floor(width/plain), starterAcross = Math.floor(width/starter);
    return counts.map(([squares,starts],index)=>{
      const small=Math.ceil(squares/plainAcross);
      const large=Math.ceil(starts/starterAcross);
      return {letter:"ABCDEF"[index], squares,starts, small,large,
        ...sizes.lengthInfo(small*plain+large*starter)};
    });
  }
  function estimate(width,unit,rate,stash=Array(6).fill(false)) {
    if(!Object.hasOwn(units,unit) || !Array.isArray(stash) || stash.length!==6 ||
        !Array.from(stash).every(flag=>typeof flag==="boolean")) throw new RangeError("purchase settings");
    if(rate!==null && (!Number.isSafeInteger(rate)||rate<0||rate>9999999)) throw new RangeError("price");
    const rows=cuts(width).map((row,i)=>{
      const quantity=unit==="yd" ? row.eighths : row.tenths;
      const buy=stash[i] ? 0 : quantity;
      const cents= !buy ? 0 : rate===null ? null :
        Math.floor((rate*buy+units[unit]/2)/units[unit]);
      return {...row,quantity,buy,cents};
    });
    const sum=key=>rows.reduce((n,item)=>n+item[key],0);
    const buy=sum("buy");
    return {rows, total:sum("quantity"), buy, cents:rate===null && buy ? null : sum("cents")};
  }
  return {cuts,cents,estimate};
})();
if(typeof module!=="undefined") module.exports=starFabrics;
