# Mduduzi Ndlovu — portfolio site

Single-page portfolio for **Mduduzi Ndlovu**, Full-Stack & Applied AI Engineer, published with
GitHub Pages at **https://mduduzi-ndlovu1.github.io/**.

- `index.html` — self-contained page (embedded CSS + minimal JS, no external fonts or CDNs)
- `assets/` — screenshots, demo video/GIF and poster for **AskMyDocs**; screenshots for **ActionDesk** (the Night Desk) and the working **Gradient** route lab
- `index.html` has **three featured project sections**: `#askmydocs` (AskMyDocs), `#actiondesk` (ActionDesk — the Night Desk) and `#gradient` (Gradient — battery-physics micromobility route lab, live at https://mduduzi-ndlovu1.github.io/gradient/), followed by `#work` (**More things I've shipped**: Tastemap, Responsible Gaming, More on GitHub)
- `assets/portfolio-qa.json` — precomputed "Ask my portfolio" answers (generated with the
  real AskMyDocs pipeline over `../askmydocs/portfolio-docs/`; 40 cited Q&A pairs including ActionDesk, AI-agent and sales/objection questions)
- `assets/portfolio-widget.js` — the **Ask my portfolio** widget (in-browser matching,
  citations, optional live AskMyDocs backend, automatic fallback, feedback)
- `assets/portfolio-config.js` — **the Mode B switch**: set `liveApiUrl` to a deployed
  read-only AskMyDocs demo backend to turn on live answers (no other change needed)
- Flagship source: **[Mduduzi-Ndlovu1/askmydocs](https://github.com/Mduduzi-Ndlovu1/askmydocs)** (MIT) · **[Mduduzi-Ndlovu1/actiondesk](https://github.com/Mduduzi-Ndlovu1/actiondesk)** (MIT) · Gradient: **[Mduduzi-Ndlovu1/gradient](https://github.com/Mduduzi-Ndlovu1/gradient)**

## Ask my portfolio (AskMyDocs widget)

- **Mode A (default, live):** answers come from `assets/portfolio-qa.json` — precomputed by
  running AskMyDocs + `qwen3:4b-instruct` over the public corpus. Free-text questions are
  matched in the browser to the closest precomputed answer; each answer shows its citations
  and links to the source markdown in `askmydocs/portfolio-docs/`.
- **Mode B (flip-on):** edit `assets/portfolio-config.js` and set
  `liveApiUrl: "https://your-demo-host"`. The widget then calls
  `POST <liveApiUrl>/api/ask` (read-only demo profile: `ASKMYDOCS_DEMO_MODE=true`, `ASKMYDOCS_SALES_MODE=true`,
  per-IP rate limited, admin key protects metrics/audit, no keys in this static site) and
  falls back to the precomputed answers automatically if the backend is unreachable.
- **Currently enabled:** `liveApiUrl` points at a read-only AskMyDocs demo backend running on
  Mduduzi's PC through an HTTPS tunnel (`scripts/live-demo.ps1 -Publish` in the askmydocs
  repo). The URL is ephemeral; if the PC/tunnel is offline the widget shows precomputed
  answers. Revert with `scripts/stop-live-demo.ps1 -ResetSite` (sets `liveApiUrl` to `""`
  and pushes).
- Full runbook (deploy, flip on/off, refresh content, privacy boundary, tests):
  `../askmydocs/docs/PORTFOLIO-ASSISTANT.md`.

## Updating

Edit `index.html`, commit and push to `main`; GitHub Pages redeploys automatically.

```powershell
git add -A
git commit -m "content: update portfolio"
git push
```

Assets for AskMyDocs come from `../askmydocs/docs/demo/` and `../askmydocs/docs/screenshots/`:

| Site asset | Source |
|---|---|
| `assets/askmydocs-demo.mp4` / `.gif` / `-poster.png` | `askmydocs/docs/demo/` |
| `assets/portfolio-qa.json` | `askmydocs/scripts/build_portfolio_qa.py --copy-to ../portfolio-site/assets/portfolio-qa.json` |
| `assets/askmydocs-answer.png` | `askmydocs/docs/screenshots/02-answer-citations.png` |
| `assets/askmydocs-doclist.png` | `askmydocs/docs/screenshots/09-enterprise-doc-list.png` |
| `assets/askmydocs-overview.png` | `askmydocs/docs/screenshots/10-enterprise-overview.png` |
| `assets/askmydocs-guardrail.png` | `askmydocs/docs/screenshots/11-enterprise-injection-blocked.png` |
| `assets/actiondesk-holding-tray.jpg` · `actiondesk-flagged.jpg` · `actiondesk-front-page.jpg` | `actiondesk/docs/screenshots/` (re-shot from the Night Desk UI at 1440×1000, JPEG q84) |
| `assets/gradient-app.jpg` · `gradient-route.jpg` · `gradient-picker.jpg` | Gradient prototype `index.html` (`C:\Users\mdudu\Projects\gradient`, local + live app at 1400×1000, JPEG q84) |

No credentials or private data (phone, ID, date of birth) are stored in this repository.
