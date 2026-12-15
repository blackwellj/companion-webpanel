# Sidekick development roadmap

Your companion to Companion. Independent GPL-3.0 production control surface maintained by James Blackwell. Established 15 December 2026. Milestones are scope targets, not calendar promises.

## Principles
Freeform, local-first production control for audio, video, lighting, comms and streaming. Companion is the primary integration; no mandatory cloud account or paid dependency. Preserve existing settings and upstream credits. No new operator lockout or permissions features. Do not claim hardware support without verification.

## Current baseline
Playground faad6cf266771626318d716a7f146c2dee8bd2be passed CI. Native actions, feedback, variables, faders, text, knobs, mixer strips, EQ/dynamics/aux, channel generation, basic groups/master/page banks, media/chat/crop, multiview, navigation/host health, JSON templates and batched polling are implemented. Hardware performance, external embeds, desktop releases and VPS rollout are not independently verified. Known gaps: individual backend variable requests, internal Companion RPC version dependency, managed-trigger cleanup, approximate EQ, partial template validation and host-only connection health.

## v0.1 — First independent release
- REL-01: Consistent Sidekick branding and icons across desktop, browser, installer and PWA.
- REL-02: Independent version, reproducible Windows portable and installer builds, macOS packaging; verify on actual OS and document signing status.
- REL-03: Fresh install, upgrade, backup/restore and legacy configuration compatibility.
- REL-04: English quickstart, actual screenshots, example panels, compatibility matrix and known limitations.
- REL-05: Smoke-test XR18 or equivalent, ATEM, OBS, browser embeds and mobile touch.
- REL-06: Verify VPS served commit, HTTP/WS health, rollback and retained settings.
- REL-07: Release tags, changelog, checksums and exact tested artifacts.

## v0.2 — Control engine
- CORE-01: Capability discovery and versioned protocol adapter; preserve Satellite button operation.
- CORE-02: Persistent shared per-host transport, subscriptions, unsubscribe, reconnect/backoff and polling fallback.
- CORE-03: Ordered final-value dispatch, independent bounded queues and no command replay after reconnect.
- CORE-04: Inventory and explicit cleanup of verified Sidekick-managed triggers; never remove unrelated triggers.
- CORE-05: Per-host latency, stale data, last update and per-module health where available.
- CORE-06: 32 strips, 64 meter variables, eight active faders and 60-minute soak; target LAN p95 browser-to-dispatch under 150 ms and meter updates at least 10 Hz where supported. Record actual measurements and separate device readback latency.

## v0.3 — Professional audio
- MIX-01: XR18/X32 presets and previewable channel mapping; independent numeric and string parameters.
- MIX-02: Compact/expanded strips, scrollable banks, master strip, channel colors, scribble strips, pan center and fader scales.
- MIX-03: Peak hold, clipping, mono/stereo and units; stale data must not look like silence.
- MIX-04: EQ graph and knobs synchronized; actual filter types, bypass, sample rate and Q; distinguish estimated response from measurement.
- MIX-05: Dynamics, gain reduction where available, aux sends on faders, pre/post where supported.
- MIX-06: Native master, group and DCA controls/membership where supported; no pretend DSP.
- MIX-07: Native scene recall/store and local layout snapshots; no unexpected actions on load.
- MIX-08: Two-way practical tests against mixer controls, simultaneous operator updates and reconnect.

## v0.4 — Video and broadcasting
- VID-01: ATEM program/preview, cut/auto, transitions, inputs and verified tally.
- VID-02: OBS scenes/sources, stream/record state, audio, replay and text.
- VID-03: Multiview layouts, labels, tally, fullscreen, error/reconnect and mobile resource limits.
- VID-04: Browser-compatible low latency WebRTC/HLS gateways; no claim of native SDI/NDI/RTSP.
- VID-05: YouTube/Twitch video/chat, HTTPS compatibility and independent reload.
- VID-06: Web widget crop/zoom, fixed source viewport, visual preview, optional refresh and useful errors.
- VID-07: Practical production layout with ATEM, OBS, XR18, commentary, chat and graphics.

## v0.5 — Interface builder
- UI-01: Multi-select, alignment/distribution, guides, duplicate, undo/redo, grouping, layers and resize.
- UI-02: Versioned nested template validation, host remapping, import preview, reusable widget groups and panel packs.
- UI-03: Device-specific layouts, adaptive containers and freeform canvas compatibility.
- UI-04: Pages, tabs, banks, popovers and navigation actions; no new lockout.
- UI-05: Themes, fonts, icons, labels, accessible focus, contrast and touch targets.
- UI-06: Real bindings for buttons, toggles, knobs, faders, XY, text/numeric input, timers, meters, tables and graphs.
- UI-07: Starter packs for audio, stream, vision, stage management and engineering.

## v0.6 — Production management
- INT-01: Explicit action sequences, delays, conditions, cancellation and visible status.
- INT-02: Rundown, cues, synchronized show clocks, countdowns, notes and operator status.
- INT-03: Optional HTTP/WebSocket/OSC adapters; Companion remains primary.
- INT-04: Evaluate Solidcom controller integration; no modified-firmware dependency for base Sidekick.
- INT-05: Recovery from unplugged equipment, OBS/Companion restart, browser reload and network interruptions; explicit retries and unavailable states.
- INT-06: Documented, versioned integration and widget extension API.

## v1.0 — Stable production release
All critical gates met: verified settings migration, stable interfaces, reproducible and clearly signed/unsigned artifacts, no known data-loss defects, no command replay, verified recovery, practical use at two events or representative rehearsals.

## Release gates and workflow
Each change: build, unit tests, pinned real Companion integration, review diff, document behavior and limitations. Add browser tests for canvas, dispatch/readback, templates, navigation, crop and touch. Release candidates also require OS packaging, Safari/iOS/Chrome, hardware matrix, network interruption, backup/restore and long-run tests. Green CI is not proof of hardware functionality. Publish only tested revisions. Roll back failed deployments without replacing settings.

Playground is development and CI-gated deployment; main is verified integration baseline. Use coherent commits with roadmap IDs; maintain changelog. Upstream contributions optional. Start REL-01 to REL-07 and CORE-01 to CORE-04, then audio and video workflows. No speculative rewrite, proprietary subscription, browser DSP engine, or new operator lockout. 
