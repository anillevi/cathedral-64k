// 2D Canvas procedural typography overlay for titles, acts, and Act V credits
function drawOverlay(ctx2d, w, h, t, info, byteCount) {
  ctx2d.clearRect(0, 0, w, h);
  ctx2d.save();
  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';

  // Opening title (t = 1.0 .. 7.5s)
  if (t >= 0.8 && t <= 7.8) {
    const a = smoothstep(0.8, 2.2, t) * (1.0 - smoothstep(5.8, 7.8, t));
    ctx2d.globalAlpha = a * 0.92;
    ctx2d.fillStyle = '#f8dfae';
    ctx2d.font = `600 ${Math.round(h * 0.052)}px Georgia,serif`;
    ctx2d.fillText('CATHEDRAL OF LAST LIGHT', w * 0.5, h * 0.44);
    ctx2d.fillStyle = '#b9c8de';
    ctx2d.font = `400 ${Math.round(h * 0.019)}px ui-monospace,monospace`;
    ctx2d.fillText('A 64K PROCEDURAL AUDIOVISUAL SHORT FILM', w * 0.5, h * 0.52);
  }

  // Subtle Act chapter cue at start of Acts II-IV
  if (info.act >= 1 && info.act <= 3 && info.localT < 3.6) {
    const a = smoothstep(0.2, 0.9, info.localT) * (1.0 - smoothstep(2.4, 3.6, info.localT));
    ctx2d.globalAlpha = a * 0.78;
    ctx2d.fillStyle = '#f5d59c';
    ctx2d.font = `600 ${Math.round(h * 0.022)}px ui-monospace,monospace`;
    ctx2d.fillText(`ACT ${info.roman}  ·  ${info.name}`, w * 0.5, h * 0.84);
  }

  // Act V Quiet Horizon & Procedural Credits (78s .. 90s)
  if (t >= 77.5) {
    const a = smoothstep(77.5, 80.2, t) * (1.0 - smoothstep(88.8, 90.0, t) * 0.25);
    ctx2d.globalAlpha = a * 0.94;
    ctx2d.fillStyle = '#fae3b4';
    ctx2d.font = `600 ${Math.round(h * 0.048)}px Georgia,serif`;
    ctx2d.fillText('CATHEDRAL OF LAST LIGHT', w * 0.5, h * 0.34);

    ctx2d.fillStyle = '#c8d4e8';
    ctx2d.font = `400 ${Math.round(h * 0.020)}px ui-monospace,monospace`;
    ctx2d.fillText('PROCEDURAL WEBGL2 RAYMARCHING  ·  WEB AUDIO SYNTHESIS', w * 0.5, h * 0.43);
    ctx2d.fillStyle = '#9aaac2';
    ctx2d.font = `400 ${Math.round(h * 0.017)}px ui-monospace,monospace`;
    ctx2d.fillText(`ZERO DEPENDENCIES  ·  SINGLE HTML FILE  ·  ${byteCount} / 65536 BYTES`, w * 0.5, h * 0.49);
    ctx2d.fillText('90 SECONDS  ·  120 BPM  ·  5 ACTS  ·  CLOSED-LOOP CRITIC BUILT', w * 0.5, h * 0.54);
  }
  ctx2d.restore();
}
