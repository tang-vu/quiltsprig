/* One pair of fabrics. Keep integer lengths so a strip that exactly fits six
   starter squares stays a six-square strip when the reader changes units.
   One count is 0.000001 cm. 1/16 inch and all accepted decimals are exact. */
"use strict";
const hstPlan = (() => {
  const inch = 2540000;
  const cm = 1000000;
  const seam = inch / 4;
  const units = { in: inch, cm };
  const fields = ["finished", "needed", "a", "b", "extra"];
  const limits = Object.freeze({
    finished: [inch / 2, 36 * inch], needed: [1, 9999],
    a: [inch, 156 * inch], b: [inch, 156 * inch], extra: [0, 50],
    sample: [1, 40 * inch]
  });
  const orchard = Object.freeze({finished: 6 * inch, needed: 16, a: 42 * inch, b: 42 * inch, extra: 0});
  const eighths = ["", "⅛", "¼", "⅜", "½", "⅝", "¾", "⅞"];
  const ceil = (n, d) => Math.floor((n + d - 1) / d);
  const validUnit = unit => unit === "cm" || unit === "in";
  const validMethod = n => n === 2 || n === 8;

  function valid(field, n) {
    return Object.hasOwn(limits,field) && Number.isSafeInteger(n) &&
      n >= limits[field][0] && n <= limits[field][1];
  }
  function integer(raw) {
    const text = String(raw).trim();
    return /^\d{1,9}$/.test(text) ? Number(text) : NaN;
  }
  function measure(raw, unit) {
    if (!validUnit(unit)) return NaN;
    const normalized = String(raw).trim().replace(/\s+/g," ").replace(",",".");
    // Quilting patterns commonly print mixed inches as 3-1/2" or 3½″.
    const text = normalized.replace(unit==="in" ? /\s*(?:″|"|in|po|Zoll)$/i : /\s*cm$/i,"");
    if (unit === "in") {
      const glyph = eighths.indexOf(text.slice(-1));
      if (glyph > 0 && /^\d{0,5}$/.test(text.slice(0,-1).trim())) {
        return Number(text.slice(0,-1).trim()) * inch + glyph * (inch/8);
      }
      const fraction = /^(?:(\d{1,5})[ -])?(\d{1,2})\/(2|4|8|16)$/.exec(text);
      if (fraction) {
        const num = Number(fraction[2]), den = Number(fraction[3]);
        if (num < 1 || num >= den) return NaN;
        return Number(fraction[1] || 0) * inch + num * (inch / den);
      }
    }
    const parts = /^(\d{0,5})(?:\.(\d{1,6}))?$/.exec(text);
    if (!parts || !text) return NaN;
    const scale = units[unit];
    const decimals = parts[2] || "";
    if (unit === "in" && decimals.length > 4) return NaN;
    return Number(parts[1]) * scale + Number(decimals) * (scale / 10 ** decimals.length);
  }

  // No locale-dependent floating point parsing or repeated conversions.
  function input(n, unit, lang="en") {
    if (!validUnit(unit) || !Number.isSafeInteger(n) || n < 0) throw new RangeError("measurement");
    const digits = unit === "in" ? 4 : 6;
    const decimal = (n / units[unit]).toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
    return lang === "en" ? decimal : decimal.replace(".", ",");
  }
  function eighthsLabel(n) {
    return (n < 8 ? "" : String(Math.floor(n / 8))) + eighths[n % 8] || "0";
  }
  function dimension(n, unit, lang="en") {
    if (unit === "in" && n % (inch/8) === 0) return eighthsLabel(n / (inch/8)) + "″";
    if (unit === "in" && n % (inch/16) === 0) {
      return (n >= inch ? Math.floor(n / inch)+" " : "") + (n / (inch/16)) % 16 + "/16″";
    }
    const value = input(n,unit,lang);
    const prefix = unit === "in" && n % (inch / 10000) !== 0 ? "≈" : "";
    return prefix + value + (unit === "in" ? "″" : "\u00a0cm");
  }
  function order(length, extra) {
    // Round upward only once, from the purchase length for this fabric.
    const scaled = length * (100 + extra);
    if (!Number.isSafeInteger(scaled)) throw new RangeError("length");
    return { eighths: ceil(scaled, 100 * inch * 9 / 2), tenths: ceil(scaled, 100 * cm * 10) };
  }
  function fabric(width, square, pairs, extra) {
    const across = Math.floor(width / square);
    if (across === 0) return {width, across, fits:false};
    const strips = ceil(pairs, across);
    const length = strips * square;
    const last = pairs - (strips-1) * across;
    const left = width - last * square;
    return { width, across, fits:true, strips, last, left, length, ...order(length,extra) };
  }
  function calculate(data, method) {
    if (!validMethod(method)) throw new RangeError("method");
    for (const key of fields) if (!valid(key,data?.[key])) throw new RangeError(key);
    const { finished, needed, extra } = data;
    const trim = finished + 2 * seam;
    const square = (finished + inch) * (method === 8 ? 2 : 1);
    const pairs = ceil(needed,method);
    const made = pairs * method;
    const a = fabric(data.a, square, pairs, extra);
    const b = fabric(data.b, square, pairs, extra);
    return {method, finished, needed, extra, trim, square, pairs, made, spare:made-needed, a, b, fits:a.fits&&b.fits};
  }
  function check(width, height, trim) {
    if (![width,height,trim].every(n=>valid("sample",n))) throw new RangeError("sample");
    if (Math.min(width,height) < trim) return "short";
    if (Math.max(width,height) > trim) return "trim";
    return "ready";
  }

  function encode(data, method, unit) {
    if (!validUnit(unit)) throw new RangeError("unit");
    calculate(data,method);
    return "#hst1=" + [unit, method, ...fields.map(name=>data[name])].join("-");
  }
  function decode(raw) {
    if (typeof raw !== "string" || !/^#hst1=(in|cm)-[28](?:-\d{1,9}){5}$/.test(raw)) return null;
    const [unit,mode,...values] = raw.slice(6).split("-");
    const data = Object.fromEntries(fields.map((key,i)=>[key,Number(values[i])]));
    if (!fields.every(key=>valid(key,data[key]))) return null;
    return { unit, method:Number(mode), data };
  }
  return Object.freeze({ inch,cm,seam,fields:Object.freeze(fields),orchard,valid,integer,measure,input,
    dimension,eighthsLabel,calculate,check,encode,decode });
})();
if (typeof module !== "undefined") module.exports = hstPlan;
