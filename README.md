# VC Bezalel Stories

A web tool for making animated 9:16 story posts for the Visual Communication department at Bezalel: a background photo slideshow, animated pixel blobs, and the studio/course text, dates and logo from the Figma design.

Built with [p5.js](https://p5js.org/), based on the p5.js sketch "social 260326".

## Run it

Serve the folder with any static server, then open http://localhost:8517:

```bash
python3 -m http.server 8517
```

Opening `index.html` directly from the file system may not load the fonts.

## Use it

1. **Upload files** – up to 5 background photos (they switch every second).
2. **Background** – background colour.
3. **Pixel blobs** – blob colour and motion speed.
4. **Text** – choose סטודיו / קורס, type the studio/course name, the lecturers and the dates, and pick the text colour. By default the text shows only inside the blobs.
5. **Export** – save a 1080×1920 PNG, or record the animation as a video.

## Files

- `index.html` – page and controls
- `style.css` – layout and UI styles
- `sketch.js` – the p5.js sketch (blobs, text layout, export)
- `fonts/` – Levit Blended Bold Mono and FrankG (text layers)
- `simplerpro-mono.otf` – Simpler Pro Mono (interface font)
- `assets/bezalel-logo.svg` – footer logo

The fonts are licensed and are included for this project only.
