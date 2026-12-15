# VPS development playground

The VPS runs Companion 5.1.4 from Bitfocus's published image and builds WebPanel from this fork's `playground` branch. Both containers use the dedicated `companion-playground` Docker bridge. WebPanel connects to `companion:8000` for HTTP and `companion:16623` for Satellite Button Subscriptions. Companion's Satellite port stays inside the bridge. The VPS publishes both web servers to loopback and uses Tailscale Serve for browser access.

## Install on an Ubuntu VPS

Use Docker (with loopback publishing fixes, version 28 or later), Git, curl, jq, SQLite, systemd, and an enrolled Tailscale node. Run the following from a trusted checkout of `playground` as root. The loopback mappings and Serve ports must be free on the target. Keep Docker and tailscaled enabled at boot.

```sh
docker network create companion-playground
docker volume create companion-playground-companion
docker run -d --name companion-playground-companion \
  --network companion-playground --network-alias companion \
  --restart unless-stopped --log-driver local \
  -p 127.0.0.1:18089:8000 \
  -v companion-playground-companion:/companion \
  ghcr.io/bitfocus/companion/companion@sha256:ce3de678a3ad21b4d42d64fd02b38555400b3cdc779a6b568393a77baa297557
```

In Companion Settings, enable the HTTP API and the Satellite API subscriptions (Button Subscriptions). HTTP is enabled by default in 5.1.4. Turn on Satellite API subscriptions from the Surfaces settings. To initialize the settings from the shell for this pinned version, wait until Companion has started and stop it before changing its database. The two settings are in the `userconfig` record in the volume's `v5.1/db.sqlite`.

```sh
docker stop companion-playground-companion
volume=$(docker volume inspect -f '{{.Mountpoint}}' companion-playground-companion)
sqlite3 "$volume/v5.1/db.sqlite" \
  "UPDATE main SET value=json_set(value,'$.http_api_enabled',json('true'),'$.satellite_subscriptions_enabled',json('true')) WHERE id='userconfig';"
docker start companion-playground-companion
curl -fsS http://127.0.0.1:18089/api/variable/internal/page_number_1_name/value
```

Create the WebPanel configuration once. Skip this step on a VPS with saved WebPanel settings.

```sh
install -d -m 0755 /var/lib/companion-playground
install -d -o 1000 -g 1000 -m 0750 /var/lib/companion-playground/webpanel
settings=/var/lib/companion-playground/webpanel/settings.json
if [ ! -f "$settings" ]; then
  jq '.activeHostId="playground" | .hosts[0] |=
    (.id="playground" | .name="Playground Companion" | .host="companion" |
      .httpPort=8000 | .notes="Dedicated VPS playground") |
    .panels[0] |= (.name="Playground" | .elements[0].ref.hostId="playground")' \
    CompanionWebpannelSettings.example.json > "$settings"
  chown 1000:1000 "$settings"
  chmod 0640 "$settings"
fi
install -D -m 0755 deploy/playground/update /usr/local/libexec/companion-playground-update
install -m 0644 deploy/playground/companion-playground-update.service \
  deploy/playground/companion-playground-update.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now companion-playground-update.timer
```

### Browser access

On a tailnet with MagicDNS and HTTPS certificates enabled, configure persistent HTTPS proxies. Open the printed URLs in Safari on an iPhone connected to the same tailnet. Apply tailnet access rules as appropriate for users allowed to control these applications. Keep the Sidekick host port mapped to loopback. Sidekick uses WebSocket upgrades on /ws at the same host and scheme as the page; custom proxies must preserve the original Host and pass those upgrades.

```sh
tailscale serve --yes --bg --https=9443 http://127.0.0.1:18089
tailscale serve --yes --bg --https=10443 http://127.0.0.1:18090
tailscale serve status
```

Until HTTPS certificates are enabled, these optional Serve routes provide browser HTTP inside the encrypted Tailscale network. Safari secure-context features such as the PWA service worker require HTTPS.

```sh
tailscale serve --yes --bg --http=18091 http://127.0.0.1:18089
tailscale serve --yes --bg --http=18092 http://127.0.0.1:18090
```

Remove the two temporary routes after HTTPS has been verified using `tailscale serve --http=18091 off` and `tailscale serve --http=18092 off`. Keep Funnel disabled for these routes.

## Releases and recovery

Push WebPanel changes to `playground`. GitHub Actions runs the build and workspace tests. At each minute boundary, the timer checks the branch head and waits for a successful push run of `ci.yml` for that exact commit. The updater exports that revision and builds a new image while the current container serves traffic. After checking the head again, it restarts WebPanel using the new image. The probe verifies the rendered commit, frontend bundle, settings API, and a browser WebSocket handshake and initial message. The commit appears in the page title and at `/deployed-commit.txt`.

A failed rollout restores the previous container and records the rejected revision. The next revision can deploy automatically. For a retry after fixing a host-side problem, remove `/var/lib/companion-playground/rejected` and let the timer run. A pending transaction survives an interrupted rollout and is recovered at the next timer run. WebPanel's JSON settings and saved panels live in `/var/lib/companion-playground/webpanel`. Companion's config, database, and module data live in the Docker volume. Back up both locations while the corresponding container is stopped, or use a consistent volume snapshot. The WebPanel updater never replaces the Companion container. A Companion upgrade requires provisioning a new pinned image explicitly.

```sh
systemctl list-timers companion-playground-update.timer
journalctl -u companion-playground-update.service
docker logs companion-playground-webpanel
docker logs companion-playground-companion
curl -fsS http://127.0.0.1:18090/deployed-commit.txt
```

The containers use Docker's rotating local logs and the updater logs to the system journal. To change the installed updater or systemd schedule, review the deployment files and reinstall them with the commands above.
