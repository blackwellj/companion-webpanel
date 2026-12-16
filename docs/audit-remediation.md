# Sidekick product audit remediation

This page tracks the 15 December 2026 product audit, not a specific operator’s panel. Verify on a disposable profile and use the installed simulator or real hardware appropriate to the test. Do not run test actions on a production desk.

| ID | Change | Release verification |
|---|---|---|
| SK-01 | Desktop port changes read the last saved settings after closing the old listener; keep all layout data, and reopen the former port on failure. | Save a marker before applying the new port. Confirm it remains on disk and is served from the new port. An open desktop panel must be saved and closed before applying the change. |
| SK-02 | A broken settings file opens the launcher in recovery mode; select a valid copy or make a new file without overwriting the original. | Start on a disposable truncated file. Confirm the recovery screen opens and the bytes of the original are unchanged. |
| SK-03 | Settings saves require the revision from the latest GET. Clients get a conflict and keep local edits instead of overwriting a newer save. Dirty window navigation is guarded. | Open two editors and save in sequence. The stale save must not change the saved layout. |
| SK-04 | Locked widgets are protected against drag, resize, keyboard nudge and deletion. | Confirm keyboard and pointer moves leave a locked widget in place. |
| SK-05 | The grid visibility preference is respected independently of snapping. | Toggle G, save and reopen. |
| SK-06 | Direct device links reflect the real bind mode and bound port. | Verify no LAN address is advertised when loopback-only. |
| SK-07 | Dynamic canvases scroll so controls remain reachable on small windows. | Use a small window and controls positioned beyond all viewport edges. |
| SK-08 | WebSockets use the current HTTP or HTTPS scheme through the browser/Vite proxy. | Test the actual TLS proxy end-to-end before using it with equipment. |
| SK-09 | Default local-only access; optional authenticated-proxy operator/editor policy for standalone use. Direct trusted LAN access is a separate explicit opt-in, not authentication. | Configure the HTTPS proxy as documented and verify operator view/control works while settings edits are refused. No public deployment is implied. |
| SK-10 | Independent actions don't share one global host lock. Dispatch acknowledgement remains separate from verified device state. | Exercise independent buttons and identical binding contention with test effects. |
| SK-11 | Held virtual keys are released when their socket is observed disconnected, without sending an early release if another browser still holds the key. | Check overlapping holds and shutdown. Silent network loss is not detected instantly. |
| SK-12 | Sidekick socket, Companion link, configured source declaration, and returned feedback are distinct. Declared Rehearsal/Production mode isn't equipment verification. | Switch through no link, reconnect and rehearsal with test hosts. |
| SK-13 | Standalone meter widgets are renderable and authorable, with unbound/stale feedback states. | Supply a Companion button text reading containing a dB value. X-AIR OSC meter levels require a compatible feed; this change does **not** turn fader variables into audio meters. |
| SK-14 | Embedded pages keep a visible explanation and normal browser fallback even if the frame reports a load. | Verify allowed embed, blocked embed, and an authenticated event separately. A blank frame is not necessarily detectable by the parent app. |
| SK-15 | Consistent move/resize grid and multi-step geometry undo/redo. | Exercise move, resize, and repeated undo/redo. This is not a full undo history for every binding or deletion. |
| SK-16 | Build identity is exposed in Help, included in candidate artifacts, and documented for verification and rollback. | Verify the reported revision matches the candidate artifact. There is no silent automatic updater. |
| SK-17 | Shared settings recognition and migration preserve an exact backup before writing the new version. | Open a disposable older profile in both standalone and desktop builds. Unsupported versions must be rejected without overwriting them. |

## Persisted settings API

An editor using the API reads `GET /api/settings` and supplies its `ETag` as `If-Match` when posting the next revision. Use the new response ETag after a successful save. A stale revision gets an HTTP 412 conflict; a missing precondition gets HTTP 428. Reload and decide how to merge rather than retrying a stale payload blindly.

## Follow-up audit: Companion connection, cues and editing

| Regression fixed | Coverage |
|---|---|
| Silent Companion connection stalls no longer reset the PONG deadline. An incomplete initial handshake also times out. | Mock transport with no replies, responsive replies, and no handshake; both Satellite clients. |
| Virtual decks honor disconnect, host endpoint, and grid/name changes. Ordinary button sessions now honor endpoint changes and host removal. | Lifecycle tests for reconnect, endpoint replacement, and removal without dispatch to an obsolete host. |
| Virtual decks honor KEYS-CLEAR and discard deltas queued before the reset, so a stale LIVE key cannot reappear. | Clear, batched update, cache, and snapshot regressions. |
| Deck copies and imported templates receive distinct device IDs. Editor creation works when randomUUID is unavailable over plain HTTP. | Store and widget tests with missing secure-context API and independent deck identity. |
| Right, middle, and secondary pointer presses do not fire Companion cues. | Primary press/release, mismatched pointer, cancellation and unmount tests. |
| Host edit and delete dialogs remain open when the save is not accepted. Host removal warns about dependent widgets, not just ordinary buttons. | Modal tests for failed-save retry and a host referenced only by a meter. |

Use a disposable profile for rehearsal tests. This does not validate the physical XR18 or live Venue.fan event playback.


## Project usability follow-up

- **Edit history and Save:** Ctrl/Cmd+S saves the panel even while a widget field is focused. Outside text fields, use Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y, or use the Edit toolbar. History includes widget edits, bindings, geometry, deletes and grouped imports inside the active panel. Panel creation/removal is not an undo step. When another editor wins a save, download the unsaved draft before reloading, rather than overwriting their changes.
- **Widget authoring:** Edit has a first-widget prompt, and Add opens Display, Control, Edit a value, and Advanced choices. A compatible existing Companion custom variable can be set and read back through a paired widget group. Ordinary and virtual Companion cues are named native buttons in View; tap and keyboard support preserves paired presses/releases without firing for a swipe. A deliberate stationary touch hold remains available. Use a mock or rehearsal rig first.
- **Navigation and reuse:** New device links identify panels by ID, not by mutable name. Legacy name links remain supported when uniquely resolved. Missing explicit targets require a panel choice before showing operating controls. A local-only address is not a tablet link. Navigation can explicitly show a selected empty set. Imported groups review placement and map missing host IDs; individual actions, cue locations and variable names still need validation after changing rigs.
- **Media and status:** Preview sources while editing, and keep an external fallback for blocked embedding. A loaded iframe still cannot prove a third-party page is usable. Faders and meters distinguish unavailable data; command acknowledgements are separate from observed feedback. The app connection is not Companion connectivity or evidence that equipment responded.

Verified with disposable profiles, local media fixtures and mock Companion. The repeat product study covers fifty distinct project briefs. Hardware, real tablet touch, external authentication and live Venue.fan were not exercised.
