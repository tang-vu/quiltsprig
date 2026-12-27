// The browser can supply a region in a language tag, but it need not do so.
// No IP lookup, location permission, cookie or network service is involved.
(() => {
  "use strict";
  const labels = {
    en:["English", "Language", "Automatic", "Switching languages reloads this page. Unsaved entries and photos will be cleared. Continue?"],
    vi:["Tiếng Việt", "Ngôn ngữ", "Tự động", "Đổi ngôn ngữ sẽ tải lại trang, xóa ảnh và các mục chưa lưu. Bạn muốn tiếp tục không?"],
    de:["Deutsch", "Sprache", "Automatisch", "Beim Sprachwechsel wird die Seite neu geladen. Ungesicherte Eingaben und Fotos gehen verloren. Fortfahren?"],
    fr:["Français", "Langue", "Automatique", "Changer de langue recharge la page et efface les saisies et photos non enregistrées. Continuer ?"]
  };
  const supported = code => Object.hasOwn(labels,code);
  const byRegion = {en:"By region",vi:"Theo vùng",de:"Nach Region",fr:"Selon la région"};
  function resolve(choice, languages, region) {
    if (supported(choice)) return choice;
    const preferences = languages.map(tag=>tag.split(/[-_]/)[0].toLowerCase()).filter(supported);
    const first = preferences[0];
    const local = (primary, alternate) => preferences.find(code=>code===primary || code===alternate) || primary;
    if (choice !== "region" && first) return first;
    if (!region && languages.length) {
      try { region = new Intl.Locale(languages[0].replaceAll("_","-")).region; }
      catch { /* An invalid or incomplete tag has no usable region. */ }
    }
    switch (region?.toUpperCase()) {
      case "VN": return "vi";
      case "DE": case "AT": case "LI": return "de";
      case "CH": return local("de","fr");
      case "FR": case "MC": return "fr";
      case "BE": case "LU": return local("fr","de");
      case "CA": return local("en","fr");
      case "US": case "GB": case "IE": case "AU": case "NZ": case "MT": return "en";
      default: return first || "en";
    }
  }
  if (typeof document === "undefined") {
    module.exports = {resolve};
    return;
  }

  const storageKey = "quiltsprig.language";
  const here = document.documentElement.lang;
  const current = new URL(location.href);
  const requested = current.searchParams.get("lang");
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language || ""];
  const automatic = resolve(null,languages);
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch { /* Private browsing. */ }
  // The unsuffixed path doubles as English and the default entry. A shared
  // /fr/, /de/ or /vi/ URL stays in that language even on a different device.
  const target = supported(requested) ? requested :
    here === "en" ? resolve(saved,languages) : here;
  function page(code) {
    const parent = here === "en" ? "./" : "../";
    const suffix = code === "en" ? "" : code+"/";
    const file = location.protocol === "file:" ? "index.html" : "";
    const url = new URL(parent + suffix + file, current);
    url.search = location.search;
    url.hash = location.hash;
    return url;
  }
  if (target !== here) {
    location.replace(page(target).href);
    return;
  }

  // A local preview has no web server to resolve a directory to index.html.
  // Resolve links before the individual tools cache their share targets.
  if (location.protocol === "file:") {
    const assets = new URL(".",document.currentScript.src);
    for (const link of document.querySelectorAll("a[href]")) {
      if (link.protocol !== "file:" || !link.href.startsWith(assets.href)) continue;
      if (link.pathname.endsWith("/")) link.pathname += "index.html";
      const file = link.pathname.slice(assets.pathname.length);
      if (assets.pathname.endsWith("/Support/") && /^orchard-stars(?:-(?:vi|fr|de))?\.pdf$/.test(file)) {
        link.pathname = new URL("../output/pdf/"+file,assets).pathname;
      }
    }
  }

  const header = document.querySelector("header");
  const control = document.createElement("label");
  control.className = "language-control";
  control.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
  const code = document.createElement("span");
  code.setAttribute("aria-hidden","true");
  code.textContent = here.toUpperCase();
  const select = document.createElement("select");
  select.id = "site-language";
  select.setAttribute("aria-label",labels[here][1]);
  select.title = labels[here][1];
  select.add(new Option(labels[here][2]+" · "+labels[automatic][0],"auto"));
  const regional = resolve("region",languages);
  select.add(new Option(byRegion[here]+" · "+labels[regional][0],"region"));
  for (const [lang,[name]] of Object.entries(labels)) {
    const option = new Option(name,lang);
    option.lang = lang;
    select.add(option);
  }
  const selection = () => saved==="region" && regional===here ? "region" :
    !supported(saved) && automatic === here && !supported(requested) ? "auto" : here;
  select.value = selection();
  control.append(code,select);
  header.insertBefore(control,header.querySelector(".store"));
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    try { saved = localStorage.getItem(storageKey); } catch { /* Private browsing. */ }
    select.value = selection();
  });

  // Preserve only the shareable fragment supplied by the active tool.
  // Project names, photos, inventory and prices never go into URLs or storage.
  let edited = false;
  document.addEventListener("input", event => {
    if (event.target.matches("#settings input,#settings select,#sheet input:not([type=color]),#sheet select,input[type=file]")) edited = true;
  });
  document.addEventListener("reset", () => { edited = false; });
  function choose(choice,link) {
    const next = resolve(choice,languages);
    if (next !== here && edited && !window.confirm(labels[here][3])) {
      select.value = selection();
      return;
    }
    saved = supported(choice) || choice === "region" ? choice : null;
    let persisted = false;
    try {
      if (saved) localStorage.setItem(storageKey,saved);
      else localStorage.removeItem(storageKey);
      persisted = true;
    } catch { /* Pin English in the URL if the browser cannot save a choice. */ }
    const url = page(next);
    url.searchParams.delete("lang");
    if (!persisted && next === "en" && automatic !== "en") url.searchParams.set("lang","en");
    const alternate = link || document.querySelector('.languages a[lang="'+next+'"],footer nav a[lang="'+next+'"]');
    if (alternate?.hash) url.hash = alternate.hash;
    if (next === here) {
      select.value = saved || "auto";
      try { history.replaceState(history.state,"",url); } catch { /* Local file. */ }
    } else {
      location.assign(url);
    }
  }
  select.addEventListener("change", () => choose(select.value));
  document.addEventListener("click",event => {
    const link = event.target.closest(".languages a[lang],footer nav a[lang]");
    if (!link) {
      // The native app and browsers without storage can explicitly request
      // English. Keep it on internal page links without modifying share links.
      if (here==="en" && new URL(location.href).searchParams.get("lang")==="en") {
        const anchor = event.target.closest("a[href]");
        if (!anchor || anchor.getAttribute("href").startsWith("#") || anchor.origin!==location.origin) return;
        if (!/\/(?:index\.html)?$/.test(anchor.pathname)) return;
        const target = new URL(anchor.href);
        target.searchParams.set("lang","en");
        anchor.href = target.href;
      }
      return;
    }
    if (!supported(link.lang) || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose(link.lang,link);
  });
})();
