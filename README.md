# PawPlay

A science-backed, installable Progressive Web App (PWA) of interactive games for cats on **Android tablets and phones (Chrome)**, supporting both solo and side-by-side **2-cat multi-touch play**.

**Live App:** https://misterpear0904.github.io/pawplay/

## The 11 Games

| Game | Mode | What Cats Love |
| --- | --- | --- |
| **Wiggle Worms** | Active Hunt | Undulating inchworms that stretch, wiggle their heads, curl when poked, and split into speedy mini-worms on catch. |
| **Under the Rug** | Active Hunt | Rustling luminous lumps moving beneath a dark blanket with wiggly peeking tails that dart out when pounced. |
| **Spider Drop** | Active Hunt | Striped spiders dangling on springy silk threads; tapping empty space plucks the thread and bounces them. |
| **Bubble Critters** | Calm Sensory | Big easy-to-boop bubbles trapping tiny wriggling worms inside—light nose taps pop and release them. |
| **Mouse Scurry** | Active Hunt | Freeze-twitch-dart rodent pacing, catchable whip tail, corner burrows, near-miss flees, and mouse squeaks. |
| **Koi Pond** | Calm Sensory | Sinusoidal swimming gold & cyan koi, swaying lily pads, and interactive water ripple plops on every tap. |
| **Neon Firefly** | Active Hunt | Electric cyan-gold orb that pops into **5 catchable drifting sparks** + clicker chime on catch. |
| **Cricket Swarm** | Active Hunt | Chartreuse & cobalt beetles with 6 scuttling legs darting between rustling leaves. |
| **Feather Ribbon** | Active Hunt | Flowing silk wand catchable along its full ribbon length, bursting drifting feathers when pinned. |
| **Butterfly Meadow** | Calm Sensory | Smooth flapping blue-morpho and lemon butterflies gliding over drifting dusk pollen. |
| **Peek-a-Boo Burrows** | Calm Sensory | Wriggling caterpillars/worms, mouse faces, and twitching tails popping out and dashing between holes. |

## Built Around Feline Research

- **Cat-Visible Colors:** Dichromatic feline vision distinguishes blues/cyans and yellow-greens best over dark matte backgrounds (reds look muted).
- **Ultra-Forgiving Nose & Paw Taps:** Because cats are farsighted within ~10 inches, they often strike slightly beside targets. **Ultra-Forgiving** mode expands catch radii (including tails and full worm bodies), captures grazing bezel swipes, and ensures even missed taps create bright cyan/gold sparkles, soft sounds, micro-haptics, and immediate prey reactions.
- **Lifelike Prey Motion:** Alternates freezes with micro-twitches, curved cruises, sudden sprints, and edge hideouts—plus faster 8-second idle attention nudges.
- **Anti-Frustration Capture Loop:** Generous paw-sized hitboxes, swipe-to-catch detection, particle + haptic payoffs, and a choice between **Continuous (Non-stop)** play or **Timed + Cooldown** (5/10/15/20/30m presets or custom minutes) that slows prey during the final minute and stops with a treat reminder.
- **Cat-Tuned Web Audio:** Zero-dependency synthesized squeaks, squishes, bubble pops, thread twangs, fabric rustles, bird/cricket chirps, water plops, and reward chimes (`Full Prey`, `Gentle`, `Muted`) plus a **Call Cats** chime button.
- **Smart Shuffle & 2-Cat Mode:** Auto-rotates enabled games (`30s`–`5m`) with presets including **Worms & Wrigglers**, and spreads prey across opposite screen zones for two cats.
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
