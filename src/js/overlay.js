// Epoch 7 Polished Procedural 2D Canvas Cinema Typography & Act V Credits
function drawTracked(ctx, txt, x, y, track) {
  if (!track) { ctx.fillText(txt, x, y); return; }
  const chars = txt.split('');
  let total = 0;
  const ws = chars.map(ch => { const m = ctx.measureText(ch).width; total += m + track; return m; });
  total -= track;
  let cx = x - total * 0.5;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cx + ws[i] * 0.5, y);
    cx += ws[i] + track;
  }
}

function drawRule(ctx, x, y, halfW, col) {
  const g = ctx.createLinearGradient(x - halfW, y, x + halfW, y);
  g.addColorStop(0, 'rgba(248,220,160,0)');
  g.addColorStop(0.5, col);
  g.addColorStop(1, 'rgba(248,220,160,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - halfW, y);
  ctx.lineTo(x + halfW, y);
  ctx.stroke();
}

function drawOverlay(ctx, w, h, t, info, byteCount) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(3,5,12,0.92)';
  ctx.shadowBlur = Math.max(8, h * 0.025);
  ctx.shadowOffsetY = 2;

  // Act I Opening Title (t = 1.0 .. 7.8s)
  if (t >= 0.8 && t <= 7.8) {
    const a = smoothstep(0.8, 2.2, t) * (1.0 - smoothstep(5.8, 7.8, t));
    ctx.globalAlpha = a * 0.95;
    ctx.fillStyle = '#fce5b8';
    ctx.font = `600 ${Math.round(h * 0.048)}px Georgia,serif`;
    drawTracked(ctx, 'CATHEDRAL OF LAST LIGHT', w * 0.5, h * 0.43, h * 0.008);
    drawRule(ctx, w * 0.5, h * 0.485, w * 0.19, 'rgba(248,218,156,0.75)');
    ctx.fillStyle = '#dce6f7';
    ctx.font = `400 ${Math.round(h * 0.0175)}px ui-monospace,monospace`;
    drawTracked(ctx, 'A 64K PROCEDURAL AUDIOVISUAL SHORT FILM', w * 0.5, h * 0.525, h * 0.004);
  }

  // Subtle Act chapter cue at start of Acts II-IV
  if (info.act >= 1 && info.act <= 3 && info.localT < 3.6) {
    const a = smoothstep(0.2, 0.85, info.localT) * (1.0 - smoothstep(2.4, 3.6, info.localT));
    ctx.globalAlpha = a * 0.86;
    ctx.fillStyle = '#fce3b0';
    ctx.font = `600 ${Math.round(h * 0.020)}px ui-monospace,monospace`;
    drawTracked(ctx, `ACT ${info.roman}  ·  ${info.name}`, w * 0.5, h * 0.86, h * 0.0045);
  }

  // Act V Quiet Horizon & Procedural Credits positioned cleanly in the upper starry midnight sky
  if (t >= 77.5) {
    const a = smoothstep(77.5, 80.2, t) * (1.0 - smoothstep(89.0, 90.0, t) * 0.18);
    ctx.globalAlpha = a * 0.97;
    ctx.fillStyle = '#fde6b6';
    ctx.font = `600 ${Math.round(h * 0.044)}px Georgia,serif`;
    drawTracked(ctx, 'CATHEDRAL OF LAST LIGHT', w * 0.5, h * 0.125, h * 0.008);
    drawRule(ctx, w * 0.5, h * 0.172, w * 0.22, 'rgba(250,218,155,0.85)');

    ctx.fillStyle = '#e8f1ff';
    ctx.font = `500 ${Math.round(h * 0.0175)}px ui-monospace,monospace`;
    drawTracked(ctx, 'PROCEDURAL WEBGL2 RAYMARCHING  ·  WEB AUDIO SYNTHESIS', w * 0.5, h * 0.208, h * 0.0024);

    ctx.fillStyle = '#c8daf2';
    ctx.font = `400 ${Math.round(h * 0.0155)}px ui-monospace,monospace`;
    drawTracked(ctx, `ZERO DEPENDENCIES  ·  SINGLE HTML  ·  ${byteCount} / 65536 BYTES`, w * 0.5, h * 0.244, h * 0.002);
    ctx.fillStyle = '#aec4e2';
    drawTracked(ctx, '90 SECONDS  ·  120 BPM  ·  5 ACTS  ·  SCHROEDER FDN  ·  ACES BLOOM', w * 0.5, h * 0.278, h * 0.0018);
  }
  ctx.restore();
}
