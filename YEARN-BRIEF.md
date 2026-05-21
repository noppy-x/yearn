# Yearn — Design & Build Brief

> Dark romantasy AI story generator. Built for ElevenHacks Hackathon #8 (Stripe sponsor).

---

## Hackathon Context

- **Event:** ElevenHacks — 11-week online hackathon series by ElevenLabs
- **Week 8 sponsor:** Stripe
- **Challenge:** "Build something people will actually pay for using Stripe and ElevenLabs, then submit a high-quality viral-style video."
- **Judging:** Creativity & originality, execution quality, advanced ElevenLabs API use, clear monetization path
- **Deadline:** Week of May 28, 2026

---

## Product Concept

User selects an **archetype** + **tropes** + optional **free-text detail** → a dark romantasy story generates as styled text narrated by ElevenLabs TTS → Stripe paywall gates the full story after a free preview.

### Key Decisions

- **Genre:** Dark romantasy — fae courts, gothic fairytale, witch/warlock aesthetics
- **Output:** Reading + listening simultaneously. Text on screen + narration. Audio is the hero, text is the accessibility layer.
- **Narrator voice:** Third-person cinematic (audiobook style)
- **Story length:** ~1,500–2,000 words so the free preview is a genuine tease
- **Monetization:** First 1–3 min narration free → Stripe paywall at a dramatically timed mid-tension moment → unlock full story (€2.49 one-time) or subscription (€7.99/month unlimited)

---

## Visual Identity

### Typography
- **Headings:** Playfair Display (serif) — bold + italic variants
- **Body:** Inter (sans-serif) — weights 300 (light) and 400 (regular)

### Color Palette
| Token | Hex | Usage |
|-------|-----|-------|
| `--base` | `#0e0c0b` | Page background |
| `--cream` | `#e2d9cf` | Primary text |
| `--cream-light` | `#f0e8e0` | Headings, emphasis |
| `--crimson` | `#b82c1e` | Accent, CTAs, selection states |
| `--crimson-dark` | `#9a2418` | Hover states |
| `--warm-mid` | `#7a6a5e` | Secondary text, italic headings |
| `--warm-dim` | `#4a3a30` | Tertiary text, descriptions |
| `--warm-muted` | `#2e2318` | Borders, dividers |
| `--surface` | `#131110` | Card/input backgrounds |
| `--surface-sel` | `#150e0c` | Selected card backgrounds |

### Aesthetic
- Dark botanical / editorial mood
- Ornamental fleuron (❧) as subtle decorative motif
- No red used for "deal" or "status" signals — crimson is reserved for romance/desire/action
- Image filters: `brightness(0.82) contrast(1.05) saturate(0.9)` on archetype cards; `brightness(0.55) saturate(0.85)` on cover images

---

## Image Assets

All images are AI-generated portraits. Place in `images/` folder.

| Filename | Archetype | Description |
|----------|-----------|-------------|
| `bg.png` | — | Dark smoke/ember abstract. Used as hero screen full-bleed background. |
| `fae-lord.png` | The Fae Lord | Rugged, battle-worn young man in armor |
| `cursed-prince.png` | The Cursed Prince | Blue-eyed young man, library background |
| `shadow-wraith.png` | The Shadow Wraith | White-haired, haunted figure |
| `dark-warlock.png` | The Dark Warlock | Red-eyed, dark-coat figure |
| `fallen-god.png` | The Fallen God | Scarred young man with black feathers |
| `immortal.png` | The Immortal | Silver-haired figure in ornate dark armor |

---

## UI Flow — 5 Screens

### Screen 0: Hero

- **Wordmark:** "Yearn." with crimson dot — Playfair Display, 15px, weight 700, letter-spacing 0.12em, uppercase
- **Background:** `bg.png` as full-bleed with gradient overlay (`rgba(14,12,11,0.4)` top → `rgba(14,12,11,0.2)` at 35% → `rgba(14,12,11,0.82)` at 75% → `#0e0c0b` at 100%)
- **Eyebrow:** "Dark romantasy · AI narrated" — 9px, letter-spacing 0.35em, uppercase, crimson
- **Hero title:** "Your story. / *His voice.* / Your longing." — Playfair Display, ~52–56px bold. "His voice." is italic weight 400 in a muted warm tone.
- **Decorative rule:** 32px wide, 1px, `#2e2218`
- **Subtitle:** "Choose your archetype, your tropes, and a whisper of detail. We write your dark romantasy — and narrate it, just for you." — Inter 14px light, `#5a4a40`, line-height 1.75, max-width 340px
- **CTA button:** "Begin your story" — crimson background, Playfair Display 11px bold, letter-spacing 0.22em, uppercase, padding 16px 52px
- **Footer:** "First 2 minutes free · No account needed" — 10px, `#2a1e18`

### Screen 1: Archetype Picker

- **Headline:** "Who holds / *the power?*" — 36px Playfair Display bold + italic
- **Subtext:** "Choose the archetype at the centre of your story."
- **Layout:** 3×2 grid (2 columns, 3 rows), 10px gap
- **Cards:** Each card has:
  - Portrait image in 3/4 aspect ratio with dark overlay gradient (bottom to top: `#150e0c` → transparent at 55%)
  - Checkmark badge (crimson circle, top-right) visible only when selected
  - Label below image: archetype name in Playfair Display 13px semibold italic
  - Border: 0.5px `#231c18`, crimson when selected
- **Interaction:** Single select. Tapping a card selects it (deselects others). Also updates the cover image on Screen 4.
- **CTA:** "Continue" — full-width crimson button

### Screen 2: Trope Picker

- **Headline:** "What does / *your heart crave?*"
- **Subtext:** "Choose up to three tropes. They'll shape the tension."
- **Layout:** Vertical list of 6 trope rows, 8px gap
- **Each row contains:**
  - Icon area (44×44px, rounded, with thematic emoji/icon)
  - Trope name (Playfair Display 14px semibold italic)
  - Evocative description (Inter 12px light, dim color)
  - Circular checkbox on right (crimson fill + check when selected)
- **Tropes:**
  1. ⚔️ **Enemies to Lovers** — "Hatred that curdles into something far more dangerous."
  2. 👁 **He's Been Watching** — "She had no idea. He had always known."
  3. 🔒 **Forbidden Bargain** — "The price seemed small. It never is."
  4. ❤️ **Fated Mates** — "The universe chose. Neither of them asked."
  5. 🔥 **Slow Burn** — "Every almost-touch is its own kind of agony."
  6. 🛡 **Touch Her and Die** — "He is possessive in ways that should not feel like safety."
- **Interaction:** Multi-select, capped at 3. Tapping a 4th deselects the first.
- **CTA:** "Continue"

### Screen 3: Detail Input

- **Headline:** "One last / *whisper.*"
- **Subtext:** "Add a detail — or leave it to fate."
- **Summary box:** Bordered container showing selected archetype + tropes as pill chips (Playfair italic 11px). Updates dynamically based on Screens 1 and 2 selections.
- **Textarea:** Placeholder text: "she doesn't know he's been watching her for centuries... he left a thornrose on her windowsill every new moon..."
  - Background: `#131110`, border 0.5px `#231c18`, rounded 6px, Inter 14px light, cream text
- **Hint:** "*The best stories begin with the things you can't say out loud.*" — Playfair italic 12px, very dim
- **CTA:** "Weave my story"

### Screen 4: Player / Story / Paywall

- **Cover area (260px tall):**
  - Selected archetype portrait as full-bleed with dark overlay
  - Tag line: "[Archetype] · [Trope 1] · [Trope 2]" — 9px uppercase crimson
  - Story title: "The Court of *Unspoken Things*" — Playfair Display 28px bold, "Unspoken Things" in italic
  - Byline: "Generated for you · 14 min listen" — 11px dim

- **Story text area:**
  - Paragraphs in Inter 15px light, `#7a6a5e`, line-height 1.95
  - Key sentences in `<strong>` with `#c8b8a8` color, font-weight 400
  - Sample opening paragraphs (for mockup):
    > **She had been warned about the Fae Lord of the Thornwood.** Every elder in the village had carved that warning into her childhood like a scar — do not look at his court, do not accept his fruit, do not let his name rest too long on your tongue.
    >
    > **Maren had done all three before her seventeenth winter.**
    >
    > Now, a decade later, she stood at the border of his forest with a debt she had not made and a name she could not stop saying. The trees did not behave like trees. They leaned. They listened.
    >
    > She was not afraid. She was, however, **furious** — which her mother had always said amounted to the same thing.

- **Fade-to-paywall:** 60px gradient from transparent → `#0e0c0b` over the last paragraph

- **Paywall card:**
  - Eyebrow: "Your preview has ended" — 9px uppercase crimson
  - Title: "Don't leave her / at the border." — Playfair Display 24px bold italic
  - Subtitle: "Unlock the full 14-minute story and hear how this ends."
  - Primary button: "Unlock this story — €2.49" — full-width crimson
  - Alt text: "or €7.99 / month for unlimited stories"

- **Audio bar (sticky bottom):**
  - Progress row: timestamp left (1:52), progress track with crimson fill at 28%, timestamp right (14:00), "free preview" label
  - Controls: skip-back, -15s, play/pause (circled), +15s, skip-forward
  - All controls in warm dim tones, play button has border circle

---

## Navigation Logic

- `go(screenId)` function to show/hide screens
- Back buttons navigate to previous screen
- "New story" on Screen 4 goes back to Screen 0
- `pickArch(card, key, name)` — selects archetype card, updates cover image on Screen 4, updates summary chips on Screen 3
- `pickTrope(row)` — toggles trope selection, enforces max 3 cap
- `updateSummary()` — refreshes chip display on Screen 3 based on current archetype + trope selections

---

## Tech Stack (for actual build)

- **Frontend:** Single-page HTML/CSS/JS (or React if preferred) — mobile-first, dark theme
- **AI Story Generation:** Claude API (Sonnet) with a crafted system prompt for dark romantasy
- **Voice Narration:** ElevenLabs TTS API — select a deep, cinematic male voice
- **Payments:** Stripe Checkout for one-time (€2.49) and subscription (€7.99/mo)
- **Hosting:** Vercel or similar

---

## File Structure (suggested)

```
yearn/
├── YEARN-BRIEF.md        ← this file
├── images/
│   ├── bg.png
│   ├── fae-lord.png
│   ├── cursed-prince.png
│   ├── shadow-wraith.png
│   ├── dark-warlock.png
│   ├── fallen-god.png
│   └── immortal.png
├── index.html            ← main app (Claude Code builds this)
├── style.css
└── app.js
```

---

## Priority for Claude Code

1. **Build the full 5-screen interactive prototype** with real images loading from `images/` folder
2. Make all navigation, selection, and state logic work
3. Pixel-perfect visual execution matching the spec above
4. Responsive (mobile-first, but also looks good on desktop)
5. Smooth transitions between screens (subtle fades or slides)

After the prototype is solid, we'll layer in:
- Claude API for story generation
- ElevenLabs API for narration
- Stripe for payments
- Demo video capture
