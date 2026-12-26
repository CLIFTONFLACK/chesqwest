# chesQwest

chesQwest (formerly ChessRisk Superpower) is a browser game. It mixes chess pieces with Risk-style territory. You play a campaign of missions. Each mission adds a rule, a piece, a board or a power.

The game is static files. It has no build step and no npm packages.

## Run it

Prerequisite: Python. The repo does not state a version. `serve.bat` runs `python -m http.server`.

From the repository root, which holds `serve.bat`, double-click `serve.bat`, or run it in a console:

```
serve.bat
```

The window prints:

```
Open http://localhost:8765/ in your browser. Close this window to stop.
```

Open this address in your browser:

```
http://localhost:8765/superpower/
```

Do not open `index.html` straight from disk. `ui.js` registers the service worker in `sw.js` only when the page is not on `file:`.

## Quick start

1. Start the server and open `http://localhost:8765/superpower/`.
2. Click **Play**. The first time, the game asks for a username. Enter it and click **Continue**. Then pick a country (or create your own, see Your country) and an avatar, and click **Take command**.
3. On the mission map, tap the **Mission 1** badge. It is the one that pulses. Read the briefing. Its example plays on its own board, and the step buttons under it jump between its parts. Then click **Deploy**. See Mission briefing.
4. Tap one of your pawns (the pieces at the bottom of the board). Tap a green dot to move it.

Mission 1 is won by moving a pawn to the top row, or by capturing every enemy pawn.

## Home screen

The home screen is the first screen you see. It has four parts.

- **Play.** The button text depends on your saved progress:
  - No progress: **Play**. The first press asks for your username, country and avatar.
  - Some progress: **Continue: Mission N**, where N is the first mission you have not cleared. The map opens with that mission's briefing.
  - Every mission cleared: **Mission map**. The map opens with no briefing.
- **Progress line.** It sits above the button once you have progress. It shows the total stars and the number of cleared missions, for example `★ 3 · 1/100 cleared`.
- **Two players.** It sits under the Play button. It opens the list of two-player boards. See Two players.
- **Icon bar.** It runs along the bottom.
  - **Sound on** or **Sound off**. It turns sound effects and music off or on together. The label says **Sound off** only when both are off.
  - **Settings**. It opens the Settings sheet. See Settings below.
  - **Install**. It is hidden when the game already runs as an installed app. If the browser offers an install prompt, the button opens it. Otherwise it shows a short sheet. On iPhone and iPad, the sheet explains how to use **Add to Home Screen** in Safari.

## Your country

The country step comes after the username on your first play. You can change your country later. Tap your nation card on the mission map. The step has three kinds of choice:

- **Preset countries.** Ten flags. Tap one to make it your country.
- **Restore tile.** It shows only after you have saved a custom country, and only while a preset is selected. Tap it to go back to your custom country. Picking a preset does not delete the custom country.
- **Create your own country.** Opens the editor below.

### Create your own country

The editor has these fields:

- **Country name.** Required, up to 20 characters. The name is trimmed at both ends when you save. An empty name shows `Please enter a country name.` and does not save.
- **Stripe direction.** Horizontal, vertical, diagonal or none. With none, the flag is one solid colour, and the stripe count is turned off.
- **Stripe count.** 2, 3, 4 or 5 stripes. Each stripe has its own colour.
- **Stripe colours.** Use the colour input for each stripe, or one of 12 swatches under it. With direction none, the one colour is the background.
- **Emblem.** None, star, circle or cross. When you pick an emblem, a colour field for it appears.

The preview updates as soon as you change a field. Tap **Save country** to keep the flag. The game returns you to the country list with your new country selected. The save stores the country as code `CUSTOM`, with its name and flag.

Your land and your buttons take the most saturated colour in the flag. The emblem colour counts too, when an emblem is set. If no colour has any saturation, for example white and black only, the game uses the first stripe colour. The text on your buttons turns white or dark, to suit how light that colour is.

The two colours of your pieces come from the flag too. The first is the same land colour. The second is the flag colour that is furthest from it. A near-white colour counts for less, so it is used only when nothing else is left. The outer band is never pale, because it would not show on ivory: if the first colour is pale, the two change places, and a flag with only pale colours gets a steel band. The preset countries use fixed pairs, in `COUNTRIES` in `superpower/ui.js`.

The game checks your saved country when it loads:

- A custom country needs a name and a valid flag. A valid flag has a direction, an emblem, and `#rrggbb` colours for its stripes and emblem. It has 2 to 5 stripes, or 1 colour when the direction is none. Extra colours beyond 5 are dropped. If the saved custom country fails the check, the game drops it.
- If the saved country is neither a preset nor a valid custom country, the game uses the first preset, United States.

## Battle screen

## Mission briefing

Tap a mission badge on the map, or a mission film, to open its briefing. The briefing is one page. It has these parts, from top to bottom:

- **The two flags.** They show your country and the enemy country for this mission. Tap them to play the face-off again.
- **The mission name**, and the mission number out of the total.
- **The example.** A short run of the mission on its own small board, with one line of text at a time. See Example below.
- **Step buttons.** One button for each part of the example. Tap one to jump to that part. The example then loops.
- **To win.** The short goal of the mission.
- **Star targets.** Three tiles. The first says whether the mission is one game or best of 3, and how many wins clear it. The second gives the number of turns for the second star, and the third gives the number of pieces you may lose for the third star.
- **Back** closes the page. **Deploy** starts the mission.

### Face-off

The first time you open a mission after the page loads, a short face-off plays over the briefing. Your country and the enemy country crash together, and a voice says, for example, "The United States will face China!" If the mission has allies or extra armies, a second line tells you so. Each part of the picture appears when its word is spoken. Tap anywhere on the face-off to skip it. Later opens of the same mission go straight to the example.

**Keyboard and screen readers.** When the face-off opens, keyboard focus goes to **Skip**. The rest of the briefing is inert until the face-off ends. Tab does not reach it, and a screen reader does not read it. A screen reader hears who faces whom. The face-off panel is labelled with a line such as `The United States will face France`. **Skip** is labelled `Skip.` followed by the same line. If the mission has allies or extra armies, that line follows too.

When the face-off ends, by its last line, by a tap or by **Skip**, the briefing is usable again. If focus was on the face-off, it moves to the mission name. If you moved focus elsewhere in the meantime, focus stays where you put it.

The voice is a set of 25 recorded clips in `superpower/audio/voice/`. Each country has two. `me-` and the lower-case country code say your country's name. `foe-` and the code say the enemy's name. `will-face.mp3` says "will face". The four `other-` clips cover allies and extra armies. The game tries three sources, in this order:

- **Clips.** The game plays them when every clip is ready within 1.5 seconds, the browser allows sound, and your country is a built-in one.
- **Device voice.** It takes over when the clips are late, fail to load or decode, or the browser has not allowed sound. It picks an English voice on the device, and it prefers local voices.
- **Timer.** It runs when the device has no voice. The face-off then has no speech.

A custom country has no clip. It always uses the device voice, and a custom country name is spoken only by a voice on the device. Muted is silent. When sound is muted, the face-off plays no clip and no device voice. It runs on a timer. The music drops in volume while the face-off plays.

The clips are AI-generated speech. They were made once with a text-to-speech service. The game never calls that service and holds no key. The script that made the clips is not in this repository.

### Example

The example is drawn by `superpower/demo.js` with the real rules from `engine.js`, so every move in it is legal. The enemy stands still unless the lesson is about something the enemy does. Each part has a heading, shown under the example, and one line of text. The parts are chosen from the mission. See Briefing examples under Developer notes.

If the mission has no example, or the browser cannot draw on a canvas, the briefing shows the text only, with no example and no step buttons.

## Battle screen

The battle screen has a two-row header at the top, the board in the middle, and a bar of buttons at the bottom. The header has these parts.

Row 1, from left to right:

- **Menu** (three lines). It opens the pause menu. See Pause menu below.
- **Mission title**. It shows the mission number and name. Tap it to open the Mission card.
- **View**. It opens a chooser below this row. Pick **3D** or **2D**.
- **Coins**. It shows the coins you have in this game. Tap it to see a short tip about spending coins in the Armory. Each game starts with its own coins, and they do not carry over.

The **Board view** tile at the top of the pause menu also switches the view. The board starts in 3D. Your view choice and camera angle are saved in this browser.

Row 2, from left to right:

- **Land bar**. It shows your land share and the main enemy's share as percentages. Tap it to open the Mission card. The Mission card lists every army.
- **Goal flag**. It appears only on missions with a land goal. It sits on the bar at the goal share and reads, for example, `60% wins`. Tap it to see a short tip.
- **Turn chip**. It shows `Turn N/limit`, for example `Turn 3/30`. Tap it to see the turn rule for this mission.

### Mission card

The Mission card slides down from the header. It shows the mission goal, the turn limit, the hold progress (on hold missions only), each army's land share with the unclaimed share, and the powers on sale.

- **Open it.** Tap the mission title or the land bar.
- **Close it.** Use the × button, tap the mission title or the land bar again, tap outside the header, press Escape, or swipe up on the card by more than 45 pixels while the card is at the top of its scroll.
- **It does not pause the game.** The enemy keeps moving while the card is open.

### Tips in the header

Each of these three controls shows a short tip when it gets focus or when you tap it: the coins, the goal flag and the turn chip. The tip hides when focus leaves the control or when you tap elsewhere in the battle. The turn chip tip shows the turn rule for the current mission. It does not show a fixed sentence.

### Camera

In 3D, drag the board to turn it and tilt it. Short finger movements still count as taps. Dragging also works with reduced motion. With a board square focused, Shift and an arrow key turn or tilt it too.

To restore zero rotation and a 24-degree tilt, tap the round **camera reset** button at the top right of the board. It shows only in 3D. **Camera reset** in the pause menu does the same thing.

### Your pieces

Pieces do not show a flag. Each army has a body and two bands in its colours.

- **Your army** has an ivory body. Its two bands are the two colours from your country (see Your country).
- **The enemy** has a near-black body. Both of its bands use the enemy colour.
- **An ally** has an ivory body and its own colour bands. In the campaign the ally is teal.

In 2D, each piece is a disc. The disc is the body colour, and the symbol on it is dark on ivory and light on near-black. The outer ring is the first band colour, and the inner ring is the second.

In 3D, the foot of each piece takes the first band colour. A ring above the foot takes the second.

## Pause menu

Tap **Menu** in the battle header. The battle stops, and a full-screen pause menu opens. It has a large **Resume** button and a grid of tiles.

- **Restart.** Starts the mission again. Tap it twice. The first tap changes the label to **Tap again to restart**.
- **Country.** Opens the country list, so you can change your flag during a mission. It does not show in a two-player game.
- **Mission map.** Leaves the battle and opens the map. One tap is enough.
- **Home.** Leaves the battle and opens the home screen. Tap it twice, as with Restart. The first tap changes the label to **Tap again to go home**.
- **How to play.** Shows the mission goal, the turn rule and the pieces and powers new in this mission. **Back** returns to the pause menu.
- **Tips on** or **Tips off.** Turns the adviser tips on or off. Turning them on starts again from the first tip.
- **Sound on** or **Sound off.** Turns sound effects on or off. It does not change the music.
- **Music on** or **Music off.** Turns the music on or off. It does not change sound effects.
- **Camera reset.** Resets the 3D camera to no turn and a 24 degree tilt.
- **Board view.** The wide tile at the top of the grid. It shows **3D** or **2D**, the view you are in now. Tap it to switch. The menu stays open and the choice is saved in this browser. The board starts in 3D.

To leave the menu, press **Resume**, press Escape, press the browser's Back button, or tap the dark area outside the menu.

In a two-player game the menu has no Country, Mission map or Tips tiles. Restart starts the same board again, and the same player starts. Home leaves the battle. The score is kept.

Pausing holds the enemy's turn. If the enemy was about to move, its moves run when you resume.

Restart, Home and Mission map end the battle in progress. They do not count as a loss. Nothing from that battle is kept, including coins and powers. Sidestep Orders are the exception. They are saved when you buy them, so they stay yours (see The Armory). The score changes only when you win.

## Settings

Open **Settings** from the home screen. The Settings sheet has **Reset progress**. For the owner, it also has **Mission select (test)**.

- **Mission select (test).** It shows only when the username is `clifton`. The check ignores capital letters and spaces at the start and end, so a name typed in capitals, or with extra spaces around it, also works. This is a browser-side convenience, not security. The check reads the name typed in your own browser, so anyone can type it and see the button. Do not rely on it to hide anything. The actions refuse to run for other names too.

  It lists every mission. Tap a row to start that mission with the tips on. Above the list are three buttons:
  - **Unlock all** sets every mission to at least one star, so all missions unlock.
  - **+200 coins** adds 200 coins to the next mission you start. It is not saved.
  - **All powers x3** gives you 3 of each power you can stock in the next mission you start. Blitz gets 2, its limit per game. Evolve is not included. It is not saved.

  Only **Unlock all** changes your saved progress. The other two buttons apply to one battle and are then cleared. Use them only for testing.
- **Reset progress.** It opens a sheet titled **Reset progress?**. Choose **Cancel** to go back, or **Reset everything** to confirm. The reset clears your stars, score, Sidestep Orders and series scores. It keeps your username, country, avatar and sound settings. It does not show the first-run name and country steps again.

Close the sheet with the × button or Escape.

## Two players

Two people can play on one phone. Tap **Two players** on the home screen. The game lists four boards. Tap one to start it. A board is a small map that is separate from the campaign. It earns no stars and does not change your progress.

| Board | Size | Turn limit | Coins each | Powers on sale | Goal |
|---|---|---|---|---|---|
| Quick clash | 5 by 5 | 16 | 50 | Reinforce, Fortify | Capture the other King. If the turns run out, more land wins. |
| Two cities | 6 by 6 | 24 | 60 | Reinforce, Fortify | Capture the other King. If the turns run out, more land wins. |
| Mountain pass | 6 by 6 | 24 | 60 | Reinforce, Fortify, Airstrike | Capture the other King. If the turns run out, more land wins. |
| Full war | 8 by 8 | 40 | 80 | Reinforce, Fortify, Airstrike, Evolve, Blitz | Capture the other King, or hold 60% of the land. |

The rules of a two-player game:

- **Turns.** Player 1 starts. Each player moves once, then passes the phone. The turn limit counts rounds. One round is one move by each player.
- **Winning.** Capturing the other King ends the game at once. Holding 60% of the land ends it at once on Full war. At the turn limit, the player with more land wins. Equal land is a draw.
- **Coins and powers.** Each player has their own coins and powers. Each player starts with the coins in the table. Cities, ports and land pay coins each turn, as in a mission. The Armory is open from the first turn.
- **Shields.** A shield stays on through the other player's turn. It is removed when its owner's next turn begins.
- **Undo.** Undo takes back the last move. After a move, it works until the other player moves, uses a power or buys something. Agree to it together, because the phone may already be in the other player's hands.
- **Hint.** There is no Hint. The Hint button is hidden.
- **Threats.** The amber ! marks show from the start.
- **Score.** A win adds one to that player's score. A draw does not. This is the win count for the two players. It is not the campaign score, and it is not saved. The score is on the result screen. Restart and Rematch keep it. Choosing a board from the Two players list resets it. Reloading the page also clears it, because the score is not saved.
- **Rematch.** The result screen has **Home** and **Rematch**. Rematch starts the same board again, and the other player starts.
- **Saving.** Two-player games do not change your stars, score, Sidestep Orders or series scores.

For the pause menu in a two-player game, see Pause menu.

## Campaign structure

The campaign has 100 missions. They are grouped into 14 confrontations of 7 missions each, and a finale of 2 missions. Each confrontation follows the same rhythm. See the next section.

All 100 missions are built. Confrontations 13 and 14 add extra armies: violet, orange and, in some missions, a teal ally. The finale is two missions, 99 and 100.

| Confrontation | Name | Missions | Status |
|---|---|---|---|
| 1 | The Frontier | 1 to 7 | Playable |
| 2 | Border Cities | 8 to 14 | Playable |
| 3 | The Armory | 15 to 21 | Playable |
| 4 | Alpine Pass | 22 to 28 | Playable |
| 5 | Steppe Front | 29 to 35 | Playable |
| 6 | Iron City | 36 to 42 | Playable |
| 7 | Coastal Landing | 43 to 49 | Playable |
| 8 | Archipelago | 50 to 56 | Playable |
| 9 | Frozen Strait | 57 to 63 | Playable |
| 10 | Skyfield | 64 to 70 | Playable |
| 11 | Storm Belt | 71 to 77 | Playable |
| 12 | Eagle's Nest | 78 to 84 | Playable |
| 13 | Three Crowns | 85 to 91 | Playable |
| 14 | Four Corners | 92 to 98 | Playable |
| Finale | Joint Chiefs and Superpower | 99 to 100 | Playable |

## Level rhythm

Each confrontation has seven missions. They take these roles, in this order: recon, skirmish, pressure, objective, elite, gauntlet, boss.

The seventh mission, the boss, is best of 3. The other six are one game. The mission table below shows the role of each mission.

The finale breaks the rhythm. Mission 99 has the role `war` and is one game. Mission 100 is a boss, best of 3.

## The mission map

The mission map is the campaign screen. It is a journey, like a level map in a phone game. Mission 1 is at the foot of the screen. The finale is at the top. Scroll up to go forward.

The map is built by `renderMap()` in `superpower/ui.js`. The styles are in the last section of `superpower/style.css`, from the comment `Mission map: the journey`.

### Theatres

Each confrontation is a theatre. A theatre is one painted band. It has:

- A header. It shows the theatre number, the domain (Land, Sea, Air or Combined arms), the name, a short blurb, and a count such as `3/7`. The count is the number of cleared missions.
- A winding supply route that joins the badges.
- One round badge for each mission. Boss missions use a larger hexagonal badge.

Boss missions are 7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84, 91 and 98, which are the seventh mission of each confrontation. Mission 100 is also a boss. Mission 99 is a round badge.

The finale theatre has two missions, 99 and 100. It has two badges on a shorter route, not seven.

Theatres come from the `ACTS` list in `superpower/data.js`. Each theatre shows its name, domain and blurb from that list. The newest theatre sits at the top.

### Badge states

- **Cleared.** The badge is gold. Up to three stars sit under its name. A filled star is one you earned.
- **Next.** The badge is blue and pulses. Your avatar floats above it. This is the first mission you have not cleared.
- **Locked.** The badge is dark. It shows a padlock, not a number. You cannot tap it.

A mission unlocks when the mission before it has at least one star.

When the map opens, it scrolls to the next mission. After a win, the next mission is reached by a walk. See After a win.

A best-of-3 boss shows its series score only in the badge's accessible label, for example `best of 3: 1 won, 0 lost`. The score is not drawn on screen.

### After a win

Tap **Next mission** on the result sheet. A curtain says **Next stage** and names the mission. When the curtain lifts, the map opens and your commander walks from the mission you won to the next one. The walk is built by `nextMission()` in `superpower/ui.js` and `JOURNEY` in `superpower/journey.js`.

What you see on the walk:

- A label at the top of the screen. It says **Next mission** above the mission number and name. When the walk enters a new theatre, the label says **New theatre** and gives the theatre's name, for example `New theatre: Border Cities`.
- Your avatar walks a gold road from the finished badge to the next one. The road is drawn as you go. A Knight and two Pawns follow your avatar.
- The map scrolls with the walk.
- The next badge stays dark until the commander arrives. Then it opens, and a coin sound plays.

The walk takes about 2.5 seconds. The commander stands at the finished badge for about half a second, walks, and then stays at the next badge for about 0.7 seconds. A walk into a new theatre takes about 3.3 seconds, because the road is longer. When the walk ends, the briefing of the next mission opens.

To end the walk early, tap anywhere on the screen, press Escape, or press **Skip**. Each one ends the walk at once and opens the briefing. Use this to skip a walk you have seen before.

With reduced motion, there is no walk. See Reduced motion below. The curtain still shows, and the briefing opens as the curtain lifts.

A replay of a mission you have already cleared walks there in the same way. Its badge does not go dark, because it is already open.

### Theatre images

Each theatre has a backdrop image at `superpower/img/map/actNN.webp`. `NN` is the theatre number with two digits: `act01.webp` to `act15.webp`. The page loads the image as the band's background. A dark gradient sits over it, so the white text stays readable.

Each image is 768 by 1152 pixels, in WebP. The current files are 23 to 96 KB.

The source PNGs are kept in `art/map/` in the repository root, as `act01.png` to `act15.png`. That folder is outside `superpower/`, so the web server does not serve it. `superpower/` is the web root.

The art brief is `art/map/BRIEF.md`. It gives the look, the subject of each theatre, and the rules: no text, no people, and a quiet middle. The brief sets the size as 1024 by 1536 pixels, as a PNG.

The images were generated with the Codex image generator, from that brief. They were converted to WebP with Pillow. The conversion script is not in this repository. The quality setting that was used is not recorded.

If an image is missing, the band shows its dark fallback colour and no picture. The page does not report an error.

### Films, weather and the column

Each mission has a film. It is a short scene that `superpower/story.js` draws on a canvas. The repo has no video files. A film lasts 6.4 seconds and then loops.

The scenes come from the plot table `PLOTS` in `story.js`. It has one row for each of the 100 missions. A row gives the mission number, the scene name and the cast, for example `3 clash b=ppppp r=pppp`. `b` is your pieces and `r` is the enemy's. There are 27 scene names: clash, hold, claim, boss, dash, guard, convoy, cities, leap, zig, chest, morph, strike, guns, duel, blitz, annex, dark, dock, landing, ice, dogfight, cloud, radar, crowns, ally and finale. A scene named `dark` is a fog film.

The films appear in three places:

- **Mission map.** One film sits beside each mission badge. Tap the film to open that mission's briefing. A locked mission is covered by a grey mist that drifts.
- **Briefing.** The briefing has no film. It shows the mission example instead. See Mission briefing.
- **Marching column.** Four figures walk up the road you have reached: one Knight and three Pawns.

Each theatre has one weather effect over its band on the map. The weather comes from the `LOOK` table in `story.js`:

| Theatre | Name | Weather |
|---|---|---|
| 1 | The Frontier | birds |
| 2 | Border Cities | sand |
| 3 | The Armory | leaves |
| 4 | Alpine Pass | snow |
| 5 | Steppe Front | dust |
| 6 | Iron City | embers |
| 7 | Coastal Landing | gulls |
| 8 | Archipelago | gulls |
| 9 | Frozen Strait | snow |
| 10 | Skyfield | jets |
| 11 | Storm Belt | storm |
| 12 | Eagle's Nest | sweep |
| 13 | Three Crowns | banners |
| 14 | Four Corners | banners |
| 15 | Joint Chiefs and Superpower | stars |

The films draw about 30 times a second. They draw only while their band is on screen. No map film draws while a dialog covers the map. Each motion in a film takes 1.45 times as long as the same motion on the board. See Piece motion.

### Replace one theatre image

1. Open `art/map/BRIEF.md` and read the entry for the theatre.
2. Generate a new image from that entry. Make it a portrait PNG, 1024 by 1536 pixels. Keep the middle of the image quiet. The badges and the route sit there.
3. Save the new PNG as `art/map/actNN.png`. Keep the old file if you want to go back.
4. Convert the PNG to WebP at 768 by 1152 pixels. Save it as `superpower/img/map/actNN.webp`, and replace the old file. Check that the file is 768 by 1152 pixels.
5. Bump the cache version in `superpower/sw.js`. The `V` constant is `cq-v34` now. Change it to a new value, such as `cq-v35`. The file comment says to bump `V` when a file changes.
6. Open `http://localhost:8765/superpower/` and check the band. Check it in both the cleared and locked states.

### Add a theatre

The game has 15 theatres. They cover missions 1 to 100. The code has no path for a sixteenth theatre. Mission 101 would fall into the finale. To add a theatre, you must add missions first. Follow the steps under Developer notes, Add a level. Then:

1. Add an entry to `ACTS` in `superpower/data.js`. Give it `n`, `name`, `domain` (`land`, `sea`, `air` or `mixed`), `theme`, `tier` and `blurb`. Give it `from` and `to`. The line that sets `from`, `to` and `playable` for each act covers only the first 14 entries. The finale sets its own values on the line after. A new entry must set its own values too.
2. Add an entry to `AI_BASE` in `data.js`, or give each level an explicit `ai` field.
3. Save the theatre image as `superpower/img/map/actNN.webp`. Use two digits for `NN`.
4. Add the image path to the `FILES` list in `superpower/sw.js`, and bump `V`.
5. Update `tests/levels.test.js`. Lines 25 to 28 check for 15 theatres and 100 levels.

An entry in `ACTS` with no missions built shows as a band with **Coming soon**. The band still uses its image as the background.

### Layout numbers

`renderMap()` in `superpower/ui.js` sets the layout. `SLOT_X` is the sideways position, in percent, of the seven badges. `ROW` is the height between badges, in pixels, and `TOP` and `FOOT` are the space at the top and the foot of each band. Change these in `ui.js`, not in the CSS.

## Missions 1 to 84

"Turn limit" is the number of turns before the land count decides the game. A turn is your move, then the move of each computer army. From mission 85 there can be up to three computer armies. See Extra armies. In hold and escort missions you lose at the turn limit, whatever the land count. See Objectives.

"All six" in the Powers column means Reinforce, Fortify, Airstrike, Evolve, Blitz and Annex.

| Mission | Name | Role | Objective | Powers on sale | Turn limit |
|---|---|---|---|---|---|
| 1 | Boot Camp | Recon | Flag | None | 25 |
| 2 | Open Ground | Skirmish | Flag | None | 25 |
| 3 | Pawn Storm | Pressure | Flag | None | 30 |
| 4 | Hold the Line | Objective | Flag, or survive 8 turns | None | 14 |
| 5 | No Mistakes | Elite | Flag | None | 30 |
| 6 | Outnumbered | Gauntlet | Flag | None | 30 |
| 7 | Frontier Captain | Boss (best of 3) | Flag. A new enemy pawn every 4 turns | None | 32 |
| 8 | Rook Drill | Recon | King | None | 30 |
| 9 | King's Guard | Skirmish | King | None | 30 |
| 10 | Border Skirmish | Pressure | King. Income | None | 30 |
| 11 | The Convoy | Objective | Escort: your Rook must reach the top row | None | 30 |
| 12 | Desert Convoy | Elite | King. Income | None | 30 |
| 13 | Hold the Cities | Gauntlet | King, or hold all 4 cities for 5 turns. Income | None | 30 |
| 14 | Border Warlord | Boss (best of 3) | King. Income. A new enemy pawn every 5 turns | None | 45 |
| 15 | Knight Drill | Recon | King. Income | None | 30 |
| 16 | Bishop Drill | Skirmish | King. Income | None | 30 |
| 17 | The Armory | Pressure | King. Income | Reinforce | 40 |
| 18 | Fortify | Objective | King, or hold both cities for 5 turns. Income | Reinforce, Fortify | 36 |
| 19 | Forest Ambush | Elite | King. Income | Reinforce, Fortify | 40 |
| 20 | Siege Lines | Gauntlet | King. Income | Reinforce, Fortify | 40 |
| 21 | Forest Warden | Boss (best of 3) | King. Income. A new enemy pawn every 5 turns | Reinforce, Fortify | 50 |
| 22 | The Queen | Recon | King. Income | Reinforce, Fortify | 30 |
| 23 | Mountains | Skirmish | King. Income | Reinforce, Fortify | 36 |
| 24 | Domination | Pressure | King, or hold 60% of the land. Income | Reinforce, Fortify | 40 |
| 25 | Siege of the Pass | Objective | King, and survive 10 turns. Income | Reinforce, Fortify, Airstrike | 16 |
| 26 | Glacier Run | Elite | King, or hold 60% of the land. Income. The enemy uses powers | Reinforce, Fortify, Airstrike, Evolve | 50 |
| 27 | Mountain Pass | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers | Reinforce, Fortify, Airstrike, Evolve | 50 |
| 28 | Mountain King | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 6 turns | Reinforce, Fortify, Airstrike, Evolve | 60 |
| 29 | Artillery Drill | Recon | King | Reinforce, Fortify, Airstrike, Evolve | 30 |
| 30 | Gun Line | Skirmish | King, or hold 60% of the land. Income | Reinforce, Fortify, Airstrike, Evolve | 36 |
| 31 | The Regions | Pressure | King, or hold 60% of the land. Income. Regions | Reinforce, Fortify, Airstrike, Evolve | 50 |
| 32 | Steppe Siege | Objective | King, or hold both cities for 6 turns in a row. Income | Reinforce, Fortify, Airstrike, Evolve | 40 |
| 33 | Blitz | Elite | King, or hold 60% of the land. Income. The enemy uses powers. Regions | Reinforce, Fortify, Airstrike, Evolve, Blitz | 55 |
| 34 | The Invaders | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers | All six | 55 |
| 35 | Continental War | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. Regions. A new enemy pawn every 6 turns | All six | 60 |
| 36 | The Walls | Recon | King, or hold 60% of the land. Income | All six | 36 |
| 37 | Wall Breakers | Skirmish | King, or hold 60% of the land. Income | All six | 50 |
| 38 | Fog Drill | Pressure | King, or hold 60% of the land. Income. Fog | All six | 36 |
| 39 | Militia Town | Objective | King, or hold both cities for 6 turns in a row. Income | All six | 45 |
| 40 | Fog and Walls | Elite | King, or hold 60% of the land. Income. The enemy uses powers. Fog | All six | 55 |
| 41 | Street Fight | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers. Fog | All six | 55 |
| 42 | Iron City | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. Fog. A new enemy pawn every 7 turns | All six | 60 |
| 43 | Fleet Drill | Recon | King | All six | 30 |
| 44 | Shore Battery | Skirmish | King | All six | 40 |
| 45 | First Port | Pressure | King, or hold 60% of the land. Income. Ports | All six | 40 |
| 46 | Landing Craft | Objective | King | All six | 40 |
| 47 | Beachhead | Elite | King, or hold all 4 ports for 6 turns in a row. Income | All six | 45 |
| 48 | Naval Gauntlet | Gauntlet | King, or hold 60% of the land. Income | All six | 55 |
| 49 | D-Day | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 6 turns | All six | 60 |
| 50 | Island Hop | Recon | King, or hold 60% of the land. Income | All six | 45 |
| 51 | The Islet | Skirmish | King, or hold the one city for 5 turns in a row. Income | All six | 40 |
| 52 | Sea Lanes | Pressure | King, or hold 60% of the land. Income | All six | 55 |
| 53 | Supply Line | Objective | King, or hold all 4 ports for 6 turns in a row. Income | All six | 55 |
| 54 | Fleet Action | Elite | King, or hold 60% of the land. Income | All six | 55 |
| 55 | Typhoon | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers. Fog | All six | 50 |
| 56 | The Archipelago | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 6 turns | All six | 60 |
| 57 | Thin Ice | Recon | King | All six | 20 |
| 58 | Cold Crossing | Skirmish | King, or hold 60% of the land. Income | All six | 40 |
| 59 | Icebreaker | Pressure | King | All six | 40 |
| 60 | Frozen Port | Objective | King, or hold all 4 ports for 6 turns in a row. Income | All six | 45 |
| 61 | Floe Hunter | Elite | King, or hold 60% of the land. Income | All six | 55 |
| 62 | Whiteout | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers. Fog | All six | 45 |
| 63 | Frozen Strait | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 7 turns | All six | 60 |
| 64 | Jet Drill | Recon | King | All six | 30 |
| 65 | Air Raid | Skirmish | King, or hold 60% of the land. Income | All six | 40 |
| 66 | Over the Wall | Pressure | King | All six | 40 |
| 67 | Air Base | Objective | King, or survive 8 turns with your King alive | All six | 14 |
| 68 | Fighter Wing | Elite | King, or hold 60% of the land. Income | All six | 55 |
| 69 | Jet Peaks | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers | All six | 55 |
| 70 | Skyfield | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 6 turns | All six | 60 |
| 71 | Cloud Bank | Recon | King, or hold 60% of the land. Income | All six | 40 |
| 72 | Cloud Wall | Skirmish | King, or hold 60% of the land. Income | All six | 40 |
| 73 | Storm Front | Pressure | King, or hold 60% of the land. Income | All six | 55 |
| 74 | Eye of the Storm | Objective | King, or hold the one city for 6 turns in a row. Income | All six | 40 |
| 75 | Cloud Hunters | Elite | King, or hold 60% of the land. Income | All six | 55 |
| 76 | Thunderhead | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers. Fog | All six | 55 |
| 77 | Storm Belt | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 6 turns | All six | 60 |
| 78 | Radar | Recon | King | All six | 40 |
| 79 | Anti-Air Belt | Skirmish | King, or hold 60% of the land. Income | All six | 55 |
| 80 | Tower Raid | Pressure | King, or hold 60% of the land. Income | All six | 55 |
| 81 | Hold the Towers | Objective | King, or hold all four towers for 6 turns in a row. Income | All six | 55 |
| 82 | Air Supremacy | Elite | King, or hold 60% of the land. Income. The enemy uses powers | All six | 55 |
| 83 | Fogbound Radar | Gauntlet | King, or hold 60% of the land. Income. The enemy uses powers. Fog | All six | 55 |
| 84 | Eagle's Nest | Boss (best of 3) | King, or hold 60% of the land. Income. The enemy uses powers. A new enemy pawn every 7 turns | All six | 60 |

Missions 1 to 7 use pawns only, and have no King. Mission 11 has no King either. Every other mission has a King.

### What is new in missions 29 to 42

- **29:** Artillery. This mission has no income.
- **30:** Pawns promote to a Rook.
- **31:** Regions and the pawn double step. Pawns promote to a Queen from here on.
- **33:** Blitz is on sale. Regions return.
- **34:** Annex is on sale.
- **36:** Walls (`#`).
- **37:** A wall with two gates.
- **38:** Fog of war.
- **39:** Neutral militia (`m`).
- **40 and 41:** Fog, walls and enemy powers together.
- **42:** The last boss. Walls, fog, militia, enemy powers and a new enemy pawn every 7 turns.

### What is new in missions 43 to 63

- **43:** Fleets (`f`) and sea (`~`). A Fleet slides over sea in straight lines: up, down, left or right. A slide stops before any piece. A slide cannot capture. A Fleet shoots a piece 1 or 2 squares away in any of the 8 directions, and it stays where it is. Nothing between the Fleet and the target blocks the shot. Fleets can also shoot on land.
- **44:** Shore guns. Artillery covers a narrow channel. No new piece.
- **45:** Ports (`P`). A port is land. A Fleet or Barge can slide into an empty port and stop there. A land piece can walk onto a port too. A port you own pays 2 coins a turn. The hold objective counts ports as well as cities.
- **46:** Barges (`g`). A Barge slides like a Fleet. It also steps one square onto land in any of the 8 directions, and it captures an enemy there. It cannot shoot. A Fleet can shoot a Barge.
- **47:** Hold all four ports for 6 turns in a row.
- **48:** Two Fleets each.
- **49:** The first boss with ships. Enemy powers, reinforcements every 6 turns.
- **50 to 54:** Islands, ports, Fleets and Barges. No new piece and no new rule. Mission 51 has one city. Mission 53 has four ports and a 6-turn hold.
- **55:** Fog at sea. Enemy ships and pieces more than 2 squares from yours are hidden. Enemy powers.
- **56:** Boss. Reinforcements every 6 turns.
- **57:** Ice (digits `1` to `9`). Ice is land until its crack turn. Then it turns to sea. See below.
- **58 to 61:** More ice. Mission 58 cracks the outer ice first, on turns 2, 4 and 6. Mission 60 has four ports across the ice. Mission 61 has a small floe that cracks on turns 4 and 8.
- **62:** Fog and ice together. Enemy powers.
- **63:** Boss. The whole sea campaign. Reinforcements every 7 turns.

#### Ice

A digit on the map is ice. The digit `d` makes the square land until turn `2 × d` starts. Then the square turns to sea and loses its owner. For example, a `3` cracks when turn 6 starts.

- The square shows the number of turns left. A `3` shows `5` on turn 1.
- A piece on the square when it cracks drowns. Fleets, Barges and Jets float.
- Your pieces that drown count toward your piece-loss star.
- Undo also reverses a crack that happened after your last move.

### What is new in missions 64 to 84

- **64:** Jets (`j` and `J`). A Jet flies 1 to 3 squares in any of the 8 directions, over anything. See Jets below. This mission has no income.
- **65:** Two Jets each. Jets never claim land. Only ground pieces do.
- **66:** A wall across the board. Jets and Knights cross it. Nothing can land on it. This mission has no income.
- **67:** Survive. The enemy has three Jets against your two. Last 8 turns with your King alive, or capture the enemy King. This mission has no income.
- **68:** Full armies with two Jets on each side. Promotion to a Queen and double step.
- **69:** Mountains. Jets fly over them. Enemy powers, and the enemy starts with 30 coins.
- **70:** Boss. Enemy powers, and a new enemy pawn every 6 turns.
- **71:** Clouds (`c`). Ground pieces walk on clouds. A Jet cannot land on a cloud or fly through one.
- **72:** A band of cloud across the board with one open square. Jets can cross only through the gap.
- **73:** Clouds on the flanks. The centre is open sky. Promotion to a Queen and double step.
- **74:** One city, ringed by cloud. Jets cannot reach it. Own it for 6 turns in a row.
- **75:** Knights and Jets on both sides. A Knight can land on a cloud. A Jet cannot.
- **76:** Fog, clouds and walls, with enemy powers. Fog hides enemy pieces more than 2 squares from yours.
- **77:** Boss. Clouds in the centre and four cities. Enemy powers, and a new enemy pawn every 6 turns.
- **78:** Radar towers (`T`). A Jet cannot land on or next to a tower that the other side owns. This mission has no income.
- **79:** Two towers each. Each side starts with three owned rows.
- **80:** Four towers in no-man's land. None are owned at the start.
- **81:** Hold all four towers for 6 turns in a row.
- **82:** Clouds and towers, with enemy powers.
- **83:** Fog and towers, with enemy powers.
- **84:** Boss. Four towers, four cities, a cloud bank in the centre, enemy powers, and a new enemy pawn every 7 turns.

## Missions 85 to 100

Missions 85 to 100 use the rules in the sections above, plus the extra armies in the next section. Every mission from 85 to 100 has a King, income, all six powers, the double step, and promotion to a Queen.

| Mission | Name | Role | Objective | Powers on sale | Turn limit |
|---|---|---|---|---|---|
| 85 | The Third Crown | Recon | King. Income | All six | 30 |
| 86 | Crossfire | Skirmish | King. Income | All six | 35 |
| 87 | No Man's Land | Pressure | King. Income | All six | 40 |
| 88 | Let Them Bleed | Objective | Survive 10 turns, or both hostile Kings. Income | All six | 16 |
| 89 | Two Crowns Fall | Elite | Both hostile Kings. Income | All six | 45 |
| 90 | Fog of Three | Gauntlet | Both hostile Kings. Income. The enemy uses powers. Fog | All six | 50 |
| 91 | Three Crowns | Boss (best of 3) | Both hostile Kings, or hold 50% of the land. Income. The enemy uses powers. A new enemy pawn every 7 turns | All six | 60 |
| 92 | The Fourth Banner | Recon | King. Income | All six | 30 |
| 93 | An Ally | Skirmish | King. Income | All six | 30 |
| 94 | The Crossroads | Pressure | King, or hold 50% of the land. Income | All six | 40 |
| 95 | Hold the Crossroads | Objective | Hold all 4 cities for 5 turns in a row, or the enemy King. Income | All six | 40 |
| 96 | Two Against Two | Elite | Both hostile Kings. Income | All six | 45 |
| 97 | Fog of Four | Gauntlet | Both hostile Kings. Income. The enemy uses powers. Fog | All six | 50 |
| 98 | Four Corners | Boss (best of 3) | All three hostile Kings, or hold 45% of the land. Income. The enemy uses powers. A new enemy pawn every 7 turns | All six | 60 |
| 99 | Joint Chiefs | War (one game) | Both hostile Kings, or hold 55% of the land. Income. The enemy uses powers | All six | 60 |
| 100 | Superpower | Boss (best of 3) | All three hostile Kings, or hold 45% of the land. Income. The enemy uses powers. A new enemy pawn every 6 turns | All six | 70 |

"Hostile King" means the King of an army that is not on your team. See Extra armies.

### What is new in missions 85 to 100

- **85:** Violet, a third army, with two Knights. Violet has no King.
- **86:** Violet has a Bishop, a Knight and two Rooks.
- **87:** A mountain splits the middle of the board. Violet has a Queen, a Bishop, two Knights and two Rooks.
- **88:** Violet has a King, a Queen, two Rooks and two Bishops. Survive 10 turns, or take both hostile Kings.
- **89:** Violet has a King. You must take the enemy King and the violet King.
- **90:** Fog with two squares of sight. Violet has a King. The enemy starts with 40 coins.
- **91:** Boss. Four cities and a mountain in the middle. Violet has a King, a Queen, two Rooks and two Knights.
- **92:** Violet on the left and orange on the right, each with one Knight and no King.
- **93:** The first ally. Violet is teal, and it fights for you. Teal pieces never take yours, and you cannot move them. Orange is against everyone.
- **94:** Four armies and no allies. Violet and orange each have a Rook, a Knight and a Bishop.
- **95:** Four cities in the centre. Hold all four for 5 turns in a row.
- **96:** Two against two. Teal is your ally, and orange is with the enemy. Take the enemy King and the orange King. Losing your ally's King does not lose the game.
- **97:** Two against two in the fog.
- **98:** Boss, free for all. Three hostile Kings. The enemy starts with 55 coins.
- **99:** A war level, one game, two against two. Jets, towers, clouds and cities. Teal and orange both have a Jet.
- **100:** The final boss, free for all. Three hostile Kings, Jets, towers, clouds and cities. Best of 3.

## Objectives

A mission can have more than one way to win. The first condition that becomes true decides the game.

- **King.** Capture the enemy King to win. If your King is captured, you lose. Artillery can capture a King by shooting it. A Jet can capture a King by landing on it. With extra armies, every hostile King must fall. Your ally's King does not count, and losing it does not lose the game.
- **Flag.** Get one of your pawns to the top row to win. If an enemy pawn reaches the bottom row, the enemy wins. If you capture every enemy pawn, you win. If you lose every pawn, you lose. Only missions 1 to 7 use the flag objective. On flag missions, the enemy has only pawns.
- **Dom.** Hold the set share of the land. Mountains, walls and sea do not count. Cities, ports, radar towers and clouds count as land. Ice counts as land until it cracks. Missions 24, 26 to 28, 30, 31, 33 to 38, 40 to 42, 45, 48 to 50, 52, 54 to 56, 58, 61 to 63, 65, 68, 69, 70, 71, 72, 73, 75, 76, 77, 79, 80, 82, 83 and 84 use 60%. Missions 91 and 94 use 50%. Missions 98 and 100 use 45%. Mission 99 uses 55%. Your team's land counts, so your ally's land counts for you. A dominance win needs at least the set share. Any other team that reaches the share wins for its side.
- **Survive N.** Keep the game going until N full turns have passed. Mission 4 uses 8. Mission 25 uses 10. Mission 67 uses 8. Mission 88 uses 10. You still lose if an enemy pawn reaches the bottom row on a flag mission. On a King mission, your King must still be alive when the turns run out. The turn bonus of a survive mission is never below N + 1, because the win is counted on the turn after the last one. Mission 67 therefore has a turn bonus of 9, and mission 88 has 11.
- **Hold N.** Own every city, every port and every radar tower at the end of N turns in a row. The count resets if you lose one. Mission 13 has four cities and uses 5 turns. Mission 18 has two cities and uses 5 turns. Missions 32 and 39 have two cities each and use 6 turns. Missions 47, 53 and 60 have four ports each and use 6 turns. Mission 51 has one city and uses 5 turns. Mission 74 has one city and uses 6 turns. Mission 81 has four towers and uses 6 turns. Mission 95 has four cities and uses 5 turns. A hold count uses only squares you own. Your ally's cities do not count.
- **Escort.** Your Rook must reach the top row. If it is captured, you lose. Mission 11 uses this objective.

When the turn limit passes, the side with more land wins. A tie goes to the enemy. With extra armies, your team wins at the limit only with strictly more land than every other team. Two objectives are the exception. In a hold mission or an escort mission, you lose at the turn limit, even if you hold more land. Missions 11, 13, 18, 32, 39, 47, 51, 53, 60, 74, 81 and 95 are affected.

## Waves

A wave model adds enemy pawns during a mission. It is set by the `waves` field in `data.js`, with `every` (turns between waves) and `n` (pawns per wave). The enemy's first wave comes on turn `every + 1`. After that, a wave comes every `every` turns.

Each wave places `n` new enemy pawns on empty land in the enemy's back row. If the back row is full, it uses the next row down, up to the middle of the board. Waves skip radar tower squares (`T`), so a wave pawn never stands on a tower and cannot flip one.

Waves appear on the fifteen boss missions: 7 (every 4 turns), 14 (every 5), 21 (every 5), 28 (every 6), 35 (every 6), 42 (every 7), 49 (every 6), 56 (every 6), 63 (every 7), 70 (every 6), 77 (every 6), 84 (every 7), 91 (every 7), 98 (every 7) and 100 (every 6). Mission 99 is not a boss, so it has no waves.

## Best of 3

Only boss missions (7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84, 91, 98 and 100) are best of 3. The other missions are one game. Mission 99 is one game.

- In a best-of-3 mission, you need 2 wins to clear it. Two losses end the series. Then you start the mission again.
- In a one-game mission, one loss means the mission failed. You start it again.
- The mission map does not draw the series score. It is in the boss badge's accessible label. See The mission map.

## Powers

You can use one power per turn as well as your move. You can hold up to three copies of each power at once. Blitz is limited to 2 in each game. Coins and powers last for one game only. You pay for Evolve when you choose the new piece type.

| Power | Cost | First mission | Effect |
|---|---|---|---|
| Reinforce | 25 | 17 | Place a new pawn on an empty square you own. The pawn cannot go on the top row. |
| Fortify | 20 | 18 | Shield one of your pieces. The shield lasts until the enemy's turn ends. A shielded piece cannot be captured or shot. |
| Airstrike | 45 | 25 | Destroy any enemy piece except the King. From mission 85, only hostile pieces are targets, so your ally's pieces are never targeted. Shielded pieces cannot be targeted. Neutral militia cannot be targeted. |
| Evolve | 40 base | 26 | Change one of your pieces other than the King into a different type. Choose Pawn, Knight, Bishop, Rook or Queen. |
| Blitz | 60 | 33 | Take two moves this turn. The move after you use Blitz does not end your turn. The second move does. You can buy and use at most 2 in each game. When both are used, the Armory button reads **Used up**. |
| Annex | 60 | 34 | Convert an enemy piece, except the King or Queen, that stands on your land, or on a square that touches your land on one of its 4 sides. Shielded pieces cannot be targeted. Neutral militia cannot be targeted. Sea is never owned, so a ship on sea can be annexed only when the sea square touches your land on one of its 4 sides. Only hostile pieces can be annexed, so your ally's pieces cannot be. Annex cannot take a Pawn on your own promotion row. A Pawn moves the way of its owner, so on that row it could never move again. The same check blocks Evolve into a Pawn on that row. |

Each mission lists the powers it sells. A power that a mission does not list is locked there. The Armory shows locked powers with the mission where they unlock.

Use Evolve from the power dock or choose it in the Armory, then tap one of your eligible pieces. The selector shows each option's price and disables choices you cannot afford. The price is 40 coins plus 10 for each point of value gained, or minus 10 for each point lost, with a minimum of 10 coins. Pawn is worth 1, Knight and Bishop 3, Rook 5 and Queen 9. Jets, Fleets and Barges count as 3 and Artillery counts as 4 when evolved. Old saves convert stocked copies to score once. See Coins and stars.

## Enemy powers

A mission with `enemyPowers` lets the main enemy (side 2) spend coins on Airstrike and Reinforce. Missions 26 to 28, 33 to 35, 40 to 42, 49, 55, 56, 62, 63, 69, 70, 76, 77, 82, 83, 84, 90, 91, 97, 98, 99 and 100 have it. Enemy powers only hit your pieces.

- **Airstrike.** When the enemy has 45 coins, it fires with a 55% chance each turn. It destroys your most valuable piece that is not the King and not shielded. The candidates are Jets, Knights, Bishops, Rooks, Queens and Artillery. Pawns, Fleets and Barges are never chosen. Your King is never chosen. Each piece lost this way counts towards your piece-loss star.
- **Reinforce.** When the enemy has 25 coins, it places a pawn with a 50% chance each turn. It picks an empty square it owns, not on the bottom row. If it has fired an Airstrike that turn, it does not also Reinforce.

The enemy starts with the coins set by `ewallet`. On income missions, it also earns income each turn, by the same formula as yours.

## The Armory

The Armory opens when a mission has at least one power on sale. Missions 17 to 100 have one.

The Armory button stays locked until you have 50 coins at least once in the mission. Once it opens, it stays open for that mission. You can only open it on your own turn. In a two-player game the Armory is open from the first turn. See Two players.

The Armory also sells **Sidestep Orders** for 30 coins. It appears in every Armory. Once you own it, a pawn that has no empty land straight ahead can step sideways onto empty land. Only your pawns get it.

Outside a two-player game, Sidestep Orders are saved as soon as you pay. A restart, a lost game, or leaving the battle does not take them back. If the purchase is your last action, **Undo** gives the 30 coins back and removes the saved upgrade. Reset progress clears it. In a two-player game the card reads **For this game.** and nothing is saved.

## Undo and Hint

**Undo** takes back your last move or power. It also takes back the enemy's reply that followed it. It restores the board, your coins, your powers, the turn number, the hold streak and the ice. Undo works only on your turn. It is off while a tip is showing. In a two-player game Undo works differently. See Two players.

**Hint** picks one of your moves and shows it. It scores each move against the goal of the mission, and it looks ahead. The look-ahead covers your move and the enemy's reply. When you have 60 moves or fewer, it also covers your next move.

The score follows the goal. A win on the board now beats every other choice. On a turn-limit mission, land counts for more as the limit comes near, and a lead in land counts for more too. On a hold mission, Hint favours owning the cities, ports or towers, and it favours pieces that can reach them. On an escort mission, it favours moving the escorted piece towards the top row.

Hint avoids a position you have already reached many times. It uses the full board, including hidden pieces, so it can point at a hidden piece. See Fog of war. The enemy computer does not use this score. Two-player games have no Hint.

## Coins and stars

**Coins** are spent in the Armory, and only in the game you are playing. You earn them in three ways:

- **Captures.** A captured piece pays: pawn 5, knight 10, bishop 10, rook 15, queen 25, artillery 12, fleet 12, barge 8, Jet 12. The King pays nothing. Captured violet and orange pieces pay the same as enemy pieces. A neutral militia pawn pays 5, like a pawn.
- **Land.** You earn land coins only when your move makes the square yours. A neutral square pays 2. An enemy square pays 3. From mission 85, a square of any hostile army pays 3. Stepping onto your ally's land pays nothing, because it does not change hands. A square you already own pays nothing. A Jet earns nothing for landing, because a Jet never claims land. A shot earns no land coins either.
- **Income.** Income is set per mission by the `income` field. It is on in every mission from 10 onward, except 11, 29, 43, 44, 46, 57, 59, 64, 66, 67 and 78. Income starts at turn 2. You get 2 coins for each city you hold, 2 coins for each port you hold, plus 1 coin for every 8 squares of land you own, rounded down. You also get the bonus for each region you hold. Radar towers pay nothing. Only you and the main enemy earn income. Violet, orange and teal earn none. See Regions.

Each mission has a **grant**. You start the game with exactly the grant in coins. Coins from another game do not carry over. Missions 1 to 16 have no grant, so they start with 0 coins. From mission 17 on, the grant is set in `data.js`, for example 50 coins in missions 17, 29 and 30. Restart gives you the grant again.

**Stars** rate a cleared mission. You get one star for a win. You get a second star if you win within the mission's turn bonus. You get a third star if you lose no more than the mission's piece bonus. The stars you keep are the best from the games in the series.

**Score** is the total you keep across games. It is shown in the map header. It buys nothing. Each game you win adds to it:

- the coins you earned in that game, from captures, land and income,
- the mission award, which is `40 + 3 × the mission number`,
- 15 coins if you won within the turn bonus,
- 15 coins if you lost no more than the piece bonus,
- 30 coins if you cleared the mission.

Spending coins does not reduce the score. A lost game adds nothing. The result screen shows the rows and the new **Score** total.

## Regions

Some missions split the land into regions. Missions 31, 33 and 35 use three regions:

- Northmark, 2 coins: rows 0 to 2.
- Heartland, 4 coins: rows 3 and 4.
- Southreach, 2 coins: rows 5 to 7.

Own at least 80% of a region's land squares to earn its bonus every turn. Tap a region chip under the land bar to show that region on the board.

## Fog of war

A mission with `fog` hides enemy pieces. Missions 38, 40, 41, 42, 55, 62, 76, 83, 90 and 97 use `fog: 2`.

An enemy piece is hidden when it is more than 2 squares from every piece on your team. Your team is you, and your ally if you have one. Any hostile army counts as the enemy here. Distance counts diagonals as one square. A hidden piece is not drawn. Tapping its square does not select it.

Two things still show hidden pieces:

- A capture ring. When one of your pieces can capture a hidden piece, the square shows a red ring.
- Hint. It uses the full board, so it can point at a hidden piece.

Threats does not use the full board. It marks your pieces that an enemy can capture next turn, but it counts only enemy pieces you can see. A hidden enemy piece does not mark your piece.

The enemy computer is not blinded. It plays with full knowledge of the board.

## Extra armies

From mission 85, the board can hold two more armies besides you and the main enemy.

- **Violet** is side 4. Its pieces have codes starting at 40. If violet is your ally, it is teal.
- **Orange** is side 5. Its pieces have codes starting at 50.

Both armies have no pawns. They have no income and no powers. In the level data, violet and orange pieces use the lower-case letters `n`, `b`, `r`, `q`, `k`, `a`, `j`, `f` and `g`.

### Teams

Armies on one team never capture each other, and they never take each other's land. Team 1 is you. Without a `teams` setting, every army is its own team, so every pair is a rival.

- `teams: { 4: 1 }` puts violet on your team. Violet is teal. Mission 93 uses this.
- `teams: { 4: 1, 5: 2 }` makes it two against two. Violet is on your team. Orange is on the main enemy's team. Missions 96, 97 and 99 use this.

### Turn order

After your move, each computer army moves in this order: the main enemy (side 2), then side 4, then side 5. An army with no pieces left is skipped. An army with no legal move passes. You cannot move violet, orange or teal. You can select only your own pieces.

The brief of mission 93 says teal moves right after you. The turn order above is the one the code uses. Teal moves after the main enemy.

### Win rules

- On King missions, every hostile King must fall. Your ally's King does not count. If your King falls, you lose.
- At the turn limit, your team wins only with strictly more land than every other team. A tie goes to the enemy.
- A domination win needs your team to hold the set share of the land.

### Land and objectives

- Your ally's land counts as your team's land for the turn limit and for domination.
- Walking onto your ally's land does not take it.
- A hold count uses only squares you own. Your ally's cities do not count.
- Only you and the main enemy earn income.

### Powers and fog

- Your Airstrike and Annex target only hostile pieces. Your ally's pieces are never targets.
- Enemy powers, when a mission has them, hit only your pieces.
- Fog works from your whole team. Your ally's pieces show hidden enemies too.

### Engine helpers

These functions are in `engine.js`. The browser loads them as globals. The tests load them the same way.

- `hostile(st, a, b)`: true when sides `a` and `b` are enemies. The militia (side 3) is an enemy of everyone. A side is never hostile to itself.
- `isFoe(st, s)`: true when side `s` is a hostile army from your point of view.
- `aiSides(st)`: the computer armies that still have pieces, in turn order. For example `[2, 4, 5]`.
- `view(st, side)`: returns `{ st, side }`. The copy has two sides. The team of `side` is one side, and every other army (except the militia) is the other side. The board you pass in does not change.
- `aiMove(st, side, depth, noise)`: returns one move for `side`, or `null` when it has none. It does not change `st`. On a level without extra armies, it calls `search` directly.
- `landByTeam(st)`: returns an object that maps each team number to the number of land squares that team owns.
- `landLead(st)`: true when your team holds strictly more land than every other team.
- `search(st, side, depth, noise, only)`: the same search as before, with an optional fifth argument. `only` is an object keyed by square index. When it is given, only the pieces on those squares can move at the root. `aiMove` uses it.

Each computer army plans against the others as one opponent. `view` merges the armies into two sides, so the search never sees more than two.

## Saving progress

Progress saves in your browser's `localStorage`, under the key `chessrisk.superpower.v2`. The save holds your username, country, avatar, score, Sidestep Orders, stars, the series score for each mission and your sound settings. If you made a custom country, the save also holds its name and flag. Coins and powers are not saved. The score changes only when you win a game. Sidestep Orders are saved when you buy them, outside a two-player game. The save is written after every game, win or loss. The board view and camera angle are kept in two more keys, `chesqwest.boardView` and `chesqwest.boardCam`. A save belongs to one browser and one address. `http://localhost:8765` and `http://localhost:8766` have separate saves.

**Reset progress** clears stars, score, Sidestep Orders and series scores. It keeps your username, country, avatar and sound settings. The button is on the Settings sheet. See Settings.

### Migration from v1

If there is no `chessrisk.superpower.v2` save but there is a `chessrisk.superpower.v1` save, the game migrates the v1 data once. The migration runs on load and writes the v2 save at once. The v1 save is not changed or deleted.

The v1 save had 12 missions in six tiers of two. The migration uses only the first four tiers:

- If the second mission of a tier was cleared, all seven missions of the new confrontation get that star rating.
- If only the first mission of a tier was cleared, the first three missions of the new confrontation get that star rating.

The v1 tiers 5 and 6 are not migrated. Series scores are not migrated.

### Older v2 saves with coins and powers

Before the coin rework, a save kept your coins and stocked powers between missions. On the first load after the update, the game does this once:

- Each stocked power converts to score, at the power's current price. A stocked Blitz adds 60 and a stocked Annex adds 60, even if you paid less for it. The stock is then removed.
- The coin balance you carried over stays in the save as your score. It is not spendable.
- The game writes the save at once.

## Motion

The result screen, the briefing, the How to play cards, the Armory, the piece moves on the board, the mission films on the map and the walk to the next mission after a win animate. Most of the motion runs only when the system does not ask for reduced motion. See Reduced motion below.

### Piece motion

`superpower/motion.js` holds one table of motions for each piece type. The 3D board (`pieces3d.js`), the flat board (`ui.js`) and the mission films (`story.js`) all read it, so a Knight jumps the same way in each. The four kinds of motion are move, attack, fire and die. The times below are on the board, in milliseconds.

| Piece | Move | Attack | Blow lands after | Fire | Shot lands after | Die |
|---|---|---|---|---|---|---|
| Jet | 560 | 680 | 408 | — | — | 820 |
| Pawn | 360 | 460 | 276 | — | — | 640 |
| Knight | 470 | 640 | 448 | — | — | 800 |
| Bishop | 500 | 620 | 384 | — | — | 860 |
| Rook | 440 | 600 | 384 | — | — | 760 |
| Queen | 520 | 660 | 396 | — | — | 940 |
| King | 540 | 720 | 504 | — | — | 1150 |
| Artillery | 500 | 580 | 371 | 580 | 162 | 760 |
| Fleet | 580 | 680 | 435 | 600 | 162 | 1050 |
| Barge | 620 | 700 | 462 | — | — | 980 |

- A blow lands at the time in the "Blow lands after" column. The piece it hits stands still until then.
- Only Artillery and Fleet fire. A shot lands at the time in the "Shot lands after" column.
- The 3D board plays these motions only when the 3D models are on. The flat board plays them only when the browser has the Web Animations API (`board.animate`).
- With reduced motion, no piece plays these motions. On the 3D board, a piece that dies disappears after 380 ms. The gold glow on a winning 3D piece grows in 260 ms instead of 950 ms.

The 3D pieces also have gold trim on the hoops and crown parts, a painted-studio reflection on the body, a soft shadow under each piece, dust while a piece moves, a muzzle flash on a shot, and sparks where a piece is struck. `CQ3D.fire(fromC, fromR, toC, toR)` tells the 3D board that the next shot starts on one square and lands on another. `ui.js` calls it from `beam()`, so the piece that fired makes its fire motion without a step.

### Result screen

The win or loss soundtrack starts with the board animation. On a win, the enemy King bursts, the squares turn green and the winning army's pieces double in size with gold auras. On a loss, the squares and pieces burst apart amid a flash and debris. Both sequences play in 2D and 3D, and the scorecard opens after three seconds. Reduced motion uses color and glow and opens the scorecard after 650 ms.

On a win:

- The title slams in, with a light sweep across it.
- Up to three stars appear one after another. Each star has a ring that pulses once.
- The reward rows arrive one after another. The amounts count up to their final values. The **Score** row counts from your old score to your new one.
- A boss win adds a glow behind the title. Clearing the last mission uses a gold glow and a gold title.
- Sparks fall across the sheet in your army colour and the colours of your flag. There are 36 sparks, or 60 for a boss or final win. The spark layer is removed when its animation ends.
- The primary button glows. The sparks and the glow do not block the button. You can click it while they play.

On a win with a next mission, the sheet has two buttons. **Next mission** is the primary button. **Mission map** goes to the map without the walk. **Next mission** starts the walk. See After a win.

On a loss, the sheet fades in. It shows no sparks, no count-up and no reward rows.

### Briefing and How to play

- **The face-off** slams its two flags together, with a drum and a clash. Each part arrives on its word, or on a timer when there is no voice. See Face-off.
- **The example** runs its moves on its own board. Its marks, moves and land bar change as the example plays. Its text changes with each part. See Example.
- **How to play** shows its **What you can use** cards one after another. Their numbers count up.

### Armory

- When the Armory opens, its cards arrive one after another. A locked card shows a lock icon.
- Buying a power highlights its card with a glow. The **Owned** text (for example `Owned 1/3`, or `0/2` for Blitz) and your coin count pop.
- Tapping a locked card shakes its lock icon. The tap buys nothing.
- Sidestep Orders is the last card. It follows the same arrival and purchase motion.

### Reduced motion

When the system asks for reduced motion (`prefers-reduced-motion: reduce`), the game:

- shows no sparks on the result screen,
- shows final numbers at once, with no count-up,
- turns off the slide-in, the glow and the sweep effects. The stylesheet also shortens every remaining animation to one short run,
- moves 3D pieces straight to their new square, with no slide,
- plays no piece motion on the 2D or 3D board (see Piece motion),
- draws each mission film and each theatre's weather as one still frame, 3.2 seconds into the film,
- still lets you turn the 3D board by dragging it, because that is your own control.
- does not shake a locked card,
- draws each example in the briefing as one still picture, at the moment that best explains its line,
- plays no walk to the next mission after a win. The curtain still shows, and the briefing opens as the curtain lifts (see After a win).

If the setting changes while a result is open, the sparks and counts stop.

Nothing waits for an animation before it lets you act. A button stays clickable while its animation plays.

## Soundtrack

The game plays one Mozart track, "One King Standing". It is cut into three files in `superpower/audio/`. The cue times in `music.js` are seconds inside these files.

- `cq-a.mp3`: the original track from 0 to 95 s.
- `cq-b.mp3`: the original track from 149 to 208 s. Time in the file is the original time minus 149.
- `cq-c.mp3`: the original track from 94 to 149 s. Time in the file is the original time minus 94.

`music.js` plays these cues. A cue marked "version" has several parts, and `pick` chooses one.

| Cue | When it plays | Parts (file, seconds) | Volume |
|---|---|---|---|
| `title` | Home screen | a, 0 to 51 and 13 to 51, looped | .85 |
| `map` | Mission map. The version follows the theatre of the next mission to play | land: c 0 to 23, a 84.5 to 94.2, a 13 to 36. sea: a 52 to 84, a 3 to 13. air: a 36 to 51, a 3 to 13, c 0 to 23. mixed: c 23 to 54.5, b 0.5 to 21 | .6 |
| `build` | Mission start, and two-player start. Then the battle music | Three lifts, one picked by mission number modulo 3: a 50 to 62, a 64 to 76, c 22.5 to 34. A boss: b 23.5 to 38 | .95 |
| `battle` | The calm battle mood. Low-pass filter at 2600 Hz, fades in over 2.5 s | a 3 to 13, a 13 to 36, a 84.5 to 94.2, c 0 to 23 | .32 |
| `fight` | The battle mood after the first capture. Low-pass at 5000 Hz | c 23 to 54.5, a 52 to 84 | .38 |
| `peril` | A visible enemy threatens your King, or the turn limit is fewer than 3 turns away (not on survive missions). Low-pass at 4000 Hz | b 0.5 to 21, a 36 to 51 | .42 |
| `final` | Enemy pieces are at most 40% of their start count, or one piece, with no fog. Low-pass at 7000 Hz | b 25 to 58 | .42 |
| `lift` | The next mission, after the wipe. Holds for 1.8 s. Version picked by mission number modulo 2 | a 51.6 to 66, or c 22.5 to 37 | .95 |
| `win` | A won game. Version: game (a won game of a best-of-3 series that is not yet cleared), clear (a cleared mission), boss (a cleared boss mission) | game: c 38 to 54.5, fades out over 4 s. clear: a 64 to 84, fades out over 4 s. boss: b 25 to 58, fades out over 4 s | .95 |
| `lose` | A lost game | b 0.5 to 21, fades out over 4 s | .7 |

Rules that apply to the cues:

- The battle mood is checked on every turn. Once a mood starts, it plays for at least 12 seconds before another mood can start.
- The first tap or key press must happen before sound can start. Browsers block sound until then.
- A music fault does not stop the game. `music.js` catches its own errors and logs them to the console.

The cue name `battle` is the calm mood. The other three moods are `fight`, `peril` and `final`. `ui.js` picks the mood in `battleMood()`.

`music.js` has `duck(on)`. The face-off calls it: `duck(true)` lowers the music while the face-off speaks, and `duck(false)` brings it back when the face-off ends.

The face-off also plays three sound effects, `slam`, `drum` and `clash`. They are in the `SFX` object in `superpower/ui.js`. They are synthesised, so they need no audio files.

## Tests

The tests need Node. The repo does not state a version. The test file uses only built-in modules (`fs`, `path`, `vm`), so you do not run `npm install`.

From the repository root, run:

```
node tests/levels.test.js
```

The tests load `superpower/engine.js` and `superpower/data.js`. They check:

- **Campaign.** Fifteen act entries: 14 confrontations and the finale. Levels 1 to 100 are built, and every act is playable. Level numbers run in order. Each level sits in its act and slot. The two finale levels set their own role.
- **Each level.** Map and pieces are the same size. Map and piece characters are valid. Map characters include `c` and `T`. Piece characters include `j` and `J`. The board is between 4 by 4 and 12 by 8. Only Fleets and Barges stand on sea at the start. No Fleet starts on land. No Jet starts on a cloud. Each side has one King, and each extra army has at most one. Extra-army pieces use lower-case letters from `nbrqkajfg`, and they have no pawns. Flag, escort and hold rules have the pieces or squares they need. Neither side is decided at the start. Both sides have a legal first move. No side has a free capture of a Knight or better on move 1. Every power named is a real power. The briefing has its text. The grant covers the cheapest power the level sells. Tutorial steps match the board.
- **Teaching order.** Rook at level 8, Knight 15, Bishop 16, Queen 22, Fleet 43, Barge 46 and Jet 64. No piece appears before its level. Each power appears at its unlock level. No level adds more than one power. No power drops after level 17.
- **Difficulty.** In each confrontation, the recon enemy is no sharper than the pressure enemy. The boss has waves or enemy powers. Non-boss levels have no waves. Average enemy sharpness rises from confrontation to confrontation across all fourteen.
- **Objectives and rules.** Survive, hold (cities, ports and towers), escort, the turn limit, waves (including the fallback row on level 42, and skipping radar towers), neutral militia, walls, ports (docking, port income and the hold count), Barges (sliding, one step onto land, no shots, capture on shore), and ice (cracking on time, drowning, Fleets, Barges and Jets floating, and an enemy King that drowns).
- **Scripted walkthroughs.** Three walkthroughs, for levels 43, 46 and 64, check that the rules connect up.
- **Phase 4 block (Jets, clouds and towers).** The block checks these:
  - the Jet's type and code,
  - a Jet's range of three squares, and that it does not fly four,
  - flight on a diagonal, and flight over a row of pawns,
  - flight over a wall (`#`) on level 66, and that it never lands on that wall,
  - a Jet captures where it lands,
  - a Jet claims no land,
  - a Jet never lands on a wall,
  - a cloud stops a Jet's landing and its flight, and an open gap lets it through,
  - a Knight can land on a cloud,
  - a city ringed by cloud cannot be reached by a Jet,
  - a Jet cannot land on or next to an enemy tower, and it can still fly over those squares,
  - a tower you own closes the squares to the enemy's Jets, but a tower nobody owns closes nothing,
  - a pawn on foot takes a tower and owns it,
  - a radar tower counts for the hold objective,
  - a three-flight walkthrough on level 64,
  - the enemy search returns a legal move on a Jet level,
  - clouds appear only from level 71, towers only from level 78, and each Jet level starts with a Jet for each side.

- **Phase 5 block (extra armies, teams and the finale).** The block checks these:
  - the team tables of levels 85, 93 and 96, and that a two-army level has no extra-army flag,
  - `hostile` and `isFoe`, with an ally, a rival and the militia,
  - that no army generates a capture of a team-mate, over 120 random plies on levels 93 and 96,
  - `view`: the two-side copy, and that it does not change the real state,
  - `aiMove` returns a legal move for every computer army on levels 85 to 100, and `aiSides` lists them,
  - the enemy King leaves a Knight's attack when it can (level 85),
  - the King rules on levels 89 and 96: every hostile King must fall, and an ally's King does not count,
  - `landLead` and `landByTeam`, including an ally's land,
  - a violet move claims free land, and an ally walking over your land does not take it,
  - the armies in the data are on the board, and extra armies own land and have no pawns,
  - a computer-against-computer game finishes on every level from 85 to 100.
- **Turn one.** No campaign level lets side 1 win on its first turn, with any power it sells, any move, or a Blitz. Level 64 is the exception. Its only first-turn win is a two-move Blitz, which the tip teaches. This check applies each power and Blitz only to ask whether a win is possible on turn one. It does not check how the powers work.
- **Two-player boards.** Each board in `DUELS` must be a two-player board with no waves, no enemy powers and no steps. It must have no fog, hold, survive, escort or extra army. It must give each player at least 50 coins, and it must have a name, a sub-title, a goal and news. Its layout must be symmetric for both sides. Neither player may have a first-turn win. Building and playing the boards must not change the campaign missions they copy.
- **Closing a round.** `closeDuel` ends a two-player game at once when a King is captured, and it leaves the turn count where it is. The turn before the limit is still played. At the limit, more land wins for that player. Equal land is a draw, not a win for the computer.
- **Hint.** `hintMove` gives a legal move on every mission from the start. It takes a capture or a land win that is on the board. It does not choose a position that has come up many times. It leaves the real board unchanged. The `goalMap`, `goalScore` and `stepsFrom` helpers are checked too.

The Phase 5 block has five `CONTROL` lines. The full run of the test file has 2164 checks. A full pass prints `2164 of 2164 checks passed`.

Each objective check has a negative control. A `CONTROL` line passes when the check rejects a wrong value.

`levels.test.js` does not check fog, regions, Fortify, Evolve, Blitz, Annex, Sidestep Orders or the Artillery move rules. `tests/battle.test.js` covers some of these (see Tests). Fleet shots are checked only in the level 43 walkthrough. The fog rules for Jets are not checked. `levels.test.js` does not load `ui.js`. So the turn loop, the land meter, the colours, the mini board and an ally's sight in the fog are not tested by it. The Hint's move choice is tested. The Hint button is not. The UI tests below load `ui.js`, but they do not test Hint or fog.

Each check prints one line, starting `PASS` or `FAIL`. A failed check prints the reason after `<-`. The last line gives the count, for example `N of M checks passed`. If a check fails, the last line also says how many failed. The process exits with code 1 if any check fails.

A `CONTROL` line is a negative control. It passes when the check rejects a deliberately wrong value. A `FAIL CONTROL` line means that check no longer rejects the wrong value.

### Simulation

The `--sim` option plays a depth-2 player against each mission's enemy. The default is 8 games per mission. Set `GAMES` to change it. Set `FROM` to start at one mission number. Each run plays every mission from `FROM` to the last built mission.

In PowerShell:

```
cd <path-to-repo>
$env:GAMES = "20"
node tests/levels.test.js --sim
```

To run only the air levels, with four games each, set `FROM` too:

```
cd <path-to-repo>
$env:FROM = "64"
$env:GAMES = "4"
node tests/levels.test.js --sim
```

In a POSIX shell, from the same folder:

```
GAMES=20 node tests/levels.test.js --sim
FROM=64 GAMES=4 node tests/levels.test.js --sim
```

Each `SIM` line shows the mission number, name, role, win rate and average turns. Look for rows at 0% or 100%. They can mean a mission is too hard or too easy.

The simulation player searches two plies: its own move and the enemy's reply. It cannot plan a sea crossing or an air route that takes several moves. So many sea levels and land-goal levels read 0% there. A tie at the turn limit goes to the enemy, which also lowers the land-goal rows. Read those rows as a limit of the simulation, not as proof the level cannot be won.

The simulation does not model powers, income, enemy powers or fog. Missions 17 and up read easier in the simulation than they play. Waves and ice are modelled. On levels 85 to 100, the simulation moves only you and the main enemy. Violet, orange and teal never move in it, so those rows do not test the extra armies.

The search behind the simulation and the Hint has no Jet-specific code. It gets Jet moves from the same move generator as every other piece, and it scores a Jet with the same value as any other piece (340). It does not know that a Jet is a special case. Its moves are only as good as that generic search. With extra armies, the search sees two sides only. See `view` under Extra armies.

Balance for levels 29 to 100 is untuned. Treat the simulation as a smoke test only. It shows that a level runs. It does not show that a level is fair.

### UI tests

`tests/ui.test.js` loads the game in headless Chrome or Edge and checks the screens described in this README. It covers:

- the home screen and the Settings sheet, including the owner-only test tools. They must show for `clifton` (any case) and stay hidden, and refuse to run, for other names,
- the country editor: the live preview, stripe direction, stripe count, emblem, saving a custom country, the army colour it sets, bad saved data, and the restore tile,
- that your 2D pieces have no flag print, and that a custom flag sets the two colours of your pieces,
- the battle header, the Mission card, the camera reset, and the pause menu, where Restart and Home each need a second tap,
- the Armory: opening it, buying a power and its purchase highlight, and taps on a locked card,
- the result screen, the stagger of the briefing stat tiles, How to play cards and Armory cards, and the motion checks, with normal motion and with reduced motion,
- the battle layout at two widths, 375 and 1280 pixels, in both 2D and 3D, with the tips on and off.

It needs:

- **Node 22 or later.** The file uses the global `fetch` and `WebSocket`.
- **Chrome or Edge.** The file looks for a browser in this order: the `CHROMIUM` environment variable, `C:/Program Files/Google/Chrome/Application/chrome.exe`, `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`, `/usr/bin/chromium`, and `/usr/bin/google-chrome`. Set `CHROMIUM` to use another browser. If the file finds none of them, the run stops with `Set CHROMIUM to the path to Chrome or Edge.`

The file uses only built-in Node modules, so you do not run `npm install`.

In PowerShell:

```
cd <path-to-repo>
node tests/ui.test.js
```

To use a browser that the file does not find, set `CHROMIUM` first:

```
cd <path-to-repo>
$env:CHROMIUM = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node tests/ui.test.js
```

The run starts a local server for `superpower/` on a free port. It starts the browser headless, with a temporary profile, and runs the checks in the page. It deletes the temporary profile at the end.

The run checks the motion twice. The first pass uses normal motion. The second pass emulates `prefers-reduced-motion: reduce`.

The test hook `window.CR.resultDelay` overrides the result delay in milliseconds. Use `null` for the default or `0` to show the scorecard immediately. The tests in `tests/battle.test.js` cover the default delay, soundtrack, Evolve rules, Sidestep Orders saving and Undo, and View controls. They also cover:

- **The journey to the next mission.** A full walk to the next badge, then one briefing. A tap on the layer, **Skip** and Escape each end the walk at once. Reduced motion draws no walk. A second **Next mission** during the curtain or the walk adds no second walk. A replay of a cleared mission does not show the badge as locked. A walk into a new theatre shows `New theatre`. `JOURNEY.go` to a missing badge calls `then()` at once. The service worker caches `journey.js`, and `index.html` loads it before `ui.js`.
- **Flag colours.** The `flagPair` rules for your piece colours, including pale flags and one-colour flags.
- **Face-off focus.** Focus goes to **Skip** when the face-off opens, and its label names the two countries. The page behind it is inert. Skip, or the normal end, makes the page usable and moves focus to the mission name.
- **Dead code.** No game file calls `STORY.brief`. The test fails if one does.
- **The examples fingerprint.** The test named `the examples of all 100 missions are unchanged by the faster search` takes a SHA-256 over the planned examples of all 100 missions, in mission order, and compares the first 24 hex digits with a fixed value in the test. A deliberate change to missions or examples needs a new value there. Change that one value in `tests/battle.test.js`.

Run them from the `ChessRisk` folder with `node tests/battle.test.js`. The repo has no `package.json`. The file loads the `jsdom` package, unless you set `JSDOM` to the path of a jsdom module.

Each check prints one line that starts with `PASS` or `FAIL`. The last line gives the count, for example `N of M browser UI checks passed`. The process exits with code 1 when a check fails. Some checks end in `negative control`. Each one passes when the test rejects a wrong state, such as a disabled button that must not fire. If a negative control fails, the matching check can no longer tell the two states apart.

The UI tests do not cover Hint, fog, or the 3D rendering itself. They check the layout numbers in the page, not the pixels. They check that your 2D pieces have no flag print and that a custom flag sets the two colours of your pieces. They do not check how the 3D pieces look.

The file also has a `JSDOM` option. Set `JSDOM` to the path of a jsdom package that you install yourself. The file does not install it. This mode runs the interaction checks and the motion checks, with reduced motion off and on. It skips the viewport layout checks, because jsdom has no layout engine. It also skips the checks that need a real browser, such as the sparks cleanup and the hit test on the Next button. Its last line reads `N of M DOM interaction checks passed`.

## Files

- `index.html`: the page. It loads `engine.js`, `data.js`, `music.js`, `motion.js`, `story.js`, `demo.js`, `brief.js`, `journey.js`, `lib/three.min.js`, `pieces3d.js`, then `ui.js`. Keep this order. `journey.js` must load before `ui.js`, which calls it. The 3D board uses Three.js. `pieces3d.js` sets `window.CQ3D`, and `ui.js` uses it when it is there. `CQ3D.fire` is covered under Piece motion. The camera reset button is `#cam-reset` in `index.html`.
- `motion.js`: the table of motions for each piece type. The 3D board, the flat board and the films all read it. See Piece motion.
- `story.js`: the mission films, the weather on each theatre band and the marching column. See Films, weather and the column.
- `demo.js`: the examples in the mission briefing. `DEMO.plan(L)` picks them, and `DEMO.play` draws them. See Briefing examples.
- `brief.js`: the mission briefing page and the face-off. It calls `openBriefing()` and `stopBrief()`, and `demo.js` for the example. See Face-off.
- `journey.js`: the walk after a win. It defines one object, `JOURNEY`, with these members:
  - `JOURNEY.go(from, to, then)`: plays the walk on the open map from mission `from` to mission `to`. Both are indexes into `LEVELS`, where 0 is mission 1. It calls `then()` when the walk ends. It calls `then()` at once when either badge is missing from the map. A second call while a walk runs does nothing.
  - `JOURNEY.can()`: returns `false` when the system asks for reduced motion. `nextMission()` in `ui.js` then skips the walk.
  - `JOURNEY.skip()`: ends the running walk, as a tap or Escape does. No other file calls it.
  - `JOURNEY.on`: `true` while a walk runs.
  See After a win.
- `music.js`: the soundtrack player. It plays the cues in the Soundtrack section. `ui.js` calls `MUSIC.play(name)`, `MUSIC.mood(name)` and `MUSIC.sync()`. The sound switch on the home screen also mutes the music. Browsers need one tap before sound can start.
- `audio/`: `cq-a.mp3`, `cq-b.mp3` and `cq-c.mp3`. They are the three parts of the track, and their times are listed in the Soundtrack section. The full track is `../soundtrack/00-main.mp3`. To change a cue, edit its parts in `CUES` in `music.js`.
- `audio/voice/`: the 25 MP3 clips of the face-off announcer. See Face-off. To add a country, see Add a country under Developer notes.
- `engine.js`: rules, territory, income, ports, ice, Jets, clouds, radar towers, teams and extra armies, win checks, the computer's search, the Hint's move choice (`hintMove`) and the end of a two-player round (`closeDuel`). It has no DOM code.
- `data.js`: the 100 missions, all built, the powers, the tutorial steps, and the four two-player boards (`DUELS`).
- `ui.js`: screens, the country editor, the mission map, the board, turns, the Armory, fog, coach marks, results, two-player games, the motion, and the save.
- `style.css`: the styles. The sky theme is `.th-sky` in the palette section. The cloud and tower markers are at the end of the file. The violet, orange and teal styles are just above the mission map styles, which are the last section, from `Mission map: the journey` to the end of the file.
- `img/map/`: the 15 theatre backdrops for the mission map, `act01.webp` to `act15.webp`. See The mission map.
- `../art/map/`: the art brief (`BRIEF.md`) and the source PNGs. This folder is not served. It sits outside the web root.
- `sw.js`: the service worker. `ui.js` registers it. Its cache name is `cq-v34`, in the constant `V`. It precaches the game files, including `motion.js`, `story.js`, `demo.js`, `brief.js`, `journey.js`, `pieces3d.js`, `lib/three.min.js`, the 15 images in `img/map/`, the three audio files, the 25 voice clips in `audio/voice/`, the manifest, the two home-screen icons and the four files in `img/ui/`. Audio is cache first. Other requests are network first, with the cache as the offline fallback. Bump `V` when a file changes.
- `img/ui/`: the art for the home screen and the menus. `home-key-art.webp` is the home background. `logo.webp` and `logo.svg` are the home logo. `menu-icons.webp` is a sprite sheet for the icons on the pause menu, the home icon bar and the Settings sheet.
- `manifest.webmanifest` and the icon files: home screen install. The manifest links `icon-192.png?v=2` and `icon-512.png?v=2`. `index.html` links `apple-touch-icon.png?v=2`. The browser tab icon is an inline SVG in `index.html`: a red disc with a dark piece. Change the `?v=` number when you change an icon file, so browsers load the new copy.
- `bg/`: one background image per theme name in `data.js` (meadow, desert, forest, alpine, steppe, world, sky).
- `../tests/levels.test.js`: the rules and level tests.
- `../tests/ui.test.js`: the browser tests for the screens. See UI tests.

## Rules

- No check or checkmate. Capture the King instead.
- No castling and no en passant.
- Pawns move one square forward and capture one square diagonally.
- Pawns double-step from their starting row in missions 31 to 35, 37, 39 to 42, 48, 49, 52, 53, 54, 56, 61, 63, 68, 69, 70, 73, 75, 76, 77, 79, 80, 81, 82, 83, 84 and 85 to 100. Those missions set `dbl`.
- Pawn promotion depends on the mission:
  - Missions 1 to 7, 11, 29, 43 to 47, 50, 51, 55, 57 to 60, 62, 64, 65, 66, 67, 71, 72, 74 and 78: a pawn that reaches the far row stays a pawn.
  - Missions 8 to 10, 12 to 14 and 30: a pawn becomes a Rook.
  - Missions 15 to 28, 31 to 42, 48, 49, 52 to 54, 56, 61, 63, 68, 69, 70, 73, 75, 76, 77, 79 to 100: a pawn becomes a Queen.
- Knights jump over any piece, mountain, wall or sea square. They cannot stop on a mountain, a wall or a sea square. A Knight can stop on a cloud.
- Mountains and walls block every piece except Knights and Jets. Knights and Jets jump or fly over them. No piece can land on one. Neither can be claimed.
- Sea blocks every piece except Fleets, Barges and Jets. Fleets and Barges sail on it. Jets fly over it and can land on it. Pawns, Knights, Bishops, Rooks, Queens, Kings and Artillery cannot enter sea.
- Artillery moves one square like a King, onto empty land. It fires at an enemy piece exactly two squares away, in any of the eight directions. It does not move to fire. It fires over anything in between, including walls.
- Fleets and Barges slide over sea in the four straight directions. A slide stops before any piece. A slide stops on the first empty port it reaches.
- A Fleet shoots a piece 1 or 2 squares away in any of the eight directions. It does not move to shoot.
- A Barge steps one square in any of the eight directions onto land, and captures an enemy there. A Barge cannot shoot.
- A Fleet or Barge that ends a slide on an empty port claims the port.
- Jets (`j` and `J`) fly up to 3 squares in any of the eight directions. A Jet flies over pieces, mountains and walls. A cloud stops the flight. A Jet lands on an empty square of land or sea. It captures an enemy piece on the square where it lands. It never lands on a mountain, a wall or a cloud. It never lands on or next to a radar tower owned by the other side. A Jet claims no land.
- Clouds (`c`) are land for ground pieces. Pawns, Knights, Bishops, Rooks, Queens, Kings and Artillery walk on them and claim them. A Jet cannot land on a cloud or fly through one.
- Radar towers (`T`) are land. A ground piece that steps on a tower owns it. A tower counts as a hold strongpoint. A tower pays no income.
- A radar tower closes its own square and the eight squares around it to the other side's Jets, while its owner is the other side. A tower nobody owns closes nothing. Your own Jets are not affected by your own tower.
- Neutral militia (`m`) never moves. Either side can capture it. It owns no land, and the flag and win counts ignore it. A square it stands on becomes yours when you capture it.
- Each square you step on becomes yours, unless it is a mountain, wall or sea square. Ports are land, so they become yours. Ice is land until it cracks. A Jet never claims the square it lands on. Clouds and radar towers are land, so ground pieces claim them.
- The enemy looks one or two moves ahead in the built missions.
- From mission 85, the board can hold extra armies. Violet (side 4) and orange (side 5) have no pawns. See Extra armies.

Knights, bishops, rooks and queens are added in these missions: rook in mission 8, knight in mission 15, bishop in mission 16, queen in mission 22. Artillery is added in mission 29. Walls are added in mission 36. Neutral militia is added in mission 39. Ports are added in mission 45. Fleets are added in mission 43. Barges are added in mission 46. Ice is added in mission 57. Jets are added in mission 64. Clouds are added in mission 71. Radar towers are added in mission 78.

## Map and piece letters

### Map characters

| Character | What it is | Notes |
|---|---|---|
| `.` | Land | Can be claimed. |
| `C` | City | Land. Pays its owner 2 coins a turn when the mission has income. Counts for hold objectives. |
| `P` | Port | Land. A Fleet or Barge can end a slide here when the port is empty. Pays its owner 2 coins a turn when the mission has income. Counts for hold objectives. |
| `T` | Radar tower | Land. Counts for hold objectives. Pays no income. Closes its square and the eight around it to the other side's Jets while the other side owns it. See Rules. |
| `c` | Cloud | Land for ground pieces, so it can be claimed. Jets cannot land on it or fly through it. Knights can land on it. |
| `^` | Mountain | Blocks every piece except Knights and Jets, which fly or jump over it. Cannot be claimed. |
| `#` | Wall | Blocks every piece except Knights and Jets, which fly or jump over it. Cannot be claimed. Artillery fires over it. |
| `~` | Sea | Only Fleets, Barges and Jets move on it. Knights jump over it. Never claimed. |
| `1` to `9` | Ice | Land until turn `2 × digit` starts, then sea. The number on the square shows the turns left. See Ice above. |

### Piece letters

Upper case is yours. Lower case is the enemy.

| Letter | Piece | First mission |
|---|---|---|
| `p` / `P` | Pawn | 1 |
| `k` / `K` | King | 8 |
| `r` / `R` | Rook | 8 |
| `n` / `N` | Knight | 15 |
| `b` / `B` | Bishop | 16 |
| `q` / `Q` | Queen | 22 |
| `a` / `A` | Artillery | 29 |
| `f` / `F` | Fleet | 43 |
| `g` / `G` | Barge | 46 |
| `j` / `J` | Jet | 64 |
| `m` | Neutral militia. Lower case only. Never moves. | 39 |

The extra armies use the lower-case letters in `pcs4` and `pcs5`. They never use `p`. See Extra armies.

## Configuration

The game has no environment variables and no config file. You change missions and balance in `superpower/data.js`. The rules are in `superpower/engine.js`. The Armory limit and the Sidestep Orders cost are in `superpower/ui.js`.

Each mission is one call to `mk(n, { ... })` in `data.js`. These fields matter most.

| Field | What it does | Required | Default |
|---|---|---|---|
| `map` | Terrain rows. Characters are in the Map characters table above. | Yes | None |
| `pcs` | Piece rows, same size as `map`. Letters are in the Piece letters table above. Row 0 is the enemy edge. Only Fleets and Barges may stand on sea. No piece may stand on a mountain or a wall. | Yes | None |
| `name`, `sub` | Mission name and subtitle. | Used by the UI | None |
| `hype`, `brief`, `goal`, `goalShort`, `news` | Briefing text. `hype` needs 3 lines. `news` needs at least one entry. The first two `news` items can also become examples in the briefing. See Briefing examples. | Yes, checked by the tests | None |
| `steps` | Coach mark steps. | Yes | None |
| `ownRows` | Rows at the top and bottom that start owned. Missions 79 and 81 to 84 use 3. | No | 2 |
| `flag` | Flag objective. | No | Off |
| `king` | King objective. | No | Off |
| `survive` | Survive N turns. | No | Off |
| `hold` | Own every city, port and radar tower for N turns in a row. | No | Off |
| `dom` | Share of land needed, from 0 to 1. | No | Off |
| `escort` | Piece letter that must reach the top row. | No | Off |
| `fog` | Hide enemy pieces more than this many squares from all your team's pieces. | No | Off |
| `pcs4`, `pcs5` | Piece rows for the violet (side 4) and orange (side 5) armies. Same size as `map`. Lower-case letters only, from `n`, `b`, `r`, `q`, `k`, `a`, `j`, `f` and `g`. No pawns. | No | None |
| `zones` | `{ 4: [row0, col0, row1, col1] }`. The starting land of an extra army, inclusive. A square with one of its pieces starts owned by that army. | No | None |
| `teams` | `{ 4: 1 }` puts side 4 on your team. `{ 4: 1, 5: 2 }` puts side 5 on the main enemy's team. Team 1 is you. | No | Each army is its own team |
| `regions` | List of `{ name, bonus, rect }`. `bonus` is coins a turn. `rect` is `[top row, left column, bottom row, right column]`, inclusive. | No | None |
| `regThr` | Share of a region's land you need to earn its bonus. | No | 0.8 |
| `maxRounds` | Turn limit. | No | 30 |
| `income` | Pays income. | No | Off |
| `promo` | What a pawn becomes on the far row: `r` (Rook) or `q` (Queen). | No | None |
| `dbl` | Pawns may step two squares from their starting row. | No | Off |
| `waves` | `{ every, n, t }`. Enemy pawns (or type `t`) appear on the back row. | No | None |
| `powers` | Powers this mission sells. Keys from `POWERS`. | No | None |
| `grant` | Coins you start the game with. It replaces any coins you had, because coins do not carry over. | No | 0 |
| `enemyPowers` | The enemy spends coins on Airstrike and Reinforce. | No | Off |
| `ewallet` | Enemy coins at the start. | No | 0 |
| `ai` | `{ d, noise }`. `d` is search depth, 1 to 3. Lower `noise` is a sharper enemy. | No | Set from the confrontation and slot |
| `bonus` | `{ turns, loss }`. Limits for the second and third stars. | No | `turns` is 55% of `maxRounds`, rounded. `loss` is 3 for a boss, 2 otherwise. |
| `award` | Coins for a win. | No | `40 + 3 × mission number` |
| `bo` | Games in a series. 1 or 3. | No | 3 for a boss, 1 otherwise |
| `chips` | Set by `mk` in `data.js`. The current UI does not read it, and the mission map does not show it. | No | First four `news` titles |

Power costs and unlock missions are in `POWERS` in `data.js`. Each power has `cost`, `at` (the mission where it unlocks) and optionally `max`, the most of it you can buy in one game. Blitz has `max: 2`. Powers without `max` have a stock limit of 3. The two-player boards are in `DUELS`, at the end of `data.js`. The enemy's difficulty by confrontation and slot is set by `AI_BASE` and `AI_SLOT` in `data.js`. The number of missions is `TOTAL_LEVELS` in `data.js`. The Armory limit (50 coins) and the Sidestep Orders cost (30 coins) are set in `ui.js`.

## Developer notes

### Add a level

1. Open `superpower/data.js`. Find the `mk(n, { ... })` call for the mission you want to change. All 100 missions are built, so there is no next number. For a mission past 100, see the note after this list. The tests require `LEVELS[i].n === i + 1`.
2. Write `map` as rows of equal length, and `pcs` as rows of the same size. Use the characters in the tables above. Row 0 is the enemy edge. Upper case is you.
3. Give the level its text: `name`, `sub`, `hype` (3 strings), `brief`, `goal`, `goalShort` and `news` (at least one `{ k, t, d }` entry). Give it `steps`. Each step has `a` (an anchor, such as `sq:r,c`, `#obj` or `#armory`), `title`, `t` and `w`. The `w` values the code uses are `select`, `move`, `next`, `armory-open`, `armory-close`, `buy:<power>` and `use:<power>`.
4. Run `node tests/levels.test.js` from the project folder.
5. The test file hard-codes some counts. Line 28 of `tests/levels.test.js` expects 100 levels, with every act playable. Line 102 expects the first-taught levels: rook 8, knight 15, bishop 16, queen 22, fleet 43, barge 46 and jet 64. Update them if you move those levels.

The code has no path for a mission past 100. Mission 101 would fall into the finale's act entry, and the finale has no `AI_BASE` entry. A new act needs an `ACTS` entry, an `AI_BASE` entry or an explicit `ai` field on each level, and a higher `TOTAL_LEVELS`.

`mk` fills in the rest: `act` and `slot` from `n`, the board size from `map`, `ownRows` 2, `maxRounds` 30, `grant` 0, `award` `40 + 3 × n`, `powers` [], `bo`, `bonus`, `chips` and `ai`.

### Briefing examples

`superpower/demo.js` builds the example in the briefing. `DEMO.plan(L)` takes one mission from `LEVELS` and returns up to four parts. It builds them in this order.

1. **Goal parts.** `goalsOf(L)` picks the main goal, the first that matches, and adds a second part when there is another way to win:
   - `escort` is set: the escort goal, for example "Get your Rook to the top row".
   - `hold` is set: the hold goal. If `king` is also set, a second part shows the capture of the King.
   - `survive` is set: the survive goal. If `king` or `flag` is also set, a second part shows that goal.
   - `king` is set: the king goal. If `dom` is also set, a second part shows the land goal.
   - None of these: the flag goal, which walks a Pawn to the top row.

   The goal parts use the text written in `demo.js`. They do not use `goal`, `brief` or `goalShort`. The "To win" line on the page does use `goalShort`.

2. **Lesson parts.** The first two items of `news` can each become a part. An item becomes a part when `lessonOf()` in `demo.js` matches it. It matches first by title (`t`), for example `Pawns`, `Knight forks`, `Blitz` or `Reinforcements`. If no title matches, it matches by kind (`k`), for example a piece letter, `city`, `port`, `coin`, `armory`, `ice`, `cloud` or `tower`.

   The lesson's first line is the news text (`d`). It keeps whole sentences up to about 118 characters. The first sentence is always kept, even when it is longer.

3. **Items with no example.** A news item with no matching title or kind gets no part. The same happens when its example cannot be built on the board, or when building it throws an error. The error goes to the browser console as `demo:`. The item still appears in the **What you can use** cards in How to play, and the briefing shows the parts that are left. Nothing is shown in its place.

To give a new news item an example, add a branch to `lessonOf()` in `superpower/demo.js` that matches its title or kind. Build it with the `Beat` helpers in the same file. Then open the briefing in the browser to check it.

### Playable confrontations

`ACTS` in `data.js` marks which acts are playable. Line 31 sets `a.playable = a.n <= 14`. Line 32 adds the finale with `playable: true`. A theatre whose act is not playable is faded. The map shows **Coming soon** only for an act with no missions built. No act is marked not playable now.

### AI_BASE

`AI_BASE` in `data.js` (line 48) has 14 entries, one per confrontation. The finale has no entry. Levels 99 and 100 set `ai` themselves, so they do not need one. `mk` reads `AI_BASE[act - 1]` when a level has no `ai` field. If an act has no entry, `mk` throws an error when `data.js` loads. Either add an entry to `AI_BASE`, or give the level an explicit `ai: { d, noise }`.

`AI_SLOT` (line 49) has 7 entries, one per slot in the seven-mission rhythm.

### Tests

The test file checks the new rules described under Tests above. It loads `superpower/engine.js` and `superpower/data.js` into one VM context, the same way the browser does with `<script>` tags. It does not load `ui.js`. `tests/ui.test.js` loads the game in Chrome or Edge instead. See UI tests.

### Simulation

Run `node tests/levels.test.js --sim`, with `GAMES` and `FROM` set as shown under Simulation. The sim uses the same `closeRound` as the game, so waves and ice behave as they do in play.

### Add or change a two-player board

The boards are the `DUELS` array at the end of `superpower/data.js`. Each board is one call to `duel(n, { ... })`. The first argument, `n`, is the campaign mission to copy. `duel` copies every field of that mission. It then sets `pvp: true`, `bo: 1`, `steps: []`, `waves: null` and `enemyPowers: false`. The fields you give come last, so they win.

The four boards copy missions 10, 17, 23 and 33. This is the Quick clash entry, copied from `data.js`. It sits inside the `DUELS` array:

```
duel(10, {
  name: 'Quick clash', sub: '5 by 5, up to 16 turns', maxRounds: 16, grant: 50, powers: ['reinforce', 'fortify'],
  goal: 'Capture the other King. If the turns run out, more land wins.',
  news: [{ k: 'k', t: 'Win', d: 'Capture the other King.' }, { k: 'city', t: 'Cities', d: 'Each city pays 2 coins every turn.' }, { k: 'armory', t: 'Armory', d: 'Reinforce and Fortify are on sale. You both start with 50 coins.' }]
}),
```

Set these fields:

- `name` and `sub`: the title and sub-title in the Two players list.
- `maxRounds`: the turn limit. One round is one move by each player.
- `grant`: the starting coins for each player. Keep it at 50 or more. The tests require it.
- `powers`: the powers on sale. Use keys from `POWERS` in `data.js`: `reinforce`, `fortify`, `airstrike`, `mobilize` (shown as Evolve), `blitz` and `annex`.
- `goal`: the goal text.
- `news`: at least one `{ k, t, d }` entry. The tests require it.

Every other field comes from the copied mission. For example, `duel(33, ...)` keeps mission 33's regions and its 60% land goal. Editing mission 33 also changes Full war. The board is built from the mission when `data.js` loads.

Run the tests from the project folder with `node tests/levels.test.js`. The per-board checks run for every entry in `DUELS`. The check that the copied missions are unchanged lists its four source missions by hand, in `tests/levels.test.js`, on the line that sets `src`. Update that line too when you add a board from another mission.

### Add a country

A country needs a flag, a pair of piece colours and two voice clips. The country list lives in several places, so change each one below.

1. Open `superpower/ui.js`. Add an entry to `COUNTRIES`. Fill in each field the other entries have: `code`, `name`, `c`, `rgb` and `kit`. `kit` holds two different `#rrggbb` colours. The Your country step reads `COUNTRIES`, so the new flag appears there.
2. In the same file, add a branch for the new code to `flagSVG`. Each preset has its own branch.
3. Make two clips, `me-<code>.mp3` for your country and `foe-<code>.mp3` for the enemy. Use the lower-case code, for example `me-kr.mp3`. Put both in `superpower/audio/voice/`. Each clip must say the name that `spokenName` in `superpower/brief.js` returns. That is the `name` field, unless `LONG_NAMES` in `brief.js` has an entry for the code, as it does for the United States and the United Kingdom.
4. In `superpower/sw.js`, add the lower-case code to the country list in the line that starts `['me', 'foe'].forEach`.
5. Bump `V` in `superpower/sw.js`.
6. In `tests/battle.test.js`, change the count in the test named `each of the 10 countries has two different valid kit colours`. Change both the name and the `COUNTRIES.length` check. Add `me-<code>` and `foe-<code>` to the `clipNames` list.
7. Run the tests from the `ChessRisk` folder, with `node tests/battle.test.js`. Three tests check the clips:
   - `every clip name the face-off can ask for is one of the 25 clip files`. Its title still says 25 after you add a country. Change the title too.
   - `audio/voice holds exactly the clip files the face-off can ask for`. It fails when a file is missing or an extra file is in the folder.
   - `the service worker caches every clip file and no other voice file`. It fails when `sw.js` does not list a clip.

### Change a voice clip

1. Replace the MP3 in `superpower/audio/voice/`. Keep the same file name. A new name needs the steps under Add a country.
2. Bump `V` in `superpower/sw.js`. Audio is cache first, so a browser that has the old clip keeps it until `V` changes.
3. Run `node tests/battle.test.js` from the `ChessRisk` folder. The file list tests still pass, because the name did not change.

### Known issues

- **The shortest King capture on level 64 is two flights, not three.** The test walkthrough uses three flights: (5,3) to (2,3), then (0,1), then the King at (0,2). Reading `gen()` in `engine.js`, a Jet at (2,0) can capture the King at (0,2) by flying over the pawn at (1,1). The Jet reaches (2,0) from (5,3) in one flight. The test control named "two flights are not enough" passes only because it uses the first two flights, which do not include the capture. This was read from the code, not run.

## Common problems

- **The mission films on the map and the example in the briefing do not move.** Your system asks for reduced motion. Each film and each example part shows one still frame. See Reduced motion.
- **After a win, the map does not walk to the next mission.** Your system asks for reduced motion. The curtain shows, and the briefing opens as it lifts. See After a win.
- **The briefing shows text only, with no example and no step buttons.** The mission has no example (see Briefing examples), or the browser cannot draw on a canvas.
- **The face-off uses the device voice, not the recorded clips.** The clips did not load within 1.5 seconds, a clip failed to load, or the browser has not allowed sound yet. A custom country always uses the device voice. See Face-off.
- **The face-off has no speech.** Sound is muted, or the device has no English voice. The flags still run on a timer.
- **A changed clip does not play for a returning visitor.** Audio is cache first. Bump `V` in `superpower/sw.js`. See Change a voice clip under Developer notes.
- **The service worker does not register.** Open the game through the server, not from a file on disk. `ui.js` skips the service worker on `file:`.
- **The toast says "Drag the map sideways to see all of it."** The board is wider than the space around it. Drag the board sideways.
- **A red ring on a square with no piece.** A hidden enemy piece is there. One of your pieces can capture it. See Fog of war.
- **A Jet has no green dot on a square you expect.** The square is a mountain, a wall or a cloud, or it is on or next to a radar tower that the other side owns. A cloud between the Jet and the square also stops the Jet. Check the map for `c`, `T`, `^` and `#`.
- **"The Armory opens at 50 coins. You have N."** The Armory opens once you have 50 coins at any point in the mission.
- **"Wait for your turn to open the Armory."** The Armory works only on your turn.
- **"One Power per turn."** You have used a power this turn. Make your move, then use the next power on your next turn.
- **"No valid target for <power>."** The power has no legal target right now. Reinforce needs an empty square you own, off the top row. Fortify needs an unshielded piece of yours.
- **"That piece has no moves right now."** The piece is blocked.
- **"Enemy cannot move" or "You cannot move".** That side has no legal move, so its turn passes.
- **"The ice cracked. You lost N piece(s)."** A square of ice turned to sea under your pieces. Fleets, Barges and Jets float. Check the numbers on the ice before you stand on it.
- **A test fails.** Read the reason after `<-` in the `FAIL` line. The usual cause is a mission whose `pcs` or `map` does not match its size, a piece on a mountain, wall or sea square, a Jet on a cloud, or a tutorial step that names a square that is not a legal first move.
- **A theatre band is dark and has no picture.** Its image file is missing, or the name is wrong. The file must be `superpower/img/map/actNN.webp`, with two digits. See The mission map.
- **The mission map does not open after you edit `data.js`.** A mission with a missing `map`, or with no `news` list, stops `data.js` at load time. The browser console shows the error. The test run stops with the same error, so run `node tests/levels.test.js` to find the field.
- **A violet, orange or teal piece does not move when you tap it.** You can select only your own pieces. The computer moves the other armies after your move. Teal is your ally in missions 93, 96, 97 and 99.
- **Mission select (test)** is missing. It shows on the Settings sheet only when the username is `clifton` (any case, spaces trimmed). Any other name hides it. Unlock all sets every mission to at least one star. +200 coins and All powers x3 apply to the next mission you start, and they are not saved. Only Unlock all changes your saved progress.
- **The custom country is gone after a reload.** The saved custom country failed the check on load. It needs a name and a valid flag, and a `#rrggbb` colour for each stripe and emblem. The game then uses United States. See Your country.
- **No sparks or count-up on the result screen.** Your system asks for reduced motion. See Reduced motion.
- **Restart or Home does nothing on the first tap.** Both need a second tap. The first tap changes the label to "Tap again to restart" or "Tap again to go home".
- **I cannot find the 2D/3D button.** Tap **View** in the battle header and choose **2D** or **3D**. You can also switch with **Board view** in the pause menu.
- **There is no Hint in a two-player game.** The Hint button is hidden. Hint works in missions only.
- **The Two players score is gone.** The score is kept only while the page is open. Reloading the page clears it. Choosing a board from the Two players list also clears it.
- **You start a mission with fewer coins than you had before.** This is by design. Each mission starts with its own grant, and coins do not carry over. Your score is kept. See Coins and stars.
- **The Blitz button says Used up.** You have no Blitz left to buy in this game. Blitz is limited to 2 in each game.
- **My score did not go up after a loss or a Restart.** A lost game adds nothing. Restart, Home and Mission map end the battle without a result. See Coins and stars and Pause menu.
