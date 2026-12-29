#!/usr/bin/env python3
"""
Closed-loop automated art, audio, purity, and performance critic for CATHEDRAL OF LAST LIGHT.
Runs headless Chrome over CDP against dist/demo.html served on localhost:
  1. Purity & Byte Gate (<= 65,536 bytes, zero external URLs, zero console/WebGL errors)
  2. Deterministic Frame Capture (t=0..90s every 3s) & Visual Diagnostics + Contact Sheet
  3. OfflineAudioContext 90s WAV render & Spectral/Dynamics/Onset Audio Critic
  4. Frame-Budget Telemetry across all 5 acts
"""
import argparse
import base64
import http.server
import io
import json
import math
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import signal
import websocket

ROOT = Path(__file__).resolve().parent.parent
DIST_HTML = ROOT / "dist" / "demo.html"
LIMIT_BYTES = 65536
VIEW_W = 960
VIEW_H = 540
ACTS = [
    (0, "Act I: Emergence", 0, 18),
    (1, "Act II: The Mechanism", 18, 36),
    (2, "Act III: Metamorphosis", 36, 56),
    (3, "Act IV: Supernova", 56, 76),
    (4, "Act V: Quiet Horizon", 76, 90),
]


def find_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class CriticHTTPServer:
    def __init__(self, serve_dir: Path, wav_out_path: Path):
        self.serve_dir = serve_dir
        self.wav_out_path = wav_out_path
        self.port = find_free_port()
        self.wav_received = threading.Event()
        parent = self

        class Handler(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(parent.serve_dir), **kwargs)

            def log_message(self, fmt, *args):
                pass

            def do_POST(self):
                if self.path == "/__upload_wav":
                    length = int(self.headers.get("Content-Length", "0"))
                    data = self.rfile.read(length)
                    parent.wav_out_path.write_bytes(data)
                    parent.wav_received.set()
                    self.send_response(200)
                    self.end_headers()
                    self.wfile.write(b"OK")
                else:
                    self.send_response(404)
                    self.end_headers()

        self.httpd = http.server.ThreadingHTTPServer(("127.0.0.1", self.port), Handler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def start(self):
        self.thread.start()

    def stop(self):
        self.httpd.shutdown()
        self.httpd.server_close()


class CDPClient:
    def __init__(self, ws_url: str):
        self.ws = websocket.create_connection(ws_url, timeout=60, suppress_origin=True)
        self.cmd_id = 0
        self.events = []

    def send(self, method: str, params=None, timeout=60):
        self.cmd_id += 1
        cid = self.cmd_id
        payload = {"id": cid, "method": method, "params": params or {}}
        self.ws.settimeout(timeout)
        self.ws.send(json.dumps(payload))
        while True:
            raw = self.ws.recv()
            msg = json.loads(raw)
            if "id" in msg and msg["id"] == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP error in {method}: {msg['error']}")
                return msg.get("result", {})
            else:
                self.events.append(msg)

    def drain_events(self):
        self.ws.settimeout(0.05)
        while True:
            try:
                raw = self.ws.recv()
                self.events.append(json.loads(raw))
            except Exception:
                break
        self.ws.settimeout(60)

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass


def check_static_purity(html_path: Path):
    raw_bytes = html_path.read_bytes()
    size = len(raw_bytes)
    text = raw_bytes.decode("utf-8", errors="replace")
    findings = []

    if size > LIMIT_BYTES:
        findings.append(f"Byte limit exceeded: {size} > {LIMIT_BYTES}")

    patterns = [
        (r"https?://", "External http(s) URL"),
        (r"<link\b[^>]+href=(?:['\"](?!data:)|(?!['\"]|data:))", "External <link> tag"),
        (r"@import\b", "CSS @import"),
        (r"\bfetch\s*\(", "fetch() call"),
        (r"\bXMLHttpRequest\b", "XMLHttpRequest usage"),
        (r"<img\b[^>]+src=", "External <img> src"),
        (r"<script\b[^>]+src=", "External <script> src"),
    ]
    for pat, label in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            findings.append(f"{label}: matched '{m.group(0)}'")

    return {"bytes": size, "limit": LIMIT_BYTES, "passed": len(findings) == 0, "findings": findings}


def analyze_frame(img: Image.Image, prev_arr=None):
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    # Check for NaN (impossible in PNG uint8, but check solid/magenta/blank)
    luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
    mean_luma = float(np.mean(luma))
    std_luma = float(np.std(luma))
    p01, p05, p50, p95, p99 = [float(x) for x in np.percentile(luma, [1, 5, 50, 95, 99])]
    dyn_range = p99 - p01
    crushed_black_pct = float(np.mean(luma < 0.015) * 100.0)
    blown_white_pct = float(np.mean(luma > 0.985) * 100.0)

    # HSV saturation entropy
    cmax = np.max(arr, axis=2)
    cmin = np.min(arr, axis=2)
    sat = np.where(cmax > 1e-5, (cmax - cmin) / np.maximum(cmax, 1e-5), 0.0)
    hist, _ = np.histogram(sat, bins=16, range=(0.0, 1.0), density=False)
    probs = hist / max(1, hist.sum())
    probs = probs[probs > 0]
    sat_entropy = float(-np.sum(probs * np.log2(probs)))
    mean_sat = float(np.mean(sat))

    motion_delta = None
    if prev_arr is not None:
        motion_delta = float(np.mean(np.abs(arr - prev_arr)))

    return {
        "mean_luma": round(mean_luma, 4),
        "std_luma": round(std_luma, 4),
        "p01": round(p01, 4),
        "p50": round(p50, 4),
        "p99": round(p99, 4),
        "dyn_range": round(dyn_range, 4),
        "crushed_black_pct": round(crushed_black_pct, 2),
        "blown_white_pct": round(blown_white_pct, 2),
        "mean_sat": round(mean_sat, 4),
        "sat_entropy": round(sat_entropy, 3),
        "motion_delta": round(motion_delta, 4) if motion_delta is not None else None,
    }, arr


def make_contact_sheet(frames_info, out_path: Path):
    cols = 6
    rows = math.ceil(len(frames_info) / cols)
    tw, th = 320, 180
    sheet = Image.new("RGB", (cols * tw, rows * th), (12, 14, 20))
    draw = ImageDraw.Draw(sheet)
    for idx, (t, img_path, m) in enumerate(frames_info):
        r, c = divmod(idx, cols)
        im = Image.open(img_path).resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(im, (c * tw, r * th))
        label = f"t={t:02d}s L={m['mean_luma']:.2f} DR={m['dyn_range']:.2f} B={m['crushed_black_pct']:.1f}% W={m['blown_white_pct']:.1f}%"
        draw.rectangle([c * tw, r * th, c * tw + tw, r * th + 16], fill=(0, 0, 0))
        draw.text((c * tw + 4, r * th + 2), label, fill=(245, 220, 165))
    sheet.save(out_path, optimize=True)


def analyze_audio(wav_path: Path, plot_path: Path):
    with wave.open(str(wav_path), "rb") as wf:
        nch = wf.getnchannels()
        sr = wf.getframerate()
        nframes = wf.getnframes()
        raw = wf.readframes(nframes)
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if nch == 2:
        stereo = samples.reshape(-1, 2)
        left, right = stereo[:, 0], stereo[:, 1]
        mono = 0.5 * (left + right)
    else:
        left = right = mono = samples

    dur = len(mono) / sr
    peak = float(np.max(np.abs(samples)))
    peak_dbfs = float(20.0 * np.log10(max(peak, 1e-9)))
    rms_all = float(np.sqrt(np.mean(mono ** 2)))
    rms_dbfs = float(20.0 * np.log10(max(rms_all, 1e-9)))

    # Stereo correlation
    if nch == 2 and np.std(left) > 1e-6 and np.std(right) > 1e-6:
        stereo_corr = float(np.corrcoef(left, right)[0, 1])
    else:
        stereo_corr = 1.0

    # Sliding 1.0s RMS silence check across active range [1s, 88s]
    win = sr
    hop = sr // 2
    silent_windows = []
    min_active_rms_db = 0.0
    for start in range(sr, int(min(dur - 2.0, 88.0) * sr), hop):
        seg = mono[start : start + win]
        r = float(np.sqrt(np.mean(seg ** 2)))
        db = float(20.0 * np.log10(max(r, 1e-9)))
        if db < min_active_rms_db:
            min_active_rms_db = db
        if db < -55.0:
            silent_windows.append((round(start / sr, 2), round(db, 1)))

    # Per-act RMS
    act_rms = {}
    for _, name, s0, s1 in ACTS:
        seg = mono[int(s0 * sr) : int(s1 * sr)]
        r = float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 1e-9
        act_rms[name] = round(float(20.0 * np.log10(max(r, 1e-9))), 2)

    # Spectral band balance using Welch PSD
    freqs, psd = signal.welch(mono, fs=sr, nperseg=4096)
    bands = {
        "sub_20_80": (20, 80),
        "bass_80_250": (80, 250),
        "mid_250_2k": (250, 2000),
        "upper_2k_6k": (2000, 6000),
        "treble_6k_16k": (6000, 16000),
    }
    total_pow = float(np.trapezoid(psd[(freqs >= 20) & (freqs <= 16000)], freqs[(freqs >= 20) & (freqs <= 16000)]))
    band_pct = {}
    band_db = {}
    for bname, (f0, f1) in bands.items():
        mask = (freqs >= f0) & (freqs <= f1)
        p = float(np.trapezoid(psd[mask], freqs[mask])) if np.any(mask) else 1e-12
        band_pct[bname] = round(100.0 * p / max(total_pow, 1e-12), 2)
        band_db[bname] = round(float(10.0 * np.log10(max(p, 1e-12))), 2)

    # Onset flux and alignment with 120 BPM beats (0.5s) and Act boundaries
    f_stft, t_stft, Zxx = signal.stft(mono, fs=sr, nperseg=1024, noverlap=512)
    mag = np.abs(Zxx)
    flux = np.maximum(0.0, np.diff(mag, axis=1)).sum(axis=0)
    t_flux = t_stft[1:]
    # Find onset peaks in rhythmic acts (18s..76s)
    r_mask = (t_flux >= 18.0) & (t_flux <= 76.0)
    flux_r = flux[r_mask]
    t_r = t_flux[r_mask]
    thresh = np.mean(flux_r) + 0.9 * np.std(flux_r) if len(flux_r) else 1.0
    peaks, _ = signal.find_peaks(flux_r, height=thresh, distance=int(0.18 / max(1e-6, t_flux[1] - t_flux[0])))
    peak_times = t_r[peaks]
    # Measure how many detected peaks fall within +-45ms of a 120 BPM 8th-note grid (0.25s)
    if len(peak_times) > 0:
        grid_dist = np.abs(peak_times - np.round(peak_times / 0.25) * 0.25)
        beat_align_pct = round(float(np.mean(grid_dist <= 0.045) * 100.0), 1)
    else:
        beat_align_pct = 0.0

    # Act boundary transient check (within +-0.12s of 18, 36, 56, 76)
    cut_hits = {}
    for cut_t in [18.0, 36.0, 56.0, 76.0]:
        local = (t_flux >= cut_t - 0.12) & (t_flux <= cut_t + 0.12)
        local_max = float(np.max(flux[local])) if np.any(local) else 0.0
        cut_hits[f"{int(cut_t)}s"] = round(local_max / max(float(np.mean(flux)), 1e-6), 2)

    # Generate diagnostic waveform + spectrogram PNG using Pillow (no matplotlib needed!)
    W, H = 960, 360
    canvas = Image.new("RGB", (W, H), (10, 12, 18))
    draw = ImageDraw.Draw(canvas)
    # Top half: waveform
    samples_per_px = max(1, len(mono) // W)
    mid_y = 85
    for x in range(W):
        seg = mono[x * samples_per_px : (x + 1) * samples_per_px]
        if len(seg) == 0:
            continue
        lo, hi = float(np.min(seg)), float(np.max(seg))
        y0 = int(mid_y - hi * 70)
        y1 = int(mid_y - lo * 70)
        draw.line([(x, y0), (x, y1)], fill=(120, 195, 240))
    # Bottom half: spectrogram
    spec_db = 20.0 * np.log10(np.maximum(mag, 1e-6))
    spec_db = np.clip((spec_db + 80.0) / 80.0, 0.0, 1.0)
    # Resample to (160, W) log-ish slice (bins 0..240)
    spec_slice = spec_db[:240, :][::-1, :]
    spec_img = Image.fromarray((spec_slice * 255).astype(np.uint8)).resize((W, 170), Image.Resampling.BILINEAR)
    spec_arr = np.asarray(spec_img, dtype=np.float32) / 255.0
    rgb = np.zeros((170, W, 3), dtype=np.uint8)
    rgb[:, :, 0] = np.clip(spec_arr * 2.2 - 0.3, 0, 1) * 255
    rgb[:, :, 1] = np.clip(spec_arr * 1.5 - 0.15, 0, 1) * 220
    rgb[:, :, 2] = np.clip(spec_arr * 1.8, 0, 1) * 255
    canvas.paste(Image.fromarray(rgb), (0, 175))
    # Draw act boundary lines
    for cut_t in [18, 36, 56, 76]:
        cx = int((cut_t / dur) * W)
        draw.line([(cx, 0), (cx, H)], fill=(250, 200, 100))
    draw.text((8, 6), f"Peak: {peak_dbfs:.2f} dBFS | RMS: {rms_dbfs:.2f} dBFS | Beat Align: {beat_align_pct}% | Stereo Corr: {stereo_corr:.2f}", fill=(245, 225, 170))
    draw.text((8, 158), f"Bands % -> Sub:{band_pct['sub_20_80']}% Bass:{band_pct['bass_80_250']}% Mid:{band_pct['mid_250_2k']}% Up:{band_pct['upper_2k_6k']}% Treble:{band_pct['treble_6k_16k']}%", fill=(200, 225, 245))
    canvas.save(plot_path, optimize=True)

    issues = []
    if peak_dbfs >= -0.5:
        issues.append(f"Audio clipping/headroom violation: peak {peak_dbfs:.2f} dBFS >= -0.5 dBFS")
    if silent_windows:
        issues.append(f"Unintentional silence detected at {len(silent_windows)} windows: {silent_windows[:5]}")
    if band_pct["sub_20_80"] + band_pct["bass_80_250"] < 8.0:
        issues.append("Weak low-end energy (< 8% sub+bass)")
    if band_pct["mid_250_2k"] < 10.0:
        issues.append("Weak mid-band energy (< 10%)")
    if band_pct["upper_2k_6k"] + band_pct["treble_6k_16k"] < 0.8:
        issues.append("Dull top-end (< 0.8% upper+treble)")
    if beat_align_pct < 60.0:
        issues.append(f"Weak beat onset alignment: {beat_align_pct}% < 60%")

    return {
        "duration_sec": round(dur, 2),
        "sample_rate": sr,
        "peak_dbfs": round(peak_dbfs, 2),
        "rms_dbfs": round(rms_dbfs, 2),
        "min_active_rms_dbfs": round(min_active_rms_db, 2),
        "stereo_correlation": round(stereo_corr, 3),
        "act_rms_dbfs": act_rms,
        "band_energy_pct": band_pct,
        "band_energy_db": band_db,
        "detected_onsets": int(len(peak_times)),
        "beat_align_pct": beat_align_pct,
        "act_cut_flux_ratio": cut_hits,
        "silent_windows": silent_windows,
        "passed": len(issues) == 0,
        "issues": issues,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epoch", default="epoch-01", help="Epoch label for report folder")
    ap.add_argument("--step", type=int, default=3, help="Keyframe capture interval in seconds")
    ap.add_argument("--skip-audio", action="store_true")
    args = ap.parse_args()

    out_dir = ROOT / "reports" / args.epoch
    frames_dir = out_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    wav_path = out_dir / "raw_audio.wav"

    # 1. Static Purity & Byte Gate
    purity = check_static_purity(DIST_HTML)
    print(f"[PURITY] {purity['bytes']} / {purity['limit']} bytes | static passed={purity['passed']}")
    if not purity["passed"]:
        print("  Findings:", purity["findings"])

    server = CriticHTTPServer(DIST_HTML.parent, wav_path)
    server.start()
    cdp_port = find_free_port()
    chrome_cmd = [
        "google-chrome",
        "--headless=new",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-webgl",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
        f"--remote-debugging-port={cdp_port}",
        f"--window-size={VIEW_W},{VIEW_H}",
        "about:blank",
    ]
    chrome_proc = subprocess.Popen(chrome_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    cdp = None
    console_errors = []
    external_requests = []
    frame_metrics = []
    frame_sheet_items = []
    audio_report = None

    try:
        # Wait for CDP endpoint
        ws_url = None
        for _ in range(50):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{cdp_port}/json", timeout=2) as resp:
                    targets = json.loads(resp.read().decode("utf-8"))
                    for t in targets:
                        if t.get("type") == "page" and "webSocketDebuggerUrl" in t:
                            ws_url = t["webSocketDebuggerUrl"]
                            break
                if ws_url:
                    break
            except Exception:
                time.sleep(0.15)
        if not ws_url:
            raise RuntimeError("Failed to connect to headless Chrome CDP")

        cdp = CDPClient(ws_url)
        cdp.send("Page.enable")
        cdp.send("Runtime.enable")
        cdp.send("Network.enable")
        cdp.send("Log.enable")
        cdp.send("Emulation.setDeviceMetricsOverride", {
            "width": VIEW_W,
            "height": VIEW_H,
            "deviceScaleFactor": 1,
            "mobile": False,
        })

        url = f"http://127.0.0.1:{server.port}/demo.html?t=0&audit=1"
        cdp.send("Page.navigate", {"url": url})

        # Wait for __DEMO_READY__
        ready = False
        for _ in range(80):
            res = cdp.send("Runtime.evaluate", {"expression": "!!window.__DEMO_READY__", "returnByValue": True})
            if res.get("result", {}).get("value") is True:
                ready = True
                break
            time.sleep(0.15)
        if not ready:
            raise RuntimeError("Demo did not signal __DEMO_READY__ within timeout")

        # 2. Capture deterministic keyframes t=0..90 every step seconds
        prev_arr = None
        times = list(range(0, 91, args.step))
        print(f"[VISUAL] Capturing {len(times)} keyframes ({VIEW_W}x{VIEW_H})...")
        for t in times:
            seek_res = cdp.send("Runtime.evaluate", {
                "expression": f"window.__D.seek({t})",
                "returnByValue": True,
            })
            val = seek_res.get("result", {}).get("value", {})
            render_ms = float(val.get("renderMs", 0.0))

            shot = cdp.send("Page.captureScreenshot", {"format": "png"})
            png_bytes = base64.b64decode(shot["data"])
            img = Image.open(io.BytesIO(png_bytes))
            fpath = frames_dir / f"t_{t:03d}.png"
            img.save(fpath, optimize=True)

            m, arr = analyze_frame(img, prev_arr)
            prev_arr = arr
            m["t"] = t
            m["act"] = int(val.get("act", 0))
            m["render_ms"] = round(render_ms, 2)
            frame_metrics.append(m)
            frame_sheet_items.append((t, fpath, m))

        make_contact_sheet(frame_sheet_items, out_dir / "contact_sheet.png")

        # 3. OfflineAudioContext render
        if not args.skip_audio:
            print("[AUDIO] Rendering 90s stereo WAV via OfflineAudioContext...")
            upload_url = f"http://127.0.0.1:{server.port}/__upload_wav"
            audio_js = f"""
            (async () => {{
              const buf = await window.__D.offline(44100);
              const nch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
              const ab = new ArrayBuffer(44 + len * nch * 2);
              const v = new DataView(ab);
              const ws = (o, s) => {{ for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }};
              ws(0, 'RIFF'); v.setUint32(4, 36 + len * nch * 2, true); ws(8, 'WAVE');
              ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
              v.setUint16(22, nch, true); v.setUint32(24, sr, true);
              v.setUint32(28, sr * nch * 2, true); v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true);
              ws(36, 'data'); v.setUint32(40, len * nch * 2, true);
              const chs = [];
              for (let c = 0; c < nch; c++) chs.push(buf.getChannelData(c));
              let off = 44;
              for (let i = 0; i < len; i++) {{
                for (let c = 0; c < nch; c++) {{
                  const s = Math.max(-1, Math.min(1, chs[c][i]));
                  v.setInt16(off, s < 0 ? s * 32768 : s * 32767, true);
                  off += 2;
                }}
              }}
              await fetch({json.dumps(upload_url)}, {{ method: 'POST', body: ab }});
              return {{ sr, len, nch }};
            }})()
            """
            cdp.send("Runtime.evaluate", {"expression": audio_js, "awaitPromise": True, "returnByValue": True}, timeout=120)
            server.wav_received.wait(timeout=30)
            audio_report = analyze_audio(wav_path, out_dir / "audio_analysis.png")
            print(f"[AUDIO] Peak={audio_report['peak_dbfs']} dBFS | RMS={audio_report['rms_dbfs']} dBFS | BeatAlign={audio_report['beat_align_pct']}% | passed={audio_report['passed']}")

        # Drain CDP events for errors and external requests
        cdp.drain_events()
        for ev in cdp.events:
            method = ev.get("method", "")
            params = ev.get("params", {})
            if method == "Runtime.exceptionThrown":
                desc = params.get("exceptionDetails", {}).get("exception", {}).get("description") or str(params)
                console_errors.append(f"Exception: {desc}")
            elif method == "Runtime.consoleAPICalled" and params.get("type") == "error":
                args_txt = " ".join(str(a.get("value", a.get("description", ""))) for a in params.get("args", []))
                console_errors.append(f"ConsoleError: {args_txt}")
            elif method == "Log.entryAdded" and params.get("entry", {}).get("level") == "error":
                console_errors.append(f"LogError: {params['entry'].get('text')}")
            elif method == "Network.requestWillBeSent":
                req_url = params.get("request", {}).get("url", "")
                if not req_url.startswith(f"http://127.0.0.1:{server.port}/") and not req_url.startswith("data:"):
                    external_requests.append(req_url)

    finally:
        if cdp:
            cdp.close()
        chrome_proc.terminate()
        try:
            chrome_proc.wait(timeout=5)
        except Exception:
            chrome_proc.kill()
        server.stop()

    # Evaluate visual gates
    visual_issues = []
    for m in frame_metrics:
        t = m["t"]
        if m["crushed_black_pct"] >= 5.0:
            visual_issues.append(f"t={t}s crushed black {m['crushed_black_pct']}% >= 5%")
        if m["blown_white_pct"] >= 5.0:
            visual_issues.append(f"t={t}s blown white {m['blown_white_pct']}% >= 5%")
        if m["dyn_range"] < 0.14:
            visual_issues.append(f"t={t}s low dynamic range {m['dyn_range']} < 0.14")
        if m["motion_delta"] is not None and m["motion_delta"] < 0.005:
            visual_issues.append(f"t={t}s frozen frame motion_delta={m['motion_delta']}")
        if m["motion_delta"] is not None and m["motion_delta"] > 0.65:
            visual_issues.append(f"t={t}s extreme strobe motion_delta={m['motion_delta']}")

    # Per-act telemetry
    act_telemetry = {}
    for aid, aname, _, _ in ACTS:
        ms_list = [m["render_ms"] for m in frame_metrics if m["act"] == aid]
        if ms_list:
            act_telemetry[aname] = {
                "mean_ms": round(float(np.mean(ms_list)), 2),
                "p95_ms": round(float(np.percentile(ms_list, 95)), 2),
                "max_ms": round(float(np.max(ms_list)), 2),
            }

    all_ms = [m["render_ms"] for m in frame_metrics]
    perf_summary = {
        "backend": "Headless Chrome SwiftShader (software WebGL2)",
        "resolution": f"{VIEW_W}x{VIEW_H}",
        "mean_ms": round(float(np.mean(all_ms)), 2) if all_ms else 0,
        "p95_ms": round(float(np.percentile(all_ms, 95)), 2) if all_ms else 0,
        "max_ms": round(float(np.max(all_ms)), 2) if all_ms else 0,
        "per_act": act_telemetry,
    }

    visual_summary = {
        "frames_captured": len(frame_metrics),
        "mean_dyn_range": round(float(np.mean([m["dyn_range"] for m in frame_metrics])), 4),
        "mean_sat_entropy": round(float(np.mean([m["sat_entropy"] for m in frame_metrics])), 3),
        "max_crushed_black_pct": round(float(max(m["crushed_black_pct"] for m in frame_metrics)), 2),
        "max_blown_white_pct": round(float(max(m["blown_white_pct"] for m in frame_metrics)), 2),
        "mean_motion_delta": round(float(np.mean([m["motion_delta"] for m in frame_metrics if m["motion_delta"] is not None])), 4),
        "passed": len(visual_issues) == 0,
        "issues": visual_issues,
        "frames": frame_metrics,
    }

    runtime_purity_ok = len(console_errors) == 0 and len(external_requests) == 0
    overall_pass = (
        purity["passed"]
        and runtime_purity_ok
        and visual_summary["passed"]
        and (audio_report is None or audio_report["passed"])
    )

    report = {
        "epoch": args.epoch,
        "overall_passed": overall_pass,
        "purity": {
            **purity,
            "console_errors": console_errors,
            "external_requests": external_requests,
            "runtime_passed": runtime_purity_ok,
        },
        "visual": visual_summary,
        "audio": audio_report,
        "performance": perf_summary,
    }

    report_path = out_dir / "report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"[PERF] SwiftShader {VIEW_W}x{VIEW_H}: mean={perf_summary['mean_ms']}ms, p95={perf_summary['p95_ms']}ms, max={perf_summary['max_ms']}ms")
    print(f"[VISUAL] meanDR={visual_summary['mean_dyn_range']} satEnt={visual_summary['mean_sat_entropy']} maxBlack={visual_summary['max_crushed_black_pct']}% maxWhite={visual_summary['max_blown_white_pct']}% passed={visual_summary['passed']}")
    if visual_issues:
        print("  Visual issues:", visual_issues[:8])
    if audio_report and audio_report["issues"]:
        print("  Audio issues:", audio_report["issues"])
    if console_errors:
        print("  Console errors:", console_errors)
    if external_requests:
        print("  External requests:", external_requests)
    print(f"[RESULT] {args.epoch}: {'PASS' if overall_pass else 'FAIL'} -> {report_path}")
    sys.exit(0 if overall_pass else 1)


if __name__ == "__main__":
    main()
