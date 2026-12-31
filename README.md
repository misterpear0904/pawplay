# PawPlay

A science-backed, installable Progressive Web App (PWA) of **16 interactive cat games & anti-boredom modes** for **Android tablets and phones (Chrome)**, supporting solo and side-by-side **2-cat multi-touch play**, front-camera hover reactivity, physical tissue-paper hybrid play, custom recorded cat sounds, and serverless phone-as-remote puppet control.

**Live App:** https://misterpear0904.github.io/pawplay/

## New Anti-Boredom Modes (5 Modes)

Built specifically for cats that have gotten bored of glowing neon cartoons on a dark screen:

| Mode | Type | What Breaks Boredom | How to Set Up |
| --- | --- | --- | --- |
| **Housefly on White** | Anti-Boredom | Crisp white/parchment/slate screen with ONE tiny dark housefly, ant, or minimal black cursor dot, long dead-still freezes, sudden hops, and off-screen flights. | Place flat on floor at medium-high brightness. Try **Black Dot** if your cat attacks laptop cursors. |
| **Escaping String** | Anti-Boredom | Realistic shoelace or fuzzy yarn that peeks in, twitches, and slowly pulls itself millimeter-by-millimeter off the physical tablet edge. | Place flat with open floor space around the edges so cats can walk around and check behind the bezel. |
| **Under Tissue Paper** | Physical Hybrid | Pure black + ultra-bright moving beam designed to shine *through* paper or fabric, triggered by **Mic Crinkles**, **Accelerometer Paw Thumps**, and **Haptic Buzz Lures**. | Set brightness to **100%**, lay **1 thin sheet of tissue paper, parchment paper, or a light pillowcase** flat over the screen, and enable Mic/Pounce sensors. |
| **Sunbeam Reflection** | Anti-Boredom | Shimmering watch-face sunlight caustic with micro-tremors, wrist-flick snaps, and passing-cloud disappearances. | Slightly dim room lights so the caustic light pops intensely off the screen. |
| **Window Sill (Cat TV)** | Vertical Window | Sparrows and flicking-tail squirrels hopping onto a windowsill with directional chirps/chatter and empty-window suspense. | Prop the tablet **upright** against a wall, couch cushion, or stand like a real window (works in landscape & portrait). |

## Classic Cat-Vision Games (11 Games)

- **Active Hunt:** Wiggle Worms, Under the Rug, Spider Drop, Mouse Scurry, Neon Firefly, Cricket Swarm, Feather Ribbon
- **Calm Sensory:** Bubble Critters, Koi Pond, Butterfly Meadow, Peek-a-Boo Burrows

## Cross-Game Interactive Superpowers (Work on All 16 Games)

- **Front-Camera "Hover & Stalk" / AR Mirror:** 100% local in-browser motion detection (never uploaded):
  - **Hover Flinch:** Prey bolts when a paw or nose hovers 2–3 inches above the glass before contact.
  - **Red Light / Green Light:** Prey freezes dead still whenever your cat moves and creeps out when still.
  - **AR Mirror:** Live mirrored front-camera reflection behind the prey so your cat sees their own moving paw shadow.
- **Human "Puppet Mode" (Wand-Toy Control):**
  - **Stealth Corner Pad (1 device):** Discreet bottom-right thumb-pad during play—drag to steer, lift to dead-freeze, tap Twitch / Dart / Hide / Call / Auto.
  - **Phone Remote (2 devices, serverless WebRTC):** Tap *Pair Phone Remote* on your tablet, open PawPlay → *Phone Remote* (`?mode=remote`) on your phone, swap the short pairing code once, and pilot the prey live from the couch.
- **Custom "Kryptonite" Cat Soundboard + Directional Stereo Pan:**
  - Record up to **4 custom clips** (up to 4s each—treat bag shake, kibble bowl rattle, crinkle wrapper, your own *pspsps*) saved offline in IndexedDB.
  - Choose **Synthesized Only**, **Mix (Custom + Synth)**, or **Custom Clips Only**, with **Left/Right Stereo Panning** matching the prey's side of the tablet.

## Best Setup on Android (Chrome)

1. Open [PawPlay](https://misterpear0904.github.io/pawplay/) in Chrome on your Android tablet or phone.
2. Tap **Install App** (or Chrome menu `⋮` → **Add to Home screen**) to launch fullscreen with offline support.
3. Turn on **Android Touch Sensitivity** (*Settings → Display → Touch sensitivity*) for light nose/paw detection.
4. Enable **Android App Pinning** (*Settings → Security & privacy → More security → App pinning*), open Recents, tap PawPlay's icon, and choose **Pin** so paws cannot swipe out.
5. Use a tempered glass screen protector, keep sessions to 5–10 minutes, hide the tablet between sessions so it stays novel, and finish with a treat or plush kicker toy.

## Local Development

PawPlay is pure HTML, CSS, and ES Modules with zero build step:

```bash
python3 -m http.server 8765
# Open http://localhost:8765/
```
