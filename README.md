<p align="center">
  <img src="brand/hero-banner.png" width="100%" alt="REM Mobile Bridge — Your desktop, unchained. One voice. One permanent link.">
</p>

<h3 align="center">Your desktop, unchained. One voice. One permanent link.</h3>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.7.0-38bdf8?style=flat-square&labelColor=0b0f1b" alt="Version 0.7.0">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-818cf8?style=flat-square&labelColor=0b0f1b" alt="Platform Windows">
  <img src="https://img.shields.io/badge/relay-Cloudflare%20Workers%20%2B%20KV-f97316?style=flat-square&labelColor=0b0f1b" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/auth-HMAC%20%2B%20PIN%20%2F%20QR-fb7185?style=flat-square&labelColor=0b0f1b" alt="Security">
  <img src="https://img.shields.io/badge/tests-437%20passing-22c55e?style=flat-square&labelColor=0b0f1b" alt="Tests Passing">
  <img src="https://img.shields.io/badge/license-MIT-94a3b8?style=flat-square&labelColor=0b0f1b" alt="MIT License">
</p>

<p align="center">
  <a href="#desktop-experience">Desktop</a> ·
  <a href="#mobile-companion">Mobile PWA</a> ·
  <a href="#adaptive-personas">Personas</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#security-by-design">Security</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#credits--license">Credits</a>
</p>

---

**REM Mobile Bridge** is a voice-first AI desktop ecosystem built for people who want their workstation within reach—from across the room or across the world. Speak naturally to a floating, persona-driven command bar on your laptop, or pull out your phone and command it over one **permanent HTTPS URL** with zero custom domain cost and no APK required.

---

<a id="desktop-experience"></a>

## Desktop Experience & Pairing Deck

<p align="center">
  <img src="brand/desktop-showcase.png" width="100%" alt="REM Desktop Command Bar and Mobile Companion Pairing Deck">
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🎙 Precision Voice &amp; Stay-On Flow</h4>
      Tuned acoustic thresholds, <code>REM</code>/<code>RAM</code> alias recognition, natural app launching, Gemini Live session resumption, and DPI-aligned Windows pointing keep interactions fast and resilient across commands.
    </td>
    <td width="50%" valign="top">
      <h4>⚡ Zero-Overhead Anti-Gravity Overlay</h4>
      Modular physics plugin (<code>app/plugins/anti-gravity/</code>) responding to <code>antigravity on</code>, <code>pulse</code>, <code>invert</code>, and <code>off</code>—automatically sleeping at <b>0% CPU</b> when idle.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>📱 Instant QR &amp; Custom PIN Pairing</h4>
      Zero-dependency ISO/IEC 18004 QR SVG generator (<code>app/bridge-qr.js</code>) built right into <b>Settings → Options</b>. Copy your permanent pair link, rotate keys, or set a custom 6-digit PIN in one click.
    </td>
    <td width="50%" valign="top">
      <h4>🪟 Dynamic Windows Integration</h4>
      Discovers installed Windows apps dynamically, drives native media keys (Play/Pause, Track, Volume, Mute), and launches the background bridge daemon silently at login.
    </td>
  </tr>
</table>

---

<a id="mobile-companion"></a>

## Mobile Companion (`REM Mobile` PWA)

<p align="center">
  <img src="brand/mobile-showcase.png" width="100%" alt="REM Mobile installable PWA showcase on Android and iPhone">
</p>

Open your permanent link once on **Chrome (Android)** or **Safari (iPhone)** and tap **Add to Home Screen**. REM Mobile installs full-screen without an app store and stays linked through an always-on background daemon:

- **Power & Bar Control:** Wake **REM** from standby (`Turn ON REM`), shut it down cleanly (`Turn OFF REM`), or show/hide the floating desktop bar.
- **Voice & Commands:** Send typed commands, dictate directly from your phone mic, toggle the laptop mic, or abort active tasks instantaneously.
- **YouTube & Media Remote:** Launch or search YouTube remotely and control system playback and volume across any focused app.
- **Live Screen Peek & Themes:** Refresh a live snapshot of your desktop remotely and switch visual personas in real time over WebSocket (`/ws`) with an automatic HTTP polling fallback.

---

<a id="adaptive-personas"></a>

## Adaptive Personas

<p align="center">
  <img src="brand/themes-showcase.png" width="100%" alt="Adaptive character themes showcasing real bundled REM artwork">
</p>

Switch instantly by voice (`"switch to itachi"`, `"naruto mode"`, `"normal theme"`), text, desktop Settings, or your phone. Each persona updates the bar artwork, glow accent, tray label, and identity—backed by live brightness, saturation, contrast, and custom accent sliders.

---

<a id="architecture"></a>

## Architecture · One Permanent Link

<p align="center">
  <img src="brand/architecture.png" width="100%" alt="REM Mobile Bridge permanent Cloudflare Workers relay architecture">
</p>

Free quick tunnels normally randomize their URL on every laptop reboot. **REM Mobile Bridge** eliminates that friction using a lightweight **Cloudflare Worker + Workers KV** relay (`worker/rem-relay.js`):

1. Your phone and Home-Screen PWA always connect to the same `https://<worker>.<subdomain>.workers.dev` origin—keeping sessions and cookies intact forever.
2. When your laptop reboots, `app/bridge-daemon.js` spins up a fresh `cloudflared` (`--protocol http2`) tunnel and signs a `POST /_rem/register` update to Workers KV.
3. Also auto-detects **Named Cloudflare Tunnels** (`~/.cloudflared/rem-tunnel.json`) and **Tailscale / Tailscale Funnel** whenever available.

---

<a id="security-by-design"></a>

## Security by Design

| Layer | Protection |
| --- | --- |
| **Session Auth** | Every `/api/*` route and `/ws` socket requires an HMAC-SHA256 signed token (`HttpOnly; SameSite=Strict; Secure` over HTTPS). |
| **Pairing Links** | Tokens travel in URL fragments (`/#pair=…`) so pairing credentials never hit HTTP access logs. |
| **PIN Policy & Lockout** | Custom 6-digit PINs block trivial values (`000000`, `111111`, `123456`, etc.). Rate-limited to **5 failed attempts → 5-minute lockout**. |
| **Loopback RPC** | `/internal/*` management endpoints accept `127.0.0.1` / `::1` only and require the `x-rem-internal` shared secret. |
| **Secret Isolation** | Runtime credentials (`bridge.json`, `worker-relay.json`, `preferences.json`) live solely in `%APPDATA%\REM\`—never in Cloudflare KV or Git. |

---

<a id="quick-start"></a>

## Quick Start

### 1. Run Locally
Requires **Node.js `>= 22.13.0`**.

```sh
npm ci
npm run check
npm start
```

### 2. Build Desktop Package (Windows)
```sh
npm run pack
```
Unpacked build lands in `dist/win-unpacked/`. Open **REM → Settings → Options → Mobile companion & anywhere bridge** to grab your QR code, link, and pairing PIN.

<details>
<summary><b>3. Optional: Deploy Your Own Permanent Cloudflare Worker Relay (Free, No Domain)</b></summary>

1. Copy `worker/wrangler.toml.example` → `worker/wrangler.toml`.
2. Run `wrangler kv namespace create REM_KV` and paste the returned ID into `worker/wrangler.toml`.
3. Run `wrangler deploy` and set a strong secret with `wrangler secret put REM_REGISTER_SECRET`.
4. Save `%APPDATA%\REM\worker-relay.json`:
   ```json
   {
     "url": "https://your-worker.your-subdomain.workers.dev",
     "registerSecret": "<same-secret-as-REM_REGISTER_SECRET>"
   }
   ```
5. Restart the bridge daemon—it registers its tunnel automatically and reports `(Fixed)` inside REM Settings.

</details>

---

## Repository Map

| Path | Responsibility |
| --- | --- |
| `app/main.js` | Electron main process, IPC, theme routing, and desktop bridge hooks |
| `app/bridge-core.js` | HTTP/WebSocket bridge server, HMAC auth, PIN policy, and rate limiter |
| `app/bridge-daemon.js` | Standalone daemon, `cloudflared` manager, Worker relay sync, Tailscale detection |
| `app/bridge-qr.js` | Zero-dependency ISO/IEC 18004 QR Code SVG generator |
| `app/mobile-client.js` | Loopback client connecting REM desktop to the always-on daemon |
| `app/mobile/` | Installable **REM Mobile** PWA (`index.html`, `app.js`, `style.css`, `sw.js`, manifest) |
| `app/plugins/anti-gravity/` | Modular physics overlay plugin with automatic idle sleep |
| `worker/` | Cloudflare Worker relay (`rem-relay.js`) and `wrangler.toml.example` |
| `brand/` | High-resolution README visuals and `social-preview.png` (`1280×640`) |
| `test/` | Automated test suites (`mobile-bridge`, `voice-precision`, `anti-gravity`, `providers-appearance`) |

> **Tip:** Upload [`brand/social-preview.png`](brand/social-preview.png) under **GitHub → Settings → General → Social preview** so shared links show the full brand card.

---

<a id="credits--license"></a>

## Contributing, Credits &amp; License

Contributions, bug reports, and ideas are welcome—see [CONTRIBUTING.md](CONTRIBUTING.md).

REM Mobile Bridge is **based on [OpenSky](https://github.com/saadkamal/opensky)** by **Saad Kamal and OpenSky contributors**, released under the **[MIT License](LICENSE)**. Original copyright notices remain intact in [LICENSE](LICENSE).
