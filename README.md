# Tic Tac Toe: Three in a row. Nothing else.

A small, fully playable tic-tac-toe site built as a design study in the visual language of **arc.net**.

## Why this DESIGN.md

I compared several playful candidates from the [OpenDesignMD library](https://opendesignmd.com), including `nothing.tech`, `clay.com`, and `posthog.com`, and chose **`arc.net`** ([DESIGN.md source](https://opendesignmd.com/designs/arc-net/)).

Tic-tac-toe is tiny, high-contrast, and a little nostalgic. Arc's system gives it the right character:

- **Electric blue and cream** is celebratory without being childish, and makes X and O read instantly.
- **Heavy soft display type** turns nine squares into a poster.
- **Monospace labels** add a technical, arcade-like counterpoint for scores, modes, and round numbers.
- **Grain, scallops, and wavy dividers** create a tactile, print-like surface instead of generic gradients and cards.
- The palette is only six colors, so the whole game stays coherent.

The original `DESIGN.md` is kept in this folder for reference. The design language is MIT licensed via OpenDesignMD.

## Play

Open `index.html` directly, or serve the folder locally:

```bash
cd tic-tac-toe
python -m http.server 4173
```

Then visit `http://localhost:4173`.

## Features

- **Two modes:** two players on one device, or play the house as X or O.
- **Side swapping:** take X or O at any time. If you take O, the house opens automatically. Your scores follow you across the swap.
- **Three house skill levels:** Easy (random), Sharp (win/block heuristics plus minimax), and Ruthless (full minimax; it does not lose).
- **Per-turn tempo clock:** every move is timed for its team. The board clock resets each turn, while the Tempo panel keeps each side's total, average per move, and a quicker-side verdict for the round.
- **Persistent scores** per mode, saved in `localStorage`.
- **Full keyboard support:** arrow keys move around the board, Enter or Space places a mark, `N` starts a new round.
- **Motion with restraint:** a drawn hero underline, scroll reveals, pointer parallax, a moving ticker, live square previews, a pulsing house-thinking state, a staggered win highlight, and confetti.
- **Reduced motion respected:** every animation collapses gracefully under `prefers-reduced-motion`.
- **Responsive layout:** board-first on desktop, stacked controls on mobile.
- **Accessible by design:** visible focus states, live turn announcements, labeled cells, a skip link, and semantic buttons rather than clickable divs.
- **Works offline:** after your first visit, the game shell is cached locally, so the board still opens with no connection. If your browser offers install, you can keep it on your home screen like an app — though honestly, it plays just as well in a tab.

## Project structure

```text
tic-tac-toe/
├── index.html      page and game board
├── styles.css      complete design system and responsive layout
├── script.js       game state, AI, scoring, animation, keyboard controls
├── favicon.svg     miniature board mark
├── og-image.png    title card shown when the game is shared
├── screenshot.jpg  a real game in progress (X center, house O answered)
├── icon-192.png    app icon, 192 px
├── icon-512.png    app icon, 512 px
├── apple-touch-icon.png  home-screen icon for iOS, 180 px
├── manifest.json   install metadata for browsers that offer it
├── sw.js           caches the game shell for offline visits
├── robots.txt      tells crawlers the whole page is fair game
├── sitemap.xml     lists the page (and its images) for search engines
├── DESIGN.md       original arc.net design spec (MIT)
└── README.md
```

## Design notes

### Type

| Role | DESIGN.md | Used here |
|---|---|---|
| Display | Marlin Soft-Extra Black / Marlin Soft Sq | **Gabarito** (Google Fonts) |
| Body | Inter | **Inter** |
| Labels | ABC Favorit Mono | **JetBrains Mono** |

Marlin and ABC Favorit are commercial families, so Gabarito and JetBrains Mono are used as close, freely available stand-ins. The weight relationships, comfortable display tracking, and monospace label role follow the spec.

### Palette

| Token | Value | Use |
|---|---|---|
| Electric blue | `#3B3BFF` | Hero, footer, accent, X |
| Deep indigo | `#1A1A8C` | Announcement bar, rules band, winning line |
| Cream | `#FFFEF0` | Game canvas, light display text |
| Ink | `#000000` | Body type, board grid, O |
| White | `#FFFFFF` | Headlines and primary buttons |
| Muted ink | `#6B6B8C` | Secondary copy and metadata |

### Signature details kept from the spec

- Grain-textured electric-blue surfaces (SVG noise blended into the background)
- Scalloped announcement edge and wavy section dividers
- Rounded-rectangle buttons with monospace uppercase labels
- Oversized display headlines with relaxed, readable tracking
- The circular "sticker" stamp in the hero
- Restrained palette with monospace metadata throughout

## Testing

- Tested in Chromium at desktop, tablet (768 px), and mobile (390 px) widths.
- Lighthouse: **100 Accessibility, 100 Best Practices, 100 SEO**, with no reported failures.
- AI verified for turn-taking, blocking, and minimax play at every skill level, as both X and O.
- Keyboard navigation, win, draw, mode switching, side swapping, reduced motion, and score persistence verified.
- Tempo clock verified per turn: pauses while the tab is hidden, waits for the board to enter view, resets each round, and matches the displayed totals and averages. The house's move delay is included in its recorded time.
- Scores migrate with the human when sides swap, so the scoreboard keeps following the player rather than the mark.

## Credits

- Design language adapted from **arc.net** via [OpenDesignMD](https://opendesignmd.com/designs/arc-net/).
- Fonts: [Gabarito](https://fonts.google.com/specimen/Gabarito), [Inter](https://fonts.google.com/specimen/Inter), [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono).
- This is an unofficial design study, not affiliated with Arc or The Browser Company.
