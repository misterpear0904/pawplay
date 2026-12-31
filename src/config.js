/**
 * PawPlay — Game catalog (16 games), feline science notes, and default settings.
 * Combines cat-visible blue-yellow games with Anti-Boredom Realism & Hybrid modes:
 * bright-surface silhouettes, object permanence, physical tissue-paper play,
 * sunbeam reflections, and vertical windowsill "Cat TV".
 */

export const SPEED_MULTIPLIERS = {
  chill: 0.68,
  natural: 1.0,
  zoomies: 1.38,
};

export const GAMES = [
  {
    id: 'fly',
    name: 'Housefly on White',
    category: 'novelty',
    categoryLabel: 'Anti-Boredom',
    tagline: 'One tiny sharp dark fly, ant, or cursor dot on a crisp bright surface.',
    catAppeal: 'Breaks neon-screen fatigue with the "laptop cursor effect"—long dead freezes, micro-hops, and off-screen flights.',
    setupTip: 'Best flat on the floor with medium-high brightness. Try "Minimal Black Dot" or "Ant" in Anti-Boredom Options below if your cat ignores flies.',
    accent: '#1C2026',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#F6F7F4"/>
        <ellipse cx="128" cy="74" rx="12" ry="6" fill="#0D1014" opacity="0.16"/>
        <g transform="translate(124,67) rotate(-24)">
          <path d="M-4 -4 L-12 -11 M0 -4 L-2 -13 M5 -3 L11 -9 M-4 4 L-12 11 M0 4 L-2 13 M5 3 L11 9" stroke="#14171D" stroke-width="1.5" stroke-linecap="round"/>
          <ellipse cx="-6" cy="-7" rx="10" ry="4" transform="rotate(-28 -6 -7)" fill="#8FA0B2" fill-opacity="0.48" stroke="#303844" stroke-width="0.8"/>
          <ellipse cx="-6" cy="7" rx="10" ry="4" transform="rotate(28 -6 7)" fill="#8FA0B2" fill-opacity="0.48" stroke="#303844" stroke-width="0.8"/>
          <ellipse cx="-5" cy="0" rx="7.5" ry="5" fill="#1C2028"/>
          <ellipse cx="3" cy="0" rx="5.5" ry="4.5" fill="#101318"/>
          <circle cx="9" cy="0" r="3.6" fill="#0D1014"/>
        </g>
        <path d="M54 96 Q84 94 102 78" fill="none" stroke="#14171D" stroke-width="1.2" stroke-dasharray="3 5" opacity="0.28"/>
      </svg>
    `,
  },
  {
    id: 'string',
    name: 'Escaping String',
    category: 'novelty',
    categoryLabel: 'Anti-Boredom',
    tagline: 'A single shoelace or yarn tail that twitches and pulls off the screen edge.',
    catAppeal: 'Triggers object permanence—millimeter-by-millimeter edge escapes make cats chase and peek behind the tablet.',
    setupTip: 'Place tablet flat with space around the edges so your cat can walk around and look behind the bezel when the string disappears.',
    accent: '#3B82F6',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#EFEAE0"/>
        <path d="M0 34 H240 M0 68 H240 M0 102 H240" stroke="#3C301E" stroke-opacity="0.06"/>
        <path d="M-10 92 C42 96, 62 56, 108 68 S154 78, 174 56" fill="none" stroke="#14181F" stroke-opacity="0.16" stroke-width="11" stroke-linecap="round" transform="translate(3,5)"/>
        <path d="M-10 92 C42 96, 62 56, 108 68 S154 78, 174 56" fill="none" stroke="#1F2937" stroke-width="9" stroke-linecap="round"/>
        <path d="M-10 92 C42 96, 62 56, 108 68 S154 78, 174 56" fill="none" stroke="#3B82F6" stroke-width="2.6" stroke-dasharray="7 7" stroke-linecap="round"/>
        <rect x="170" y="47" width="18" height="8" rx="4" transform="rotate(-38 174 54)" fill="#0F172A"/>
      </svg>
    `,
  },
  {
    id: 'tissue',
    name: 'Under Tissue Paper',
    category: 'novelty',
    categoryLabel: 'Physical Hybrid',
    tagline: 'Ultra-bright moving beam built to shine through tissue paper or a pillowcase.',
    catAppeal: 'Adds real crinkle texture & claw traction! Reacts to mic crinkles, paw thumps, and fires insect-like haptic buzzes.',
    setupTip: 'Set screen brightness to 100%, lay 1 thin sheet of tissue paper, parchment paper, or a light pillowcase flat over the tablet, and enable Mic/Pounce sensors.',
    accent: '#FFE44D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#000000"/>
        <defs>
          <radialGradient id="tissueGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1"/>
            <stop offset="40%" stop-color="#FFF282" stop-opacity="0.9"/>
            <stop offset="72%" stop-color="#5CE1FF" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="132" cy="68" r="56" fill="url(#tissueGlow)"/>
        <circle cx="132" cy="68" r="18" fill="#FFFFFF"/>
        <path d="M22 24 L218 20 L226 116 L14 112 Z" fill="#FFFFFF" fill-opacity="0.06" stroke="#FFFFFF" stroke-opacity="0.16" stroke-dasharray="5 5"/>
      </svg>
    `,
  },
  {
    id: 'sunbeam',
    name: 'Sunbeam Reflection',
    category: 'novelty',
    categoryLabel: 'Anti-Boredom',
    tagline: 'Shimmering watch-face sunlight caustic dancing across a dim floor.',
    catAppeal: 'Captures the organic micro-tremor, sudden snaps, and passing-cloud disappearances of real reflected sunlight.',
    setupTip: 'Works best in a slightly dimmed room so the caustic light reflection pops brightly off the screen.',
    accent: '#FFF6B8',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#161B22"/>
        <polygon points="40,0 74,0 24,135 -10,135" fill="#000000" opacity="0.26"/>
        <polygon points="130,0 164,0 114,135 80,135" fill="#000000" opacity="0.26"/>
        <g transform="translate(132,66) rotate(-18)">
          <ellipse cx="0" cy="0" rx="54" ry="30" fill="#FFF2B8" opacity="0.22"/>
          <ellipse cx="-6" cy="-3" rx="28" ry="15" fill="#5CE1FF" opacity="0.45"/>
          <ellipse cx="6" cy="3" rx="28" ry="15" fill="#FFE44D" opacity="0.52"/>
          <ellipse cx="0" cy="0" rx="22" ry="11" fill="#FFFFFF" opacity="0.96"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'window',
    name: 'Window Sill (Cat TV)',
    category: 'novelty',
    categoryLabel: 'Vertical Window',
    tagline: 'Sparrows and flicking-tail squirrels visiting a propped windowsill.',
    catAppeal: 'Realistic head-cocks, fluttering takeoffs, directional bird/squirrel chatter, and empty-window suspense.',
    setupTip: 'Prop the tablet upright against a couch cushion, wall, or stand like a real window (works in both landscape & portrait).',
    accent: '#5CE1FF',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="winSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#B9E2FA"/>
            <stop offset="100%" stop-color="#EEF6FA"/>
          </linearGradient>
        </defs>
        <rect width="240" height="135" fill="url(#winSky)"/>
        <rect x="0" y="108" width="240" height="27" fill="#4B3C32"/>
        <rect x="0" y="108" width="240" height="6" fill="#6B5647"/>
        <g transform="translate(86,92)">
          <ellipse cx="0" cy="2" rx="16" ry="10" fill="#232F3D"/>
          <ellipse cx="4" cy="4" rx="9" ry="6.5" fill="#FFF5B8"/>
          <ellipse cx="-2" cy="1" rx="12" ry="6" fill="#38B6FF"/>
          <circle cx="11" cy="-7" r="8" fill="#1A2430"/>
          <polygon points="18,-9 26,-7 18,-4" fill="#FFE44D"/>
          <circle cx="14" cy="-8" r="2" fill="#FFFFFF"/>
        </g>
        <g transform="translate(172,91) scale(-0.9, 0.9)">
          <path d="M-12 6 C-32 2, -36 -28, -12 -36" fill="none" stroke="#3A424D" stroke-width="11" stroke-linecap="round"/>
          <ellipse cx="0" cy="4" rx="15" ry="11" fill="#2B333E"/>
          <circle cx="12" cy="-7" r="8" fill="#2B333E"/>
          <circle cx="15" cy="-8" r="2" fill="#FFFFFF"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'worms',
    name: 'Wiggle Worms',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Inchworms that stretch, curl, and split into speedy mini-worms.',
    catAppeal: 'Continuous accordion undulation locks feline gaze; tapping anywhere kicks up soil and lures worms over.',
    accent: '#D8FF3D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#0E1510"/>
        <ellipse cx="44" cy="102" rx="32" ry="16" fill="#060907" stroke="#D8FF3D" stroke-opacity="0.18" stroke-width="1.5"/>
        <ellipse cx="196" cy="34" rx="28" ry="14" fill="#060907" stroke="#D8FF3D" stroke-opacity="0.18" stroke-width="1.5"/>
        <g>
          <circle cx="76" cy="86" r="8" fill="#89E01E"/>
          <circle cx="90" cy="78" r="9.5" fill="#D8FF3D"/>
          <circle cx="105" cy="68" r="10.5" fill="#89E01E"/>
          <circle cx="121" cy="64" r="11" fill="#D8FF3D"/>
          <circle cx="137" cy="70" r="10.5" fill="#89E01E"/>
          <circle cx="152" cy="64" r="10" fill="#D8FF3D"/>
          <circle cx="166" cy="54" r="10.5" fill="#F4FFB0"/>
          <circle cx="169" cy="50" r="2.3" fill="#0B1017"/>
          <circle cx="171" cy="57" r="2.3" fill="#0B1017"/>
          <path d="M174 49 L185 41 M175 56 L186 60" stroke="#FFF599" stroke-width="1.8" stroke-linecap="round"/>
        </g>
        <g transform="translate(0, 12)">
          <circle cx="108" cy="100" r="6" fill="#1EA6E0"/>
          <circle cx="118" cy="96" r="6.8" fill="#4CE0FF"/>
          <circle cx="129" cy="100" r="6.5" fill="#1EA6E0"/>
          <circle cx="139" cy="94" r="7" fill="#E6FBFF"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'rug',
    name: 'Under the Rug',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Rustling lumps under a dark blanket with wiggly peeking tails.',
    catAppeal: 'Recreates cats’ favorite blanket-pounce game—poking anywhere ripples the rug and lures a tail out.',
    accent: '#FFE44D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#141A26"/>
        <path d="M0 36 H240 M0 72 H240 M0 108 H240 M48 0 V135 M96 0 V135 M144 0 V135 M192 0 V135" stroke="#FFFFFF" stroke-opacity="0.04"/>
        <ellipse cx="108" cy="70" rx="52" ry="34" fill="#FFE44D" fill-opacity="0.24"/>
        <path d="M126 48 A30 30 0 0 1 126 92" fill="none" stroke="#FFE44D" stroke-width="2.5" stroke-opacity="0.65"/>
        <path d="M132 70 C152 54, 170 86, 192 68" fill="none" stroke="#5CE1FF" stroke-width="8" stroke-linecap="round"/>
        <circle cx="192" cy="68" r="4.5" fill="#FFFFFF"/>
      </svg>
    `,
  },
  {
    id: 'spider',
    name: 'Spider Drop',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Bouncy striped spiders dangling from springy silk threads.',
    catAppeal: 'Dangles and rebounds like an elastic cat toy; tapping empty space plucks the silk thread to bounce them.',
    accent: '#FFE44D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#0C1320"/>
        <line x1="88" y1="0" x2="88" y2="66" stroke="#CCF0FF" stroke-opacity="0.55" stroke-width="1.8"/>
        <line x1="164" y1="0" x2="164" y2="88" stroke="#CCF0FF" stroke-opacity="0.55" stroke-width="1.8"/>
        <g transform="translate(88, 72)">
          <path d="M-9 -6 L-24 -14 M-10 0 L-26 2 M-9 6 L-22 16 M9 -6 L24 -14 M10 0 L26 2 M9 6 L22 16" stroke="#FFE44D" stroke-width="2.4" stroke-linecap="round"/>
          <ellipse cx="0" cy="-2" rx="11" ry="13" fill="#FFE44D"/>
          <path d="M-8 -6 H8 M-9 0 H9" stroke="#2EB8FF" stroke-width="2.4"/>
          <circle cx="0" cy="11" r="7" fill="#2EB8FF"/>
          <circle cx="-3" cy="12" r="2" fill="#080C14"/>
          <circle cx="3" cy="12" r="2" fill="#080C14"/>
        </g>
        <g transform="translate(164, 92) scale(0.84)">
          <path d="M-9 -6 L-24 -14 M-10 0 L-26 2 M-9 6 L-22 16 M9 -6 L24 -14 M10 0 L26 2 M9 6 L22 16" stroke="#47C6FF" stroke-width="2.4" stroke-linecap="round"/>
          <ellipse cx="0" cy="-2" rx="11" ry="13" fill="#47C6FF"/>
          <circle cx="0" cy="11" r="7" fill="#FFE44D"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'bubbles',
    name: 'Bubble Critters',
    category: 'calm',
    categoryLabel: 'Calm Sensory',
    tagline: 'Easy-to-boop bubbles trapping tiny wriggling worms inside.',
    catAppeal: 'Ideal for light nose taps—popping any big bubble releases a speedy mini-worm to chase.',
    accent: '#5CE1FF',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#0A1727"/>
        <g transform="translate(88, 66)">
          <circle r="34" fill="#5CE1FF" fill-opacity="0.14" stroke="#5CE1FF" stroke-width="2.4"/>
          <path d="M-14 4 Q0 -10 14 4" fill="none" stroke="#D8FF3D" stroke-width="7" stroke-linecap="round"/>
          <ellipse cx="-12" cy="-12" rx="8" ry="4" transform="rotate(-40 -12 -12)" fill="#FFFFFF" opacity="0.6"/>
        </g>
        <g transform="translate(164, 52)">
          <circle r="26" fill="#FFE44D" fill-opacity="0.14" stroke="#FFE44D" stroke-width="2.2"/>
          <circle r="7" fill="#FFE44D"/>
          <circle r="3" fill="#FFFFFF"/>
          <ellipse cx="-9" cy="-9" rx="6" ry="3" transform="rotate(-40 -9 -9)" fill="#FFFFFF" opacity="0.6"/>
        </g>
        <circle cx="152" cy="102" r="14" fill="none" stroke="#5CE1FF" stroke-opacity="0.45" stroke-width="2"/>
      </svg>
    `,
  },
  {
    id: 'mouse',
    name: 'Mouse Scurry',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Freeze, twitch, and bolt between dark edge burrows.',
    catAppeal: 'Simulates real rodent burst-and-freeze pacing with a whip tail and high-pitched squeak.',
    accent: '#FFE44D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#13161B"/>
        <ellipse cx="38" cy="112" rx="34" ry="18" fill="#07090C"/>
        <ellipse cx="204" cy="24" rx="32" ry="16" fill="#07090C"/>
        <path d="M58 84 Q78 92 94 82 Q108 74 122 72" fill="none" stroke="#9EE7FF" stroke-width="3" stroke-linecap="round"/>
        <g transform="translate(142,68) rotate(-14)">
          <ellipse cx="0" cy="0" rx="22" ry="13" fill="#FFF2A6"/>
          <circle cx="-16" cy="-9" r="6" fill="#2EB8FF"/>
          <circle cx="-16" cy="9" r="6" fill="#2EB8FF"/>
          <circle cx="-16" cy="-9" r="3" fill="#B6ECFF"/>
          <circle cx="-16" cy="9" r="3" fill="#B6ECFF"/>
          <ellipse cx="20" cy="0" rx="4.5" ry="3.5" fill="#5CE1FF"/>
          <circle cx="10" cy="-5" r="2.2" fill="#0B1017"/>
          <circle cx="10" cy="5" r="2.2" fill="#0B1017"/>
          <path d="M18 -3 L32 -10 M18 0 L34 0 M18 3 L32 10" stroke="#E8F9FF" stroke-width="1.2" opacity="0.8"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'koi',
    name: 'Koi Pond',
    category: 'calm',
    categoryLabel: 'Calm Sensory',
    tagline: 'Luminous gold and cyan koi gliding beneath lily pads.',
    catAppeal: 'Ripple feedback rewards every tap on the water, making cautious cats lean in and splash.',
    accent: '#5CE1FF',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#071A26"/>
        <circle cx="118" cy="68" r="26" fill="none" stroke="#5CE1FF" stroke-opacity="0.35" stroke-width="1.6"/>
        <circle cx="118" cy="68" r="42" fill="none" stroke="#5CE1FF" stroke-opacity="0.18" stroke-width="1.2"/>
        <path d="M192 98 a24 24 0 1 1 -10 -19 l-10 19 z" fill="#17383E" opacity="0.85"/>
        <path d="M40 34 a18 18 0 1 1 8 15 l-8 -15 z" fill="#16353B" opacity="0.8"/>
        <g transform="translate(108,66) rotate(-18)">
          <path d="M22 0 Q6 -11 -10 -5 Q-22 -2 -30 0 Q-22 2 -10 5 Q6 11 22 0 Z" fill="#FFE14D"/>
          <path d="M-28 0 Q-40 -12 -44 -8 Q-36 0 -44 8 Q-40 12 -28 0 Z" fill="#FFF7B8" opacity="0.9"/>
          <ellipse cx="4" cy="-9" rx="7" ry="4" transform="rotate(-35 4 -9)" fill="#FFF4A6" opacity="0.75"/>
          <ellipse cx="4" cy="9" rx="7" ry="4" transform="rotate(35 4 9)" fill="#FFF4A6" opacity="0.75"/>
          <circle cx="13" cy="-4.2" r="1.8" fill="#071A26"/>
          <circle cx="13" cy="4.2" r="1.8" fill="#071A26"/>
        </g>
        <g transform="translate(162,48) rotate(148) scale(0.76)">
          <path d="M22 0 Q6 -11 -10 -5 Q-22 -2 -30 0 Q-22 2 -10 5 Q6 11 22 0 Z" fill="#7CE4FF"/>
          <path d="M-28 0 Q-40 -12 -44 -8 Q-36 0 -44 8 Q-40 12 -28 0 Z" fill="#DDF9FF" opacity="0.9"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'laser',
    name: 'Neon Firefly',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Electric cyan-gold orb that pops into catchable sparks.',
    catAppeal: 'Delivers the thrill of a laser chase—plus a concrete pop & chime payoff to avoid frustration.',
    accent: '#C8FF3D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#0A0E17"/>
        <path d="M36 96 Q78 88 92 56 T152 46" fill="none" stroke="#5CE1FF" stroke-width="5" stroke-linecap="round" stroke-opacity="0.35"/>
        <path d="M74 78 Q92 56 152 46" fill="none" stroke="#FFE94A" stroke-width="2.6" stroke-linecap="round" stroke-opacity="0.8"/>
        <circle cx="152" cy="46" r="24" fill="#FFE94A" opacity="0.22"/>
        <circle cx="152" cy="46" r="14" fill="#5CE1FF" opacity="0.65"/>
        <circle cx="152" cy="46" r="7" fill="#FFFFFF"/>
        <circle cx="182" cy="78" r="5" fill="#FFE94A" opacity="0.85"/>
        <circle cx="196" cy="64" r="3" fill="#C8FF3D" opacity="0.7"/>
        <circle cx="170" cy="92" r="3.5" fill="#5CE1FF" opacity="0.75"/>
      </svg>
    `,
  },
  {
    id: 'bugs',
    name: 'Cricket Swarm',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Chartreuse beetles skittering in and out of rustling leaves.',
    catAppeal: 'Erratic start-stop insect darts and rapid leg motion trigger instant feline ambush focus.',
    accent: '#D4FF3D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#0C1812"/>
        <path d="M22 104 Q56 64 98 92 Q58 118 22 104 Z" fill="#1B3526"/>
        <path d="M168 38 Q194 12 226 30 Q204 62 168 38 Z" fill="#1B3526"/>
        <g transform="translate(114,58) rotate(22)">
          <path d="M-8 -8 L-16 -16 M0 -9 L0 -18 M8 -8 L16 -16 M-8 8 L-16 16 M0 9 L0 18 M8 8 L16 16" stroke="#D4FF3D" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="0" cy="0" rx="14" ry="8.5" fill="#D4FF3D"/>
          <circle cx="12" cy="0" r="5" fill="#F2FF9E"/>
          <path d="M16 -2 L28 -10 M16 2 L28 10" stroke="#F2FF9E" stroke-width="1.3" fill="none"/>
        </g>
        <g transform="translate(168,88) rotate(-145) scale(0.85)">
          <path d="M-8 -8 L-16 -16 M0 -9 L0 -18 M8 -8 L16 -16 M-8 8 L-16 16 M0 9 L0 18 M8 8 L16 16" stroke="#38B6FF" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="0" cy="0" rx="14" ry="8.5" fill="#38B6FF"/>
          <circle cx="12" cy="0" r="5" fill="#A6E4FF"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'ribbon',
    name: 'Feather Ribbon',
    category: 'active',
    categoryLabel: 'Active Hunt',
    tagline: 'Flowing silk wand tipped with fluttering blue & gold feathers.',
    catAppeal: 'Mimics the sweeping, teasing arc of a real feather wand—pausing just long enough to pounce.',
    accent: '#2EB8FF',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#11131B"/>
        <path d="M14 96 C62 110, 74 28, 130 56 S176 92, 184 58" fill="none" stroke="#2EB8FF" stroke-width="9" stroke-linecap="round" stroke-opacity="0.9"/>
        <path d="M14 96 C62 110, 74 28, 130 56 S176 92, 184 58" fill="none" stroke="#FFE14D" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="10 8"/>
        <g transform="translate(184,58)">
          <ellipse cx="14" cy="-12" rx="16" ry="6" transform="rotate(-38 14 -12)" fill="#FFE44D"/>
          <ellipse cx="18" cy="2" rx="17" ry="6" transform="rotate(6 18 2)" fill="#5CE1FF"/>
          <ellipse cx="10" cy="14" rx="14" ry="5" transform="rotate(42 10 14)" fill="#FFFFFF"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'butterfly',
    name: 'Butterfly Meadow',
    category: 'calm',
    categoryLabel: 'Calm Sensory',
    tagline: 'Flapping blue-morpho and lemon butterflies over dusk pollen.',
    catAppeal: 'Softer figure-8 glides and gentle landings invite watching, head-tilting, and light paw bats.',
    accent: '#47C6FF',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#0C1628"/>
        <circle cx="48" cy="96" r="2.2" fill="#FFEE63" opacity="0.5"/>
        <circle cx="192" cy="40" r="3" fill="#47C6FF" opacity="0.4"/>
        <circle cx="164" cy="108" r="2.5" fill="#FFFFFF" opacity="0.35"/>
        <g transform="translate(96,62) rotate(-18)">
          <ellipse cx="-12" cy="-8" rx="16" ry="11" transform="rotate(-24 -12 -8)" fill="#47C6FF"/>
          <ellipse cx="12" cy="-8" rx="16" ry="11" transform="rotate(24 12 -8)" fill="#47C6FF"/>
          <ellipse cx="-9" cy="9" rx="11" ry="8" transform="rotate(20 -9 9)" fill="#AEEBFF"/>
          <ellipse cx="9" cy="9" rx="11" ry="8" transform="rotate(-20 9 9)" fill="#AEEBFF"/>
          <ellipse cx="0" cy="2" rx="3.2" ry="13" fill="#FFFFFF"/>
        </g>
        <g transform="translate(166,76) rotate(22) scale(0.76)">
          <ellipse cx="-12" cy="-8" rx="16" ry="11" transform="rotate(-24 -12 -8)" fill="#FFEE63"/>
          <ellipse cx="12" cy="-8" rx="16" ry="11" transform="rotate(24 12 -8)" fill="#FFEE63"/>
          <ellipse cx="-9" cy="9" rx="11" ry="8" transform="rotate(20 -9 9)" fill="#FFF8B8"/>
          <ellipse cx="9" cy="9" rx="11" ry="8" transform="rotate(-20 9 9)" fill="#FFF8B8"/>
          <ellipse cx="0" cy="2" rx="3.2" ry="13" fill="#FFFFFF"/>
        </g>
      </svg>
    `,
  },
  {
    id: 'peekaboo',
    name: 'Peek-a-Boo Burrows',
    category: 'calm',
    categoryLabel: 'Calm Sensory',
    tagline: 'Playful eyes, ears, and twitching tails popping from cozy holes.',
    catAppeal: 'Taps directly into cats’ love of watching prey partially hidden and about to emerge.',
    accent: '#FFE44D',
    previewSvg: `
      <svg viewBox="0 0 240 135" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="240" height="135" fill="#10151D"/>
        <ellipse cx="64" cy="48" rx="28" ry="15" fill="#06080C" stroke="#222C3A" stroke-width="2"/>
        <ellipse cx="176" cy="48" rx="28" ry="15" fill="#06080C" stroke="#222C3A" stroke-width="2"/>
        <ellipse cx="120" cy="94" rx="32" ry="17" fill="#06080C" stroke="#222C3A" stroke-width="2"/>
        <g transform="translate(64,46)">
          <circle cx="-11" cy="-14" r="7" fill="#2EB8FF"/>
          <circle cx="11" cy="-14" r="7" fill="#2EB8FF"/>
          <ellipse cx="0" cy="-4" rx="14" ry="11" fill="#FFE44D"/>
          <circle cx="-5" cy="-6" r="2.2" fill="#0B1017"/>
          <circle cx="5" cy="-6" r="2.2" fill="#0B1017"/>
        </g>
        <path d="M122 94 Q138 72 128 58" fill="none" stroke="#5CE1FF" stroke-width="6" stroke-linecap="round"/>
      </svg>
    `,
  },
];

export const GAME_MAP = Object.fromEntries(GAMES.map((g) => [g.id, g]));

export const ANTI_BOREDOM_IDS = ['fly', 'string', 'tissue', 'sunbeam', 'window'];
export const WORM_FAVORITE_IDS = ['worms', 'peekaboo', 'rug', 'bubbles', 'ribbon'];

export const DEFAULT_SETTINGS = {
  players: 2, // 1 or 2 cats on one screen
  shuffleMinutes: 2, // 0 = off, else 0.5 (30s), 1, 2, 3, 5
  soundMode: 'full', // 'off' | 'gentle' | 'full'
  soundSource: 'mix', // 'synth' | 'mix' | 'custom'
  stereoPanning: true, // Left/Right directional audio matching prey X position
  volume: 0.7, // 0..1
  speed: 'natural', // 'chill' | 'natural' | 'zoomies'
  sensitivity: 'forgiving', // 'forgiving' | 'standard'
  sessionMode: 'timed', // 'continuous' | 'timed'
  windDownMinutes: 10, // positive integer 1..180 used when sessionMode === 'timed'
  haptics: true,
  enabledGames: GAMES.map((g) => g.id),

  // Anti-Boredom game appearance & physics options
  flySurface: 'white', // 'white' | 'parchment' | 'slate'
  flyPrey: 'housefly', // 'housefly' | 'ant' | 'dot'
  stringSurface: 'light', // 'light' | 'dark'
  stringStyle: 'shoelace', // 'shoelace' | 'yarn'
  windowTime: 'day', // 'day' | 'dusk'

  // Physical-Hybrid Tissue Paper options
  tissueMic: true,
  tissueAccel: true,
  tissueBuzz: true,
  tissueSensitivity: 'medium', // 'low' | 'medium' | 'high'

  // Front-Camera Hover & Stalk / AR Mirror options
  cameraMode: 'off', // 'off' | 'hover' | 'redlight' | 'mirror'
  cameraSensitivity: 'medium', // 'low' | 'medium' | 'high'

  // Human Puppet Mode options
  puppetMode: 'off', // 'off' | 'trackpad' | 'remote'
};
