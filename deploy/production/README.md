# Optional Docker Compose deployment

For integrated USB/audio production PCs, [native Ubuntu is the preferred architecture](../../docs/production-control-pc.md). This Compose deployment remains available for standalone services and simulation.

Docker Compose V2 (2.17+ for inline Dockerfiles), Docker Desktop on Windows for development, Docker Engine on Linux for deployment. OBS stays native on Ant's Mac. No automatic firmware changes.

## Start

From this directory, copy .env.example to .env. Run:

```sh
docker compose up -d --build
docker compose ps
```

Companion: http://localhost:8000; Sidekick: http://localhost:8080. In Companion enable HTTP API and Satellite API subscriptions. Sidekick creates its initial settings once, targeting the Compose service name companion. Existing data is preserved. For LAN operation set BIND_ADDRESS to the host LAN address or 0.0.0.0 on an isolated trusted LAN. Do not expose these control ports to the public internet. The Sidekick image enables binding inside the container so host mappings work; keep host publication on loopback unless you deliberately need a trusted LAN. The container does not advertise its bridge address as a tablet link. Open Sidekick at its actual host or HTTPS proxy address and use Device Links from there. An HTTPS proxy must preserve the original Host and pass WebSocket upgrades for /ws.

## Solidcom

Clone the separate private solidcom-controller repository beside the Sidekick checkout; set SOLIDCOM_SOURCE if elsewhere. Set a unique SOLIDCOM_API_KEY in .env (without it the controller generates and prints a new key at startup). Start simulated hardware with:

```sh
docker compose --profile solidcom up -d --build
```

Open http://localhost:8765. This uses the existing V1.0.1 demo transport. The private controller source is never copied to the public Sidekick repository. Companion can send generic HTTP actions to http://solidcom:8765/api/action and /api/tally/{input_id} with X-API-Key. Native network module integration remains a separate task; do not use the direct USB Companion module simultaneously.

Physical Linux USB mode is experimental. Verify the HID node is the intended master (VID 3547 PID 0305, correct collection); configure its group and path, then run:

```sh
docker compose -f compose.yml -f compose.usb.yml --profile solidcom up -d --build
```

The override removes --demo and maps only the chosen HID node, without privileged mode. HIDAPI backend and reconnect behavior need actual headset testing; USB reenumeration may require recreating the container. Do not assume Linux USB works on Docker Desktop. Never flash firmware as part of deployment.

## Migration

Stop the stack before backing up its three named volumes. Use the Docker volume backup/restore process below; copy the checkout, .env privately and the separate Solidcom source checkout to the dedicated machine. Keep the same Compose project name. Restore data before starting. If moving between CPU architectures rebuild images. Companion module discovery, multicast and network broadcast may need a Linux-specific host-network configuration; direct IP connections are the initial target.

```sh
docker compose --profile solidcom stop
mkdir -p backups
for v in companion-data sidekick-data solidcom-data; do
  docker volume inspect "sidekick-production_$v" >/dev/null 2>&1 || continue
  docker run --rm -v "sidekick-production_$v:/data:ro" -v "$PWD/backups:/backup" alpine:3.22 tar -czf "/backup/$v.tgz" -C /data .
done
```

On the destination, before starting any service and only into newly created empty volumes:

```sh
for v in companion-data sidekick-data solidcom-data; do
  [ -f "backups/$v.tgz" ] || continue
  docker volume create "sidekick-production_$v"
  docker run --rm -v "sidekick-production_$v:/data" -v "$PWD/backups:/backup:ro" alpine:3.22 sh -ec 'test -z "$(ls -A /data)" && tar -xzf "/backup/$1.tgz" -C /data' sh "$v"
done
docker compose --profile solidcom up -d --build
```

These backup examples use Bash (Linux or WSL). Keep archives private; they may contain credentials and equipment configuration. Never run docker compose down -v unless deliberately deleting data.

## Ansible

Use Ansible later to provision Docker Engine, Linux USB permissions, automatic startup and optional Tailscale on the dedicated PC. Compose remains the common application specification. The initial compose stack has not yet been verified with physical hardware or on Windows Docker Desktop.
