# Birthday Secretbook

An interactive, responsive birthday wish website designed like a physical keepsake book—featuring a passlock vault gate, realistic 3D spine-hinged page flipping, Web Audio music & sound effects, interactive birthday candles (click or microphone blow detection), an editorial birthday letter, a wax-sealed secret photo & **Favourite Photos** gallery, a **Best Videos** table, interactive surprise notes loaded from a dedicated `notes/` folder, and a designed closing back cover.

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
    ├── photos/                # Drop front_1.jpg–front_3.jpg, funny_1.jpg, first_1.jpg, first_2.jpg, ...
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

## How to Drop In Your Own Files

1. **Photos (`assets/photos/`):**
   - Add `front_1.jpg`, `front_2.jpg`, and `front_3.jpg` for the three-photo front cover, and `funny_1.jpg` for the single funny photo on the back cover. Add `first_1.jpg` for the lock screen portrait and `first_2.jpg` for the photo inside the book. Add `photo_secret.jpg` and `photo_1.jpg` through `photo_4.jpg` for the secret and favourite photo gallery. `.jpg`, `.jpeg`, `.png`, and `.webp` are detected automatically.
   - Update captions, dates, and titles in `config/site-config.js` under `favouritePhotos` and `secretPhoto`.

2. **Videos (`assets/videos/`):**
   - Drop videos using sequential names: `video_1.mp4`, `video_2.mp4`, `video_3.mp4`, `video_4.mp4` (`.mp4` or `.webm`).
   - Update titles, vibes, and durations in `config/site-config.js` under `videos` to populate the **Best Videos** table on Page 5.

3. **Notes (`notes/`):**
   - Edit `notes/note_1.js`, `notes/note_2.js`, etc., or duplicate them as `note_5.js`, `note_6.js`, ...
   - The book automatically discovers `note_1.js`, `note_2.js`, ... in order and renders them as interactive sealed surprise cards with emoji reactions (`❤️`, `🥳`, `🥹`, `✨`), a **🎲 Surprise Note** spotlight button, and **💌 Unfold All**.

4. **Music (`assets/music/`):**
   - Drop `birthday-song.mp3` into `assets/music/`. If no MP3 is present yet, the floating music pill plays the built-in Web Audio celesta/starlight synthesizer.

## Navigating Birthday Secretbook

- Read through six pages, starting and ending with designed front and back covers. Turn pages by dragging across the spread, swiping on touch screens, using the curled page corners, or pressing `←` / `→` arrow keys.
- The phone layout uses tighter spacing and type sizes, while keeping each section scrollable and readable.

## Changing the Background Color

- **In the Config (`config/site-config.js`):** Change `theme.backgroundPreset` (`"espresso"`, `"midnight"`, `"rosewood"`, `"forest"`, or `"blush"`) or set `theme.customBackground` to any CSS color or gradient.
- **Live in Secretbook:** Click the gear icon (⚙️) on the floating music pill and pick any background swatch.
