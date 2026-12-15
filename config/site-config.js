/**
 * ============================================================================
 * BIRTHDAY KEEPSAKE BOOK — CENTRAL CONFIGURATION
 * ============================================================================
 * Edit this file to customize every personal detail, passcode, letter, photo,
 * music track, TikTok video, and pre-populated keepsake note.
 *
 * HOW TO REPLACE MEDIA ASSETS:
 * 1. Photos: Drop your .jpg / .png / .webp images into ./assets/photos/
 *    and update the `src` paths under `cover`, `photos`, and `secretMemory`.
 * 2. Music:  Drop your .mp3 or .ogg song into ./assets/music/ (e.g. birthday-song.mp3)
 *    and update `music.tracks[0].src`. Built-in Web Audio melodies also work out-of-the-box!
 * 3. Videos: Either drop downloaded .mp4 / .webm clips into ./assets/videos/
 *    OR paste any TikTok video URL (e.g. https://www.tiktok.com/@user/video/123...)
 *    in `videos` below (or use the in-app "+ Add Video" button on Page 4).
 * ============================================================================
 */

const SITE_CONFIG = {
  // --------------------------------------------------------------------------
  // 1. PASSLOCK GATE SETTINGS
  // --------------------------------------------------------------------------
  // Supports any 4-to-6 digit numeric string (e.g., "1215", "042026", "1998")
  passcode: "1215",

  // Shown when the user clicks "Need a hint?" on the lockbox screen
  passcodeHint: "A special winter celebration date — December 15th (1215).",

  // Lockbox branding text
  gate: {
    badge: "Keepsake Vault • Edition No. 01",
    title: "A Birthday Storybook",
    subtitle: "Enter the secret combination to unseal your keepsake book.",
    // Set to false before gifting if you want to hide the 1-click "Preview / Demo Code" helper
    showDemoUnlock: true,
    demoLabel: "Unlock Preview (1215)"
  },

  // --------------------------------------------------------------------------
  // 2. RECIPIENT & COVER DETAILS (PAGE 1)
  // --------------------------------------------------------------------------
  recipientName: "Elena",
  senderName: "With all my love, Maya",
  birthdayDate: "December 15, 2026",

  cover: {
    editionTag: "Chapter Twenty-Four • Keepsake Edition",
    headline: "Happy Birthday,",
    subheadline: "A little hardcover world of memories, wishes, late-night laughs, and moments worth keeping forever.",
    // Replace with your real cover photo, e.g. "./assets/photos/cover.jpg"
    photo: "./assets/photos/cover-placeholder.svg",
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
    // The player tries local audio files first; if a local file hasn't been added yet,
    // it gracefully plays the built-in Web Audio synthesizer instead of failing.
    tracks: [
      {
        id: "custom-local",
        title: "Our Birthday Song (Local MP3)",
        artist: "Drop ./assets/music/birthday-song.mp3",
        // Drop your .mp3 or .ogg file at this exact path:
        src: "./assets/music/birthday-song.mp3",
        // Built-in synth melody used automatically if the MP3 file isn't present yet:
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
  // 4. SPECIAL BIRTHDAY WISH LETTER (PAGE 2)
  // --------------------------------------------------------------------------
  letter: {
    chapterLabel: "Page Two • The Birthday Letter",
    stampDate: "DECEMBER 15, 2026",
    stampLocation: "Sealed with Warmth",
    salutation: "Dearest Elena,",
    // Each string in `paragraphs` becomes a styled editorial paragraph (first has a Drop Cap)
    paragraphs: [
      "Every year around this day, I find myself scrolling back through old camera rolls and half-remembered inside jokes, marveling at how much brighter everything feels simply because you are in the room. You have this rare, effortless way of turning ordinary Tuesday errands into stories we still retell months later.",
      "This past year asked a lot of you, and watching you meet every twist with quiet grace, stubborn kindness, and that unmistakable laugh has been one of my favorite privileges. Even on the days you felt unsure, you never stopped showing up gently for the people you love.",
      "So for this new chapter around the sun, my wish for you is simple and fierce: slow mornings with warm light across the table, music that gives you goosebumps, bold adventures that surprise you, and a heart that always knows how deeply it is cherished.",
      "Keep saving the little ticket stubs, keep sending those unhinged midnight voice notes, and never dim the warmth you bring into the world. Happy birthday—today and every day after."
    ],
    closing: "Forever cheering for you,",
    signature: "Maya",
    postscript: "P.S. Don't forget to hold down the wax seal on the next page—there is a hidden memory waiting inside."
  },

  // --------------------------------------------------------------------------
  // 5. FAVOURITE PHOTOS & SECRET MEMORY (PAGE 3)
  // --------------------------------------------------------------------------
  secretMemory: {
    title: "The Midnight Rooftop Polaroid",
    date: "August 22 • 11:48 PM",
    // Replace with your real secret photo, e.g. "./assets/photos/secret-memory.jpg"
    src: "./assets/photos/secret-placeholder.svg",
    caption: "The photo we swore we'd never post—right after we missed the last train and laughed until our ribs hurt under the fairy lights.",
    note: "Remember when we bought two warm pastries from that tiny corner bakery and sat on the steps watching the city glow? That night is still one of my favorite core memories."
  },

  photos: [
    {
      id: "mem-1",
      title: "Sunday Morning Matcha Walk",
      date: "May 14, 2026",
      location: "Botanical Conservatory",
      // Replace with e.g. "./assets/photos/memory-1.jpg"
      src: "./assets/photos/memory-1-placeholder.svg",
      caption: "Two iced drinks, one shared umbrella, and three hours of catching up.",
      note: "The rain caught us halfway through the park, and instead of running inside we stood under the glasshouse awning talking about everything and nothing."
    },
    {
      id: "mem-2",
      title: "Golden Coast Roadtrip",
      date: "July 03, 2026",
      location: "Highway Overlook",
      // Replace with e.g. "./assets/photos/memory-2.jpg"
      src: "./assets/photos/memory-2-placeholder.svg",
      caption: "Windows down, playlist screaming, chasing the last slice of sunset.",
      note: "We pulled over at the overlook with five minutes of daylight left. The wind ruined our hair completely, and it became the best picture of the summer."
    },
    {
      id: "mem-3",
      title: "Candlelit Dinner & Polaroids",
      date: "October 09, 2026",
      location: "Corner Bistro",
      // Replace with e.g. "./assets/photos/memory-3.jpg"
      src: "./assets/photos/memory-3-placeholder.svg",
      caption: "Celebrating small wins like they were world records.",
      note: "Here's to every tiny milestone we celebrated with dessert first and way too many blurry film snapshots."
    },
    {
      id: "mem-4",
      title: "First Frost Bookstore Run",
      date: "November 21, 2026",
      location: "Old Town Books",
      // Replace with e.g. "./assets/photos/memory-4.jpg"
      src: "./assets/photos/memory-4-placeholder.svg",
      caption: "Leaving with six books we promised to read together by winter.",
      note: "You immediately walked straight to the poetry aisle and picked out three titles based solely on their cover typography."
    }
  ],

  // --------------------------------------------------------------------------
  // 6. FAVOURITE TIKTOK & SPECIAL VIDEOS (PAGE 4)
  // --------------------------------------------------------------------------
  // Supports:
  // - tiktokUrl: Full TikTok link (e.g. "https://www.tiktok.com/@username/video/7320000000000000000")
  // - localSrc:  Optional downloaded MP4/WebM in ./assets/videos/ (e.g. "./assets/videos/favorite-clip.mp4")
  // - poster:    Optional cover image (e.g. "./assets/videos/favorite-poster.jpg")
  videos: [
    {
      id: "vid-1",
      title: "That One Cozy Café Morning",
      creator: "@cozy.daydreams",
      duration: "0:28",
      mood: "Pure Comfort",
      // Paste a real TikTok URL here, OR drop an MP4 into ./assets/videos/ and set localSrc:
      tiktokUrl: "https://www.tiktok.com/@tiktok/video/7106594312292453675",
      localSrc: "", // e.g. "./assets/videos/cafe-morning.mp4"
      poster: "",   // e.g. "./assets/videos/cafe-poster.jpg"
      accent: "#d97757",
      note: "You sent me this at 8 AM saying 'this is literally our dream Sunday'—still true."
    },
    {
      id: "vid-2",
      title: "Uncontrollable Laughing Fit",
      creator: "@goldenhour.clips",
      duration: "0:19",
      mood: "Core Memory",
      tiktokUrl: "https://www.tiktok.com/",
      localSrc: "./assets/videos/birthday-clip.mp4", // Drop a local MP4 here to play inline!
      poster: "",
      accent: "#9c6b4e",
      note: "Drop a downloaded TikTok (.mp4) at ./assets/videos/birthday-clip.mp4 or click Edit to paste any TikTok URL."
    }
  ],

  // --------------------------------------------------------------------------
  // 7. SPECIAL NOTES / KEEPSAKE WISHES (PAGE 4 - PERSISTED IN LOCALSTORAGE)
  // --------------------------------------------------------------------------
  initialNotes: [
    {
      id: "note-1",
      author: "Maya",
      mood: "Birthday Wish",
      date: "Dec 15, 2026",
      text: "May 24 bring you softer mornings, louder laughs, and zero alarms on Sundays. So glad I get to celebrate another year with you!"
    },
    {
      id: "note-2",
      author: "Leo & Sam",
      mood: "Inside Joke",
      date: "Dec 15, 2026",
      text: "Official reminder that you still owe us a rematch at trivia night—and we are letting you pick the victory ice cream spot this year."
    },
    {
      id: "note-3",
      author: "Future Elena",
      mood: "Time Capsule",
      date: "Dec 15, 2026",
      text: "Come back and read this page whenever you need proof of how loved you are."
    }
  ]
};

// Expose globally for app.js
window.SITE_CONFIG = SITE_CONFIG;
window.CONFIG = SITE_CONFIG;
