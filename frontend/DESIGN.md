# ToneSwap Design System

## What ToneSwap is, for design purposes

A tool that fixes an email before you hit Send, for people who write email
all day. The interface should feel like a well-made work tool: quiet, fast,
legible, and specific to email. It should never feel like a template or a toy.

## Principles

1. **Two expressive elements, both from the product: the redline and the live agent.**
   The agent at work (steps lighting up in `live` green, the rewrite streaming
   into the email) is what makes the product feel alive; the redline is what
   it leaves behind.
   **The redline.** Edits shown as tracked changes
   (deletions struck through in redline red, insertions underlined) are the
   product's signature. They come straight from what ToneSwap does. Everything
   around them stays quiet.
2. **Neutral everything else.** No decorative colour. Hierarchy comes from
   weight, size and space, not from accents.
3. **One primary action per view.** Ink button (black on light, near-white on
   dark). Everything else is secondary or quiet.
4. **Plain words.** Say what something does. Buttons name the action ("Start
   your free trial", "Subscribe for $79 a year"), never "Submit" or "Learn more".
   Sentence case. No em or en dashes in user-facing text.
5. **Motion answers the user.** Opening, expanding, confirming. No entrance
   animations on page load, no fade-and-slide on every section.

## Colour

**Dark-first**: new visitors get the dark theme; a choice made with the
toggle is remembered (`ThemeContext`, and the pre-paint script in
`index.html`). The landing headline uses `text-hero` (68px) on desktop.

Theme tokens only (`src/index.css`, `tailwind.config.js`). Never hardcode hex
in components.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #FFFFFF | #0F1011 | Page |
| `surface` | #FFFFFF | #161718 | Raised panels (always with a border) |
| `surface-hover` | #F7F7F8 | #1C1D1F | Hover fill, segmented control track |
| `txt` | #0B0C0D | #F7F8F8 | Text, primary buttons |
| `muted` | #6B6F76 | #8A8F98 | Secondary text |
| `bdr` | #E6E6E8 | #232529 | Borders, dividers |
| `bdr-strong` | #D4D4D8 | #2E3136 | Emphasised borders (the primary panel) |
| `redline` | #B3402F | #D4573F | Deletions in tracked changes, and the strike in the logo. Nothing else. |
| `live` | #109E5E | #34D686 | The agent while it is working: the active step, the streaming caret, the scan line, the "Agent is editing" tag. Never at rest, never decoration. |

Text opacity steps on `txt`: 100 (primary), 80 (body on a panel), 70 (quiet
buttons). Use `muted` instead of lower opacities.

No accent colour, no warm or tinted greys, no grain overlay, no gradients.
Status colours (success, error) come from the semantic meaning only, never as
decoration.

## Typography

One family: **Schibsted Grotesk** (SIL OFL, self-hosted from
`src/assets/fonts`, variable 400 to 900, preloaded for returning visitors
only). It was drawn for a news publisher, so it is built for text-heavy
screens.

- No serif. No monospace, including for small labels and numbers (use
  `tabular-nums` for figures).
- No all-caps labels and no eyebrow labels above headings.
- Weights: 400 body, 500 interface text and emphasis, 600 headings and prices.

### Scale

Use these classes. Never `text-[Npx]`.

| Class | Size / line | Use |
|---|---|---|
| `text-caption` | 12 / 16 | Fine print under buttons, meta |
| `text-small` | 14 / 20 | Interface text, lists, secondary copy |
| `text-body` | 16 / 26 | Reading text, form inputs |
| `text-title` | 20 / 28 | Section and panel headings |
| `text-heading` | 28 / 34 | Page headings on mobile |
| `text-display` | 44 / 48 | Page headings on desktop, prices |

Reading text stays under about 75 characters per line (`max-w-prose`).

## Shape and space

- Radius: `rounded-lg` (8px) for panels, `rounded-md` (6px) for buttons and
  inputs, `rounded` (4px) inside controls. Not zero, not pill.
- No shadows for elevation. Panels are a border, optionally on `surface`.
- Spacing on the 4px grid. Sections are separated by space (`mt-20`), not by
  stacked horizontal rules.
- Page width `max-w-5xl`. Side padding 16px on phones (`px-4`), 32px from `sm`.
- Two-column sections use `md:grid-cols-[2fr_3fr]`: heading and context on the
  left, content on the right. Left-aligned throughout.

## Logo

The mark: a struck line over its replacement, with a cursor after it. A
sentence, swapped. The wordmark is "ToneSwap" in the sans, semibold.

**Construction.** A 32-unit grid. Every edge sits on an even unit, so the
mark lands on whole pixels at 16, 32 and 64 px and stays sharp in a tab.

| Part | Geometry (32 grid) | Fill |
|---|---|---|
| Tile | Smooth-cornered square (squircle), full 32 | text colour |
| Struck line | x 6, y 8, 20 x 6, radius 1.5 | page colour at 20% |
| Strike | x 6, y 10, 20 x 2, square ends | redline |
| New line | x 6, y 18, 12 x 6, radius 1.5 | page colour |
| Cursor | x 20, y 16, 2 x 10, radius 1 | page colour |

Rules that keep it looking designed rather than drawn:
- The strike is exactly as wide as the line it strikes. It never overhangs.
- Lines have a small radius so they read as text, never full pill ends.
- The cursor is thin (a third of the line height). A thick cursor turns the
  mark into a toggle or a battery.
- The struck line is a faint fill, not a see-through layer: at 20% it still
  reads at 16 px.
- The tile is the text colour and the strokes the page colour, so it inverts
  cleanly between themes. The static icons use the dark tile, with a 0.5-unit
  hairline edge (#2A2C31) so it doesn't vanish on dark browser tabs.

**Sources.** One drawing, two files:
- `public/favicon.svg`: the 32-unit master (32 px and up).
- `brand/mark-16.svg`: the same shapes halved and placed by hand on the 16 px
  grid, square corners, no hairline. Shrinking the master to 16 px blurs it.

`generate-icon.mjs` renders every PNG and builds `favicon.ico` from real 16,
32 and 48 px renders. Inline copies, which must use the same geometry:
`src/components/ui/Logo.tsx` (nav, footer, auth; `markOnly` for the mark
alone), `og-image.html` and `backend/app/services/pages.py`.
After a change, run `node generate-icon.mjs`, re-render
`og-image.png`, and bump the icon and og-image cache versions in `index.html`
(and `OG_IMAGE_VERSION` in `backend/app/main.py`).

## Components (`src/components/ui/`)

- **`Button` / `ButtonLink`**: `variant` primary, secondary or quiet; `size` md
  (40px) or lg (48px). Visible focus ring. No icons or arrows appended to
  labels.
- **`SegmentedControl`**: one choice between 2 or 3 options, as a radio group
  with arrow-key support. Optional short hint ("Save $40").
- **`Redline`**: tracked changes from parts (`string`, `{ del }`, `{ ins }`),
  rendered as `<del>` and `<ins>`.

New code uses `Button`, not the `.btn-primary` and `.btn-ghost` classes in
`index.css`.

Lists: a small dot marker, not check icons.

## The workspace (dashboard)

Where signed-in people work (`components/workspace/Workspace.tsx`). One
document: paste a draft, pick an action, optionally tell the agent anything
else, Rewrite (Cmd or Ctrl Enter). The
rewrite replaces the draft in place as tracked changes, with Copy, Keep
editing, Undo and Show or Hide changes. Beside it the agent column shows only
real work: how the draft reads (in the browser), the rewrite and its real
time, the voice check, and the model's own notes on what changed. Live green
appears only while it works. Nothing else competes on the page: no
checklist, banners, examples grid or pricing. Add an action only when usage
shows people need it.

## The agent workspace (landing)

The agent works inside a realistic compose window (window bar, To, Subject),
editing the email in place, with a side panel: each step with its timing and
one-line finding, then "what changed" measured (tone, length, voice match,
edit count). When done, the live colour goes away and the action bar offers
Accept changes, Show or hide changes, and next steps. On the landing page it
replays `DEMO_RUN`. Everything the panel shows must be something the real
agent returns.

## What not to build

- Accenting one word of a headline in italic, colour or a different face.
- Uppercase tracked micro-labels, monospace data labels, `A · B · C` meta lines.
- Identical rounded cards with grey shadows; gradient washes.
- Fade-in or slide-up on every section; hover animations on every card.
- `→` on buttons and links.
- Stat strips (big number, tiny label).
