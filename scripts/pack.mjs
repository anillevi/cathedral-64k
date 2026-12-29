#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const LIMIT = 65536;

function read(rel) {
  return fs.readFileSync(path.join(SRC, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(SRC, rel));
}

function minifyGLSL(code) {
  // Remove block comments
  let s = code.replace(/\/\*[\s\S]*?\*\//g, '');
  // Process line by line to preserve preprocessor directives
  const lines = s.split('\n');
  const out = [];
  let buf = [];

  function flushBuf() {
    if (!buf.length) return;
    let chunk = buf.join(' ');
    chunk = chunk.replace(/\s+/g, ' ').trim();
    // Remove whitespace around operators/punctuation safely
    chunk = chunk.replace(/\s*([{}()[\];,?:=<>+\-*/%&|^!~])\s*/g, '$1');
    // Restore needed spaces after keywords or between identifiers
    chunk = chunk.replace(/\b(return|const|in|out|inout|uniform|struct|else|highp|mediump|lowp|precision|float|int|uint|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|mat2|mat3|mat4|void|sampler2D)\b(?=[A-Za-z0-9_])/g, '$1 ');
    // Shorten float literals like 0.0 -> .0 and 1.0 -> 1. where safe
    chunk = chunk.replace(/\b0\.(\d+)/g, '.$1');
    chunk = chunk.replace(/(\d)\.0\b(?![0-9eE])/g, '$1.');
    if (chunk) out.push(chunk);
    buf = [];
  }

  for (let line of lines) {
    // Strip // comments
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

// Conservative zero-dependency JS minifier preserving strings, templates, and regexes
function minifyJS(code) {
  let out = '';
  const n = code.length;
  let i = 0;
  let prevTok = '';

  function isId(ch) {
    return /[A-Za-z0-9_$]/.test(ch);
  }

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1] || '';

    // Single-line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    // Strings and template literals
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch;
      out += ch;
      i++;
      while (i < n) {
        const c = code[i];
        out += c;
        i++;
        if (c === '\\' && i < n) {
          out += code[i++];
        } else if (c === q) {
          break;
        }
      }
      prevTok = 'str';
      continue;
    }
    // Whitespace
    if (/\s/.test(ch)) {
      let hasNewline = false;
      while (i < n && /\s/.test(code[i])) {
        if (code[i] === '\n') hasNewline = true;
        i++;
      }
      if (i >= n || out.length === 0) continue;
      const lastChar = out[out.length - 1];
      const nextChar = code[i];
      if (hasNewline) {
        // Keep newline if ASI could matter
        if (/[A-Za-z0-9_$)\]'"}`+-]/.test(lastChar) && /[A-Za-z0-9_$(\['"`~!-]/.test(nextChar)) {
          out += '\n';
        }
      } else if (isId(lastChar) && isId(nextChar)) {
        out += ' ';
      } else if ((lastChar === '+' && nextChar === '+') || (lastChar === '-' && nextChar === '-')) {
        out += ' ';
      } else if (lastChar === '/' && nextChar === '/') {
        out += ' ';
      }
      continue;
    }
    out += ch;
    prevTok = ch;
    i++;
  }
  return out.trim();
}

function minifyHTML(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\n\s*/g, '\n')
    .trim();
}

function build() {
  const htmlRaw = read('index.html');
  const quadVert = minifyGLSL(read('shaders/quad.vert'));
  const commonGlsl = read('shaders/common.glsl');
  const sceneFrag = minifyGLSL(commonGlsl + '\n' + read('shaders/scene.glsl'));
  const postFrag = minifyGLSL(read('shaders/post.glsl'));
  const hasBloom = exists('shaders/bloom.glsl');
  const bloomFrag = hasBloom ? minifyGLSL(read('shaders/bloom.glsl')) : '';

  const jsParts = [
    ['timeline.js', read('js/timeline.js')],
    ['synth.js', read('js/synth.js')],
    ['overlay.js', read('js/overlay.js')],
    ['main.js', read('js/main.js')],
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

  // Converge exact byte count embedded into __BYTES__
  let finalHtml = template.replace(/__BYTES__/g, '00000');
  for (let iter = 0; iter < 4; iter++) {
    const byteLen = Buffer.byteLength(finalHtml, 'utf8');
    finalHtml = template.replace(/__BYTES__/g, String(byteLen));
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
