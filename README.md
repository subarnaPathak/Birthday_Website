# Secretbook

An interactive, responsive birthday wish website designed like a physical keepsake book—featuring a passlock vault gate, realistic 3D spine-hinged page flipping, Web Audio music & sound effects, interactive birthday candles (click or microphone blow detection), an editorial birthday letter, a wax-sealed secret photo & **Favourite Photos** gallery, a **Best Videos** table, and interactive surprise notes loaded from a dedicated `notes/` folder.

## Folder Structure

```text
Birthday_Website/
├── index.html                 # Main application entry point
├── README.md                  # Setup & customization guide
├── config/
│   └── site-config.js         # Passcode, recipient/sender names, letter text, & media metadata
├── css/
│   └── styles.css             # Responsive book spread, page-flip corners, keypad, cake & note deck styles
├── js/
│   └── app.js                 # Keypad, Web Audio synth/SFX, candles, gallery, Best Videos & notes loader
├── notes/
│   ├── note_1.js              # Dedicated folder for birthday notes (note_1.js, note_2.js, ...)
│   ├── note_2.js
│   ├── note_3.js
│   ├── note_4.js
│   └── README.txt
└── assets/
    ├── photos/                # Drop photo_cover.jpg, photo_secret.jpg, photo_1.jpg, photo_2.jpg, ...
    ├── music/                 # Drop birthday-song.mp3 (or .ogg)
    └── videos/                # Drop video_1.mp4, video_2.mp4, video_3.mp4, ...
```

## Quick Start (Run Locally)

Open `index.html` directly in your browser, or run a lightweight local server (recommended for microphone blow detection):

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.

- **Default Passcode:** `1215` (configurable in `config/site-config.js`).
- Set `gate.showDemoUnlock: false` in `config/site-config.js` before gifting if you want to hide the 1-click preview button.

## How to Drop In Your Own Files

1. **Photos (`assets/photos/`):**
   - Drop images using sequential names: `photo_cover.jpg`, `photo_secret.jpg`, `photo_1.jpg`, `photo_2.jpg`, `photo_3.jpg`, `photo_4.jpg` (`.jpg`, `.jpeg`, `.png`, or `.webp` are auto-detected; built-in `.svg` files act as automatic placeholders).
   - Update captions, dates, and titles in `config/site-config.js` under `favouritePhotos` and `secretPhoto`.

2. **Videos (`assets/videos/`):**
   - Drop videos using sequential names: `video_1.mp4`, `video_2.mp4`, `video_3.mp4`, `video_4.mp4` (`.mp4` or `.webm`).
   - Update titles, vibes, and durations in `config/site-config.js` under `videos` to populate the **Best Videos** table on Page 4.

3. **Notes (`notes/`):**
   - Edit `notes/note_1.js`, `notes/note_2.js`, etc., or duplicate them as `note_5.js`, `note_6.js`, ...
   - The book automatically discovers `note_1.js`, `note_2.js`, ... in order and renders them as interactive sealed surprise cards with emoji reactions (`❤️`, `🥳`, `🥹`, `✨`), a **🎲 Surprise Note** spotlight button, and **💌 Unfold All**.

4. **Music (`assets/music/`):**
   - Drop `birthday-song.mp3` into `assets/music/`. If no MP3 is present yet, the floating music pill plays the built-in Web Audio celesta/starlight synthesizer.

## Navigating Secretbook

- Flip between the 4 pages like a real book using the curled **page corners** on the bottom-left/bottom-right edges, **Flip Back / Flip Page** at the bottom, mobile touch swipe, or `←` / `→` arrow keys.

## Changing the Background Color

- **In the Config (`config/site-config.js`):** Change `theme.backgroundPreset` (`"espresso"`, `"midnight"`, `"rosewood"`, `"forest"`, or `"blush"`) or set `theme.customBackground` to any CSS color or gradient.
- **Live in Secretbook:** Click the gear icon (⚙️) on the floating music pill and pick any background swatch.
