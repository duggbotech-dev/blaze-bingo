# CLAUDE.md: Blaze Bingo Desktop App

You are building **Blaze Bingo**, a lightweight, fully offline desktop bingo game for **Blaze**, a restaurant and bar in Lagos, Nigeria. Instead of plain numbers, the host's screen shows a trivia question. Players find the **answer** on their printed card. Each answer also has a small number in its corner, so people who don't know the answer can still play by number.

The final deliverable is a set of **installers** (Windows, macOS, Linux) that the owner downloads and installs on any laptop. The installed app must work with **no internet connection, ever**.

A working browser prototype already exists. Treat it as the functional and visual spec, and port its behaviour faithfully.

---

## 1. Files provided in this repo

```
reference/blaze-bingo.html      # working single-file prototype: the spec for behaviour and look
data/questions-nigeria.txt      # 500 questions, one per line: Question|Answer
data/questions-africa.txt       # 500 questions
data/questions-world.txt        # 500 questions
CLAUDE.md                       # this file
```

Before writing code, open `reference/blaze-bingo.html` in a browser and play through it: Setup, Print, Caller, Check winner, Questions. Read its `<script>` block; the engine logic in it (hashing, seeded RNG, card generation, win check) must be preserved.

---

## 2. Tech stack (keep it lightweight)

| Concern | Choice | Why |
|---|---|---|
| Desktop shell | **Tauri 2** | ~5–10 MB installers, uses the OS webview. **Do not use Electron.** |
| Frontend | **Vite + TypeScript + plain DOM** (no React/Vue) | The prototype is vanilla JS; keep the bundle tiny |
| PDF generation | **jsPDF**, bundled locally via npm | Cards must become a real PDF file for the print shop. Webview print support differs per OS. |
| Persistence | **tauri-plugin-store** (JSON in the app data folder) | Games and settings survive restarts |
| File save / open | **tauri-plugin-dialog** + **tauri-plugin-fs** | Save PDFs and export/import question banks |
| Open PDF after saving | **tauri-plugin-opener** | Opens the saved PDF in the OS default viewer so the host can press Print |
| Tests | **Vitest** | Engine unit tests |
| CI/build | **GitHub Actions** + `tauri-apps/tauri-action` | Builds installers for all three OSes |

Hard rules:
- **No network at runtime.** No CDNs, no Google Fonts, no analytics, no update checks. Bundle every asset. Use system font stacks or a bundled font file.
- The Tauri CSP must block remote origins.
- Target installer size **under 15 MB**.

---

## 3. Game rules and core engine (port exactly)

### 3.1 Card
- 5×5 grid. Column headers spell **B-L-A-Z-E**.
- Column ranges: B = 1–15, L = 16–30, A = 31–45, Z = 46–60, E = 61–75.
- Each card picks 5 distinct numbers per column. The centre square is a free square labelled **"BLAZE FREE"**.
- Each square shows the **answer** in large text with its **number** small in the top-left corner.
- Footer: category, Game ID, and **Card ID** such as `NG-4821-012`.

### 3.2 Game ID
- Format: `^(NG|AF|WD|MX)-\d{4}$`, where NG = Nigeria, AF = Africa, WD = World, MX = Mixed.
- A game has exactly **75 questions**, mapped to numbers 1–75.

### 3.3 Determinism
Cards are **never stored**. They are rebuilt from `(gameId, cardNumber)`. Port these functions unchanged from the prototype:
- `hash(str)`: FNV-1a 32-bit
- `rngFrom(seed)`: mulberry32
- `shuffle(arr, rnd)`: Fisher–Yates using `rnd`
- `makeCard(gameId, no)`: seed = `hash(gameId + '#' + no)`
- `checkWin(grid, calledSet, pattern)`: patterns are `line` (any row, column or diagonal), `corners`, and `full`

### 3.4 Question selection: 75 from 500
- Single category: seeded by `hash(gameId)`, shuffle that category's 500 questions and take the first 75 whose answers are unique (case-insensitive). Then shuffle again to map them to numbers 1–75.
- Mixed: 25 from Nigeria, 25 from Africa and 25 from World, with no repeated answers across the three.

### 3.5 Snapshotting (improvement over the prototype)
When a game is **created**, save its 75 `[question, answer]` pairs to the store under that Game ID. All later screens (printing, caller, verify, host sheet) read the **snapshot**, not the live bank. This way, editing the question bank never breaks cards that are already printed. If someone loads a Game ID with no snapshot (for example, typed in from an old printout), regenerate it from the current bank and warn: "Questions may have changed since these cards were printed."

### 3.6 Calling
- Each round shuffles 1–75 with `Math.random` (not seeded).
- "New round" reshuffles and clears called numbers but keeps the same Game ID, so the same printed cards still work.
- The current game, round order and position are saved continuously, so a crash or closed laptop resumes exactly where it was.

---

## 4. Screens

Match the prototype's layout and the **Blaze colour palette**: near-black warm background `#140c09`, panels `#22150f`, flame orange `#ff5a1f`, gold `#ffb703`. Printed cards are mostly white with orange `#e4572e` headers. Keep them ink-light for cheap printing.

1. **Setup & Print**
   - Shows the current Game ID large, with category and venue name (default "Blaze").
   - Create a new game by choosing a category. Confirm first if a round is in progress.
   - Load an existing Game ID.
   - Print cards: inputs for **number of cards** (1–1000) and **start at card #**, then a button to **Save cards as PDF**.
   - Save a **host answer sheet PDF**: all 75 numbers, questions and answers, with a tick column.
   - Card preview with previous/next buttons.
   - List of recent games (Game ID, category, created date, cards printed) so the owner can reopen one with one click.
2. **Caller**: a big ball (letter + number), the question in very large text, a hidden answer revealed on demand, a 75-number board, the last few calls, and the win-pattern selector.
   - Keyboard: `Space`/`→` next, `R` reveal, `B`/`←` back, `F` fullscreen.
   - **TV mode**: a button opens a second window (Tauri `WebviewWindow`) showing only the ball, question and answer reveal, sized for a TV or projector on a second monitor. The laptop keeps the controls. Both windows stay in sync, for example via Tauri events.
   - Optional bundled sound effect on each call, with a mute toggle.
3. **Check winner**: enter a card number or full Card ID. Show the card with called squares highlighted, the winning line in orange, a clear **"BINGO! Valid win"** or **"Not yet"**, and the count of marked squares. Reject Card IDs from a different game with a clear message.
4. **Questions**: browse "This game's 75" or any full bank, with search.
   - **Editor**: add, edit and delete questions per category.
   - Import/export a category as CSV or TXT (`Question|Answer`).
   - Validate on save: answers must be unique within a category, at least 75 per category, answer length ≤ 25 characters with a warning above 18, and no empty fields.
   - "Restore default questions" button.
   - Edited banks live in the app data folder. The bundled `data/*.txt` files are the factory defaults.

---

## 5. PDF output (the print-shop file)

- A4 portrait, **4 cards per page** (2×2) with dashed cut lines and 8 mm margins.
- Card layout matches the prototype: "BLAZE BINGO" header with venue name, B-L-A-Z-E header row, 5×5 grid, footer with Card ID.
- Answer text auto-shrinks by length so it never overflows its square (prototype thresholds: >9 characters smaller, >14 characters smallest). Wrap to two lines if needed.
- Default file name: `Blaze-Bingo_<GameID>_cards-<from>-to-<to>.pdf`.
- After saving, offer **Open PDF** (via the opener plugin) and **Show in folder**.
- Must handle 1000 cards (250 pages) without freezing. Generate in chunks and show progress.
- Embed a font that supports `₦`, `é`, `ü`, `ũ`, `â` and similar. jsPDF's built-in Helvetica does not cover `₦`, so bundle a TTF such as Noto Sans and register it.

---

## 6. Project structure

```
blaze-bingo/
├─ data/                      # factory question banks (bundled as resources)
├─ reference/blaze-bingo.html # prototype, not shipped
├─ src/
│  ├─ engine/                 # pure TS, no DOM: rng.ts, cards.ts, questions.ts, win.ts
│  ├─ pdf/                    # cardsPdf.ts, hostSheetPdf.ts
│  ├─ ui/                     # setup.ts, caller.ts, verify.ts, questions.ts, tv.ts
│  ├─ store.ts                # wrapper over tauri-plugin-store
│  ├─ main.ts
│  └─ styles.css
├─ src-tauri/                 # Tauri 2 app (tauri.conf.json, capabilities, icons)
├─ tests/                     # vitest
├─ .github/workflows/release.yml
└─ README.md                  # how to install and run a game night
```

Keep the engine free of DOM and Tauri imports so it is unit-testable.

---

## 7. Tests (must pass before you call it done)

Vitest for `src/engine`:
- `hash`/`rngFrom` produce the same sequence as the prototype for fixed inputs. Copy expected values by running the prototype's functions.
- For 200 random Game IDs across all categories: exactly 75 questions, all answers unique, deterministic on repeat calls.
- Mixed games contain exactly 25 questions from each category.
- `makeCard` gives 5 unique numbers per column within the right ranges, centre = 0, and is deterministic.
- `checkWin` covers each row, column and both diagonals, corners, full house, and negative cases.
- Validation flags duplicate answers and categories with fewer than 75 questions.

Also run `cargo check` and `npm run build`, both with zero errors.

---

## 8. Building installers (GitHub Actions)

Create `.github/workflows/release.yml` using `tauri-apps/tauri-action`:
- Trigger: pushing a tag `v*` and manual `workflow_dispatch`.
- Matrix: `windows-latest` (NSIS `.exe` and `.msi`), `macos-latest` (universal `.dmg` for Intel and Apple Silicon), `ubuntu-22.04` (`.AppImage` and `.deb`).
- Output: a GitHub **Release** with all installers attached.
- Bundle identifier: `ng.blaze.bingo`. Product name: "Blaze Bingo". Generate app icons from a simple flame + bingo-ball mark using `tauri icon`.

Code signing: builds will be **unsigned** unless the owner supplies certificates. Document in README.md that Windows SmartScreen will show "More info → Run anyway", and macOS needs right-click → Open the first time. Leave signing secrets wired as optional env vars in the workflow.

---

## 9. Definition of done

- [ ] All tests pass. `npm run build` and `cargo check` are clean.
- [ ] Release workflow produces Windows, macOS and Linux installers on a tag push.
- [ ] Installed app launches and plays a full game with Wi-Fi switched off.
- [ ] Cards PDF for 100 cards opens correctly and prints 4 per A4 page. `₦` and accented characters render.
- [ ] Winner check confirms a real winning card and rejects a non-winning one.
- [ ] Closing and reopening mid-round resumes the same round.
- [ ] TV window works on a second monitor and stays in sync.
- [ ] Editing a question and saving does not change an existing game's snapshot.
- [ ] README.md covers installing, running a game night (step by step), editing questions, and the unsigned-installer warnings.

---

## 10. Working style

- Port first, improve second. Get feature parity with `reference/blaze-bingo.html` before adding snapshots, the TV window, the editor and sound.
- Don't add frameworks, accounts, logins, telemetry, ads or online features.
- Don't rewrite the question banks. Load them from `data/` as provided.
- Commit in small, working steps with clear messages.
- If something in this spec conflicts with a platform limitation (for example, webview printing), choose the option that keeps the app **offline and simple**, and note the decision in README.md.
