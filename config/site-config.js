/**
 * ============================================================================
 * SECRETBOOK — CENTRAL CONFIGURATION
 * ============================================================================
 * HOW TO DROP IN YOUR OWN FILES:
 * 1. Photos (assets/photos/):
 *    Drop photos named `front_1.jpg` through `front_3.jpg` (front cover),
 *    `funny_1.jpg` (single back cover photo),
 *    `first_1.jpg` (lock portrait), `first_2.jpg` (inside the book),
 *    `photo_cover.jpg`, `photo_secret.jpg`, `photo_1.jpg`,
 *    `photo_2.jpg`, `photo_3.jpg`, `photo_4.jpg` (supports .jpg/.png/.webp).
 *    Built-in .svg files display automatically until you add real photos!
 * 2. Music (assets/music/):
 *    Drop `birthday-song.mp3` (or .ogg) into assets/music/.
 * 3. Videos (assets/videos/):
 *    Drop `video_1.mp4`, `video_2.mp4`, `video_3.mp4`, `video_4.mp4` (or .webm)
 *    into assets/videos/ for the Best Videos table on Page 5.
 * 4. Notes (notes/):
 *    Edit or add files in notes/ named `note_1.js`, `note_2.js`, `note_3.js`...
 *    The book automatically loads all sequential note_N.js files from notes/.
 * ============================================================================
 */

const SITE_CONFIG = {
  // --------------------------------------------------------------------------
  // 0. APPEARANCE / BACKGROUND COLOR THEME
  // --------------------------------------------------------------------------
  theme: {
    // Built-in presets: "espresso" | "midnight" | "rosewood" | "forest" | "blush"
    backgroundPreset: "espresso",
    // Optional: set any CSS hex/color/gradient to override the preset (e.g. "#1b263b" or "linear-gradient(135deg, #2b192e, #140c1c)")
    customBackground: ""
  },

  // --------------------------------------------------------------------------
  // 1. PASSLOCK GATE SETTINGS
  // --------------------------------------------------------------------------
  // Supports any 4-to-6 digit numeric string (e.g., "1215", "042026")
  passcode: "1215",
  passcodeHint: "A special winter celebration date — December 15th (1215).",

  gate: {
    badge: "Birthday Secretbook • Edition No. 01",
    title: "Birthday Secretbook",
    subtitle: "Enter the secret combination to open your Birthday Secretbook.",
    // Unlock preview and passcode hint controls are intentionally omitted from the gate.
  },

  // --------------------------------------------------------------------------
  // 2. RECIPIENT & BIRTHDAY PAGE DETAILS (PAGE 2)
  // --------------------------------------------------------------------------
  recipientName: "Elena",
  senderName: "With all my love, Maya",
  birthdayDate: "December 15, 2026",

  cover: {
    editionTag: "Chapter Twenty-Four • Keepsake Edition",
    headline: "Happy Birthday,",
    subheadline: "A little hardcover world of favourite photos, wishes, late-night laughs, and moments worth keeping forever.",
    // Looks for photo_cover.jpg / .png / .webp first, falls back to photo_cover.svg
    photoBase: "./assets/photos/first_2",
    photoCaption: "Golden hour, warm coffee, and your favorite smile",
    photoDate: "Autumn 2026",
    candleCount: 5,
    wishPrompt: "Tap each candle to blow it out, or use your breath to make a birthday wish."
  },

  // --------------------------------------------------------------------------
  // 3. BACKGROUND MUSIC & SOUND SYSTEM
  // --------------------------------------------------------------------------
  music: {
    defaultVolume: 0.45,
    tracks: [
      {
        id: "custom-local",
        title: "Our Birthday Song (Local MP3)",
        artist: "Drop ./assets/music/birthday-song.mp3",
        src: "./assets/music/birthday-song.mp3",
        fallbackSynth: "birthdayBox"
      },
      {
        id: "synth-box",
        title: "Celesta Birthday Music Box",
        artist: "Built-in Keepsake Synth",
        src: null,
        fallbackSynth: "birthdayBox"
      },
      {
        id: "synth-starlight",
        title: "Warm Starlight Lullaby",
        artist: "Built-in Ambient Chimes",
        src: null,
        fallbackSynth: "starlight"
      }
    ]
  },

  // --------------------------------------------------------------------------
  // 4. SPECIAL BIRTHDAY WISH LETTER (PAGE 3)
  // --------------------------------------------------------------------------
  letter: {
    chapterLabel: "Page Three • The Birthday Letter",
    stampDate: "DECEMBER 15, 2026",
    stampLocation: "Sealed with Warmth",
    salutation: "Dearest Elena,",
    paragraphs: [
      "Every year around this day, I find myself scrolling back through old camera rolls and half-remembered inside jokes, marveling at how much brighter everything feels simply because you are in the room. You have this rare, effortless way of turning ordinary Tuesday errands into stories we still retell months later.",
      "This past year asked a lot of you, and watching you meet every twist with quiet grace, stubborn kindness, and that unmistakable laugh has been one of my favorite privileges. Even on the days you felt unsure, you never stopped showing up gently for the people you love.",
      "So for this new chapter around the sun, my wish for you is simple and fierce: slow mornings with warm light across the table, music that gives you goosebumps, bold adventures that surprise you, and a heart that always knows how deeply it is cherished.",
      "Keep saving the little ticket stubs, keep sending those unhinged midnight voice notes, and never dim the warmth you bring into the world. Happy birthday—today and every day after."
    ],
    closing: "Forever cheering for you,",
    signature: "Maya",
    postscript: "P.S. Flip to the next page and hold down the wax seal—there is a secret favourite photo waiting inside."
  },

  // --------------------------------------------------------------------------
  // 5. SECRET & FAVOURITE PHOTOS (PAGE 4)
  // --------------------------------------------------------------------------
  secretPhoto: {
    title: "The Midnight Rooftop Polaroid",
    date: "August 22 • 11:48 PM",
    // Looks for photo_secret.jpg / .png / .webp first, falls back to photo_secret.svg
    basePath: "./assets/photos/photo_secret",
    caption: "The photo we swore we'd never post—right after we missed the last train and laughed until our ribs hurt under the fairy lights.",
    note: "Remember when we bought two warm pastries from that tiny corner bakery and sat on the steps watching the city glow? That night is still unbeaten."
  },

  // Drop photo_1.jpg, photo_2.jpg, photo_3.jpg, photo_4.jpg into assets/photos/
  favouritePhotos: [
    {
      id: "photo_1",
      title: "Sunday Morning Matcha Walk",
      date: "May 14, 2026",
      location: "Botanical Conservatory",
      basePath: "./assets/photos/photo_1",
      caption: "Two iced drinks, one shared umbrella, and three hours of catching up.",
      note: "The rain caught us halfway through the park, and instead of running inside we stood under the glasshouse awning talking about everything."
    },
    {
      id: "photo_2",
      title: "Golden Coast Roadtrip",
      date: "July 03, 2026",
      location: "Highway Overlook",
      basePath: "./assets/photos/photo_2",
      caption: "Windows down, playlist screaming, chasing the last slice of sunset.",
      note: "We pulled over at the overlook with five minutes of daylight left. The wind ruined our hair completely, and it became the best shot of the summer."
    },
    {
      id: "photo_3",
      title: "Candlelit Dinner & Polaroids",
      date: "October 09, 2026",
      location: "Corner Bistro",
      basePath: "./assets/photos/photo_3",
      caption: "Celebrating small wins like they were world records.",
      note: "Here's to every tiny milestone we celebrated with dessert first and way too many blurry film snapshots."
    },
    {
      id: "photo_4",
      title: "First Frost Bookstore Run",
      date: "November 21, 2026",
      location: "Old Town Books",
      basePath: "./assets/photos/photo_4",
      caption: "Leaving with six books we promised to read together by winter.",
      note: "You immediately walked straight to the poetry aisle and picked out three titles based solely on their cover typography."
    }
  ],

  // --------------------------------------------------------------------------
  // 6. BEST VIDEOS TABLE (PAGE 5 — FROM assets/videos/video_1, video_2, ...)
  // --------------------------------------------------------------------------
  // Drop video_1.mp4, video_2.mp4, video_3.mp4, video_4.mp4 into assets/videos/
  videos: [
    {
      id: "video_1",
      title: "Cozy Café Morning",
      vibe: "Pure Comfort",
      duration: "0:28",
      basePath: "./assets/videos/video_1",
      note: "Our favourite calm morning clip."
    },
    {
      id: "video_2",
      title: "Uncontrollable Laughing Fit",
      vibe: "Comedy Gold",
      duration: "0:19",
      basePath: "./assets/videos/video_2",
      note: "Instant mood booster on any bad day."
    },
    {
      id: "video_3",
      title: "Golden Hour Drive",
      vibe: "Main Character",
      duration: "0:34",
      basePath: "./assets/videos/video_3",
      note: "Windows down, singing every word."
    },
    {
      id: "video_4",
      title: "Birthday Surprise Highlight",
      vibe: "Celebration",
      duration: "0:42",
      basePath: "./assets/videos/video_4",
      note: "Save your best birthday clip right here."
    }
  ]
};

window.SITE_CONFIG = SITE_CONFIG;
window.CONFIG = SITE_CONFIG;
