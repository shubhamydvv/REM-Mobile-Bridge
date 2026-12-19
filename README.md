<p align="center">
  <img src="assets/icon.png" width="96" alt="REM Mobile Bridge">
</p>

<h1 align="center">REM Mobile Bridge</h1>

<p align="center">
  Voice-first AI desktop assistant with a permanent Cloudflare Workers mobile bridge, encrypted QR &amp; PIN pairing, live screen peek, and remote laptop control from anywhere.
</p>

---

## What Was Built

**REM Mobile Bridge** extends the MIT-licensed desktop assistant foundation into a personalized, themeable voice desktop agent paired with an installable mobile companion app that works across any network (Wi-Fi or mobile data) on one permanent HTTPS URL—no custom domain purchase required.

### Desktop Agent (`REM`)
- **Dynamic Character Themes & Monochrome Mode:** Switch by voice, text, or Settings between `Itachi (Ita)`, `Naruto (Naru)`, `Sasuke (Sasu)`, `Hinata (Hina)`, `Kakashi (Kaka)`, `Sakura (Saku)`, and a minimal black-and-white `REM` mode, with live brightness, saturation, contrast, and accent controls.
- **Voice Precision & Stability:** Tuned acoustic/VAD routing, `REM`/`RAM` alias recognition, natural app launching, Gemini Live session resumption, Windows DPI-aligned pointing, and crash/error recovery logging.
- **Dynamic Windows App Discovery:** Discovers and launches installed Windows apps safely without hardcoding paths.
- **Anti-Gravity Overlay Plugin (`app/plugins/anti-gravity/`):** Modular physics overlay with automatic idle sleep (`0%` idle cost) and voice triggers (`antigravity on` / `pulse` / `invert` / `off`).
- **Stay-On Session & Full Media Keys:** Keeps REM active across commands with native Windows media key controls (`Play/Pause`, `Next/Prev`, `Vol +/-`, `Mute`).

### Mobile Companion (`app/mobile/`) & Permanent Bridge
- **Installable PWA (`REM Mobile`):** Add to your Android or iPhone Home Screen directly from the browser—no APK or App Store build required.
- **Always-On Background Bridge Daemon (`app/bridge-daemon.js`):** Runs independently on port `3847` (auto-starts silently on Windows login via `%APPDATA%\REM\start-bridge.vbs`) so closing REM leaves the bridge standing by for remote **Turn ON REM**.
- **Remote Controls:** Turn ON/OFF REM, Show/Hide the desktop bar, send typed or voice-dictated commands, toggle the laptop mic, stop running tasks, search/open YouTube, control media/volume, switch themes, and refresh a live **Laptop Screen Peek**.
- **Real-Time Updates:** Streams desktop status and replies over authenticated WebSocket (`/ws`) with an automatic HTTP status polling fallback.
- **Permanent Zero-Domain URL (`worker/rem-relay.js`):** A free Cloudflare Worker + Workers KV relay keeps one fixed `https://<worker>.<subdomain>.workers.dev` URL forever. On every laptop reboot or quick-tunnel rotation, the bridge daemon silently pushes the new `*.trycloudflare.com` backend URL to KV using a shared secret (`REM_REGISTER_SECRET`). Also detects **Named Cloudflare Tunnels** (`~/.cloudflared/rem-tunnel.json`) and **Tailscale / Tailscale Funnel** automatically.

### Security Model
- **HMAC-SHA256 Sessions:** Every `/api/*` route and `/ws` socket requires a signed session cookie (`HttpOnly; SameSite=Strict; Secure` over HTTPS) or Bearer token issued by `POST /api/pair`.
- **Pairing & Brute-Force Protection:** Supports 6-digit PINs and zero-dependency ISO/IEC 18004 QR SVG codes (`app/bridge-qr.js`) using URL fragments (`/#pair=...`) so pair tokens are not sent in HTTP request logs. Custom PINs reject trivial sequences (`000000`, `111111`, `123456`, etc.). Rate-limited to 5 invalid attempts per 5 minutes.
- **Loopback-Only Control Channel:** Desktop RPCs and credential rotation (`/internal/*`) strictly require `127.0.0.1`/`::1` and the `x-rem-internal` secret.
- **No Secrets in Source:** Runtime credentials (`bridge.json`, `worker-relay.json`, `preferences.json`) live strictly in `%APPDATA%\REM\`.

---

## Architecture

```mermaid
flowchart LR
  Phone["REM Mobile (PWA)\nAndroid / iPhone"] -->|"HTTPS / WSS (PIN or QR)"| Worker["Cloudflare Worker Relay\nrem-relay.js + KV"]
  Worker -->|"Active Quick Tunnel"| CF["cloudflared (--protocol http2)"]
  CF -->|"localhost:3847"| Daemon["Background Bridge Daemon\napp/bridge-daemon.js"]
  Daemon -->|"Loopback /internal WS"| REM["REM Desktop App\nElectron (app/main.js)"]
  Daemon -.->|"Signed POST /_rem/register"| Worker
```

---

## Quick Start

### Prerequisites
- Node.js `>= 22.13.0`
- Windows 10/11 (primary target for the background daemon & media keys; macOS/Linux desktop core included)
- Optional: `cloudflared` (for Anywhere HTTPS tunnels) and a free Cloudflare account (for the permanent `workers.dev` relay)

### Install & Run
```sh
npm ci
npm run check
npm start
```

### Build Desktop Package (Windows)
```sh
npm run pack
```
Output is created in `dist/win-unpacked/`. Open **REM → Settings → Options → Mobile companion & anywhere bridge** to view your live URL, QR code, pairing PIN, custom PIN setter, and tunnel refresh controls.

### Deploy Your Own Permanent Cloudflare Worker Relay (Optional, Free, No Domain)
1. Copy `worker/wrangler.toml.example` to `worker/wrangler.toml`.
2. Create a Workers KV namespace (`wrangler kv namespace create REM_KV`) and paste its ID into `worker/wrangler.toml`.
3. Deploy the Worker (`wrangler deploy`) and set a strong secret (`wrangler secret put REM_REGISTER_SECRET`).
4. Save `%APPDATA%\REM\worker-relay.json`:
   ```json
   {
     "url": "https://your-worker.your-subdomain.workers.dev",
     "registerSecret": "<same-secret-as-REM_REGISTER_SECRET>"
   }
   ```
5. Restart the bridge daemon—it will automatically register its tunnel and report the fixed URL in REM Settings.

---

## Project Layout

| Path | Purpose |
| --- | --- |
| `app/main.js` | Electron main process, IPC, command routing, and bridge integration |
| `app/bridge-core.js` | HTTP/WebSocket bridge server, PIN/QR pairing, HMAC auth, rate limiter |
| `app/bridge-daemon.js` | Standalone daemon, `cloudflared` tunnel manager, Worker relay sync, Tailscale detection |
| `app/bridge-qr.js` | Zero-dependency QR Code SVG generator (ISO/IEC 18004 Byte mode) |
| `app/mobile-client.js` | Loopback client connecting REM desktop to the background daemon |
| `app/mobile/` | Installable **REM Mobile** PWA (`index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest`) |
| `app/plugins/anti-gravity/` | Modular physics overlay plugin with automatic idle sleep |
| `worker/` | Cloudflare Worker relay (`rem-relay.js`) and `wrangler.toml.example` |
| `test/` | Node test runner suites (including `mobile-bridge.test.js`, `voice-precision.test.js`, `anti-gravity.test.js`, `providers-appearance.test.js`) |

---

## Tests

```sh
npm run check
```
Runs Prettier formatting checks across `app/`, `scripts/`, `test/`, and `package.json`, followed by `node --test`.

---

## Contributing & Attribution

Contributions are welcome—see [CONTRIBUTING.md](CONTRIBUTING.md).

This project is **based on [OpenSky](https://github.com/saadkamal/opensky)** by **Saad Kamal and OpenSky contributors**, distributed under the [MIT License](LICENSE). All original copyright notices remain intact in [LICENSE](LICENSE).
