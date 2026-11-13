# Blaze Bingo

Trivia bingo for **Blaze**, Lagos. The host's screen shows a question; players find the
**answer** on their printed card. Every answer also has a small number in its corner, so
anyone who doesn't know the answer can still play by number.

The app is fully **offline**. It never uses the internet: no accounts, no updates, no tracking.

---

## Install

Download the installer for your laptop from the **Releases** page of this repository.

| Computer | File | Notes |
|---|---|---|
| Windows | `Blaze Bingo_x.y.z_x64-setup.exe` (or the `.msi`) | See the SmartScreen note below |
| Mac (Intel or Apple Silicon) | `Blaze Bingo_x.y.z_universal.dmg` | See the "unidentified developer" note below |
| Linux | `.AppImage` or `.deb` | `chmod +x` the AppImage, then run it |

### The installers are unsigned: what you will see

Code-signing certificates cost money, so the installers are not signed. The app is safe; the
operating system just doesn't recognise the publisher.

- **Windows:** a blue "Windows protected your PC" box appears. Click **More info**, then **Run anyway**.
- **Mac:** the first time you open the app, macOS says it "cannot verify the developer" or
  "cannot check it for malicious software". Click **Done** (not "Move to Trash"), then:
  1. Open **System Settings → Privacy & Security** and scroll down to **Security**.
  2. Next to "Blaze Bingo was blocked…", click **Open Anyway**, and enter the Mac's password.
  3. Click **Open Anyway** once more in the box that appears.

  You only do this once. On older macOS (13 and earlier) you can instead right-click the app in
  Applications and choose **Open**, then **Open** again. If the Mac says the app "is damaged",
  open Terminal and run `xattr -cr "/Applications/Blaze Bingo.app"`, then open it again.
- **Windows 10 only:** the app uses Microsoft's WebView2, which is already part of Windows 11 and
  of most up-to-date Windows 10 laptops. If it is missing, the installer downloads it once, so
  do the *install* while you still have internet. After that the app never needs a connection.

---

## Running a game night, step by step

### Before the night

1. Open Blaze Bingo. The **Setup & Print** tab shows the current **Game ID** (for example `NG-4821`).
2. To start fresh, choose a category (Nigeria, Africa, World or Mixed), type the venue name
   that should be printed on the cards, and click **Create new game**.
3. Under **Print**, enter how many cards you want (up to 1000) and click **Save cards as PDF**.
   Choose where to save. The file is named like `Blaze-Bingo_NG-4821_cards-1-to-100.pdf`.
4. Click **Open PDF** to print it yourself, or take the file to a print shop on a flash drive
   or by WhatsApp. It prints **4 cards per A4 page**; cut along the dashed lines.
5. Click **Save host answer sheet PDF** and print that too. It lists all 75 numbers with
   their questions and answers: your backup if the laptop dies. Keep it away from players.

Need more cards later? Set **Start at card #** to the next number (for example 101) and save again.
Cards never clash: card 12 of game NG-4821 is always the same card.

### On the night

1. Go to the **Caller** tab. Connect the TV or projector as a second screen, click
   **Open TV window**, drag that window onto the TV and press **F** (or double-click) to fill the screen.
   The TV shows only the ball, the question and the answer. Your laptop keeps the controls.
2. Pick the **win pattern** for the round: any line, four corners, or full house.
3. Press **Space** (or →) to call a number. Read the question. Players mark the answer on their card.
4. Press **R** to reveal the answer. Press **B** (or ←) to go back one call.
5. When someone shouts BINGO, open **Check winner**, type their card number (or the full
   Card ID from the bottom of the card, like `NG-4821-012`) and press Enter.
   The app shows **"BINGO! Valid win"** or **"Not yet"**, with their card and the winning line.
6. For the next round, click **New round**. The numbers are reshuffled and the **same printed
   cards keep working**.

| Key | Action |
|---|---|
| `Space` or `→` | Next number |
| `R` | Reveal / hide the answer |
| `B` or `←` | Back one call |
| `F` | Fullscreen (`Esc` to leave) |

If the laptop is closed or the app crashes mid-round, just open it again: it resumes on the
same call. To reuse cards from an earlier night, pick the game under **Recent games**, or type
its Game ID into **Load**.

---

## Editing questions

Open the **Questions** tab and choose a category marked "(edit)".

- **Add:** type a question and a short answer, click **Add**.
- **Edit / Delete:** use the buttons on each row.
- **Import / Export:** CSV (two columns: Question, Answer) or TXT (one `Question|Answer` per line).
  Importing replaces the whole category.
- Click **Save changes** when done. The app checks that:
  - no field is empty,
  - every answer in the category is different,
  - the category has at least 75 questions,
  - answers are at most 25 characters (you get a warning above 18, because long answers print small).
- **Restore default questions** brings back the original 500 for that category.

**Your printed cards are safe.** When a game is created, its 75 questions are saved with the
game. Editing the question bank afterwards only affects games you create later.

If you type in a Game ID that this laptop has never seen (for example from an old printout
made on another computer), the app rebuilds its questions from the current bank and warns you:
"Questions may have changed since these cards were printed." Check one printed card against
the on-screen preview before playing.

---

## Where the data lives

Games, the current round and edited questions are stored in one file, `blaze-bingo.json`, in the
app's data folder:

- Windows: `%APPDATA%\ng.blaze.bingo\`
- Mac: `~/Library/Application Support/ng.blaze.bingo/`
- Linux: `~/.local/share/ng.blaze.bingo/`

Copy that file to move everything to another laptop.

---

## For developers

Requirements: Node 20+, Rust (stable), and the
[Tauri 2 system prerequisites](https://tauri.app/start/prerequisites/) for your OS.

```bash
npm install
npm test            # engine + PDF unit tests (Vitest)
npm run tauri dev   # run the desktop app with hot reload
npm run build       # type-check and build the frontend
npm run tauri build # build an installer for this machine
```

`npm run dev` also runs the UI in a plain browser (storage falls back to localStorage and PDFs
download), which is handy for quick UI work.

### Releasing installers

Push a tag such as `v1.0.0` (or run the **Release installers** workflow by hand). GitHub Actions
builds Windows (`.exe`, `.msi`), macOS (universal `.dmg`) and Linux (`.AppImage`, `.deb`)
installers and attaches them to a GitHub Release. To sign the builds, add the secrets named in
`.github/workflows/release.yml`; without them the builds are unsigned.

### Layout

```
data/               factory question banks (500 each), bundled into the app
reference/          the original browser prototype (not shipped)
src/engine/         pure TypeScript game logic: rng, cards, questions, win
src/pdf/            cards and host-sheet PDFs (jsPDF + bundled Noto Sans)
src/ui/             one module per screen, plus the TV window
src/app.ts          app state and actions      src/store.ts  persistence
src-tauri/          Tauri 2 shell, permissions, icons
tests/              Vitest
```

### Design decisions

- **Determinism.** `hash` (FNV-1a), `rngFrom` (mulberry32), `shuffle`, `makeCard` and `checkWin`
  are ported unchanged from the prototype, and the tests compare them against values produced by
  the prototype's own code. Cards are never stored; they are rebuilt from Game ID + card number.
- **PDF instead of webview printing.** Printing from a webview behaves differently on each OS,
  so the app writes a real PDF with jsPDF and opens it in the system viewer.
- **Fonts.** jsPDF's built-in Helvetica cannot draw `₦` or letters like `ọ`, so Noto Sans
  (SIL Open Font License) is bundled and embedded in the PDFs. The app's own screens use system fonts.
- **Question banks are compiled into the app** from `data/*.txt` rather than read from disk at
  runtime: fewer permissions and nothing to go missing. Edits are stored in the app data folder.
- **Long factory answers.** Two default Nigeria answers are longer than the 25-character limit
  (for example "Death and the King's Horseman"). They are allowed as they are; the limit applies
  to anything you add or change.
- **Sound** is a short chime synthesised with Web Audio, so no audio file is shipped. Mute it
  with the **Sound** button.
- **In-app confirm dialogs** are used instead of the browser `confirm()`, which is unreliable in
  desktop webviews.
- **No network.** The content security policy only allows the app's own files; there are no
  CDNs, web fonts, analytics or update checks.
