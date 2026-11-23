# ECHO MOVE — Worker Safety Warning System

Course project (**Image Processing**): realtime worker safety alerts from IP/USB/file cameras. Detects five posture events — **FALL**, **STANDING**, **SQUAT**, **STOOP**, **PARTIAL** — with YOLOv8-Pose (COCO-17) + multi-person tracking, plus **IQA** badges on the SOC dashboard.

Multi-signal fall rules (lying / head-low / collapsed). PARTIAL uses YOLO keypoint confidence (missing core joints or frame-edge crop). 5 s pre/post clips, CRITICAL escalation, face blur, false-alarm flag, retention, and `make eval` on UR Fall / Le2i.

```
 Camera IP/USB/file ──▶ ┌───────────────────────────────┐ ── /api/cameras/*/stream (MJPEG) ──▶ ┌──────────────────────┐
                        │ Python (FastAPI) echo_move     │ ── /ws/events (realtime alerts) ───▶ │ Web (Three.js)       │
    MATLAB *_iqa.json ─▶ │ YOLOv8-Pose → tracker → rules │ ◀─ /ws/pose (browser frames) ─────── │ SOC dashboard · 3D   │
                        │ → temporal confirm             │ ── /api/events, /api/stats, CSV ──▶ │ worker · IQA panel   │
                        │ → SQLite + images → Telegram   │                                      └──────────────────────┘
                        └───────────────────────────────┘
```

| Layer | Role | Path |
|---|---|---|
| MATLAB | Offline IQA on video, charts, JSON/CSV/PNG | [matlab/](matlab/) |
| Python | Camera server, YOLOv8-Pose + tracking, 5 IQA metrics, alert confirm, SQLite, notify, serve web | [backend/](backend/) |
| Web | SOC dashboard (live · 3D+IQA · Cameras/Events/System), 3D worker, siren + desktop notify | [web/](web/) |

## Quick start

**1. UI only** — open `web/index.html` in Chrome/Edge (keys `1`–`8`). GitHub Pages works the same.

**2. Backend** (UI at http://localhost:8000)
```bash
make install-ai && make run   # YOLOv8-Pose + MediaPipe; downloads yolov8n-pose.pt on first run
```

**3. Real cameras + notify (optional)**
```bash
export ECHO_CAMERAS="warehouse=rtsp://user:pass@192.168.1.10:554/stream1,gate=0"
export ECHO_TELEGRAM_TOKEN=123456:ABC... ECHO_TELEGRAM_CHAT_ID=-100123...
make run
```

**Docker:** `cd docker && docker compose up --build` (AI on, port 8000; logs in `output/`).

MATLAB: open `matlab/run_iqa_engine.m` and Run. Results go to `output/`; the backend picks them up.

## Layout
```
backend/    Python package echo_move: camera/, pose/, alerts/, storage/, notify/,
            zones.py, maintenance.py, evaluation.py, pipeline.py, app.py; tests/
matlab/     run_iqa_engine.m, config.m, +iqa/, tests/
web/        index.html, css/, js/, assets/models/, presentation/
scripts/    benchmark.py, evaluate.py, embed_model.py
docker/     Dockerfile, docker-compose.yml
output/     MATLAB JSON, echo.db, snapshots/, clips/ (not committed)
data/       sample videos (not committed)
report/     submission pack: slides PDF + paper PDF
```

## Develop
```bash
make test            # pytest
make lint            # ruff + mypy
make bench           # PIQE fast vs full
make calibrate-iqa   # search Overall IQA weights on controlled degradations
make eval DATASET=urfd ROOT=data/urfd
```

CI runs lint + test on push. Environment variables: see [.env.example](.env.example).

## Citations
Pech-Pacheco et al. 2000 (blur) · Immerkær 1996 (noise) · Peli 1990 (contrast) · Venkatanath et al. 2015 (PIQE) · ISO 18434-1 (exposure) · Casiez et al. 2012 (One-Euro) · Bewley et al. 2016 (SORT) · Zhang et al. 2022 (ByteTrack) · Hignett & McAtamney 2000 (REBA) · Kwolek & Kepski 2014 (UR Fall) · Charfi et al. 2013 (Le2i) · Ultralytics YOLOv8-Pose · Google MediaPipe · Mixamo Xbot (three.js example).

## License
MIT — see [LICENSE](LICENSE). 3D model: [web/assets/models/README.md](web/assets/models/README.md).
