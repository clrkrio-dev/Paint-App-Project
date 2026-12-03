const STAGE = document.getElementById("canvasStage");
const TMP = document.getElementById("tmpCanvas");
const tctx = TMP.getContext("2d");
const W = 728;
const H = 510;

/* ── Layers ── */
const layers = []; // bottom → top
let activeLayer = null;
let draggedRow = null;
let newLayerCount = 0;
let docName = "Untitled";
let brushStyle = "round";
let shapeType = "line";
let shapeFilled = false;
let textX = 0;
let textY = 0;
let lastX = 0;
let lastY = 0;

function setDocName(name) {
  docName = name || "Untitled";
  document.querySelector(".doc-name").textContent = docName;
  document.querySelector(".doc-meta").textContent = "Edited just now";
  autosave();
}

function createLayerObject(id, name, canvas) {
  const l = {
    id: id || "layer-" + Math.random().toString(36).slice(2, 9),
    name,
    canvas,
    ctx: canvas.getContext("2d", { willReadFrequently: true }),
    visible: true,
    history: [],
    hIndex: -1,
    row: null,
    thumb: null,
  };
  layers.push(l);
  return l;
}

function makeCanvas() {
  const c = document.createElement("canvas");
  c.className = "layer-canvas";
  c.width = W;
  c.height = H;
  return c;
}

/* ── Autosave (IndexedDB, with a localStorage fallback) ── */
const DB_NAME = "paint-app-autosave";
const STORE = "docs";
let ready = false;
let saveTimer = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function writeState(state) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(state, "current");
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {
    localStorage.setItem(DB_NAME, JSON.stringify(state));
  }
}

async function readState() {
  const candidates = [];
  try {
    const db = await openDB();
    const value = await new Promise((resolve, reject) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get("current");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (value) candidates.push(value);
  } catch (e) {}
  try {
    const value = JSON.parse(localStorage.getItem(DB_NAME));
    if (value) candidates.push(value);
  } catch (e) {}
  return candidates.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))[0] || null;
}

function snapshotState() {
  return {
    savedAt: Date.now(),
    name: docName,
    tool,
    color,
    brushSize,
    brushStyle,
    shapeType,
    shapeFilled,
    zoom,
    activeId: activeLayer && activeLayer.id,
    layerCount: layers.length,
    layers: layers.map((l) => ({
      id: l.id,
      name: l.name,
      visible: l.visible,
      data: l.canvas.toDataURL(),
    })),
  };
}

async function doSave() {
  if (!ready) return;
  const state = snapshotState();
  try {
    await writeState(state);
  } catch (e) {}
}

function autosave() {
  if (!ready) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(doSave, 400);
}

function flushSync() {
  if (!ready) return;
  try {
    localStorage.setItem(DB_NAME, JSON.stringify(snapshotState()));
  } catch (e) {}
}

function flushSave() {
  clearTimeout(saveTimer);
  flushSync();
  doSave();
}
window.addEventListener("pagehide", flushSave);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushSave();
});

/* ── Layer history ── */
function updateHistoryButtons() {
  if (!activeLayer) return;
  document.getElementById("undoBtn").disabled = activeLayer.hIndex <= 0;
  document.getElementById("redoBtn").disabled =
    activeLayer.hIndex >= activeLayer.history.length - 1;
}

function updateThumb(l) {
  if (!l.thumb) return;
  const c = l.thumb.getContext("2d");
  c.clearRect(0, 0, 26, 26);
  c.drawImage(l.canvas, 0, 0, 26, 26);
}

function snap(l = activeLayer) {
  if (!l) return;
  if (l.hIndex < l.history.length - 1) l.history = l.history.slice(0, l.hIndex + 1);
  l.history.push(l.canvas.toDataURL());
  if (l.history.length > 30) l.history.shift();
  l.hIndex = l.history.length - 1;
  updateThumb(l);
  if (l === activeLayer) updateHistoryButtons();
  autosave();
}

function restore(l, i) {
  const img = new Image();
  img.onload = () => {
    l.ctx.clearRect(0, 0, W, H);
    l.ctx.drawImage(img, 0, 0);
    l.hIndex = i;
    updateThumb(l);
    if (l === activeLayer) updateHistoryButtons();
    autosave();
  };
  img.src = l.history[i];
}

function undoFn() {
  if (activeLayer && activeLayer.hIndex > 0) restore(activeLayer, activeLayer.hIndex - 1);
}
function redoFn() {
  if (activeLayer && activeLayer.hIndex < activeLayer.history.length - 1)
    restore(activeLayer, activeLayer.hIndex + 1);
}
function clearActive() {
  activeLayer.ctx.clearRect(0, 0, W, H);
  snap();
}

function saveImg() {
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const c = out.getContext("2d");
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, W, H);
  layers.filter((l) => l.visible).forEach((l) => c.drawImage(l.canvas, 0, 0));
  const a = document.createElement("a");
  a.download = docName.replace(/[^\w\-]+/g, "_") + ".png";
  a.href = out.toDataURL();
  a.click();
}

/* ── Layer actions ── */
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]),
  );
}

function setActive(l) {
  activeLayer = l;
  document.querySelectorAll(".layer").forEach((r) => r.classList.toggle("active", r === l.row));
  updateHistoryButtons();
}

function toggleVisible(l) {
  l.visible = !l.visible;
  l.canvas.style.display = l.visible ? "block" : "none";
  l.row.classList.toggle("muted", !l.visible);
  const icon = l.row.querySelector(".eye i");
  icon.className = l.visible ? "fa-regular fa-eye" : "fa-regular fa-eye-slip";
  autosave();
}

function syncOrderFromDOM() {
  const order = [...document.querySelectorAll(".layer")].map((r) => r.dataset.layer).reverse();
  layers.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  layers.forEach((l) => STAGE.insertBefore(l.canvas, TMP));
  autosave();
}

function wireLayer(row, l) {
  row.draggable = true;
  row.addEventListener("click", () => setActive(l));
  row.querySelector(".eye").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleVisible(l);
  });
  row.querySelector(".layer-name").addEventListener("dblclick", (e) => {
    e.stopPropagation();
    const name = prompt("Layer name:", l.name);
    if (name && name.trim()) {
      l.name = name.trim();
      row.querySelector(".layer-name").textContent = l.name;
      autosave();
    }
  });
  row.addEventListener("dragstart", (e) => {
    draggedRow = row;
    row.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", l.id);
  });
  row.addEventListener("dragend", () => {
    row.classList.remove("dragging");
    draggedRow = null;
  });
  row.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  });
  row.addEventListener("drop", (e) => {
    e.preventDefault();
    if (!draggedRow || draggedRow === row) return;
    const rect = row.getBoundingClientRect();
    if (e.clientY < rect.top + rect.height / 2) row.before(draggedRow);
    else row.after(draggedRow);
    syncOrderFromDOM();
  });
}

function createLayerRow(l) {
  const row = document.createElement("div");
  row.className = "layer";
  row.dataset.layer = l.id;
  row.title = "Click to select · double-click to rename · drag to reorder";
  row.innerHTML =
    '<canvas class="layer-thumb thumb-new" width="26" height="26"></canvas>' +
    '<span class="layer-name">' + escapeHtml(l.name) + "</span>" +
    '<button class="eye" title="Toggle visibility"><i class="fa-regular fa-eye"></i></button>';
  document.getElementById("layerList").prepend(row);
  l.row = row;
  l.thumb = row.querySelector(".layer-thumb");
  wireLayer(row, l);
  return row;
}

function createBlankLayer(name, white = false) {
  const canvas = makeCanvas();
  STAGE.insertBefore(canvas, TMP);
  const l = createLayerObject(null, name, canvas);
  createLayerRow(l);
  if (white) {
    l.ctx.fillStyle = "#ffffff";
    l.ctx.fillRect(0, 0, W, H);
  }
  snap(l);
  return l;
}

function addNewLayer() {
  setActive(createBlankLayer("Layer " + ++newLayerCount));
}

function resetDocument() {
  layers.forEach((l) => {
    l.canvas.remove();
    l.row.remove();
  });
  layers.length = 0;
  activeLayer = null;
  tctx.clearRect(0, 0, W, H);
  newLayerCount = 0;
}

function newFile() {
  resetDocument();
  setActive(createBlankLayer("Layer 1", true));
  newLayerCount = 1;
  setDocName("Untitled");
  setZoom(1);
}

/* ── New / Open file ── */
function openImageFile(file, asLayer = false) {
  if (!file || !file.type.startsWith("image/")) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    let l;
    if (asLayer) {
      l = createBlankLayer("Layer " + ++newLayerCount);
    } else {
      resetDocument();
      newLayerCount = 1;
      l = createBlankLayer("Layer 1", true);
    }
    l.ctx.fillStyle = "#ffffff";
    l.ctx.fillRect(0, 0, W, H);
    const scale = Math.min(W / img.width, H / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    l.ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    setDocName(file.name.replace(/\.[^.]+$/, ""));
    snap(l);
    setActive(l);
  };
  img.src = url;
}

function deleteActiveLayer() {
  if (!activeLayer || layers.length <= 1) return;
  const l = activeLayer;
  const i = layers.indexOf(l);
  l.row.remove();
  l.canvas.remove();
  layers.splice(i, 1);
  setActive(layers[Math.max(0, i - 1)]);
  autosave();
}

document.getElementById("addLayerBtn").addEventListener("click", addNewLayer);
document.getElementById("deleteLayerBtn").addEventListener("click", deleteActiveLayer);

const fileInput = document.getElementById("openFileInput");
let pendingAsLayer = false;
document.getElementById("newFileBtn").addEventListener("click", newFile);
document.getElementById("openFileBtn").addEventListener("click", (e) => {
  pendingAsLayer = e.shiftKey;
  fileInput.value = "";
  fileInput.click();
});
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) openImageFile(fileInput.files[0], pendingAsLayer);
});
STAGE.addEventListener("dragover", (e) => {
  if ([...e.dataTransfer.types].includes("Files")) e.preventDefault();
});
STAGE.addEventListener("drop", (e) => {
  if (e.dataTransfer.files.length) {
    e.preventDefault();
    openImageFile(e.dataTransfer.files[0], e.shiftKey);
  }
});
document.getElementById("undoBtn").addEventListener("click", undoFn);
document.getElementById("redoBtn").addEventListener("click", redoFn);
document.getElementById("exportBtn").addEventListener("click", saveImg);

/* ── Palette ── */
const COLORS = [
  "#f2493d", "#f59327", "#f7c926", "#35c759", "#2dbcbe", "#4fc3d9",
  "#0b63f6", "#8267d8", "#cf5bd6", "#f2496a", "#8e8e93", "#1c1c1e",
];

const palEl = document.getElementById("palette");
COLORS.forEach((c) => {
  const sw = document.createElement("div");
  sw.className = "swatch";
  sw.style.background = c;
  sw.title = c;
  sw.onclick = () => setColor(c);
  palEl.appendChild(sw);
});

let color = "#0b63f6";
function setColor(c) {
  color = c;
  document.getElementById("colorPreview").style.background = c;
  document.getElementById("colorPicker").value = /^#[0-9a-f]{6}$/i.test(c) ? c : "#000000";
  document.getElementById("pillDot").style.background = c;
  document.querySelectorAll(".swatch.active").forEach((s) => s.classList.remove("active"));
  const match = [...document.querySelectorAll(".swatch")].find(
    (s) => s.title.toLowerCase() === c.toLowerCase(),
  );
  if (match) match.classList.add("active");
  document.getElementById("brushStroke").setAttribute("stroke", c);
  autosave();
}
setColor(color);

/* ── Size ── */
let brushSize = 12;
function setSize(v) {
  brushSize = v;
  document.getElementById("sizeOut").textContent = v + " px";
  document.getElementById("pillSize").textContent = v + " px";
  document.getElementById("brushStroke").setAttribute("stroke-width", Math.max(2, Math.min(16, v * 0.7)));
  autosave();
}

/* ── Tools ── */
const TOOL_NAMES = {
  select: "Select", brush: "Brush", pencil: "Pencil", eraser: "Eraser",
  fill: "Fill", text: "Text", shape: "Shapes", eyedropper: "Eyedropper",
};
let tool = "brush";

function setTool(t) {
  tool = t;
  document.querySelectorAll(".tool-btn").forEach((b) => b.classList.toggle("active", b.dataset.tool === t));
  document.getElementById("pillTool").textContent = TOOL_NAMES[t] || t;
  document.getElementById("shapePanel").hidden = t !== "shape";
  STAGE.style.cursor = t === "select" ? "default" : "crosshair";
  autosave();
}
document.querySelectorAll(".tool-btn").forEach((b) =>
  b.addEventListener("click", () => setTool(b.dataset.tool)),
);

/* ── Brush style & shape pickers ── */
function updateBrushPreview() {
  const p = document.getElementById("brushStroke");
  p.setAttribute("stroke-linecap", brushStyle === "flat" ? "square" : "round");
  p.setAttribute("stroke-dasharray", brushStyle === "spray" ? "1 6" : "none");
  p.setAttribute("opacity", brushStyle === "marker" ? "0.45" : "1");
}

function setBrushStyle(v) {
  brushStyle = v;
  document.querySelectorAll(".style-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.style === v),
  );
  updateBrushPreview();
  autosave();
}

function setShape(v) {
  shapeType = v;
  document.querySelectorAll(".shape-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.shape === v),
  );
  if (tool !== "shape") setTool("shape");
  autosave();
}

function setShapeFilled(v) {
  shapeFilled = !!v;
  const btn = document.getElementById("shapeFillBtn");
  btn.classList.toggle("active", shapeFilled);
  btn.querySelector("span").textContent = shapeFilled ? "Filled shape" : "Outline shape";
  autosave();
}

document.querySelectorAll(".style-btn").forEach((b) =>
  b.addEventListener("click", () => setBrushStyle(b.dataset.style)),
);
document.querySelectorAll(".shape-btn").forEach((b) =>
  b.addEventListener("click", () => setShape(b.dataset.shape)),
);
document.getElementById("shapeFillBtn").addEventListener("click", () => setShapeFilled(!shapeFilled));

/* ── Text modal ── */
const textModal = document.getElementById("textModal");

function openTextModal(x, y) {
  textX = x;
  textY = y;
  document.getElementById("textSizeInput").value = Math.max(12, brushSize * 4);
  document.getElementById("textInput").value = "";
  textModal.hidden = false;
  document.getElementById("textInput").focus();
}

function closeTextModal() {
  textModal.hidden = true;
}

function submitText() {
  const value = document.getElementById("textInput").value.trim();
  if (!value) return;
  const size = Math.max(8, Math.min(200, +document.getElementById("textSizeInput").value || 48));
  C().globalCompositeOperation = "source-over";
  C().globalAlpha = 1;
  C().fillStyle = color;
  C().font = "600 " + size + "px -apple-system, BlinkMacSystemFont, sans-serif";
  C().fillText(value, textX, textY);
  snap();
  closeTextModal();
  setTool("brush");
}

document.getElementById("textCloseBtn").addEventListener("click", closeTextModal);
document.getElementById("textCancelBtn").addEventListener("click", closeTextModal);
document.getElementById("textAddBtn").addEventListener("click", submitText);
textModal.addEventListener("click", (e) => {
  if (e.target === textModal) closeTextModal();
});
document.addEventListener("keydown", (e) => {
  if (textModal.hidden) return;
  if (e.key === "Escape") closeTextModal();
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submitText();
});

/* ── Zoom ── */
let zoom = 1;
function setZoom(v) {
  zoom = Math.max(0.5, Math.min(2, Math.round(v * 10) / 10));
  STAGE.style.setProperty("--zoom", zoom);
  document.getElementById("zoomLabel").textContent = Math.round(zoom * 100) + "%";
  autosave();
}
document.getElementById("zoomInBtn").addEventListener("click", () => setZoom(zoom + 0.1));
document.getElementById("zoomOutBtn").addEventListener("click", () => setZoom(zoom - 0.1));

/* ── Canvas position ── */
function getPos(e) {
  const r = STAGE.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
  const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
  return [Math.round(cx * (W / r.width)), Math.round(cy * (H / r.height))];
}

/* ── Drawing ── */
let drawing = false;
let sx = 0;
let sy = 0;
const C = () => activeLayer.ctx;

STAGE.addEventListener("mousedown", startDraw);
STAGE.addEventListener("mousemove", moveDraw);
STAGE.addEventListener("mouseup", stopDraw);
STAGE.addEventListener("mouseleave", stopDraw);
STAGE.addEventListener("touchstart", (e) => { e.preventDefault(); startDraw(e); }, { passive: false });
STAGE.addEventListener("touchmove", (e) => { e.preventDefault(); moveDraw(e); }, { passive: false });
STAGE.addEventListener("touchend", (e) => { e.preventDefault(); stopDraw(e); }, { passive: false });

STAGE.addEventListener("mousemove", (e) => {
  const [x, y] = getPos(e);
  document.getElementById("sCoords").textContent = x + ", " + y;
});
STAGE.addEventListener("mouseleave", () => {
  document.getElementById("sCoords").textContent = "";
});

function startDraw(e) {
  const [x, y] = getPos(e);
  sx = x;
  sy = y;
  if (tool === "select") return;

  if (tool === "eyedropper") {
    const s = document.createElement("canvas");
    s.width = s.height = 1;
    const sc = s.getContext("2d");
    layers.filter((l) => l.visible).forEach((l) =>
      sc.drawImage(l.canvas, x, y, 1, 1, 0, 0, 1, 1),
    );
    const d = sc.getImageData(0, 0, 1, 1).data;
    const rgb = d[3] === 0 ? [255, 255, 255] : [d[0], d[1], d[2]];
    setColor("#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join(""));
    setTool("brush");
    return;
  }

  if (tool === "text") {
    openTextModal(x, y);
    return;
  }

  if (tool === "fill") {
    floodFill(x, y, color);
    snap();
    return;
  }

  drawing = true;
  lastX = x;
  lastY = y;
  const ctx = C();
  const style = tool === "brush" ? brushStyle : "round";
  ctx.lineCap = style === "flat" ? "square" : "round";
  ctx.lineJoin = ctx.lineCap;
  ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
  ctx.globalAlpha = style === "marker" ? 0.45 : 1;
  ctx.strokeStyle = tool === "eraser" ? "rgba(0,0,0,1)" : color;
  ctx.lineWidth = tool === "brush" ? brushSize * 1.6 : brushSize;
  ctx.beginPath();
  ctx.moveTo(x, y);
}

function sprayStroke(ctx, x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 3));
  ctx.fillStyle = color;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.35;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * brushSize * 0.9;
      ctx.beginPath();
      ctx.arc(
        px + Math.cos(a) * r,
        py + Math.sin(a) * r,
        0.5 + Math.random() * 1.6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
}

function drawShapePreview(x, y) {
  tctx.clearRect(0, 0, W, H);
  tctx.strokeStyle = color;
  tctx.fillStyle = color;
  tctx.lineWidth = brushSize;
  tctx.lineCap = "round";
  tctx.lineJoin = "round";
  tctx.beginPath();

  const left = Math.min(sx, x);
  const top = Math.min(sy, y);
  const right = Math.max(sx, x);
  const bottom = Math.max(sy, y);

  if (shapeType === "line") {
    tctx.moveTo(sx, sy);
    tctx.lineTo(x, y);
  } else if (shapeType === "rect") {
    tctx.rect(left, top, right - left, bottom - top);
  } else if (shapeType === "ellipse") {
    tctx.ellipse(
      (left + right) / 2,
      (top + bottom) / 2,
      (right - left) / 2,
      (bottom - top) / 2,
      0,
      0,
      Math.PI * 2,
    );
  } else if (shapeType === "triangle") {
    tctx.moveTo((sx + x) / 2, top);
    tctx.lineTo(right, bottom);
    tctx.lineTo(left, bottom);
    tctx.closePath();
  } else if (shapeType === "diamond") {
    tctx.moveTo((left + right) / 2, top);
    tctx.lineTo(right, (top + bottom) / 2);
    tctx.lineTo((left + right) / 2, bottom);
    tctx.lineTo(left, (top + bottom) / 2);
    tctx.closePath();
  } else if (shapeType === "arrow") {
    const a = Math.atan2(y - sy, x - sx);
    const len = Math.max(12, brushSize * 4);
    tctx.moveTo(sx, sy);
    tctx.lineTo(x, y);
    tctx.moveTo(x, y);
    tctx.lineTo(x - len * Math.cos(a - 0.45), y - len * Math.sin(a - 0.45));
    tctx.moveTo(x, y);
    tctx.lineTo(x - len * Math.cos(a + 0.45), y - len * Math.sin(a + 0.45));
  }

  if (shapeFilled && shapeType !== "line" && shapeType !== "arrow") tctx.fill();
  else tctx.stroke();
}

function moveDraw(e) {
  if (!drawing) return;
  const [x, y] = getPos(e);
  if (["pencil", "brush", "eraser"].includes(tool)) {
    if (tool === "brush" && brushStyle === "spray") {
      sprayStroke(C(), lastX, lastY, x, y);
    } else {
      C().lineTo(x, y);
      C().stroke();
    }
    lastX = x;
    lastY = y;
  } else if (tool === "shape") {
    drawShapePreview(x, y);
  }
}

function stopDraw() {
  if (!drawing) return;
  drawing = false;
  if (tool === "shape") {
    C().drawImage(TMP, 0, 0);
    tctx.clearRect(0, 0, W, H);
  }
  C().globalCompositeOperation = "source-over";
  C().globalAlpha = 1;
  C().beginPath();
  snap();
}

/* ── Flood fill ── */
function floodFill(px, py, fillColor) {
  if (px < 0 || px >= W || py < 0 || py >= H) return;
  const imageData = C().getImageData(0, 0, W, H);
  const d = imageData.data;
  const idx = (py * W + px) * 4;
  const [tr, tg, tb] = [d[idx], d[idx + 1], d[idx + 2]];
  const [fr, fg, fb] = fillColor.match(/\w\w/g).map((h) => parseInt(h, 16));
  if (tr === fr && tg === fg && tb === fb) return;

  const stack = [[px, py]];
  const visited = new Uint8Array(W * H);
  while (stack.length) {
    const [cx, cy] = stack.pop();
    if (cx < 0 || cx >= W || cy < 0 || cy >= H) continue;
    const pi = cy * W + cx;
    if (visited[pi]) continue;
    visited[pi] = 1;
    const ci = pi * 4;
    if (d[ci] !== tr || d[ci + 1] !== tg || d[ci + 2] !== tb) continue;
    d[ci] = fr; d[ci + 1] = fg; d[ci + 2] = fb; d[ci + 3] = 255;
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  C().putImageData(imageData, 0, 0);
}

/* ── Keyboard shortcuts ── */
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "z") {
    e.preventDefault();
    e.shiftKey ? redoFn() : undoFn();
  } else if ((e.ctrlKey || e.metaKey) && e.key === "y") {
    e.preventDefault();
    redoFn();
  } else if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    saveImg();
  } else if ((e.ctrlKey || e.metaKey) && e.key === "n") {
    e.preventDefault();
    newFile();
  } else if ((e.ctrlKey || e.metaKey) && e.key === "o") {
    e.preventDefault();
    document.getElementById("openFileBtn").click();
  } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "Backspace") {
    e.preventDefault();
    clearActive();
  } else if (e.key === "Delete" || e.key === "Backspace") {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag !== "INPUT" && tag !== "TEXTAREA") deleteActiveLayer();
  }
});

/* ── Restore saved document on load ── */
async function boot() {
  const saved = await readState();
  if (saved && Array.isArray(saved.layers) && saved.layers.length) {
    for (const info of saved.layers) {
      const canvas = makeCanvas();
      STAGE.insertBefore(canvas, TMP);
      const l = createLayerObject(info.id, info.name, canvas);
      createLayerRow(l);
      await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          l.ctx.drawImage(img, 0, 0);
          resolve();
        };
        img.onerror = resolve;
        img.src = info.data;
      });
      if (info.visible === false) {
        l.visible = false;
        l.canvas.style.display = "none";
        l.row.classList.add("muted");
        l.row.querySelector(".eye i").className = "fa-regular fa-eye-slip";
      }
      l.history = [];
      snap(l);
    }
    newLayerCount = Math.max(saved.layerCount || 0, layers.length);
    setActive(layers.find((l) => l.id === saved.activeId) || layers[layers.length - 1]);
    setDocName(saved.name);
    if (saved.color) setColor(saved.color);
    if (saved.brushSize) setSize(saved.brushSize);
    if (saved.brushStyle) setBrushStyle(saved.brushStyle);
    if (saved.shapeType) setShape(saved.shapeType);
    setShapeFilled(!!saved.shapeFilled);
    if (saved.tool) setTool(saved.tool);
    if (typeof saved.zoom === "number") setZoom(saved.zoom);
  } else {
    resetDocument();
    setActive(createBlankLayer("Layer 1", true));
    newLayerCount = 1;
    setDocName("Untitled");
    setColor("#0b63f6");
    setSize(12);
    setBrushStyle("round");
    setShape("line");
    setShapeFilled(false);
    setTool("brush");
    setZoom(1);
  }
  ready = true;
  autosave();
}
boot();
