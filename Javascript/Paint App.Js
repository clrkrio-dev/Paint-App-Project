const mc = document.getElementById("mainCanvas");
const tc = document.getElementById("tmpCanvas");
const mctx = mc.getContext("2d");
const tctx = tc.getContext("2d");

// Fill white
mctx.fillStyle = "#ffffff";
mctx.fillRect(0, 0, mc.width, mc.height);

let tool = "pencil",
  color = "#000000",
  brushSize = 4;
let drawing = false,
  sx = 0,
  sy = 0;
let history = [];

/* ── History ── */
function snap() {
  if (history.length > 30) history.shift();
  history.push(mc.toDataURL());
}
snap();

function undoFn() {
  if (history.length < 2) return;
  history.pop();
  const img = new Image();
  img.onload = () => {
    mctx.clearRect(0, 0, mc.width, mc.height);
    mctx.drawImage(img, 0, 0);
  };
  img.src = history[history.length - 1];
}

function clearCanvas() {
  mctx.fillStyle = "#ffffff";
  mctx.fillRect(0, 0, mc.width, mc.height);
  snap();
}

function saveImg() {
  const a = document.createElement("a");
  a.download = "painting.png";
  a.href = mc.toDataURL();
  a.click();
}

/* ── Palette ── */
const COLORS = [
  "#000000",
  "#ffffff",
  "#808080",
  "#c0c0c0",
  "#e24b4a",
  "#f09595",
  "#ef9f27",
  "#fac775",
  "#facc15",
  "#fef08a",
  "#639922",
  "#c0dd97",
  "#1d9e75",
  "#9fe1cb",
  "#378add",
  "#85b7eb",
  "#533ab7",
  "#afa9ec",
  "#d4537e",
  "#ed93b1",
];

const palEl = document.getElementById("palette");
COLORS.forEach((c) => {
  const sw = document.createElement("div");
  sw.className = "swatch";
  sw.style.background = c;
  sw.title = c;
  if (c === color) sw.classList.add("active");
  sw.onclick = () => setColor(c);
  palEl.appendChild(sw);
});

function setColor(c) {
  color = c;
  document.getElementById("colorPreview").style.background = c;
  document.getElementById("colorPicker").value = /^#[0-9a-f]{6}$/i.test(c)
    ? c
    : "#000000";
  document
    .querySelectorAll(".swatch.active")
    .forEach((s) => s.classList.remove("active"));
  const match = [...document.querySelectorAll(".swatch")].find(
    (s) => s.style.background === c || s.title === c,
  );
  if (match) match.classList.add("active");
}
setColor("#000000");

/* ── Tools ── */
const TOOL_NAMES = {
  pencil: "Pencil",
  brush: "Brush",
  eraser: "Eraser",
  fill: "Fill",
  line: "Line",
  rect: "Rectangle",
  circle: "Circle",
};

function setTool(t) {
  tool = t;
  document
    .querySelectorAll('button.tool[id^="t-"]')
    .forEach((b) => b.classList.remove("active"));
  document.getElementById("t-" + t).classList.add("active");
  document.getElementById("sTool").textContent = TOOL_NAMES[t] || t;
  mc.style.cursor = t === "eraser" ? "cell" : "crosshair";
}

/* ── Canvas position ── */
function getPos(e) {
  const r = mc.getBoundingClientRect();
  const scaleX = mc.width / r.width;
  const scaleY = mc.height / r.height;
  const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
  const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
  return [Math.round(cx * scaleX), Math.round(cy * scaleY)];
}

/* ── Draw events ── */
mc.addEventListener("mousedown", startDraw);
mc.addEventListener("mousemove", moveDraw);
mc.addEventListener("mouseup", stopDraw);
mc.addEventListener("mouseleave", stopDraw);
mc.addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    startDraw(e);
  },
  { passive: false },
);
mc.addEventListener(
  "touchmove",
  (e) => {
    e.preventDefault();
    moveDraw(e);
  },
  { passive: false },
);
mc.addEventListener(
  "touchend",
  (e) => {
    e.preventDefault();
    stopDraw(e);
  },
  { passive: false },
);

mc.addEventListener("mousemove", (e) => {
  const [x, y] = getPos(e);
  document.getElementById("sCoords").textContent = x + ", " + y;
});

function startDraw(e) {
  const [x, y] = getPos(e);
  sx = x;
  sy = y;

  if (tool === "fill") {
    floodFill(x, y, color);
    snap();
    return;
  }

  drawing = true;
  mctx.lineCap = "round";
  mctx.lineJoin = "round";

  if (tool === "pencil" || tool === "brush" || tool === "eraser") {
    mctx.beginPath();
    mctx.moveTo(x, y);
    mctx.strokeStyle = tool === "eraser" ? "#ffffff" : color;
    mctx.lineWidth = tool === "brush" ? brushSize * 2.5 : brushSize;
  }
}

function moveDraw(e) {
  if (!drawing) return;
  const [x, y] = getPos(e);

  if (tool === "pencil" || tool === "brush" || tool === "eraser") {
    mctx.lineTo(x, y);
    mctx.stroke();
  } else {
    tctx.clearRect(0, 0, tc.width, tc.height);
    tctx.strokeStyle = color;
    tctx.lineWidth = brushSize;
    tctx.lineCap = "round";
    tctx.lineJoin = "round";
    tctx.beginPath();

    if (tool === "line") {
      tctx.moveTo(sx, sy);
      tctx.lineTo(x, y);
      tctx.stroke();
    } else if (tool === "rect") {
      tctx.strokeRect(sx, sy, x - sx, y - sy);
    } else if (tool === "circle") {
      const rx = Math.abs(x - sx) / 2;
      const ry = Math.abs(y - sy) / 2;
      tctx.ellipse((sx + x) / 2, (sy + y) / 2, rx, ry, 0, 0, Math.PI * 2);
      tctx.stroke();
    }
  }
}

function stopDraw() {
  if (!drawing) return;
  drawing = false;

  if (["line", "rect", "circle"].includes(tool)) {
    mctx.drawImage(tc, 0, 0);
    tctx.clearRect(0, 0, tc.width, tc.height);
  }

  mctx.beginPath();
  snap();
}

/* ── Flood fill ── */
function floodFill(px, py, fillColor) {
  const imageData = mctx.getImageData(0, 0, mc.width, mc.height);
  const d = imageData.data;
  const idx = (py * mc.width + px) * 4;
  const [tr, tg, tb] = [d[idx], d[idx + 1], d[idx + 2]];
  const [fr, fg, fb] = fillColor.match(/\w\w/g).map((h) => parseInt(h, 16));

  if (tr === fr && tg === fg && tb === fb) return;

  const stack = [[px, py]];
  const visited = new Uint8Array(mc.width * mc.height);

  while (stack.length) {
    const [cx, cy] = stack.pop();
    if (cx < 0 || cx >= mc.width || cy < 0 || cy >= mc.height) continue;
    const pi = cy * mc.width + cx;
    if (visited[pi]) continue;
    visited[pi] = 1;
    const ci = pi * 4;
    if (d[ci] !== tr || d[ci + 1] !== tg || d[ci + 2] !== tb) continue;
    d[ci] = fr;
    d[ci + 1] = fg;
    d[ci + 2] = fb;
    d[ci + 3] = 255;
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }

  mctx.putImageData(imageData, 0, 0);
}

/* ── Keyboard shortcuts ── */
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "z") {
    e.preventDefault();
    undoFn();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    saveImg();
  }
});
