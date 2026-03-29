// Draw mode — trace a shape with your hand; lifting to a fist crystallises it
// into a chrome sphere that reflects the live camera feed.
//
// Finger count selects colour tint while drawing:
//   1 = gold  2 = red  3 = blue  4 = green  5 = erase  fist = finish shape

import { state, ctx } from './state.js';

const COLORS = [null, '#e0c882', '#ff4466', '#44aaff', '#44ff88'];
export const PALETTE = [
  { label: '1', color: '#e0c882', hint: 'gold'  },
  { label: '2', color: '#ff4466', hint: 'red'   },
  { label: '3', color: '#44aaff', hint: 'blue'  },
  { label: '4', color: '#44ff88', hint: 'green' },
  { label: '5', color: null,      hint: 'erase' },
];

// RGB multipliers that tint the reflected chrome
const TINTS = {
  '#e0c882': [1.28, 1.08, 0.55],  // gold
  '#ff4466': [1.32, 0.58, 0.62],  // red
  '#44aaff': [0.62, 0.85, 1.38],  // blue
  '#44ff88': [0.62, 1.38, 0.72],  // green
};

// ── State ──────────────────────────────────────────────────────────────────────

// Completed spheres: { cx, cy, r, tint:[r,g,b] }  — all in screen coords
const chromeSpheres = [];

// Per-hand stroke accumulation (screen coords) while pen is down
const strokePoints = new Map();   // hi → [{x,y}]
const strokeColor  = new Map();   // hi → color string

// Previous fingertip position in offscreen coords (for preview stroke)
const prevPos = new Map();

// Persistent preview-stroke canvas
let offscreen = null, offCtx = null;

// Camera-capture canvas (willReadFrequently → fast getImageData)
let camCanvas = null, camCtx = null;

// Sphere pixel-buffer canvas
let sphCanvas = null, sphCtx = null;

// Per-frame camera pixels shared across all sphere renderers
let _camPx = null, _camW = 640, _camH = 480;

// ── Init / lifecycle ───────────────────────────────────────────────────────────

export function initDraw() {
  offscreen        = document.createElement('canvas');
  offscreen.width  = state.W || window.innerWidth;
  offscreen.height = state.H || window.innerHeight;
  offCtx           = offscreen.getContext('2d');

  camCanvas        = document.createElement('canvas');
  camCanvas.width  = 640;
  camCanvas.height = 480;
  camCtx           = camCanvas.getContext('2d', { willReadFrequently: true });

  sphCanvas        = document.createElement('canvas');
  sphCanvas.width  = 512;
  sphCanvas.height = 512;
  sphCtx           = sphCanvas.getContext('2d');
}

export function clearDraw() {
  if (offCtx) offCtx.clearRect(0, 0, offscreen.width, offscreen.height);
  chromeSpheres.length = 0;
  prevPos.clear();
  strokePoints.clear();
  strokeColor.clear();
}

export function resizeDraw(W, H) {
  if (!offscreen) return;
  const tmp = document.createElement('canvas');
  tmp.width  = offscreen.width;
  tmp.height = offscreen.height;
  tmp.getContext('2d').drawImage(offscreen, 0, 0);
  offscreen.width  = W;
  offscreen.height = H;
  offCtx.drawImage(tmp, 0, 0, tmp.width, tmp.height, 0, 0, W, H);
  const sx = W / tmp.width, sy = H / tmp.height;
  chromeSpheres.forEach(s => { s.cx *= sx; s.cy *= sy; s.r *= (sx + sy) / 2; });
}

export function resetDrawTracking() {
  prevPos.clear();
  strokePoints.clear();
  strokeColor.clear();
}

// ── Finger detection ───────────────────────────────────────────────────────────

function countExtended(hand) {
  let n = 0;
  if (hand[8].y  < hand[6].y)  n++;
  if (hand[12].y < hand[10].y) n++;
  if (hand[16].y < hand[14].y) n++;
  if (hand[20].y < hand[18].y) n++;
  return n;
}

// ── Stroke → sphere conversion ─────────────────────────────────────────────────

function finalizeStroke(hi) {
  const pts = strokePoints.get(hi);
  const col = strokeColor.get(hi) || '#44aaff';
  strokePoints.delete(hi);
  strokeColor.delete(hi);
  if (!pts || pts.length < 5) return;

  // Centroid (screen coords)
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p.x; cy += p.y; }
  cx /= pts.length;
  cy /= pts.length;

  // Average distance from centroid = radius
  let r = 0;
  for (const p of pts) r += Math.hypot(p.x - cx, p.y - cy);
  r = Math.min(Math.max(r / pts.length, 28), 220);

  const tint = TINTS[col] || [1, 1, 1];
  chromeSpheres.push({ cx, cy, r, tint });

  // Erase the faint preview trail from the offscreen canvas
  if (offCtx && offscreen) {
    const osx = offscreen.width  / state.W;
    const osy = offscreen.height / state.H;
    offCtx.globalCompositeOperation = 'destination-out';
    offCtx.beginPath();
    offCtx.arc(cx * osx, cy * osy, r * 1.4 * ((osx + osy) / 2), 0, Math.PI * 2);
    offCtx.fill();
    offCtx.globalCompositeOperation = 'source-over';
  }
}

// ── Detection: update offscreen canvas + accumulate stroke points ──────────────

export function processDrawHands(lms) {
  if (!lms || !offscreen) return;
  const { W, H } = state;
  const sx = offscreen.width  / W;
  const sy = offscreen.height / H;

  lms.forEach((hand, hi) => {
    const fingers = countExtended(hand);
    const color   = fingers >= 5 ? 'eraser' : COLORS[fingers];

    const tip = hand[8];
    const tx  = (1 - tip.x) * W;   // screen x
    const ty  = tip.y * H;         // screen y
    const ox  = tx * sx;           // offscreen x
    const oy  = ty * sy;           // offscreen y

    const prev = prevPos.get(hi);

    // ── Fist (pen up) ──────────────────────────────────────────────────────────
    if (color === null) {
      if (strokePoints.has(hi)) finalizeStroke(hi);
      prevPos.delete(hi);
      return;
    }

    // ── Eraser ─────────────────────────────────────────────────────────────────
    if (color === 'eraser') {
      offCtx.globalCompositeOperation = 'destination-out';
      offCtx.beginPath();
      offCtx.arc(ox, oy, 32 * sx, 0, Math.PI * 2);
      offCtx.fill();
      offCtx.globalCompositeOperation = 'source-over';
      prevPos.set(hi, { x: ox, y: oy });
      // Remove any sphere the eraser overlaps
      for (let i = chromeSpheres.length - 1; i >= 0; i--) {
        const s = chromeSpheres[i];
        if (Math.hypot(s.cx - tx, s.cy - ty) < s.r + 40) chromeSpheres.splice(i, 1);
      }
      return;
    }

    // ── Pen down: accumulate stroke points (screen coords) ────────────────────
    if (!strokePoints.has(hi)) {
      strokePoints.set(hi, []);
      strokeColor.set(hi, color);
    }
    const pts = strokePoints.get(hi);
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(tx - last.x, ty - last.y) > 6) {
      pts.push({ x: tx, y: ty });
    }

    // Draw faint preview trail on the offscreen canvas
    if (prev && Math.hypot(ox - prev.x, oy - prev.y) < 90 * sx) {
      offCtx.beginPath();
      offCtx.strokeStyle  = color;
      offCtx.globalAlpha  = 0.22;
      offCtx.lineWidth    = 6 * sx;
      offCtx.lineCap      = 'round';
      offCtx.lineJoin     = 'round';
      offCtx.shadowColor  = color;
      offCtx.shadowBlur   = 10;
      offCtx.moveTo(prev.x, prev.y);
      offCtx.lineTo(ox, oy);
      offCtx.stroke();
      offCtx.shadowBlur  = 0;
      offCtx.globalAlpha = 1;
    }

    prevPos.set(hi, { x: ox, y: oy });
  });
}

// ── Chrome sphere renderer ─────────────────────────────────────────────────────
// Uses the current camera frame (grabbed once per drawDrawMode call) as a
// spherical environment map.  For every pixel inside the circle we:
//   1. Compute the outward surface normal.
//   2. Reflect the view direction to get a sampling direction.
//   3. Convert that direction to a screen-space coordinate and look up the
//      corresponding camera pixel.
//   4. Apply Fresnel darkening and a two-lobe specular highlight.

function renderChromeSphere(sphere) {
  if (!_camPx) return;

  const { cx, cy, r, tint } = sphere;
  const { W, H } = state;
  const diameter = Math.ceil(r * 2);

  // Grow the buffer canvas if this sphere is larger than any seen before
  if (sphCanvas.width < diameter + 2 || sphCanvas.height < diameter + 2) {
    sphCanvas.width  = diameter + 4;
    sphCanvas.height = diameter + 4;
  }

  const imgData = sphCtx.createImageData(diameter, diameter);
  const data    = imgData.data;
  const [tr, tg, tb] = tint;

  // Specular light direction (upper-left, in view space) — pre-normalised
  const lx = -0.35, ly = -0.55, lz = 0.76;

  for (let py = 0; py < diameter; py++) {
    for (let px = 0; px < diameter; px++) {
      // Normalised surface normal components
      const nx = (px - r) / r;
      const ny = (py - r) / r;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;          // outside the disc

      const nz = Math.sqrt(1 - d2);

      // ── Reflection ────────────────────────────────────────────────────────────
      // View ray V = (0, 0, 1).  Reflection R = V − 2(V·N)N = (−2nz·nx, −2nz·ny, 1−2nz²)
      // reflX/Y tell us how far left/right or up/down the sphere reflects.
      const reflX = 2 * nz * nx;   // range roughly −1 … +1
      const reflY = 2 * nz * ny;

      // Environment sample: offset from the sphere's screen-space position
      const envScale = 2.2;
      const ssx = cx + reflX * r * envScale;
      const ssy = cy + reflY * r * envScale;

      // Convert to camera image coordinates.
      // The app mirrors the camera horizontally so we flip u.
      const cu = Math.max(0, Math.min(1, 1 - ssx / W));
      const cv = Math.max(0, Math.min(1, ssy / H));
      const camX = Math.round(cu * (_camW - 1));
      const camY = Math.round(cv * (_camH - 1));
      const ci   = (camY * _camW + camX) * 4;

      let rr = _camPx[ci];
      let gg = _camPx[ci + 1];
      let bb = _camPx[ci + 2];

      // ── Colour tint ───────────────────────────────────────────────────────────
      rr *= tr;  gg *= tg;  bb *= tb;

      // ── Fresnel: darken edges to give the sphere depth ────────────────────────
      const fresnel = nz * 0.82 + 0.18;
      rr *= fresnel;  gg *= fresnel;  bb *= fresnel;

      // ── Specular highlights ───────────────────────────────────────────────────
      const ldn   = Math.max(0, lx * nx + ly * ny + lz * nz);
      const spec1 = Math.pow(ldn, 60) * 255;    // tight highlight
      const spec2 = Math.pow(ldn, 6)  * 50;     // soft fill glow

      const idx = (py * diameter + px) * 4;
      data[idx]     = Math.min(255, rr + spec1 + spec2);
      data[idx + 1] = Math.min(255, gg + spec1 + spec2 * 0.85);
      data[idx + 2] = Math.min(255, bb + spec1 * 0.90 + spec2 * 0.65);
      data[idx + 3] = 255;
    }
  }

  // Blit sphere pixels to the buffer canvas then composite onto the main canvas
  sphCtx.putImageData(imgData, 0, 0);
  ctx.drawImage(sphCanvas, 0, 0, diameter, diameter,
                Math.round(cx - r), Math.round(cy - r), diameter, diameter);

  // Rim darkening (Fresnel in canvas compositing layer)
  const rim = ctx.createRadialGradient(cx, cy, r * 0.70, cx, cy, r);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(0,0,0,0.44)');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();

  // Ground shadow — squash a gradient circle below the sphere
  ctx.save();
  ctx.scale(1, 0.22);
  const shadowY = (cy + r * 1.06) / 0.22;
  const sg = ctx.createRadialGradient(cx, shadowY, r * 0.05, cx, shadowY, r * 0.80);
  sg.addColorStop(0, 'rgba(0,0,0,0.48)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.beginPath();
  ctx.arc(cx, shadowY, r * 0.80, 0, Math.PI * 2);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.restore();
}

// ── Render: composites everything onto the main canvas each frame ──────────────

export function drawDrawMode(lms) {
  const { W, H } = state;

  // ── Grab camera pixels once (shared by all sphere renderers this frame) ───────
  if (state.camImage && camCtx) {
    _camW = state.camImage.videoWidth  || state.camImage.width  || 640;
    _camH = state.camImage.videoHeight || state.camImage.height || 480;
    if (camCanvas.width !== _camW || camCanvas.height !== _camH) {
      camCanvas.width  = _camW;
      camCanvas.height = _camH;
    }
    camCtx.drawImage(state.camImage, 0, 0, _camW, _camH);
    _camPx = camCtx.getImageData(0, 0, _camW, _camH).data;
  } else {
    _camPx = null;
  }

  // ── Preview stroke layer ───────────────────────────────────────────────────────
  if (offscreen) {
    ctx.drawImage(offscreen, 0, 0, offscreen.width, offscreen.height, 0, 0, W, H);
  }

  // ── Chrome spheres ─────────────────────────────────────────────────────────────
  chromeSpheres.forEach(renderChromeSphere);

  // ── Palette HUD ────────────────────────────────────────────────────────────────
  const palX = W - 220, palY = 62;
  ctx.font      = '11px Georgia';
  ctx.fillStyle = 'rgba(180,180,210,0.75)';
  ctx.textAlign = 'right';
  ctx.fillText('fingers → colour:', W - 16, palY - 4);

  PALETTE.forEach(({ label, color, hint }, i) => {
    const cx_ = palX + i * 38;
    const cy_ = palY + 12;
    ctx.beginPath();
    ctx.arc(cx_, cy_, 12, 0, Math.PI * 2);
    if (color) {
      ctx.fillStyle   = color;
      ctx.shadowColor = color;
      ctx.shadowBlur  = 10;
    } else {
      ctx.fillStyle   = 'rgba(180,180,200,0.3)';
      ctx.strokeStyle = 'rgba(180,180,200,0.8)';
      ctx.lineWidth   = 1.5;
      ctx.shadowBlur  = 0;
    }
    ctx.fill();
    if (!color) ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(200,200,220,0.8)';
    ctx.font      = 'bold 10px Georgia';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx_, cy_ + 4);

    ctx.fillStyle = 'rgba(160,160,180,0.65)';
    ctx.font      = '9px Georgia';
    ctx.fillText(hint, cx_, cy_ + 22);
  });

  // ── Fingertip cursor ───────────────────────────────────────────────────────────
  if (lms) {
    lms.forEach((hand) => {
      const fingers  = countExtended(hand);
      const color    = fingers >= 5 ? null : COLORS[fingers];
      const tip      = hand[8];
      const tx       = (1 - tip.x) * W;
      const ty       = tip.y * H;
      const isEraser = fingers === 5;
      const c        = isEraser ? 'rgba(220,220,230,0.75)' : (color || 'rgba(200,200,200,0.4)');
      const radius   = isEraser ? 32 : 9;

      ctx.beginPath();
      ctx.arc(tx, ty, radius, 0, Math.PI * 2);
      ctx.strokeStyle = c;
      ctx.lineWidth   = 2.5;
      ctx.shadowColor = c;
      ctx.shadowBlur  = isEraser ? 0 : 12;
      ctx.stroke();
      ctx.shadowBlur  = 0;
    });
  }

  // ── Hint ───────────────────────────────────────────────────────────────────────
  ctx.textAlign = 'center';
  ctx.font      = '13px Georgia';
  ctx.fillStyle = 'rgba(140,140,180,0.5)';
  ctx.fillText(
    'Trace a shape  ·  fist = summon chrome sphere  ·  5 fingers = erase',
    W / 2, H - 50
  );
  ctx.textAlign = 'left';
}
