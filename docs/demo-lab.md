# Sidekick production demo lab

The demo uses real Companion 5.1.4 and actual internal action/variable/feedback APIs. It simulates a four-channel mixer, program/preview selection, recording, streaming and a graphics title. It is NOT an XR18, ATEM or OBS emulator; meter values are static fixtures. No external device commands are sent.

## Installation
Companion and Sidekick run on a central host (same or separate machines). Companion HTTP 8000 and Satellite WS 16623 must be reachable by Sidekick. Operators only need a browser reaching Sidekick HTTP/WS 8080. Video embeds load directly in the browser, not via Companion.

## Isolated lab
Use a dedicated test Companion, not a live show configuration. Build Sidekick with npm ci and npm run build. Generate a new settings file:
```sh
DEMO_COMPANION_HOST=127.0.0.1 DEMO_COMPANION_PORT=8000 node scripts/demo-panel.cjs /tmp/sidekick-demo.json
SETTINGS_PATH=/tmp/sidekick-demo.json SERVE_FRONTEND=1 CLIENT_WS_PORT=8080 node packages/backend/dist/standalone.js
```
In another terminal:
```sh
SIDEKICK_DISPOSABLE_DEMO=1 node scripts/demo-integration.cjs
```
Open http://localhost:8080. The test initializes named custom variables and exercises nine Sidekick commands, batch readback and program tally. It is destructive only to demo-prefixed variable state; use an isolated Companion. The generator refuses to overwrite an existing settings file. The CI workflow runs the lab against its disposable Companion container.

Next: add actual OBS WebSocket, ATEM and XR18 devices or faithful protocol simulators, discover their module definitions, bind actions, compare feedback to independent device state and test browser interactions. The VPS's saved configuration is not overwritten by this lab.
