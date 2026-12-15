# Contributing to Sidekick

Sidekick is an independent GPL-3.0 project. Contributions are welcome. Use a branch, keep changes focused, describe the production use case, and include tests. Contributions are distributed under the existing GPL licence.

## Local development

Use Node.js 24, npm ci, npm run build, and npm run test --workspaces --if-present. Copy the example settings to a new local settings file and configure a test Companion host. Never commit real equipment settings, private stream URLs, credentials or access tokens. See the README for standalone startup.

## Review expectations

Include actual test evidence, supported Companion versions, limitations, and any configuration migration. Do not claim real hardware compatibility based only on CI. Avoid changing unrelated settings or reissuing equipment commands after reconnect. Refer to the roadmap and use the playground for integration before promotion to main.

Issue tracking is currently disabled; the maintainer must enable it before bug reports are accepted there. Please do not report Sidekick-specific issues upstream unless independently reproduced on the original project.
