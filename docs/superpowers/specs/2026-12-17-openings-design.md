# /openings/: chess opening reference (phase 1)

Date: 2026-12-17. Status: draft for Moritz's review.

## Intent

Moritz wants to learn and study chess openings until he plays a set of them confidently with both colours. Starting point is his own Google Slides deck "Chess Openings" (15 slides, 13 openings drawn as move trees with short plan notes). The page lives on vexury.dev as a personal tool, like the show tracker.

Two modes are planned on the same data:

1. **Reference (this spec).** A board you move on freely; the page always names the opening and variation of the current position, shows Moritz's tree for that opening and explains the current node.
2. **Trainer (later, own spec).** The page plays one side of a line, Moritz finds his moves, shaky lines come back more often. Progress lives in the browser. This spec only fixes what the trainer will need from phase 1 (stable node ids, see Data).

## Goals

- Recognise the opening and variation of any position reached on the board, including transpositions, for every opening in the Lichess opening list, not only Moritz's 13.
- Show Moritz's 13 openings as navigable trees with variation names and his plan notes, coupled to the board.
- Explain each important node: the idea of the move, what White wants, what Black wants, what to watch out for.
- Success: Moritz plays the main lines of his 13 openings to about move 8 to 12 without thinking and knows the plan for each.

## Non-goals and anti-goals

- No engine evaluation, no game database, no move statistics. This is not an explorer like chess.com or Lichess.
- No play against a computer beyond replaying prepared lines (trainer, later).
- No accounts, no backend.
- Anti-goal: a wrong move, branch, name or explanation. Moritz reviews each opening as a whole (moves, branches, names, notes, explanations) before it goes live; an unreviewed opening does not appear on the page.
- No portfolio project card on `/projects/` (personal tool, decided 2026-12-17).

## Constraints

- Eleventy 3 static site on GitHub Pages, push to `main` deploys. Work on a branch.
- One dark "console void" world (DESIGN.md): glass panels on 1px hairlines, Jost for UI and prose, Inconsolata only for moves and codes, amber `#FFA833` only for the selected object, the focus ring and the primary action. All CSS in `src/css/style.css` through variables. Icons are inline SVG, never glyph characters.
- Scripts are bundled by esbuild in the `eleventy.before` hook (`.eleventy.js`, add `src/scripts/openings.js` to `entryPoints`). Animation with GSAP from the `gsap` npm package (Draggable, Flip, ScrollTo are already used elsewhere).
- Content stays readable without JS (site rule).
- English page copy. New prose goes through the `voice` and `humanizer` skills, no em dashes.
- Licences: chess.js (BSD-2), Lichess opening list (CC0), Merida pieces (GPLv2+, Armando Hernandez Marroquin). Merida ships as separate SVG files under `src/images/pieces/merida/` with its licence text next to them and an attribution line on the page; never inlined into the JS bundle.

## Approaches (decided 2026-12-17)

**Layout.** Three options were mocked up: (A) study desk with index, board, explanation; (B) the opening as a branching tree like the slides; (C) board plus reading column with a list of named continuations. Picked: **A on top with B's tree full width underneath.** A alone only shows one step ahead, but Moritz thinks of an opening as a whole tree, which is how he drew the slides. C is the explorer approach he does not want.

**Board.** (a) own board built on chess.js with GSAP Draggable and Flip, (b) chessground (Lichess's board, GPL-3, own animation system), (c) cm-chessboard (MIT, SVG, no GSAP). Picked: **(a) own board.** Full control over the look and one animation language with the tree; costs the most code (drag, click-to-move, promotion, flip, keyboard).

**Content format.** (a) one PGN file per opening, variations in parentheses, notes in `{}` comments, editable by hand or exported from a Lichess study; (b) one JSON tree per opening. Picked: **(a) PGN.** Standard format, compact, round-trips through Lichess studies; nested JSON with hundreds of moves is error-prone to edit by hand.

**Pieces.** Seven freely licensed Lichess sets were compared on the dark board. Picked: **Merida.** The non-commercial sets (Cardinal, Staunty, Maestro, California) are excluded because vexury.dev also advertises Moritz's business.

## Page

URL `/openings/`, source `src/openings.html`, script `src/scripts/openings.js`. Nav: a sub-link "openings" under projects, like "show tracker" (`src/_includes/site-nav.html`, the projects link is active on `/openings`).

### Desktop (from 1140px)

```
+--------------------------------------------------------------------------+
| index (210px)      | board (~500px)           | name + explanation       |
| [1.e4] [1.d4]      |                          | SICILIAN                 |
| Sicilian Defense B |                          | Najdorf Variation · B90  |
| French Defense   B |                          | 1.e4 c5 2.Nf3 d6 ... a6  |
| ...              W |                          | Idea / White wants /     |
|                    | [flip] [<] [>] [reset]   | Black wants / Watch out  |
+--------------------------------------------------------------------------+
| tree of the selected opening, full width, horizontal scroll              |
| 1.e4 - c5 -+- 2.Nf3 -+- d6 - [3.d4 cxd4 4.Nxd4 Nf6 5.Nc3] -+- a6 NAJDORF  |
|            |         ...                                    +- g6 DRAGON  |
+--------------------------------------------------------------------------+
```

The approved mockup is `.superpowers/brainstorm/304-1797469229/content/layout-v2.html` (local, not committed). Differences from the mockup: no "drill this line" button in phase 1; nav entry is a sub-link under projects, not top level; control icons are inline SVG.

- **Index.** Openings grouped by first move (chips `1.e4` / `1.d4`). Each row shows a `W` or `B` for the side the opening is named for. Selecting an opening resets the board to the start and shows its tree.
- **Board.** Drag a piece (GSAP Draggable) or click piece then target square. Moves animate with a short glide (GSAP), reduced motion moves instantly. Promotion offers a small piece picker. Buttons: flip, back, forward, reset. Keyboard: left/right arrows step back/forward along the current line, Home resets. Board orientation defaults to the side the selected opening is named for (`B` openings show Black at the bottom).
- **Name panel.** Header is the Lichess name of the position, split at the colon: family as the big name ("Sicilian Defense"), variation part below ("Najdorf Variation, English Attack"), ECO code in mono. Then the moves played so far (mono, current move in amber, clickable to jump back). Then the explanation of the current node if it has reviewed text.
- **Tree.** See Tree layout.

### Phone (below 640px)

Index becomes a select above the board. Board full width. Name panel under the board, explanation folded after its first paragraph. Tree becomes an indented list (each list row one compressed chain, names and fold counts as in the desktop tree). Between 640px and 1140px the index stays a select and board and name panel sit side by side, tree underneath.

### Without JS

The page renders each of the 13 openings server-side as text: name, summary notes, and the main lines with their names and explanations as a nested list. The JS replaces this with the interactive desk.

## Recognition behaviour

- **Naming.** The Lichess list is the only authority for the header name. Lookup follows the dataset's own rule: from the current position, walk back along the moves played until a position with a name is found. Positions are matched by key, not by move order, so transpositions are recognised.
- **Start position.** Header reads "Starting position", the tree of the selected opening is shown with nothing highlighted.
- **Automatic switch.** After every move the page checks which of Moritz's openings contain the current position (by key, anywhere in the tree). If the selected opening contains it, nothing switches. Otherwise the opening with the deepest matching node becomes selected; index, tree and orientation follow, the board keeps its position. On a tie (for example 1.e4 e5, shared by Ruy López, Italian, Scotch, Vienna, King's Gambit) the selected opening stays if it matches, else the first in index order. Orientation switches only when the user has not flipped manually since the last reset.
- **Leaving the tree.** When a move leads to a position not in the selected tree, the tree keeps the highlighted path up to the last matching node and marks it "left your tree after 6.h3". The header still shows the Lichess name. The explanation panel shows the notes of the last matching node, labelled with that node's move.
- **Back into the tree.** If a later move or a transposition reaches a node of the tree again, the path highlight resumes there.

## Tree layout

Automatic layout, no hand positioning:

- Left to right, one column per ply, branches ordered as in the PGN (main line first).
- **Chain compression.** A run of single-child nodes without name or note collapses into one node labelled with its moves ("3.d4 cxd4 4.Nxd4 Nf6 5.Nc3"). Clicking it jumps to its last move.
- **Labels.** A node with a name shows it in tracked uppercase to its right, a node with a summary note shows the note under the name in dim light text (one line, truncated with the full text in the explanation panel).
- **Folding.** By default a branch is shown down to its second level of names (for example Open, then Najdorf / Dragon / Taimanov, as in the approved mockup); anything below folds into a "+n" marker on the named node (n = moves in the folded subtree). The path to the current node is always unfolded. "Expand all" unfolds everything.
- **Transpositions.** When two nodes in one tree reach the same position, the later one draws a dashed link to the earlier one, like the dashed arrows in the slides.
- **Current node.** Amber edge on the node, amber path from the root. The tree scrolls horizontally to keep the current node in view (GSAP ScrollTo).
- Large trees (Caro-Kann, Ruy López) must stay usable at default fold. The builder verifies this with the real Caro-Kann PGN at 1440 and 1920 widths.

## Data

### Opening content: `src/openings/*.pgn`

One PGN file per opening, one game per file, main line first, variations in parentheses. Header tags: `[Opening "Sicilian Defense"]`, `[Side "Black"]` (side it is named for), `[Group "e4"]`, `[Order "1"]`, `[Summary "unbalanced games; both sides can attack; play it when you need a win"]`.

Comments use labelled parts, one label per sentence group, so a comment survives a Lichess study export (Lichess keeps `{}` text and only adds its own `[%cal ...]` / `[%csl ...]` tags, which the build strips):

```
5... a6 { Name: Najdorf. Note: counterplay on the queenside, complex game.
Idea: a6 keeps Nb5 and Bb5 out and prepares b5.
White: Be3, f3, Qd2, O-O-O and a kingside pawn storm.
Black: b5-b4 against the c3 knight, pressure on the c-file and e4.
Watch: 6.Bg5 e6 7.f4 Qb6 is the Poisoned Pawn. }
```

- `Name:` short label for the tree (the header name comes from Lichess).
- `Note:` one-line summary shown in the tree, taken from the slides where they have one.
- `Idea:`, `White:`, `Black:`, `Watch:` the explanation panel sections; any may be missing.
- Review state lives in the file header, not per node: `[Status "draft"]` or `[Status "reviewed"]`. Only reviewed openings appear in the index, the tree data, the no-JS fallback and the automatic switch. Draft openings are visible in the local dev server with a "draft" marker in the index, so Moritz can review them in place. The build prints which openings are still drafts. Recognition by Lichess name is unaffected: it works for every position regardless of review state.

### Build step

At build time (Eleventy data file `src/_data/openings.js`):

- Parse each PGN with a parser that keeps variations and comments. Note: chess.js `loadPgn` replays only the main line and drops variations, so the parse uses a separate PGN parser (for example `@mliebelt/pgn-parser`, Apache-2.0) or a small own tokenizer; the builder picks. Every move is replayed with chess.js; an illegal move fails the build with file and move.
- Output per opening: metadata (including `status`) plus a node list `{ id, parent, san, ply, key, name, note, idea, white, black, watch }`. "Local dev server" means `eleventy --serve`; the production build (`npm run build`, GitHub Actions) drops draft openings entirely.
- **Node id** is the SAN path from the start ("e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"). It survives edits to comments and to other branches, so the trainer can store progress per id.
- **Position key** is FEN without the halfmove and fullmove fields, with the en passant square only when a legal en passant capture exists (the dataset's EPD convention). One shared function `positionKey(chess)` in `src/scripts/openings/key.js` is used by the build and the browser, so they cannot diverge. The builder checks what chess.js's `fen()` does with the en passant field and normalises if needed.
- The tree data for all 13 openings is inlined into the page as JSON (small).

### Name table

- The five TSV files from github.com/lichess-org/chess-openings (`a.tsv` to `e.tsv`, about 3,900 lines, CC0) are vendored into `data/chess-openings/` with their README; no network access at build time.
- The build replays each PGN with chess.js and writes `_site/openings/names.json`, a map from position key to `[eco, name]`. Where several lines lead to one key, the dataset's first entry wins. About 300 to 400 KB raw; loaded once with `fetch` after the page is interactive, not bundled. Until it has loaded, the header shows the name from Moritz's tree if the node has one.
- To update: replace the TSVs, rebuild.

## Content

Source deck: Moritz's Google Slides "Chess Openings" (location in the repo's local notes, not committed because the repo is public). Export it as PDF and render the pages; the plain-text export loses the tree structure. Slide notes are already English.

The deck holds 12 openings plus a started Queen's Indian. Builder's call (2026-12-17): Queen's Indian becomes its own opening file in the `d4` group, which makes the 13 used throughout this spec (11 under 1.e4, Nimzo-Indian and Queen's Indian under 1.d4). Slides 1, 2 and 14 are the title and the "1. e4" / "1. d4" dividers.

Moritz wants all 13 openings. Content is transcribed from the slides into PGN, completed with standard theory, written as explanation drafts, and reviewed by Moritz opening by opening. Order: Sicilian first (validates the pipeline), then the rest.

**Depth (decided 2026-12-17).** Extend the branches Moritz drew to about move 10, and add only the White or Black replies he will certainly meet in his games that the slides lack (for example 3.Bb5+ in the Open Sicilian). No further sidelines; they get added later when he finds gaps in his games. Trees stay about the size of the slides.

**Release (decided 2026-12-17).** Development on a branch. The page goes live (merge to `main`) once the page works and the Sicilian is reviewed. Every further opening goes live on its own once Moritz has reviewed it, by flipping its `Status` to `reviewed` and pushing.

The deck as found (slides rendered 2026-12-17):

| Slide | Opening | State |
|---|---|---|
| 3 | Sicilian | complete tree: Open (d6 to Najdorf/Dragon, Nc6, e6 to Taimanov), Alapin, Closed |
| 4 | French | tree with Tarrasch, Winawer, Classical, Advance, Exchange, KIA, Chigorin |
| 5 | Pirc | complete: Austrian, 150 Attack, Classical, Byrne, g3 line labelled "Sveshnikov" |
| 6 | Ruy López | Closed, Berlin, Anti-Berlin, Exchange, Open, Schliemann, Marshall |
| 7 | Italian | Giuoco Piano/Pianissimo, Evans Gambit, Two Knights to Fried Liver/Traxler |
| 8 | Caro-Kann | largest tree: Classical, Karpov, Bronstein-Larsen, Tartakower, Fantasy, Advance (Shirov, Tal, Short), Exchange, Panov, Two Knights |
| 9 | Scandinavian | short tree (Qa5, Qd6, Qd8, Nf6 lines) |
| 10 | Alekhine | Modern, Exchange, Four Pawns |
| 11 | King's Gambit | unfinished: Accepted (Kieseritzky-like g5 line), Fischer, Falkbeer, Bc5; contains leftover Alekhine boxes (c4 Nb6, Four Pawns, Exchange) |
| 12 | Scotch | empty (only 1.e4 e5 2.Nf3 Nc6 and placeholders) |
| 13 | Vienna | empty (1.e4 e5 and placeholders, an f4 exf4 stub) |
| 15 | Nimzo-Indian | moves for Rubinstein, Hübner, Classical, 3 Knights, Kmoch, Sämisch; Queen's Indian started (Nf3 b6 g3 Bb7); summary notes copied from the Scandinavian slide |

Deviations the builder makes and lists for Moritz in the content review:

- King's Gambit: leftover Alekhine boxes removed; tree completed.
- Scotch and Vienna: written from scratch to the depth of the other openings.
- Nimzo-Indian: summary notes replaced. Queen's Indian completed as its own opening.
- Slide names that differ from the Lichess name for the same position (for example Pirc "Sveshnikov", French "Chigorin") are listed; the tree keeps Moritz's label only if he confirms it.
- Slide boxes with alternatives ("Nc6 / e6", "Nf3 / g3") become separate variations.

Known gap, not in scope: against 1.d4 only the Nimzo/Queen's Indian complex is covered; nothing against 2.Nf3, London or Catalan. Adding them later is new PGN files only.

## States

- Loading: board and tree render from inlined data immediately; names fall back to tree names until `names.json` arrives. If the fetch fails, header shows tree names or "Unknown position", no error banner.
- Illegal drop: piece glides back.
- Game end positions (mate, stalemate) are unlikely in openings; the board simply allows no further moves.
- Reduced motion: no glides, no scroll animation, instant highlight.

## Look

Within DESIGN.md. Open and to be approved by Moritz before the board is built: **board square colours** with the Merida set (the dark squares of the first mockup made black pieces vanish; the piece comparison used lighter blue-grey squares). The builder shows two or three square palettes with Merida as a throwaway prototype and waits for his pick. Last-move squares use a neutral inset edge, the selected piece and the current node use amber.

## Left to the builder

- The PGN parser choice and the exact tree layout algorithm (within the rules above).
- Click-to-move details (legal target dots, deselect behaviour).
- How the "left your tree" marker is drawn.
- Exact breakpoints between 640 and 1140.

## Trainer hooks (phase 2, not built now)

- Node ids as defined above.
- `Side` tag per opening and per-node ply, so the trainer knows whose move it is.
- A "drill" entry point will appear next to the board controls in phase 2; nothing ships for it now.
