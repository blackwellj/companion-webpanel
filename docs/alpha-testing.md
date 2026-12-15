# Sidekick alpha test matrix

Record Sidekick commit, Companion version, operating system/browser, hardware model/firmware, result and evidence for each test. Use a test configuration before operating a live show.

| Test | Expected result | Initial state |
|---|---|---|
| Windows portable | Opens, settings load, tray and exit work | Pending |
| Windows installer | Installs, launches, preserves settings on upgrade/uninstall | Pending |
| macOS arm64/x64 | Correct architecture opens and runs | Pending |
| Standalone Linux/browser | Example settings load; built frontend served | Pending |
| Existing configuration | Original buttons and panels retained | Pending |
| Native action | Actual equipment changes and feedback confirms | Pending |
| XR18 or equivalent | Fader/knob/readback, mute, EQ and sends verified | Pending |
| ATEM | Switching and tally reflect hardware | Pending |
| OBS | Record/stream/scene actions and state reflect OBS | Pending |
| Video and chat | Provider-specific playback/chat/crop tested | Pending |
| iPhone/iPad touch | Drag controls, navigation, layout and reconnect | Pending |
| Disconnect/reconnect | Unavailable indicators; no unexpected action replay | Pending |
| 32-channel load | Measure response latency, update rates, CPU and memory | Pending |
| Backup/restore | Settings and layouts restored from copies | Pending |
| VPS deployment | Exact revision served and rollback works | Pending |

## Known limitations

Companion 5.1.4 is the pinned automated integration target, not a guarantee for other versions. Hardware-specific presets and sustained load are not yet validated. Live readback batches HTTP requests; native subscriptions are a future improvement. The EQ response is approximate; media embedding depends on browser/provider restrictions. Host connection status is not individual equipment health. Existing group/master strips require native bindings. Desktop packages are unsigned until verified otherwise. No new permissions or paid features are planned.

Report reproducible bugs with sanitized configuration excerpts, logs and steps. Never include passwords, API keys, private URLs or user data.
