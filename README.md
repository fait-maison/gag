# GAG

*Goutte-à-goutte* (drip irrigation).

A small tracker for a 15-week electronics roadmap that ends with an automated balcony watering
system (Arduino Mega 2560, capacitive soil sensors, a 12 V pump and a water tank).

It shows the roadmap's six phases with a checklist per phase, a session timer and a manual time
log, hours per week against a 3 h goal, whether progress is ahead of or behind the calendar, and
the shopping list.

## How it works

- One Go binary, standard library only. It serves the page (`web/`, embedded at build time) and a
  JSON API, and saves everything to `$DATA_DIR/state.json` after each change (write to a temp
  file, then rename).
- The roadmap content (phases, lessons, parts, shopping list) lives in `web/roadmap.js`. The server
  only stores which IDs are checked, so wording can change freely; keep the IDs stable.
- **No login**: deploy it behind an authenticating proxy (Authelia via a Traefik middleware in the
  homelab). Mutations require `Content-Type: application/json`, so a cross-site form can't post.

| Variable      | Default        | Purpose                                  |
| ------------- | -------------- | ---------------------------------------- |
| `DATA_DIR`    | `./data`       | Where `state.json` lives                 |
| `LISTEN_ADDR` | `:8080`        | HTTP listen address                      |
| `TZ`          | `Europe/Paris` | Timezone used to date timer sessions     |

## API

| Method & path               | Body                                   |
| --------------------------- | -------------------------------------- |
| `GET /api/state`            |                                        |
| `PUT /api/lessons/{id}`     | `{"done": true}`                       |
| `PUT /api/shopping/{id}`    | `{"done": true}`                       |
| `POST /api/sessions`        | `{"date", "minutes", "phase", "notes"}` |
| `DELETE /api/sessions/{id}` |                                        |
| `POST /api/timer/start`     | `{"phase": 1}`                         |
| `POST /api/timer/stop`      | `{"phase"?, "notes"?}`                 |
| `DELETE /api/timer`         | discards the running timer             |

Every mutation returns the full state. `GET /healthz` is the probe endpoint.

## Develop

```bash
mise install          # Go
go test ./...
go run .              # http://localhost:8080, data in ./data
```

## Release

Pushing to `main` builds and pushes `ghcr.io/fait-maison/gag:latest` and `:<sha>`. A `vX.Y.Z`
tag also pushes the image as `X.Y.Z` and the Helm chart to `oci://ghcr.io/fait-maison/helm`
(chart `gag`, version `X.Y.Z`).
