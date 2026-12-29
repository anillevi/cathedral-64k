#!/usr/bin/env node
// Epoch 8 Aggressive Size-Coding Packer & Minifier (GLSL symbol table + CSS + JS + HTML -> <= 65,536 B)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const LIMIT = 65536;

const read = rel => fs.readFileSync(path.join(SRC, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(SRC, rel));

// Safe GLSL internal identifier shortening table (reclaims ~2.5 KB across shaders & uniform lookups!)
const GLSL_RENAMES = [
  ['calcSoftShadow', 'cS'], ['calcNormal', 'cN'], ['calcAO', 'cA'],
  ['sdFractalVault', 'fV'], ['sdGearRing', 'gR'], ['sdBoxFrame', 'bF'],
  ['sdOctahedron', 'sO'], ['sdCylinder', 'sC'], ['sdTorus', 'sT'], ['sdBox', 'sB'],
  ['causticPattern', 'cP'], ['waterNormal', 'wN'], ['thinFilm', 'tF'],
  ['ggxSpec', 'gS'], ['pModPolar', 'pP'], ['getLightDir', 'gL'],
  ['getSky', 'gK'], ['shadeHit', 'sH'], ['getCam', 'gC'], ['sampleSrc', 'sQ'],
  ['gyroid', 'gy'], ['fragColor', 'oC'], ['vUv', 'vU'],
  ['uAudio1', 'u1'], ['uAudio2', 'u2'], ['uCamPos', 'uP'], ['uCamTgt', 'uT'],
  ['uCamRoll', 'uR'], ['uEnergy', 'uN'], ['uBloom', 'uB'], ['uActT', 'uA'],
  ['uKick', 'uK'], ['uTime', 'uM'], ['uRes', 'uE'], ['uFov', 'uF'],
  ['uTex', 'uX'], ['uDir', 'uD'], ['uPass', 'uS'], ['uAct', 'uI'],
];

function applyRenames(str, pairs, isJs) {
  let out = str;
  for (const [from, to] of pairs) {
    if (isJs) {
      // Only rename uniform string keys & property accesses (.uRes / 'uRes') in main.js
      if (from.startsWith('u')) {
        out = out.replace(new RegExp(`(['"])${from}\\1`, 'g'), `$1${to}$1`);
        out = out.replace(new RegExp(`\\.${from}\\b`, 'g'), `.${to}`);
      }
    } else {
      out = out.replace(new RegExp(`\\b${from}\\b`, 'g'), to);
    }
  }
  return out;
}

function minifyGLSL(code) {
  let s = code.replace(/\/\*[\s\S]*?\*\//g, '');
  s = applyRenames(s, GLSL_RENAMES, false);
  const lines = s.split('\n');
  const out = [];
  let buf = [];

  function flushBuf() {
    if (!buf.length) return;
    let chunk = buf.join(' ').replace(/\s+/g, ' ').trim();
    chunk = chunk.replace(/\s*([{}()[\];,?:=<>+\-*/%&|^!~])\s*/g, '$1');
    chunk = chunk.replace(/\b(return|const|in|out|inout|uniform|struct|else|highp|mediump|lowp|precision|float|int|uint|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|mat2|mat3|mat4|void|sampler2D)\b(?=[A-Za-z0-9_])/g, '$1 ');
    chunk = chunk.replace(/\b0\.(\d+)/g, '.$1');
    chunk = chunk.replace(/(\d)\.0\b(?![0-9eE])/g, '$1.');
    if (chunk) out.push(chunk);
    buf = [];
  }

  for (let line of lines) {
    const idx = line.indexOf('//');
    if (idx !== -1) line = line.slice(0, idx);
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) {
      flushBuf();
      out.push(trimmed.replace(/\s+/g, ' '));
    } else {
      buf.push(trimmed);
    }
  }
  flushBuf();
  return out.join('\n');
}

function minifyJS(code) {
  let out = '';
  const n = code.length;
  let i = 0;
  const isId = ch => /[A-Za-z0-9_$]/.test(ch);

  while (i < n) {
    const ch = code[i], next = code[i + 1] || '';
    if (ch === '/' && next === '/') { i += 2; while (i < n && code[i] !== '\n') i++; continue; }
    if (ch === '/' && next === '*') { i += 2; while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++; i += 2; continue; }
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch; out += ch; i++;
      while (i < n) {
        const c = code[i++]; out += c;
        if (c === '\\' && i < n) out += code[i++];
        else if (c === q) break;
      }
      continue;
    }
    if (/\s/.test(ch)) {
      let hasNl = false;
      while (i < n && /\s/.test(code[i])) { if (code[i] === '\n') hasNl = true; i++; }
      if (i >= n || out.length === 0) continue;
      const l = out[out.length - 1], r = code[i];
      if (hasNl) {
        if (/[A-Za-z0-9_$)\]'"}`+-]/.test(l) && /[A-Za-z0-9_$(\['"`~!-]/.test(r) && l !== ';' && l !== '{' && l !== ',') out += '\n';
        else if (isId(l) && isId(r)) out += ' ';
      } else if (isId(l) && isId(r)) out += ' ';
      else if ((l === '+' && r === '+') || (l === '-' && r === '-') || (l === '/' && r === '/')) out += ' ';
      continue;
    }
    out += ch;
    i++;
  }
  return out.trim();
}

function minifyHTML(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style>([\s\S]*?)<\/style>/, (_, css) =>
      '<style>' + css.replace(/\s+/g, ' ').replace(/\s*([{:;,}])\s*/g, '$1').replace(/;}/g, '}').trim() + '</style>'
    )
    .replace(/>\s+</g, '><')
    .replace(/\n\s*/g, '')
    .trim();
}

function build() {
  const htmlRaw = read('index.html');
  const quadVert = minifyGLSL(read('shaders/quad.vert'));
  const sceneFrag = minifyGLSL(read('shaders/common.glsl') + '\n' + read('shaders/scene.glsl'));
  const postFrag = minifyGLSL(read('shaders/post.glsl'));
  const hasBloom = exists('shaders/bloom.glsl');
  const bloomFrag = hasBloom ? minifyGLSL(read('shaders/bloom.glsl')) : '';

  const mainRaw = applyRenames(read('js/main.js'), GLSL_RENAMES, true);
  const jsParts = [
    ['timeline.js', read('js/timeline.js')],
    ['synth.js', read('js/synth.js')],
    ['overlay.js', read('js/overlay.js')],
    ['main.js', mainRaw],
  ];

  const shaderBundle =
    `const SHADER_QUAD_VERT=${JSON.stringify(quadVert)};` +
    `const SHADER_SCENE_FRAG=${JSON.stringify(sceneFrag)};` +
    `const SHADER_POST_FRAG=${JSON.stringify(postFrag)};` +
    (hasBloom ? `const SHADER_BLOOM_FRAG=${JSON.stringify(bloomFrag)};` : '');

  const minifiedParts = jsParts.map(([name, src]) => [name, minifyJS(src)]);
  const jsCombined = shaderBundle + '\n' + minifiedParts.map(([, src]) => src).join('\n');

  const htmlMin = minifyHTML(htmlRaw);
  const template = htmlMin.replace('/*__SCRIPT__*/', jsCombined);

  let finalHtml = template.replace(/__BYTES__/g, '00000');
  for (let iter = 0; iter < 4; iter++) {
    finalHtml = template.replace(/__BYTES__/g, String(Buffer.byteLength(finalHtml, 'utf8')));
  }

  const totalBytes = Buffer.byteLength(finalHtml, 'utf8');
  const breakdown = {
    totalBytes,
    limitBytes: LIMIT,
    remainingBytes: LIMIT - totalBytes,
    utilizationPct: Number(((totalBytes / LIMIT) * 100).toFixed(2)),
    components: {
      htmlCss: Buffer.byteLength(htmlMin.replace('/*__SCRIPT__*/', ''), 'utf8'),
      quadVert: Buffer.byteLength(quadVert, 'utf8'),
      sceneFrag: Buffer.byteLength(sceneFrag, 'utf8'),
      postFrag: Buffer.byteLength(postFrag, 'utf8'),
      bloomFrag: Buffer.byteLength(bloomFrag, 'utf8'),
      jsTimeline: Buffer.byteLength(minifiedParts[0][1], 'utf8'),
      jsSynth: Buffer.byteLength(minifiedParts[1][1], 'utf8'),
      jsOverlay: Buffer.byteLength(minifiedParts[2][1], 'utf8'),
      jsMain: Buffer.byteLength(minifiedParts[3][1], 'utf8'),
    }
  };

  fs.mkdirSync(DIST, { recursive: true });
  const outPath = path.join(DIST, 'demo.html');
  fs.writeFileSync(outPath, finalHtml, 'utf8');
  fs.copyFileSync(outPath, path.join(ROOT, 'index.html'));
  fs.writeFileSync(path.join(DIST, 'build_stats.json'), JSON.stringify(breakdown, null, 2));

  console.log(`Packed dist/demo.html: ${totalBytes} / ${LIMIT} bytes (${breakdown.utilizationPct}%, ${breakdown.remainingBytes} bytes free)`);
  console.log('Breakdown:', JSON.stringify(breakdown.components));

  if (totalBytes > LIMIT) {
    console.error(`FAIL: Exceeded 64K limit by ${totalBytes - LIMIT} bytes!`);
    process.exit(1);
  }
}

build();
