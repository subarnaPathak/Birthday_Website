# Birthday Keepsake Storybook

An interactive, responsive birthday wish website designed like a keepsake storybook—featuring a passlock vault gate, Web Audio music & sound effects, interactive birthday candles (click or microphone blow detection), an editorial birthday letter, a wax-sealed secret photo & polaroid gallery, TikTok/local video favourites, and persistent keepsake notes.

## Folder Structure

```text
Birthday_Website/
├── index.html                 # Main application entry point
├── README.md                  # Setup & customization guide
├── config/
│   └── site-config.js         # Single source of truth for passcode, text, & media paths
├── css/
│   └── styles.css             # Responsive book spread, keypad, cake, and modal styles
├── js/
│   └── app.js                 # Keypad, Web Audio synth/SFX, candles, gallery, videos, & notes
└── assets/
    ├── photos/                # Cover photo, favourite memories, and secret polaroid
    ├── music/                 # Background songs (.mp3 / .ogg)
    └── videos/                # Downloaded TikTok / special clips (.mp4 / .webm) + posters
```

## Quick Start (Run Locally)

You can open `index.html` directly in any modern browser, or run a lightweight local server (recommended for microphone blow detection and local media):

```powershell
# Using Python 3 (built into most systems)
python -m http.server 8080

# Or using Node.js
npx serve .
```

Then visit `http://localhost:8080`.

- **Default Passcode:** `1215` (configurable in `config/site-config.js`).
- A subtle **Unlock Preview (1215)** button is enabled by default for quick testing; set `gate.showDemoUnlock: false` in `config/site-config.js` before gifting.

## How to Customize Everything

Open **`config/site-config.js`**—every customizable field is grouped in `SITE_CONFIG`:

1. **Passcode & Lockbox**
   - Change `passcode` to any 4–6 digit numeric string (e.g. `"0420"` or `"121526"`).
   - Update `passcodeHint` for the *"Need a hint?"* button.

2. **Photos (`assets/photos/`)**
   - Drop your `.jpg`, `.png`, or `.webp` photos into `assets/photos/`.
   - Update `cover.photo`, `secretMemory.src`, and the `photos` array in `config/site-config.js`.
   - Built-in SVG illustrations are pre-wired so there are never broken image icons before you add your own photos.

3. **Music (`assets/music/`)**
   - Drop your `.mp3` or `.ogg` song into `assets/music/` (e.g. `assets/music/birthday-song.mp3`).
   - Update `music.tracks[0].src` in `config/site-config.js`.
   - If no MP3 is present yet, the floating music pill automatically falls back to the built-in Web Audio celesta/music-box synthesizer.

4. **Videos & TikTok Favourites (`assets/videos/` or URLs)**
   - **TikTok URLs:** Paste any TikTok video URL (`https://www.tiktok.com/@user/video/123...`) in `videos` inside `config/site-config.js`, or use the **+ Add Video** button directly on Page 4.
   - **Local Videos:** Drop downloaded `.mp4` / `.webm` files into `assets/videos/` and set `localSrc` (e.g. `"./assets/videos/birthday-clip.mp4"`).

5. **Birthday Letter & Notes**
   - Edit `letter.salutation`, `letter.paragraphs`, `letter.closing`, `letter.signature`, and `letter.postscript` in `config/site-config.js`.
   - Pre-populated notes live in `initialNotes`. Notes added, edited, or deleted on Page 4 are saved in the browser's `localStorage` and can be copied or exported as a `.txt` keepsake.
