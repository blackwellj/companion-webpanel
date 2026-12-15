# Independent development

Sidekick is maintained in blackwellj/companion-webpanel until the repository can be renamed without interrupting the VPS updater. The name Sidekick is the product identity.

- `playground`: development and CI-gated VPS rollout.
- `main`: reviewed, tested integration baseline.
- Public release tags and binaries will identify Sidekick versions independently. No release has been published yet.
- Keep existing settings paths, app ID, npm workspace names and deployment paths for compatibility during the initial rename.
- Preserve GPL-3.0 and upstream attribution. Upstream contributions remain optional and separate from our development schedule.
- Run npm ci, npm run build, npm run test --workspaces --if-present and the pinned Companion integration test before promotion. Validate hardware, video providers and desktop packaging separately.
- Near-term work: actual hardware soak tests, persistent Companion subscriptions, response latency measurement, reusable mixer presets, and a documented desktop release process.

The versioned backlog and acceptance criteria are in [roadmap.md](roadmap.md). Milestones are scope targets, not delivery dates.
