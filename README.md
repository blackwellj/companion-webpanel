# Sidekick

**Your companion to Companion.**

An independent open source production control surface maintained by James Blackwell. Build a browser-based control desk for live events, broadcasting, streaming and AV systems using Bitfocus Companion.

**Development status:** pre-release alpha; native module control is tested against Companion 5.1.4. Physical mixer performance and third-party embedded media require practical verification.

## Features

- Freeform touch-friendly canvas with existing Companion buttons, labels, shapes and virtual decks.
- Native module action and variable bindings, feedback, continuous faders, rotary controls and text entry.
- Configurable mixer strips, four-band EQ, estimated interactive EQ response, compressor, gate and eight auxiliary sends.
- Channel generation using explicit parameter substitutions, master/group bindings and page banks.
- Embedded video, chat, web pages with cropping and zoom, and configurable multiview with tally.
- Shared batched variable readback, Companion session health and reusable JSON widget templates.

## Getting started

Install Node.js 24 and connect to a Companion instance with its HTTP and Satellite APIs enabled.

```sh
npm ci
npm run build
cp CompanionWebpannelSettings.example.json CompanionWebpannelSettings.json
# Edit the host address in CompanionWebpannelSettings.json.
SERVE_FRONTEND=1 npm start
```

Open http://localhost:8080/ in a browser. On Windows PowerShell, use `Copy-Item CompanionWebpannelSettings.example.json CompanionWebpannelSettings.json` and `$env:SERVE_FRONTEND='1'; npm start` instead of the equivalent shell commands above. Do not overwrite an existing settings file. The desktop wrapper can be built using `npm run build:electron`; platform installers are not yet published as Sidekick releases.

### Tablet or network access

By default Sidekick listens only on this computer. For a tablet on an **isolated, trusted show network**, set `SIDEKICK_BIND_ADDRESS=0.0.0.0` in the environment that launches Sidekick and restart it. On Windows, for example, set `$env:SIDEKICK_BIND_ADDRESS='0.0.0.0'` in PowerShell before launching the desktop executable from that same window. Restrict inbound access to the operator network in the host firewall. The Device Links dialog can then show network addresses; on a PC with several interfaces, use the address belonging to the show network.

Do not expose Sidekick directly to the internet or a guest network. Anyone who can connect to an enabled LAN listener can operate controls and change settings. Kiosk/show lock is a UI convenience, not a permission boundary. For remote use, prefer the default loopback listener behind an authenticated HTTPS proxy or a private VPN with access rules. Set `SIDEKICK_PUBLIC_ORIGIN` to the exact browser origin (scheme, hostname and port, e.g. `https://sidekick.example.com`) when using a proxy in front of the loopback listener. Configure the proxy to preserve the original `Host` and pass WebSocket upgrades on `/ws`, as well as HTTP routes. Configure authentication at the proxy, not by publishing the backend port.

### Optional operator and editor access

On a standalone Sidekick host, an **authenticated reverse proxy on the same machine** can assign operator or editor access. Keep Sidekick bound to a literal loopback address such as `127.0.0.1`, set `SIDEKICK_PUBLIC_ORIGIN` to the exact HTTPS address users open, and set `SIDEKICK_PROXY_KEY` to a random secret shared only with the proxy (for example, 32 random bytes encoded as 64 hex characters). Store it in protected service configuration, not in a repository, a URL, logs, or browser code.

Authenticate every request and WebSocket handshake at the proxy. Strip any client-supplied `X-Sidekick-Proxy-Key` and `X-Sidekick-Role`, then inject the shared key and a fixed `operator` or `editor` role from verified user or group membership. Preserve the original `Host` and pass upgrades on `/ws`. Missing or invalid role assertions are denied, including direct localhost requests. This mode is not for the desktop launcher's direct connection or the Docker examples as written. Keep the backend port private and configure the proxy to close existing WebSocket connections when access must be revoked. The operator role can run saved controls and read their bound feedback, but cannot change panels, discover hosts, or operate unsaved Companion button mappings. Treat URLs and data intentionally displayed on a panel as visible to its operators.

Operators are intended to run configured controls without editing the show. Editors have full access. This is not per-control or per-panel permissions; do not put sensitive settings or credentials into an operator-accessible Sidekick configuration. Without `SIDEKICK_PROXY_KEY`, Sidekick trusts admitted clients as editors; LAN binding still requires an isolated, trusted network.

## Documentation

- [Rehearse controls, recover panels and transfer a panel](docs/control-rehearsal.md)
- [Production control PC: native Linux installation and operations manual](docs/production-control-pc.md)
- [Optional Docker Compose deployment](deploy/production/README.md)

- [Native module controls and production tools](docs/module-actions.md)
- [Original Webpanel documentation](docs/upstream-readme.md) (historical; upstream downloads and branding do not describe Sidekick releases)
- [Full development roadmap](docs/roadmap.md)
- [Development and release policy](docs/development.md)

## Credits and licence

Sidekick is derived from [Companion Webpanel](https://github.com/mairginter/companion-webpanel), originally developed by mairginter. Original source history, copyright notices and the [GNU GPL version 3 licence](LICENSE) are retained. This fork is independently maintained and is not an official Bitfocus product. Modified source is distributed under the existing GPL terms.

## Testing and contributing

See [alpha testing](docs/alpha-testing.md), [contributing](CONTRIBUTING.md), and [known limitations](docs/alpha-testing.md#known-limitations). GitHub issue tracking must be enabled by the maintainer before issues can be submitted. Sidekick-specific problems belong here, not in the original project.

## Downloads

No public Sidekick binaries have been released yet. The desktop packaging workflow generates candidate artifacts for maintainers to verify before publication. See [release procedure](docs/releases.md).
