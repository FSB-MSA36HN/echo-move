Place sample videos (`demo.mp4`) in this folder. Videos are not committed (see `.gitignore`).
Convert: `ffmpeg -i input.mov -c:v libx264 -preset fast -crf 23 demo.mp4`

**Per-posture tests:** use `data/test_videos/curated/` (RGB single view, not depth|RGB).

**Multi-worker / fall images:** `data/test_images/` — open with **Video / Image** on the UI.
