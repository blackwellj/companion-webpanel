# Production control PC: installation and operations manual

Status: native Ubuntu is the preferred architecture. This document describes manual deployment of existing software and the intended integration design. Ansible provisioning and physical acceptance are not complete. Do not use the experimental stack as the sole means of show control or safety communications.

## 1. Architecture

Use a local x86-64 mini PC (8th generation Core i5 or newer, 16 GB RAM, 256 GB SSD, wired gigabit Ethernet) running Ubuntu 24.04 LTS. OBS and capture hardware remain on Ant's Mac. A VPS is useful for development, not for primary show control. Internet loss must not disable the local desk.

```text
Operator browser / tablet --- HTTP + WS ---> Sidekick :8080
                                               |
                                HTTP + admin tRPC + Satellite
                                               |
                                      Companion :8000/:16623
                                      /        |          \
                                ATEM IP     XR18 IP     OBS Mac :4455
                                      |
                              HTTP API + API key
                                      |
                             Solidcom :8765 (single HID owner)
                                      |
                             USB HID master -> radio headsets

Future audio-capable USB device <-> ALSA/PipeWire <-> local apps
Mac audio <-> physical cable or separately configured network audio
```

Sidekick is a control surface, not a mixer DSP, video switcher or audio router. Companion manages equipment modules and their protocol connections. OBS processes video and streaming. Solidcom owns its USB connection and exposes authenticated REST and WebSocket endpoints. Browsers load embedded video directly from its source; Companion does not transport video or sound.

## 2. Network plan

Example addresses only; adapt to venue. Use DHCP reservations or a coordinated static plan outside the DHCP pool. No default gateway is required on an isolated equipment LAN; provide internet on the streaming uplink if needed. Avoid conflicting subnets and Wi-Fi client isolation.

| Device | Example address | Role |
|---|---|---|
| Router | 192.168.50.1 | DHCP / optional internet |
| Production PC | 192.168.50.10 | Control applications |
| OBS Mac | 192.168.50.20 | Video processing |
| ATEM | 192.168.50.30 | Vision mixing |
| XR18 | 192.168.50.40 | Audio mixing |
| Tablets | DHCP | Operator surfaces |

| Port | Destination | Use |
|---|---|---|
| TCP 8080 | PC | Sidekick HTTP and WebSocket |
| TCP 8000 | PC | Companion web/admin API |
| TCP 16623 | PC | Companion Satellite WebSocket |
| TCP 8765 | PC | Solidcom HTTP/WS |
| TCP 4455 | Mac | OBS WebSocket (verify configured port) |
| TCP 9090 | PC | Optional Cockpit |
| UDP 5353 | Local multicast | mDNS discovery when supported |

Use wired links for controllers and equipment. Keep equipment control on a trusted LAN or VPN. Sidekick does not provide multi-user authorisation; access to its web server is access to controls/settings. Do not forward these ports to the internet. Keep OBS and Solidcom credentials private. Tailscale may provide remote maintenance if approved; it is not required for local operation. Do not enable public Tailscale Funnel.

## 3. Prepare Ubuntu

Install Ubuntu 24.04 LTS from official media, preferably Server with OpenSSH and a normal administrator account. Set firmware to restore power after AC loss if supported; disable automatic sleep on the dedicated machine. Keep security patches current, but schedule reboots and application updates outside shows.

```sh
sudo apt update
sudo apt install -y git curl ca-certificates python3 python3-venv python3-pip \
  libhidapi-hidraw0 libhidapi-libusb0 libudev1 usbutils alsa-utils \
  pipewire pipewire-pulse wireplumber dbus-user-session cockpit
sudo systemctl enable --now cockpit.socket
```

Install Node.js 24 LTS from https://nodejs.org/en/download or an approved package source. Use a system-wide executable, not a shell-only nvm alias, for systemd. Confirm:
```sh
node --version
npm --version
command -v node
```
The example unit uses /usr/bin/node; change it to the absolute installed path. Do not run application code as root. Install Tailscale only if remote access is wanted, following https://tailscale.com/download/linux. Authenticate on the host; never commit auth keys.

## 4. Companion native installation

Download the appropriate native Linux build from https://bitfocus.io/companion or https://github.com/bitfocus/companion/releases. Follow the release's Linux/headless instructions. Companion 5.1.4 is the current Sidekick integration baseline; do not silently substitute an untested release. Confirm native release availability and dependencies on the chosen machine. Prefer the official service installer if supplied; otherwise create a service using the actual documented executable and flags. Do not invent an entry point or run the desktop GUI under a root service.

Open Companion at http://192.168.50.10:8000 (substitute actual host/port). Enable HTTP API and Satellite connections as needed. Configure the XR18, ATEM and OBS modules in Connections, using actual IP addresses and OBS WebSocket password. Verify module connection status and test one harmless action and variable per device before proceeding. Save a Companion configuration export. Do not simultaneously run a second instance against the same USB control surfaces.

## 5. Install Sidekick

Build from an explicitly chosen commit; playground is development, not a validated production release. Commands below use the current tested baseline for initial manual setup. Keep the source checkout separate from state. The following commands assume a fresh installation and a Node executable available to the service user.

```sh
sudo useradd --system --create-home --home-dir /var/lib/sidekick --shell /usr/sbin/nologin sidekick
sudo install -d -o sidekick -g sidekick /opt/sidekick
sudo -u sidekick git clone https://github.com/blackwellj/companion-webpanel.git /opt/sidekick
sudo -u sidekick git -C /opt/sidekick checkout 12cdfcba8c169bc6c4d89613ffa8e12dcf0b01c6
cd /opt/sidekick
sudo -u sidekick env ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci
sudo -u sidekick npm run build
sudo -u sidekick cp -n CompanionWebpannelSettings.example.json /var/lib/sidekick/settings.json
sudo -u sidekick nano /var/lib/sidekick/settings.json
```

Set hosts[0].host to 127.0.0.1 when Companion is local, httpPort to 8000 if needed, satellite.wsPort to 16623. Preserve existing host IDs on migration; bindings reference them. Save JSON. Standalone uses SETTINGS_PATH, SERVE_FRONTEND=1 and CLIENT_WS_PORT.

Create /etc/systemd/system/sidekick.service:

```ini
[Unit]
Description=Sidekick production control surface
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=sidekick
Group=sidekick
WorkingDirectory=/opt/sidekick
Environment=NODE_ENV=production
Environment=SETTINGS_PATH=/var/lib/sidekick/settings.json
Environment=SERVE_FRONTEND=1
Environment=CLIENT_WS_PORT=8080
# Enable tablet access only on an isolated show network, with firewall restrictions.
# Omit this line for same-PC operator access only.
Environment=SIDEKICK_BIND_ADDRESS=0.0.0.0
ExecStart=/usr/bin/node /opt/sidekick/packages/backend/dist/standalone.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
UMask=0077

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now sidekick
systemctl status sidekick --no-pager
curl -fsS http://127.0.0.1:8080/ >/dev/null
sudo journalctl -u sidekick -n 50 --no-pager
```

Open http://192.168.50.10:8080 on an operator browser if LAN access is enabled and the firewall permits it, or use http://127.0.0.1:8080 on the Sidekick PC itself. Configure the local Companion host, then add controls and save the panel. The server must be reachable from the operator's network; no Electron or Node installation is needed on tablets.

## 6. Solidcom controller (private project)

The current imported baseline is V1.0.1, experimental on Linux with firmware .08/.09. Start in demo mode; do not flash or erase firmware. Only one program may own the master USB HID interface. The direct USB Companion module and bench test console must be closed when the web controller owns it. The network-only Companion module is outstanding.

Obtain the private controller checkout with your own GitHub credentials; never put credentials in a public repository or command arguments. On the administrator's account:

```sh
git clone https://github.com/blackwellj/solidcom-controller.git "$HOME/solidcom-controller"
git -C "$HOME/solidcom-controller" checkout deab63dd0dd81985f5eb06b439966d85886ce327
sudo useradd --system --create-home --home-dir /var/lib/solidcom --shell /usr/sbin/nologin solidcom
sudo install -d -m 0750 -o solidcom -g solidcom /opt/solidcom
sudo cp -a "$HOME/solidcom-controller/controller/v1.0.1/." /opt/solidcom/
sudo chown -R solidcom:solidcom /opt/solidcom
sudo -u solidcom python3 -m venv /opt/solidcom/.venv
sudo -u solidcom /opt/solidcom/.venv/bin/pip install -r /opt/solidcom/requirements.txt
sudo -u solidcom /opt/solidcom/.venv/bin/pip install httpx
sudo -u solidcom sh -c 'cd /opt/solidcom && .venv/bin/python test_controller.py'
```

Create a persistent unique API key in a root-owned environment file. The following generates a key only if the file does not exist:
```sh
sudo sh -c 'umask 077; set -C; printf "SOLIDCOM_API_KEY=%s\n" "$(python3 -c "import secrets;print(secrets.token_urlsafe(32))")" > /etc/solidcom.env'
```
The baseline application prints its API key at startup; limit journal access and do not share raw logs. Removing that logging is a future hardening task.

Create /etc/systemd/system/solidcom.service:

```ini
[Unit]
Description=Solidcom web controller (demo)
After=network-online.target
Wants=network-online.target

[Service]
User=solidcom
Group=solidcom
WorkingDirectory=/var/lib/solidcom
EnvironmentFile=/etc/solidcom.env
ExecStart=/opt/solidcom/.venv/bin/python /opt/solidcom/app.py --demo --host 0.0.0.0 --port 8765 --profile /var/lib/solidcom/profiles.json
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
UMask=0077

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now solidcom
systemctl status solidcom --no-pager
```

Open http://192.168.50.10:8765, enter the API key from /etc/solidcom.env (read locally with sudo; never share). Five simulated headsets should appear. Demo mode sends no physical USB commands.

## 7. Linux USB permissions and acceptance

Inspect before changing permissions:
```sh
lsusb -d 3547:0305
ls -l /dev/hidraw*
for dev in /dev/hidraw*; do
  [ -e "$dev" ] || continue
  printf '\n%s\n' "$dev"
  udevadm info --attribute-walk --name="$dev" | grep -E 'idVendor|idProduct|bInterfaceNumber' | head -15
done
```

The verified baseline enumerates VID 3547 PID 0305 and filters HID collection and firmware/role. Do not assume the first hidraw node is the master. Confirm interface and HIDAPI backend. Example rule (restrict further to the verified interface where possible):
```text
SUBSYSTEM=="hidraw", ATTRS{idVendor}=="3547", ATTRS{idProduct}=="0305", GROUP="solidcom", MODE="0660"
```
Save as /etc/udev/rules.d/70-solidcom.rules, reload with sudo udevadm control --reload-rules, and unplug/replug the device. Verify ownership and permissions. If HIDAPI uses libusb instead of hidraw, investigate the correct backend and targeted permissions; do not grant world-write access or run as root.

After simulator tests, stop solidcom, close all other USB clients, remove only the --demo flag in the unit, daemon-reload and start. Verify firmware .08/.09, correct master identity, all remote MACs, volume, LEDs, mute, manual boom control, disconnect and reconnect. No automatic unmute, no command replay, no firmware changes. Test away from live production. Restore --demo if any hardware acceptance fails.

## 8. Audio infrastructure

PipeWire provides shared audio routing via ALSA devices; WirePlumber manages discovery and policy; pipewire-pulse supports PulseAudio applications. These are normally user services, not system root services. Choose one normal dedicated audio/operator account (not the separate system service users above). Enable lingering for headless operation if needed, and run the following user commands in that account's real login session:
```sh
sudo loginctl enable-linger "$USER"
systemctl --user enable --now pipewire.socket pipewire-pulse.socket wireplumber.service
wpctl status
aplay -l
arecord -l
pactl list short sinks
pactl list short sources
```
If a service has no user bus, first establish the proper login/runtime session; do not start random root PipeWire instances. Give actual audio clients access through the same user session or an explicitly designed IPC policy. The controller and Sidekick do not presently require an audio graph. Do not assume HID control provides a USB sound card.

Future routing: production monitor, commentary, intercom send/receive and remote audio should be separately named nodes. Use a known supported USB audio interface or mixer audio endpoint for real audio. Test each source to sink at low gain, with headphones, then check for loops, clipping, channel mapping, sample rates, latency and recovery. Never automatically route microphone audio back to its own output. Persist only verified routes using WirePlumber rules or a dedicated routing service.

OBS on the Mac is on a different machine: PipeWire does not automatically carry audio over Ethernet. Use existing physical audio paths (e.g. XR18 to Mac), or explicitly design a network audio link with compatible sender and receiver. No Solidcom USB audio capability, network audio transport or automatic PipeWire patching has been implemented or verified here.

## 9. Application integration

### Sidekick -> Companion -> equipment
Use the Companion host selector and save a panel. Add a Companion grid button for existing programmed functions or a native module action for direct control. Native action dispatch uses Companion's internal admin WebSocket, creates a disabled event-free managed trigger, verifies its configuration and tests the action. An acknowledgement is not proof of equipment state. Bind feedback/readback separately. Fader input uses a dedicated custom variable and expression-capable action; no automatic replay after reconnect. Meter values must originate from a suitable device/module variable. EQ graph is an estimate, not measured audio response.

### OBS
On the Mac, enable OBS WebSocket in Tools > WebSocket Server Settings, set a strong password, verify port 4455, and configure the Companion OBS module. Test a harmless scene/preview change before recording or streaming. Sidekick controls OBS through Companion; video capture and streaming continue independently if the PC fails.

### Solidcom
In Companion, use a generic HTTP request action with POST http://127.0.0.1:8765/api/action, Content-Type: application/json and X-API-Key. Example body for a yellow light on remote slot 0:
```json
{"op":"light","slot":0,"value":8,"extra":{"seconds":4}}
```
HTTP 202 means queued only. Verify the controller's state and actual headset. Slot -1 is master; remote slots are 0–3. Confirm identity before assigning physical controls. Read GET /api/state with the same key; WS /ws sends key first and receives state snapshots. ATEM tally can be bridged to POST /api/tally/1 with {"program":true,"preview":false}; refresh active tally every two seconds and clear on loss. An automatic tally bridge and native network-only module are future development; no automatic unmute. Do not embed the API key in public browser scripts.

## 10. Development and migration

Windows Framework: use native Windows Companion/Solidcom for direct USB testing, or WSL2 Ubuntu for Node/Python and simulation. WSL2 is not a substitute for hardware validation (USB passthrough, audio and discovery differ). Keep test and show configurations separate. A Linux VM or spare Linux machine can exercise systemd and Ansible. Use the same Git revision and state schema on both hosts.

Migration checklist: record app versions and commit IDs; export Companion settings; stop Sidekick and Solidcom; copy /var/lib/sidekick/settings.json and /var/lib/solidcom/profiles.json plus any additional state; transfer /etc/solidcom.env securely; keep secrets and private Solidcom source out of public repos. Restore on the destination before starting services, set file ownership, and remap addresses only where necessary. Never copy live USB device names or machine-specific paths blindly. Preserve host and connection IDs or explicitly rebind widgets.

Example backup for the two documented native services (stop before the show, not during):
```sh
sudo systemctl stop sidekick solidcom
sudo install -d -m 0700 /var/backups/production
sudo sh -c 'umask 077; tar -czf "/var/backups/production/state-$(date +%Y%m%d-%H%M%S).tgz" -C / var/lib/sidekick var/lib/solidcom etc/solidcom.env'
sudo systemctl start sidekick solidcom
```
Companion export and OBS profile/scene collection backups are separate. Archives include sensitive data; encrypt before external storage. To restore, stop services, back up existing destination data, inspect the archive with tar -tzf, extract only to the intended host, verify ownership, restart and validate. Do not restore blindly over a working production system.

## 11. Operations and failure recovery

| Fault | First action | Fallback |
|---|---|---|
| Sidekick unavailable | Check systemctl status sidekick and journal | Companion UI / physical controls |
| Companion unavailable | Check its actual service and module connections | Native equipment controls |
| OBS crash | Restart OBS on Mac; verify output state | Local ATEM and XR18 remain independent |
| Solidcom USB removed | Inspect lsusb/hidraw, reconnect in controller | Standalone headsets; no replay |
| Lost network | Check link lights, IPs, switch and DHCP | Local equipment controls |
| Sound missing | Inspect ALSA/PipeWire and physical patch | Restore known physical routing |
| Control PC power loss | Restore power; confirm services and state | OBS may continue; use hardware controls |

Use journalctl -u sidekick -f and journalctl -u solidcom -f for logs (sanitize secrets). Restart only the affected service. HTTP availability does not prove equipment connection. Avoid unattended upgrades during a show. Never restart OBS just because another control service fails. Do not assume a microphone is muted based solely on a cached UI state.

## 12. Acceptance checklist and outstanding work

- [ ] Native Companion release installed and service startup tested.
- [ ] Sidekick builds, opens from another device, saves/restores layouts.
- [ ] Solidcom simulator tests pass on Linux.
- [ ] Actual USB permission, HID backend and unplug/replug tests pass.
- [ ] Physical ATEM/XR18/OBS actions and independent readback verified.
- [ ] Audio devices and routes verified if needed; no feedback loops.
- [ ] Cold boot and individual service restart tests pass.
- [ ] Offline network operation and backup/restore rehearsed.
- [ ] Ansible roles implemented, idempotence tested on a fresh Ubuntu machine.
- [ ] Management dashboard, network-only Solidcom Companion integration and versioned update/rollback implemented.

Existing source, manual commands and systemd examples are supplied, not an executed installation. The development branch currently has an outstanding simulated tally feedback CI failure. The pinned Sidekick baseline passed its earlier software/Companion CI; physical hardware and native provisioning remain unqualified. Docker Compose is retained as an optional standalone deployment path, not the primary production architecture.
