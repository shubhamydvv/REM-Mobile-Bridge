# Contributing to REM Mobile Bridge

Bug reports, ideas, and pull requests are welcome at [github.com/shubhamydvv/REM-Mobile-Bridge](https://github.com/shubhamydvv/REM-Mobile-Bridge).

## Local Development

Requires Node.js `>= 22.13.0` and npm:

```sh
npm ci
npm run check
npm start
```

## Key Areas

| Area | Entry Points |
| --- | --- |
| Desktop agent & command routing | [app/main.js](app/main.js), [app/commands.js](app/commands.js) |
| Mobile bridge server & auth | [app/bridge-core.js](app/bridge-core.js), [app/bridge-daemon.js](app/bridge-daemon.js), [app/mobile-client.js](app/mobile-client.js) |
| QR generator | [app/bridge-qr.js](app/bridge-qr.js) |
| REM Mobile PWA | [app/mobile/](app/mobile/) |
| Permanent Cloudflare Worker relay | [worker/rem-relay.js](worker/rem-relay.js), [worker/wrangler.toml.example](worker/wrangler.toml.example) |
| Anti-gravity overlay plugin | [app/plugins/anti-gravity/](app/plugins/anti-gravity/) |
| Themes & provider configuration | [app/providers.js](app/providers.js), [app/setup.js](app/setup.js), [app/bar.html](app/bar.html) |

## Pull Request Checklist

- Never commit API keys, `bridge.json`, `worker-relay.json`, `preferences.json`, or personal KV namespace IDs in `worker/wrangler.toml`.
- Keep all mobile bridge endpoints authenticated behind HMAC sessions and rate limiting.
- Run `npx prettier --write app scripts test package.json` and `npm run check` before opening a PR.
- For packaging changes, run `npm run pack` and verify `dist/win-unpacked/`.

## Attribution & License

REM Mobile Bridge builds upon **[OpenSky](https://github.com/saadkamal/opensky)** by **Saad Kamal and OpenSky contributors**. Contributions are accepted under the [MIT License](LICENSE).
