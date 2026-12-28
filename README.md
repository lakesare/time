# Cairn

Pomodoro timer like I want it.

Live: https://lakesare.github.io/time.

## Local Development

```bash
python3 -m http.server 8000
```

Open http://localhost:8000 and refresh (Ctrl+R) to see changes.

## Changing the chime

The chime is inlined into `js/chimeData.js`, so it never needs the network. After replacing `shimmer.mp3`, regenerate it:

```bash
{ echo "// shimmer.mp3 inlined, so the chime is in memory as soon as the page loads and never needs the network."; echo "// Regenerate after changing shimmer.mp3: see README."; echo "export const CHIME_MP3_BASE64 = '$(base64 -w0 shimmer.mp3)';"; } > js/chimeData.js
```

Then bump `CACHE_NAME` in `sw.js`.

## Deploy to GitHub Pages

```bash
git add .
git commit -m "your message"
git push
```

Wait 1-2 minutes for GitHub Pages to rebuild.
