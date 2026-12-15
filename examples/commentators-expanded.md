# Commentators Expanded

The panel mirrors the six buttons at the top left of the Companion **Commentators** page. It maps the Red and Green mics to XR18 channels 1 and 2, and their headphone output levels to buses 1 and 2. Hover over a fader and wheel up/down in 0.5 dB steps. The mixer controls are disabled when required live readback is unavailable.

## Install in an existing Sidekick profile

1. Build Sidekick with `npm run build`. In Companion, configure the X-AIR connection and create the blank custom variable `commentators_event_url` if it does not exist.
2. Use your existing Sidekick settings JSON as input. The script checks the named Companion page and the X-AIR module and writes a **new** settings file. It does not write to Companion or overwrite your original file:

   ```sh
   node scripts/prepare-commentators.cjs existing-settings.json commentators-settings.json AudioMixer
   ```

   If the profile has multiple hosts, you can add the Sidekick host ID after `AudioMixer` and optionally the Companion page name after that. Verify the actual channel/bus patch before enabling the panel on a real desk. Close Sidekick and back up its settings before installing the generated settings file.
3. Set the public Venue.fan event link in Sidekick or in Companion’s `commentators_event_url`. Do not use ticket or login URLs. The programme preview depends on the event allowing embedding. The comments widget shows the public event page when no separate authorised chat source is set. Use Open in browser if chat requires sign-in or the page cannot be embedded.

## Test without a mixer

Run `node scripts/xr18-scene-sim.cjs` and point the Companion X-AIR connection at `127.0.0.1`. In X-AIR Edit, use **Setup → Connection → Manual IP**, enter `127.0.0.1`, select **XR18Sim** and connect with **Auto Sync off**. Test a mic and an aux in both directions. The simulator is local only; it does not process audio or fully transfer scenes. Optionally pass a local .scn filename as the first argument. Never point a simulator test at a production desk.
