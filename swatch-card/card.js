/* The card lives only in this tab. Its optional URL fragment carries six RGB values. */
"use strict";
(() => {
  const by = id => document.getElementById(id);
  const lang = document.documentElement.lang;
  const locale = {en:"en-US",fr:"fr-FR",de:"de-DE",vi:"vi-VN"}[lang];
  const sheet = by("sheet");
  const scale = by("scale"), width = by("width"), unit = by("unit");
  const rate = by("rate"), currency = by("currency");
  const paper = by("paper");
  const fabrics = Array.from(document.querySelectorAll("#fabrics li"), row => ({
    color:row.querySelector("[type=color]"), name:row.querySelector("[type=text]"),
    owned:row.querySelector("[type=checkbox]"), amount:row.querySelector(".amount")
  }));
  const choices = Array.from(document.querySelectorAll(".choices button"));
  const printers = document.querySelectorAll(".print");
  const prices = new Map();
  const currentKey = () => currency.value + "-" + unit.value;
  let microns = defaultPlan.standard;
  const decimal = (number,digits) => number.toLocaleString(locale,{minimumFractionDigits:digits,
    maximumFractionDigits:digits, useGrouping:false});
  const quantity = n => unit.value==="yd" ? (n ? yardage(n) : "0 yd") : decimal(n/10,2)+" m";
  const cash = n => n === null ? "—" : currency.value === "VND" ? n.toLocaleString(locale) : decimal(n/100,2);
  const rateError = by("rate-error"), fractionalError = rateError.textContent;
  function setWidth() {
    width.value = (microns/(scale.value==="cm"?CM:INCH)).toLocaleString(locale,
      {maximumFractionDigits:4,useGrouping:false});
  }
  const rows = [...paper.querySelectorAll("tbody tr")];
  function renderPalette(colors,remember=false) {
    const hash = "#colors="+colors.join("");
    by("quilt").innerHTML = patchwork(colors);
    paper.querySelector(".proof svg").innerHTML = patchwork(colors);
    fabrics.forEach(({color},i)=>{
      if(color.value !== "#"+colors[i]) color.value = "#"+colors[i];
      rows[i].querySelector("rect").setAttribute("fill","#"+colors[i]);
      rows[i].querySelector("small").textContent = "#"+colors[i].toUpperCase();
    });
    choices.forEach((button,i)=>button.setAttribute("aria-pressed",String(colors.join("")===palettes[i].join(""))));
    for(const link of document.querySelectorAll(".languages a,#pattern")) link.hash=hash;
    if(remember && location.hash!==hash) history.replaceState(null,"",hash);
  }
  function printData(result,price) {
    const {rows:items,total,buy,cents} = result;
    by("roll").textContent = sheet.querySelector("label[for=width]").textContent+" "+width.value+" "+
      scale.selectedOptions[0].textContent + (price===null?"":"   ·   "+cash(price)+" "+currency.value+"/"+unit.value);
    items.forEach((entry,i)=>{
      const cells=rows[i].cells;
      cells[1].querySelector("bdi").textContent=fabrics[i].name.value.trim();
      cells[2].textContent=quantity(entry.quantity);
      cells[3].textContent=entry.buy?quantity(entry.buy):by("in-stock").textContent;
      cells[4].textContent=cash(entry.cents);
    });
    const foot=paper.querySelector("tfoot tr").cells;
    foot[1].textContent=quantity(total);
    foot[2].textContent=quantity(buy);
    foot[3].textContent=cash(cents);
    foot[4].textContent=price===null?"":currency.value;
  }
  function render() {
    const price=starFabrics.cents(rate.value,currency.value);
    rateError.textContent=currency.value==="VND" ? rateError.dataset.vnd : fractionalError;
    rate.inputMode=currency.value==="VND" ? "numeric" : "decimal";
    const badRate=Number.isNaN(price), badWidth=!validDimension("standard",microns);
    const bad=badRate || badWidth;
    for(const [field,invalid] of [[rate,badRate],[width,badWidth]]) {
      field.setAttribute("aria-invalid",String(invalid));
      by(field.id+"-error").hidden=!invalid;
    }
    by("invalid").hidden=!bad;
    by("complete").hidden=true;
    by("rate-unit").textContent=unit.value;
    printers.forEach(button=>{button.disabled=bad;});
    document.documentElement.classList.toggle("card-ready",!bad);
    by("backing").hash=badWidth?"":encodePlan({...defaultPlan,standard:microns},scale.value);
    if(badWidth) {
      for(const key of ["whole","need","money"]) by(key).textContent="—";
      fabrics.forEach(f=>f.amount.textContent="—");
      by("receipt").textContent="";
      return false;
    }
    const result = starFabrics.estimate(microns,unit.value,badRate?null:price,fabrics.map(f=>f.owned.checked));
    by("whole").textContent=quantity(result.total);
    by("need").textContent=quantity(result.buy);
    by("money").textContent=badRate?"—":result.cents===null?by("money").dataset.blank:
      cash(result.cents)+" "+currency.value;
    by("money").classList.toggle("empty",result.cents===null);
    by("complete").hidden=!!result.buy;
    by("receipt").textContent=by("need").previousElementSibling.textContent+" · "+by("need").textContent+
      (result.cents===null?"":" · "+by("money").textContent);
    result.rows.forEach((entry,i)=>{
      fabrics[i].amount.textContent=quantity(entry.quantity)+
        (entry.cents===null || !entry.buy?"":"  ·  "+cash(entry.cents)+" "+currency.value);
    });
    if(!bad) printData(result,price);
    return !bad;
  }
  for(const {color,name,owned} of fabrics) {
    const allColors = () => fabrics.map(f=>f.color.value.slice(1));
    color.addEventListener("input",()=>renderPalette(allColors()));
    color.addEventListener("change",()=>renderPalette(allColors(),true));
    name.addEventListener("input",render);
    owned.addEventListener("change",render);
  }
  choices.forEach((button,i)=>button.addEventListener("click",()=>renderPalette(palettes[i],true)));
  width.addEventListener("input",()=>{
    microns=measure(width.value,scale.value==="cm"?CM:INCH);
    render();
  });
  scale.addEventListener("change",()=>{
    if(validDimension("standard",microns)) setWidth();
    else { width.value="";microns=NaN; }
    render();
  });
  rate.addEventListener("input",()=>{prices.set(currentKey(),rate.value);render();});
  for(const field of [unit,currency]) field.addEventListener("change",()=>{
    rate.value=prices.get(currentKey())||"";
    render();
  });
  window.addEventListener("hashchange",()=>{
    if(location.hash.startsWith("#colors="))renderPalette(decodePalette(location.hash));
  });
  sheet.addEventListener("submit",event=>event.preventDefault());
  printers.forEach(button=>button.addEventListener("click",()=>{if(render()) window.print();}));
  window.addEventListener("beforeprint",render);
  setWidth();
  renderPalette(decodePalette(location.hash));
  render();
  sheet.hidden=false;
})();
