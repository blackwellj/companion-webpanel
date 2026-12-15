# Sidekick

**Your companion to Companion.**

An independent open source production control surface maintained by James Blackwell. Build a browser-based control desk for live events, broadcasting, streaming and AV systems using Bitfocus Companion.

**Development status:** experimental; native module control is tested against Companion 5.1.4. Physical mixer performance and third-party embedded media require practical verification.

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
npm start
```

Open the address printed by the backend. The desktop wrapper can be built using `npm run build:electron`; platform installers are not yet published as Sidekick releases.

## Documentation

- [Native module controls and production tools](docs/module-actions.md)
- [Original Webpanel documentation](docs/upstream-readme.md) (historical; upstream downloads and branding do not describe Sidekick releases)
- [Full development roadmap](docs/roadmap.md)
- [Development and release policy](docs/development.md)

## Credits and licence

Sidekick is derived from [Companion Webpanel](https://github.com/mairginter/companion-webpanel), originally developed by mairginter. Original source history, copyright notices and the [GNU GPL version 3 licence](LICENSE) are retained. This fork is independently maintained and is not an official Bitfocus product. Modified source is distributed under the existing GPL terms.

## Support

Report Sidekick-specific issues in this repository. Do not report experimental fork-specific behaviour to the original project unless reproduced there.
