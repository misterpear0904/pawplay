# PawPlay

A science-backed, installable Progressive Web App (PWA) of interactive games for cats on **Android tablets and phones (Chrome)**, supporting both solo and side-by-side **2-cat multi-touch play**.

**Live App:** https://misterpear0904.github.io/pawplay/

## The 7 Games

| Game | Mode | What Cats Love |
| --- | --- | --- |
| **Mouse Scurry** | Active Hunt | Freeze-twitch-dart rodent pacing, whip tail, burrows, near-miss flees, and high-pitched squeaks. |
| **Koi Pond** | Calm Sensory | Sinusoidal swimming gold & cyan koi, swaying lily pads, and water ripple plops on every tap. |
| **Neon Firefly** | Active Hunt | Electric cyan-gold orb that pops into **5 catchable drifting sparks** + clicker chime on catch. |
| **Cricket Swarm** | Active Hunt | Chartreuse & cobalt beetles with 6 scuttling legs darting between rustling leaves. |
| **Feather Ribbon** | Active Hunt | Flowing silk wand tipped with fluttering feathers that teases, sweeps, and bursts feathers when caught. |
| **Butterfly Meadow** | Calm Sensory | Smooth flapping blue-morpho and lemon butterflies gliding over drifting dusk pollen. |
| **Peek-a-Boo Burrows** | Calm Sensory | Playful mouse faces, twitching tails, and glowing caterpillars peeking out and dashing between holes. |

## Built Around Feline Research

- **Cat-Visible Colors:** Dichromatic feline vision distinguishes blues/cyans and yellow-greens best over dark matte backgrounds (reds look muted).
- **Lifelike Prey Motion:** Alternates freezes with micro-twitches, curved cruises, sudden sprints, and edge hideouts instead of monotonous constant-speed motion.
- **Anti-Frustration Capture Loop:** Generous paw-sized hitboxes, swipe-to-catch detection, particle + haptic payoffs, and a choice between **Continuous (Non-stop)** play or **Timed + Cooldown** (5/10/15/20/30m presets or custom minutes) that slows prey during the final minute and stops with a treat reminder.
- **Cat-Tuned Web Audio:** Zero-dependency synthesized squeaks, bird/cricket chirps, dry-leaf rustles, water plops, and reward chimes (`Full Prey`, `Gentle`, `Muted`) plus a **Call Cats** chime button.
- **Smart Shuffle & 2-Cat Mode:** Automatically rotates enabled games with smooth cross-fades and spreads multiple prey across opposite screen zones.
- **Cat-Proof Controls:** Fullscreen `100dvh` canvas with `touch-action: none` and a tiny **Hold 2s** pill in the corner (single-finger 2-second hold required to open the human menu).

## Best Setup on Android (Chrome)

1. Open [PawPlay](https://misterpear0904.github.io/pawplay/) in Chrome on your Android tablet or phone.
2. Tap **Install App** (or Chrome menu `⋮` → **Add to Home screen**) to launch fullscreen with offline support.
3. Enable **Android App Pinning** (*Settings → Security & privacy → More security → App pinning*), open Recents, tap PawPlay's icon, and choose **Pin** so paws cannot swipe out of the app.
4. Use a tempered glass screen protector, dim overhead glare, place the tablet flat on a non-slip mat, and finish 5–10 minute play sessions with a treat or plush kicker toy.

## Local Development

PawPlay is pure HTML, CSS, and ES Modules with zero build step:

```bash
python3 -m http.server 8765
# Open http://localhost:8765/
```
