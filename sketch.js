// VC Bezalel Stories — based on the p5.js sketch "social 260326"
// Blob/background logic is the same as the original; the controls are plain HTML (see index.html).
// The text image was replaced by live text layers from the Figma design.

const PALETTE = [
  { name: 'Deep Purple', hex: '#553080' },
  { name: 'Mint',        hex: '#5cc298' },
  { name: 'Orange',      hex: '#db4016' },
  { name: 'Purple',      hex: '#50327c' },
  { name: 'Light Gray',  hex: '#eaeaea' },
  { name: 'Yellow',      hex: '#f6f980' },
];
const DARK = { name: 'Dark', hex: '#212120' };

let t = 0;
let pixelSize;

// Images
let bgImages = [null, null, null, null, null]; // full-resolution uploads

const BG_SLIDE_MS = 1000; // each background photo shows for 1 second
let currentBgIndex = 0;
let lastBgSwitchTime = 0;

// UI state
const state = {
  bgColor: '#553080',
  blobColor: '#5cc298',
  textColor: '#eaeaea', // Light Gray
  kind: 'סטודיו', // סטודיו / קורס
};

// Text layers, measured from the Figma frame (439 × 783).
// The design mixes two fonts inside the lines: L = Levit Blended, F = FrankG Bold.
const FONTS = {
  L: { family: 'Levit Blended', size: 56.1 / 439, spacing: 0.45 / 56.1 }, // size: × canvas width, spacing: × font size
  F: { family: 'FrankG Bold',   size: 53.25 / 439, spacing: 0 },
};
const LINE_PITCH = 53.2 / 439; // baseline to baseline, × canvas width
// Main text block placement (fixed)
const TEXT_BLOCK = {
  scale: 1,     // 100%
  right: 0.94,  // right edge, × canvas width
  top: 0.17,    // first baseline, × canvas height
};
// Dates (bottom left), measured from the Figma footer: FrankG, left-aligned
const DATES = {
  size: 15.56 / 439,     // × canvas width
  left: [30.46 / 439, 29.94 / 439], // × canvas width: Hebrew year, years
  baselines: [718.47 / 783, 733.63 / 783], // × canvas height: Hebrew year, then years
  spacing: 0.15 / 15.56, // years line letter spacing, × font size
};
// Bezalel logo (bottom right), measured from the Figma footer. The SVG is white;
// it is recoloured to match the text colour.
const LOGO = {
  src: 'assets/bezalel-logo.svg',
  x: 201.5 / 439, y: 706.2 / 783, // top-left: × canvas width, × canvas height
  w: 209 / 439, h: 32 / 439,      // size: × canvas width
};
const logoImg = new Image();
logoImg.src = LOGO.src;
let logoCache = { key: '', canvas: null };

// Paragraph 1 never changes.
const FIXED_LINES = [
  [['בית הספר ל', 'F'], ['תקשורת', 'L']],
  [['חזותית', 'L'], [' מציג:', 'F']],
];

let pg;          // mask layer (blob shapes)
let tg;          // text layer, used when text is masked to the blobs
let cnv;
// Render at the screen's real resolution (at least 2×) so text and logo stay sharp
const SCREEN_DENSITY = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
const EXPORT_WIDTH = 1080; // Save PNG → 1080 × 1920
const $ = (id) => document.getElementById(id);

// ---------- p5 ----------

function setup() {
  const { w, h } = canvasSize();
  cnv = createCanvas(w, h);
  cnv.parent('stage');
  pg = createGraphics(w, h);
  tg = createGraphics(w, h);
  setDensity(SCREEN_DENSITY);
  pixelSize = width / 50;
  noStroke();
  Object.values(FONTS).forEach((f) => document.fonts.load(`40px "${f.family}"`));

  buildUI();
}

function draw() {
  background(state.bgColor);

  const validBgs = bgImages.filter((img) => img !== null);

  // 1. Background slideshow
  if (validBgs.length > 0) {
    const bgInterval = BG_SLIDE_MS;
    if (millis() - lastBgSwitchTime > bgInterval) {
      currentBgIndex = (currentBgIndex + 1) % validBgs.length;
      lastBgSwitchTime = millis();
    }
    if (currentBgIndex >= validBgs.length) currentBgIndex = 0;
    drawCover(validBgs[currentBgIndex]);
  }

  // 2. Blobs + mask
  pg.clear();
  noStroke();
  pg.noStroke();
  fill(state.blobColor);
  pg.fill(255);

  const scale = 0.005;
  for (let x = 0; x < width; x += pixelSize) {
    for (let y = 0; y < height; y += pixelSize) {
      // noise coords are normalised to a 500px-wide canvas so the look
      // stays the same whatever size the screen is
      const n = noise((x / width) * 500 * scale, (y / width) * 500 * scale, t);
      if (n > 0.35) {
        rect(x, y, pixelSize + 1, pixelSize + 1);
        pg.rect(x, y, pixelSize + 1, pixelSize + 1);
      }
    }
  }
  t += Number($('blobSpeed').value);

  // 3. Text — on top of everything, or (optional) only inside the blobs
  if ($('maskText').checked) {
    tg.clear();
    drawTextBlock(tg.drawingContext, state.textColor);
    pg.drawingContext.globalCompositeOperation = 'source-in';
    pg.drawingContext.drawImage(tg.elt, 0, 0, width, height);
    pg.drawingContext.globalCompositeOperation = 'source-over';
    image(pg, 0, 0);
  } else {
    drawTextBlock(drawingContext, state.textColor);
  }
}

// ---------- Text ----------

// Each line is a list of runs [text, font]. Long lines wrap word by word.
function textLines() {
  const name = $('nameInput').value.trim() || 'XXXXX';
  const lecturers = $('lecturersInput').value.trim() || 'xxxxx';
  return [
    ...FIXED_LINES,
    [[state.kind + ' ', 'F'], [name, 'L']],
    [['בהנחיית ', 'F'], [lecturers, 'F']],
  ];
}

function drawLogo(ctx, color) {
  if (!logoImg.complete || !logoImg.naturalWidth) return;
  const x = LOGO.x * width;
  const y = LOGO.y * height;
  const w = LOGO.w * width;
  const h = LOGO.h * width;
  // The SVG is white: draw it directly so the browser renders the vector at full resolution
  if (color.toLowerCase() === '#ffffff') {
    ctx.drawImage(logoImg, x, y, w, h);
    return;
  }
  // Other colours: rasterise the vector once at the exact output resolution, then recolour
  const res = ctx.getTransform().a; // device pixels per canvas unit
  const pw = Math.round(w * res);
  const ph = Math.round(h * res);
  const key = `${color}|${pw}|${ph}`;
  if (logoCache.key !== key) {
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const g = c.getContext('2d');
    g.drawImage(logoImg, 0, 0, pw, ph);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, pw, ph);
    logoCache = { key, canvas: c };
  }
  ctx.drawImage(logoCache.canvas, x, y, w, h);
}

function drawDates(ctx) {
  const px = DATES.size * width;
  ctx.font = `${px}px "${FONTS.F.family}", serif`;
  ctx.textAlign = 'left';

  ctx.direction = 'rtl';
  ctx.letterSpacing = '0px';
  ctx.fillText($('hebrewYear').value.trim(), DATES.left[0] * width, DATES.baselines[0] * height);

  ctx.direction = 'ltr';
  ctx.letterSpacing = `${DATES.spacing * px}px`;
  ctx.fillText($('years').value.trim(), DATES.left[1] * width, DATES.baselines[1] * height);
}

function drawTextBlock(ctx, color) {
  const scale = TEXT_BLOCK.scale;
  const right = TEXT_BLOCK.right * width;
  const firstBaseline = TEXT_BLOCK.top * height;
  const pitch = LINE_PITCH * width * scale;
  const maxW = right - width * 0.03;

  const setFont = (key) => {
    const f = FONTS[key];
    const px = f.size * width * scale;
    ctx.font = `${px}px "${f.family}", serif`;
    ctx.letterSpacing = `${f.spacing * px}px`;
  };

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;

  // Break every run into pieces: words and the spaces after them, each keeping its font
  const lines = [];
  for (const runs of textLines()) {
    const pieces = [];
    for (const [text, key] of runs) {
      for (const part of text.split(/(\s+)/)) {
        if (!part) continue;
        setFont(key);
        pieces.push({ text: part, key, w: ctx.measureText(part).width, space: /^\s+$/.test(part) });
      }
    }
    // wrap: a word that doesn't fit starts a new line (spaces at a line break are dropped)
    let line = [];
    let lineW = 0;
    for (const pc of pieces) {
      if (!pc.space && line.length && lineW + pc.w > maxW) {
        while (line.length && line[line.length - 1].space) line.pop();
        lines.push(line);
        line = [];
        lineW = 0;
      }
      if (pc.space && !line.length) continue;
      line.push(pc);
      lineW += pc.w;
    }
    if (line.length) lines.push(line);
  }

  // Draw right to left
  lines.forEach((line, i) => {
    const y = firstBaseline + i * pitch;
    let x = right;
    for (const pc of line) {
      if (!pc.space) {
        setFont(pc.key);
        ctx.fillText(pc.text, x, y);
      }
      x -= pc.w;
    }
  });
  drawDates(ctx);
  drawLogo(ctx, color);
  ctx.restore();
}

function windowResized() {
  if (recorder) return; // don't change size mid-recording
  const { w, h } = canvasSize();
  resizeCanvas(w, h);
  pg.resizeCanvas(w, h);
  tg.resizeCanvas(w, h);
  pixelSize = width / 50;
}

function setDensity(d) {
  pixelDensity(d);
  pg.pixelDensity(d);
  tg.pixelDensity(d);
}

// 9:16 canvas that fits inside the stage area
function canvasSize() {
  const stage = $('stage');
  const cs = getComputedStyle(stage);
  const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  let h = availH;
  let w = h * (9 / 16);
  if (w > availW) {
    w = availW;
    h = w * (16 / 9);
  }
  const units = Math.max(10, Math.floor(w / 9)); // keep exactly 9:16
  return { w: units * 9, h: units * 16 };
}

// ---------- Images ----------

// Draw an image to fill the canvas (cropped, like CSS background-size: cover),
// straight from the full-resolution original
function drawCover(img) {
  const s = Math.max(width / img.width, height / img.height);
  const sw = width / s;
  const sh = height / s;
  image(img, 0, 0, width, height, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh);
}

function readImageFile(file, cb) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  loadImage(url, (img) => cb(img, url));
}

function setBg(index, file) {
  readImageFile(file, (img, url) => {
    bgImages[index] = img;
    const slot = document.querySelector(`.slot[data-index="${index}"]`);
    slot.style.backgroundImage = `url("${url}")`;
    slot.classList.add('filled');
  });
}

function clearBg(index) {
  bgImages[index] = null;
  const slot = document.querySelector(`.slot[data-index="${index}"]`);
  slot.style.backgroundImage = '';
  slot.classList.remove('filled');
  slot.querySelector('input').value = '';
}

// ---------- UI ----------

function buildUI() {
  // Background slots
  const slots = $('bgSlots');
  for (let i = 0; i < 5; i++) {
    const slot = document.createElement('label');
    slot.className = 'slot';
    slot.dataset.index = i;
    slot.title = `Background ${i + 1}`;
    slot.innerHTML = `
      <input type="file" accept="image/*" hidden />
      <span class="plus">+</span>
      <button class="remove" type="button" aria-label="Remove background ${i + 1}">✕</button>`;
    slot.querySelector('input').addEventListener('change', (e) => setBg(i, e.target.files[0]));
    slot.querySelector('.remove').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearBg(i);
    });
    slots.appendChild(slot);
  }

  $('bgMultiBtn').addEventListener('click', () => $('bgMulti').click());
  $('bgMulti').addEventListener('change', (e) => {
    let files = Array.from(e.target.files);
    // fill empty slots first, then overwrite from the start
    const empty = [0, 1, 2, 3, 4].filter((i) => !bgImages[i]);
    const order = empty.concat([0, 1, 2, 3, 4].filter((i) => bgImages[i]));
    files.slice(0, 5).forEach((f, k) => setBg(order[k], f));
    e.target.value = '';
  });
  $('clearBg').addEventListener('click', () => {
    for (let i = 0; i < 5; i++) clearBg(i);
  });

  // Text
  document.querySelectorAll('#kind button').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('#kind button').forEach((o) => o.setAttribute('aria-checked', 'false'));
      b.setAttribute('aria-checked', 'true');
      state.kind = b.dataset.value;
      $('nameLabel').textContent = state.kind === 'קורס' ? 'Course name' : 'Studio name';
    });
  });

  // Swatches
  makeSwatches('bgColor', PALETTE, state.bgColor, (hex) => (state.bgColor = hex));
  makeSwatches('blobColor', PALETTE, state.blobColor, (hex) => (state.blobColor = hex));
  makeSwatches('textColor', [...PALETTE, DARK], state.textColor,
    (hex) => (state.textColor = hex));

  // Slider readouts
  bindOutput('blobSpeed', (v) => Number(v).toFixed(4));

  // Export
  $('savePng').addEventListener('click', savePng);
  $('recordBtn').addEventListener('click', toggleRecording);
  if (!window.MediaRecorder || !cnv.elt.captureStream) {
    $('recordBtn').disabled = true;
    $('recordHint').textContent = 'Video recording is not supported in this browser.';
  }
}

function makeSwatches(containerId, colors, selected, onPick) {
  const box = $(containerId);
  colors.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = c.hex;
    b.title = `${c.name} (${c.hex})`;
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(c.hex === selected));
    b.addEventListener('click', () => {
      box.querySelectorAll('.swatch').forEach((s) => s.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      onPick(c.hex);
    });
    box.appendChild(b);
  });
}

function bindOutput(id, fmt) {
  const input = $(id);
  const out = $(id + 'Out');
  const update = () => (out.textContent = fmt(input.value));
  input.addEventListener('input', update);
  update();
}

// ---------- Export ----------

// Re-render the current frame at 1080 × 1920 and save it
function savePng() {
  setDensity((EXPORT_WIDTH + 0.4) / width); // +0.4 so both sides round down to exactly 1080 × 1920
  redraw();
  saveCanvas(cnv, `vc-bezalel-story-${stamp()}`, 'png');
  setDensity(SCREEN_DENSITY);
}

// ---------- Video recording ----------

let recorder = null;
let chunks = [];

function toggleRecording() {
  const btn = $('recordBtn');
  if (recorder) {
    recorder.stop();
    return;
  }
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find((tp) => MediaRecorder.isTypeSupported(tp)) || '';
  const stream = cnv.elt.captureStream(60);
  recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 12e6 } : undefined);
  chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    const type = recorder.mimeType || 'video/webm';
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vc-bezalel-story-${stamp()}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    recorder = null;
    btn.classList.remove('recording');
    btn.textContent = '● Record video';
  };
  recorder.start();
  btn.classList.add('recording');
  btn.textContent = '■ Stop & save';
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
