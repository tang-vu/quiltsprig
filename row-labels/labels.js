(() => {
  "use strict";

  const words = {
    en: {
      row: "Row", pieces: "patches", labels: "labels", page: "Sheet",
      left: "Start left", right: "Start right", sewn: "Sewn",
      press: {left: "Press left", right: "Press right", open: "Press open"},
      cut: "Cut along the dashed lines. Pin each label to the first patch in its row.",
    },
    vi: {
      row:"Hàng", pieces:"miếng", labels:"nhãn", page:"Tờ",
      left:"Từ trái", right:"Từ phải", sewn:"Đã may",
      press:{left:"Là sang trái",right:"Là sang phải",open:"Là rẽ đường may"},
      cut:"Cắt theo nét đứt. Ghim nhãn vào miếng đầu tiên của mỗi hàng.",
    },
    de: {
      row: "Reihe", pieces: "Teile", labels: "Etiketten", page: "Blatt",
      left: "Links beginnen", right: "Rechts beginnen", sewn: "Genäht",
      press: {left: "Nach links bügeln", right: "Nach rechts bügeln", open: "Auseinanderbügeln"},
      cut: "An den gestrichelten Linien ausschneiden. Am ersten Teil der jeweiligen Reihe feststecken.",
    },
    fr: {
      row: "Rangée", pieces: "pièces", labels: "étiquettes", page: "Feuille",
      left: "Départ à gauche", right: "Départ à droite", sewn: "Cousue",
      press: {left: "Repasser à gauche", right: "Repasser à droite", open: "Ouvrir les coutures"},
      cut: "Découpez le long des pointillés. Épinglez chaque étiquette sur la première pièce de sa rangée.",
    },
  };
  const palettes = {
    orchard: ["#cb4c2d", "#174e43"],
    sea: ["#327a95", "#5baca0"],
    plum: ["#a84263", "#59335e"],
    ink: ["#181818", "#686868"],
  };
  const text = words[document.documentElement.lang];
  const byId = id => document.getElementById(id);
  const settings = byId("settings");
  const project = byId("project");
  const paper = byId("paper");
  const palette = byId("palette");
  const odd = byId("odd");
  const even = byId("even");
  const workbench = document.querySelector(".workbench");
  const sheets = byId("sheets");
  const perSheet = 10;
  let page = 1;

  // Text typed here belongs only to the current sheet. Never use it to create
  // markup, links, storage keys or a form submission.
  function projectName() {
    for (const field of sheets.querySelectorAll(".project")) {
      field.textContent = project.value.trim();
    }
  }
  function element(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  // Two block shapes distinguish odd and even rows even in grayscale.
  function marker(isOdd) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "block");
    for (let i = 0; i < 4; i++) {
      const wing = document.createElementNS(ns, "path");
      wing.setAttribute("d", isOdd
        ? "M12 1 24 13 36 1V13H24L13 24H1L12 13Z"
        : "M1 12 13 1H24V24H1L13 12Z");
      wing.setAttribute("transform", "rotate(" + i * 90 + " 24 24)");
      svg.append(wing);
    }
    const center = document.createElementNS(ns, "path");
    center.setAttribute("d", "M24 17 31 24 24 31 17 24Z");
    center.setAttribute("fill", "white");
    svg.append(center);
    return svg;
  }

  function label(number) {
    const first = byId("start").value;
    const mode = byId("press").value;
    const isOdd = number % 2 === 1;
    const direction = isOdd || mode === "open" || mode === "none"
      ? mode : mode === "right" ? "left" : "right";
    const item = element("li", "tag");
    item.dataset.row = number;
    item.dataset.first = first;
    item.dataset.press = direction;

    const title = element("div", "tag-title");
    const pin = element("span", "pin");
    pin.setAttribute("aria-hidden", "true");
    title.append(pin, element("strong", "row", text.row + " " + number), marker(isOdd));

    const info = element("div", "info", byId("pieces").value + " " + text.pieces + " · " + text[first]);
    const task = element("div", "task");
    const instruction = element("span", "press");
    if (direction !== "none") {
      const arrow = element("span", "arrow", {left: "←", right: "→", open: "↔"}[direction]);
      arrow.setAttribute("aria-hidden", "true");
      instruction.append(arrow, text.press[direction]);
    }
    task.append(instruction, element("span", "sewn", text.sewn));
    item.append(title, element("bdi", "project"), info, task);
    return item;
  }

  function navigate(destination) {
    const pages = sheets.children.length;
    page = Math.max(1, Math.min(destination, pages));
    Array.from(sheets.children).forEach((sheet, i) => {
      sheet.dataset.active = String(i + 1 === page);
    });
    byId("pager").hidden = pages < 2;
    byId("back").disabled = page === 1;
    byId("next").disabled = page === pages;
    byId("page-count").textContent = page + " / " + pages;
    byId("summary").textContent = byId("rows").value + " " + text.labels + " · " +
      paper.selectedOptions[0].text + (pages > 1 ? " · " + text.page + " " + page : "");
  }

  function render() {
    const rows = Number(byId("rows").value);
    const pages = Math.ceil(rows / perSheet);
    const output = document.createDocumentFragment();
    for (let i = 0; i < pages; i++) {
      const sheet = element("div", "sheet");
      const heading = element("div", "sheet-heading");
      const caption = text.page + " " + (i + 1) + " / " + pages;
      heading.append(element("b", "", "QuiltSprig"), element("span", "", caption));
      const tags = element("ol", "tags");
      tags.setAttribute("role", "list");
      tags.setAttribute("aria-label", caption);
      tags.start = i * perSheet + 1;
      for (let n = tags.start; n <= Math.min(rows, (i + 1) * perSheet); n++) {
        tags.append(label(n));
      }
      sheet.append(heading, tags, element("p", "sheet-note", text.cut));
      output.append(sheet);
    }
    sheets.replaceChildren(output);
    // A short preview link on phones shows both pressing directions above the form.
    const samples = byId("samples");
    samples.replaceChildren();
    for (const tag of sheets.querySelectorAll(".sheet:first-child .tag:nth-child(-n+2)")) {
      const sample = element("span", "sample");
      const arrow = tag.querySelector(".arrow");
      sample.append(tag.querySelector(".block").cloneNode(true), tag.dataset.row);
      if (arrow) sample.append(arrow.cloneNode(true));
      samples.append(sample);
    }
    projectName();
    navigate(page);
    byId("paper-format").textContent = paper.value === "a4"
      ? "@page { size: A4 portrait; margin: 12mm; }"
      : "@page { size: letter portrait; margin: 12mm; }";
  }

  function applyColors() {
    for (const swatch of [odd, even]) {
      if (!/^#[\da-f]{6}$/i.test(swatch.value)) return;
      if (swatch.type === "text") {
        swatch.style.borderBottomColor = swatch.value;
        swatch.dataset.color = swatch.value;
      }
    }
    const selected = Object.keys(palettes).find(key =>
      palettes[key][0] === odd.value.toLowerCase() && palettes[key][1] === even.value.toLowerCase());
    palette.value = selected || "custom";
    workbench.style.setProperty("--odd", odd.value);
    workbench.style.setProperty("--even", even.value);
    workbench.classList.toggle("ink", selected === "ink");
  }
  function reset() {
    settings.reset();
    project.value = "";
    page = 1;
    applyColors();
    render();
  }

  for (const select of [byId("rows"), byId("pieces")]) {
    // Same grid limits as the iPhone and iPad editor. Orchard stars is 8 × 8.
    for (let i = 2; i <= 20; i++) select.add(new Option(String(i), String(i), i === 8, i === 8));
  }
  for (const id of ["rows", "pieces", "start", "press", "paper"]) {
    byId(id).addEventListener("change", render);
  }
  project.addEventListener("input", projectName);
  palette.addEventListener("change", () => {
    if (palettes[palette.value]) [odd.value, even.value] = palettes[palette.value];
    applyColors();
  });
  for (const swatch of [odd, even]) {
    // Older WebKit ports expose a text box instead of a color picker.
    if (swatch.type === "text") {
      swatch.closest("label").classList.add("hex");
      swatch.maxLength = 7;
    }
    swatch.addEventListener("input", applyColors);
    swatch.addEventListener("change", () => {
      if (swatch.type === "text" && !/^#[\da-f]{6}$/i.test(swatch.value)) swatch.value = swatch.dataset.color;
      applyColors();
    });
  }
  byId("restore").addEventListener("click", reset);
  byId("back").addEventListener("click", () => navigate(page - 1));
  byId("next").addEventListener("click", () => navigate(page + 1));
  settings.addEventListener("submit", event => event.preventDefault());
  for (const button of [byId("print"), byId("reprint")]) {
    button.addEventListener("click", () => window.print());
  }
  window.addEventListener("pagehide", () => {
    project.value = "";
    projectName();
  });
  reset();
  workbench.hidden = false;
})();
