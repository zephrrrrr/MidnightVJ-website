# MIDNIGHT VJ: audio-reactive visuals for the Akai APC40 mkII

Current version: **5.3.2**. The version shows next to the logo in the top bar, on the start screen and in Settings → MIDI.

## Start
1. Plug in the APC40 mkII over USB. It needs no driver. Close Ableton or any other app that's using it.
2. Double-click **Start Midnight VJ.bat**. It opens the app in Chrome (or Edge) app mode.
3. Click **START**. Allow **MIDI** and **microphone** when the browser asks.
4. In the top bar, pick your audio input and click **Listen**:
   - **Best:** a cable from the DJ mixer's booth/record out into your PC's line-in or a USB sound card.
   - **Same PC plays the music:** click **PC audio**, choose *Entire screen*, and tick *Also share system audio*.
   - **Fallback:** a microphone near the speakers.
   - **No audio:** the visuals follow the BPM clock. Use TAP TEMPO.

## The console
- **NEXT monitor (left):** a live preview of the visual that's lined up next, with the crossfader, the 12 transition styles and a **GO** button.
- **FX faders (right, under the knobs):** drag up/down or scroll to set an effect's amount, right-click for beat sync, **click to swap the effect** (see FX bank below). Same as the APC faders.
- **Pad grid (middle):** mirrors the APC40's 8×5 grid. Visual pads show live thumbnails, FX pads show their fader level, and palette pads show their colours.
- **Knobs (right):** mirror the APC's two knob rows, plus the master fader.
- Turning any APC knob or fader shows a large readout at the top of the screen (the projector output never shows it).

## Visuals
- **Page 1:** Tunnel, Plasma, KIFS, Rings, Warp Stars, Cells, Spheres, Lasers, Hex Pulse, Julia, Liquid, **Aurora**, Hypno, Bars, Blobs, Spectrum
- **Page 2:** Synthwave, Truchet, Moiré, Sunburst, Ridges, Mandala, Lissajous, Fire, Digital Rain, Galaxy, Cube Field, Gyroid, Helix, Checker, Fireflies, Orb
- Flipping pages only changes which visuals the pads show. What's playing keeps playing. Auto-VJ picks from the page you're on.

## FX bank (16 effects, any 8 on the faders)
- **Swap an effect:** click an FX fader on screen (a click, not a drag). A menu lists all 16 effects. Pick one and it goes onto that fader. If it's already on another fader, the two swap places.
- **On the APC:** press **TRACK SELECT 1–8** to step that fader to the next effect that isn't on another fader. **SHIFT + TRACK SELECT** steps back. The big readout shows the new effect's name.
- **It stays on that fader:** the assignment is saved (in profiles.json and the browser), so the effect is on the same APC fader every time you open the app. Profiles don't change it.
- **The fader keeps its position:** the new effect takes over the fader's current amount, so the picture matches where the physical fader is. The effect that left goes off.
- **Reset bank** in the menu brings back the original 8.
- **Classic:** Trails, Kaleido, Mirror, Chroma, LED Mosaic, Glitch, Zoom Punch, Liquid.
- **Psychedelic (new):**
  - **Vortex:** a slow whirlpool twist that keeps swirling.
  - **Infinity:** an endless tunnel of the picture inside itself, flowing outward forever.
  - **Fractal:** the picture folded again and again into a turning crystal.
  - **Melt:** the picture drips and melts down the screen.
  - **Breathe:** the walls inhale and exhale. The bass makes them breathe deeper.
  - **Acid:** rainbow colours flow through the picture, extra saturated.
  - **Solarize:** brightness turned into moving bands of psychedelic colour.
  - **Echo:** smaller rainbow copies of the picture nested inside it.
- Beat sync (activator, or right-click) and the ☆ favorite work the same on every effect. **Auto-VJ uses the whole bank**, including effects that aren't on a fader right now.

## Profiles (grid row 3)
- **Click again to go back:** clicking the profile that's loaded (the highlighted pad) puts back the visual, NEXT, page, palette, knobs, faders, transition, exposure and master you had just before you loaded it. If you went from one profile to another, it goes back one step at a time.
- **Save:** hold **SHIFT** and press a row-3 pad (or Shift+click it on screen). The pad flashes white.
- **Load:** press the pad. The saved visual glides in with the current transition, and everything else switches at once.
- **What's saved:** the visual and its page, palette, all 16 knobs, every FX fader amount and beat-sync, transition style and length, exposure and master.
- **Where it's saved:** profiles are written to **profiles.json** in this folder, so they're still there after closing and reopening the app, and they move with the folder. The previous version is kept as profiles.json.bak. The app must be started with **Start Midnight VJ.bat** to write the file. Otherwise it only keeps a copy in the browser and says so.
- **Lights:** empty slots are dark. Saved slots glow dim in their palette's colour, and the loaded one is bright.
- **Faders:** after you load a profile, the physical FX faders may not match the loaded amounts. Moving a fader takes over from its current position.

## Rearranging the pad grid (Edit pads)
- Click **Edit pads** in the top bar. The grid pads get a dashed outline, and pressing them doesn't trigger anything while editing.
- **Move:** drag a pad onto another pad to swap them. The APC40 follows: the light colours and what each APC pad does move with them.
- **Assign:** click a pad (without dragging) to open a menu and choose what it does: any of the 32 visuals (so you can put page-2 visuals on page 1), a profile, a perform button or a palette.
- **Pages:** visuals you move only change the page you're on. Any other button (profiles, perform, palettes) changes both pages, so Strobe and the rest stay in the same place when you flip pages.
- **Reset:** "Reset whole grid" in the menu brings back the original layout.
- Click **Edit pads** again when you're done. The layout is saved in profiles.json with your profiles, so it's there next time you open the app.
- The scene launch column (countdown, fireworks…) isn't part of the grid layout.

## Auto-VJ
- Scene launch button 4 (or **A**). The first change happens on the next bar, then one every 4, 8, 16 or 32 bars (device knob 8, default 8 bars). The pad shows how many bars until the next change.
- **It listens to the music:** it counts kick drums per bar and the bass level to judge the energy.
  - **Breakdowns:** calm visuals (Aurora, Liquid, Galaxy…), slow transitions (dissolve, fade, ripple, iris over 2–4 bars) and light effects (trails, liquid).
  - **Full groove:** intense visuals (Tunnel, Lasers, Cube Field…), quicker but still smooth transitions (zoom, spin, dissolve, iris, wipe over 1–2 bars) and stronger effects (zoom punch, chroma, kaleido, mosaic, often beat-synced).
  - **Drops:** when the kick comes back after a breakdown, it changes straight away with a 1-bar zoom into an intense look, even mid-countdown to the next change.
- **Variety:** it never repeats any of the last 8 visuals, prefers a different style from the one playing, and never uses the same effect combination twice in a row. It changes palette now and then (always on a drop).
- **Effects:** Auto-VJ's effects run on their own layer on top of your faders, and fade in and out over a bar. If your fader is higher, yours wins. The on-screen FX faders show the Auto-VJ level as a dashed line and add "· AUTO" to the name. When you switch Auto-VJ off, its effects fade out.
- **Smooth by design:** every transition eases in and out, effects glide in and out over the whole transition, palettes blend over about 2 seconds, and Kaleido and Mirror fold in and out gradually instead of switching on.
- **Favorites:** click the little ☆ in the top-right corner of any visual pad or FX fader to star it (★). Clicking the star doesn't play the pad. Then switch on **Favorites only** in Settings → Auto-VJ, or press **SHIFT + AUTO-VJ** on the APC, or **Shift+A**. Auto-VJ then picks only starred visuals (from either page) and builds its looks only from starred effects. The AUTO-VJ pad shows ★ while it's on. If no visuals are starred it uses the grid as usual; if no effects are starred it adds no effects. Favorites are saved in profiles.json.
- It uses its own transition styles and doesn't change your transition setting or Solo / Record Arm selection.
- Without audio input it runs at medium energy on the BPM clock, so tap the BPM first.

## Drop hits (one press)
For when the bass drops. Press once and the effect plays out in time with the BPM, then goes away by itself. **They stack:** press several together or one after another and they combine. Pressing one that's already running restarts it.

**Tap or hold:** a quick **tap** plays the one-shot. **Hold** the button (longer than a quarter second) and the effect keeps going for as long as you hold it, then plays its ending when you let go:
- Slam stays slammed in, and Spiral stays twisted.
- Shockwave keeps sending out new rings, Stutter keeps stuttering, Rainbow keeps cycling, and Prism and Color Strobe keep flashing.
- You can hold several at once.
- **Long hold:** if you hold for longer than 1.5 seconds, the ending is squeezed into one beat when you let go, so the picture snaps back to normal quickly instead of playing the full ending.

Bottom row of the device buttons:
- **DEV LOCK = SLAM:** white flash, a hard zoom-in that springs back, a colour split and a shake. 1 bar.
- **CLIP/DEV VIEW = SHOCKWAVE:** a glowing ring of distortion rolls out from the centre. 3 beats.
- **DETAIL VIEW = STUTTER:** the picture freezes on every other 1/16 note, with glitch blocks and colour jumps, then ends on a flash. 1 bar.

The row above (colour shifting):
- **◀ DEVICE = RAINBOW:** every colour in the picture sweeps once around the rainbow, extra saturated. 1 bar.
- **DEVICE ▶ = PRISM:** a big prism colour split, with the colours flipping to their opposites on every 1/8 note. 1 bar.
- **◀ BANK = SPIRAL:** the picture twists into a spinning vortex and unwinds, with a hue drift. 1 bar.
- **BANK ▶ = COLOR STROBE:** strobes through the current palette's colours on 1/16 notes. 2 beats.

Keyboard: **J K L** (bottom row) and **D G O Z** (top row). The buttons are lit, and blink fast while their hit is playing. Everything shows on the output window too.
## Tempo (tap)
- **TAP** button in the top bar, the **T** key, or **TAP TEMPO** on the APC: tap 4 or more times on the beat. One sloppy tap is ignored, and a 2-second pause starts a fresh count.
- On the APC40, the **METRONOME** button flashes on every beat (the mkII's TAP TEMPO button has no light of its own).
- The **TAP** button flashes on every beat at the current BPM (white on beat 1 of the bar), so you can check the tempo against the music at a glance. If you see it drifting, tap again or use NUDGE.
- **SYNC 1** button, the **R** key, or **SHIFT + TAP TEMPO**: press on beat 1 to line up the bar (Auto-VJ switches visuals on bar starts).
- **− / +** next to the BPM: ±0.1 BPM (hold Shift for ±1). The APC tempo knob also fine-tunes.
- **NUDGE − / +** on the APC: shift the beat 20 ms earlier or later if the flashes drift ahead or behind.

## Audio reactivity
- **Track knob 5 = AUDIO REACTIVITY**: 0% = visuals ignore the sound, 100% = normal, 200% = extreme. Levels are auto-balanced, so a quiet mic and a loud line-in both give the full range.
- What the sound now drives:
  - **Kick drum:** a zoom punch on every kick, a surge in animation speed, a brightness pump and a burst of colour fringing.
  - **Bass:** makes the glow (bloom) and brightness breathe, and pushes the visuals' own bass reactions.
  - **Mids:** keep the motion flowing, add warp and slowly drift the colours.
  - **Highs (hats, cymbals):** shimmer the colour edges and drive the visuals' sparkle.
- The audio chip in the top bar shows the source. It says **NO SIGNAL** in red if the input is silent for 3 seconds (wrong input, muted, or nothing playing), and **Audio paused · click anywhere** if the browser paused audio.
- **PC audio:** click **PC audio**, choose **Entire screen**, and switch on **Also share system audio**. Without that switch, no sound is captured.
### Audio reaction settings (Settings → Audio reaction)
- **Live view:** the spectrum from 20 Hz to 20 kHz, with the three bands shaded (bass red, mids green, highs blue). On the right is the bass level with the **kick trigger line** (gold). The bar flashes white when a kick is detected.
- **Bands:** two sliders per band set where it starts and ends. Bass drives kicks, zoom punches, glow and drop detection. Mids drive flow, warp and colour drift. Highs drive sparkle and colour shimmer. Presets: Default, Kick-focused (45–110 Hz), Sub-bass (25–70 Hz), Full low end (25–250 Hz), and Live band / vocals.
- **Sensitivity (25–200%):** higher reacts to quieter, smaller changes. Lower reacts only to big hits.
- **Kick sensitivity:** how easily a bass hit counts as a kick. Watch the gold line in the live view: kicks trigger when the red bar crosses it.
- **Smoothing:** low is snappy and twitchy, high is soft and flowing.
- **Reset audio settings** brings back the defaults. These settings are saved. Overall strength is still the **REACT** knob.
## Picture quality and frame rate (60 fps, 24/7)
- **Settings → Look → Render resolution** sets a fixed size: **1080p** by default, or 720p, 1440p or Native. The picture always renders at that size, whatever size the window is, and is scaled to fit the screen or projector.
- The FPS readout in the top bar is the real frame count each second. It turns yellow below 58 fps and red with **LOW FPS!** after 3 slow seconds in a row.
- **Settings → Performance → Run benchmark** shows all 16 visuals for 4 seconds each, with the interface hidden, and reports each one's worst frame rate. Run it on the party PC with the projector connected and the FX you plan to use. If a visual drops below 60, lower **Bloom** or **Detail**, or switch to 720p (still HD).
- Built for running all night: GPU work never waits on pixel reads, the panels no longer blur the picture behind them, and the internal clocks wrap safely so long runs don't slowly degrade.
- **Auto quality** (Settings → Look, on by default): if frames drop below 58 fps for 4 seconds, the render size steps down (1080 → 900 → 720, never below 720p HD). The top bar shows **AUTO 900p** (or the current step). After 2 minutes of solid 60 fps it tries one step back up.
- Text overlays (countdown, Happy New Year, custom text) are drawn only when their text changes, so a countdown running for hours costs almost nothing. The beat pulse and the final-seconds pop are done on the graphics card.
- For the smoothest show, hide the interface (**H**) or use the output window.

## Running it as a website (Mac and Windows)
The app also runs from a web address, such as GitHub Pages, with nothing to install.
- Use **Chrome** or **Edge** on a computer. Safari has no MIDI, so the APC40 doesn't work there. Phones and tablets aren't supported.
- Allow **MIDI**, **microphone** and **pop-ups** when the browser asks.
- Profiles, pad layout and projection mapping are saved in that browser only. Clearing the site's data removes them.
- Keep the control window visible while you play. Browsers slow down hidden windows, and only the Windows launcher turns that off.
- **Hosting your own copy:** put these files in a public GitHub repository, then open Settings → Pages, choose **Deploy from a branch**, **main**, **/ (root)** and Save.

## Projector setup
- **Simplest:** drag the window to the projector, press **F** (fullscreen), then **H** (hide UI). After that you drive everything from the APC. SESSION shows or hides the UI.
- **Two screens:** click **Output window**, drag it to the projector and double-click it (or press F) for fullscreen. The output window is its own renderer with its own graphics: it draws the full 1080p show itself and only receives your settings from the control window. It keeps running even if the control window is hidden or busy. While it's open, the control window drops its own copy to 540p to leave the graphics card free. The top bar shows **OUTPUT xx FPS**, or **OUTPUT NOT RESPONDING** if something's wrong. Keys pressed in the output window are passed to the control window. **Refreshing the control page (F5)** updates the output window too: it stays where it is, fullscreen included, keeps playing until the new version is ready, then blends into it. The control page starts itself again with the crossfader, faders, buttons, beat and Auto-VJ as they were. Only PC sound has to be shared again. If the graphics driver resets, both windows rebuild themselves automatically instead of freezing.

## Projection mapping
Fit the visuals onto real things: walls, boxes, stage panels, screens at an angle. Click **Projection** in the top bar, or press **Shift+M**.

**First setup**
1. Click **Output window**, drag it to the projector and double-click it for fullscreen.
2. Open **Projection** and click **Add a surface**. The projector now shows only your surfaces; everything else is black.
3. Drag the four corners until they sit on the real corners. White lines and handles appear on the wall too, so you can watch the wall instead of the screen. Choose **Test pattern** under SHOWS to check the angles.
4. Add more surfaces, then press **LOCK** on the ones that are finished.

**Shapes:** Surface (4 corners, true perspective), Circle, Triangle, Draw shape (up to 24 points) and Draw mask (a black shape that blocks light). **Mesh warp** adds a grid of points for curved or bent things. Moving a corner carries the mesh with it. A surface corner can also be pushed **inwards** for dented or arrow shapes; the picture then bends along a line from that corner to the opposite one.

**More dots:** **Shift+click** adds a dot to the selected surface. On a side, the dot lands on that side and you can pull it in the same movement. Anywhere else, the nearest side stretches to where you clicked. Right-click a dot to remove it.
- A 4-corner surface becomes a free shape (up to 24 dots) when you add one, so the picture lies flat in it instead of in perspective. Ctrl+Z goes back.
- A surface with mesh warp keeps its warp and gets one more column or row instead (up to 8).

**Fine control:** hold **Shift** while dragging for 10x finer movement. **Arrow keys** move 1 pixel (Shift: 10), **Tab** picks the next point, the wheel zooms, dragging empty space moves the view. **Ctrl+Z / Ctrl+Y** undo and redo, **Ctrl+D** duplicates, **Delete** removes. Hold **Ctrl** while dragging to skip snapping. The other keys and the APC40 keep playing the show.

**What a surface can show**
- **Full show:** the complete Midnight VJ picture with effects, transitions and text.
- **Visual A / Visual B / Custom:** the three buttons at the top of SHOWS. Both follow the crossfader, in the transition style you picked: moving it from A to B fades every Visual A surface to B and every Visual B surface to A, so they swap. Moving it back swaps them back. The names on the buttons show what each one is playing now. **Custom** opens the full list and brings back what the surface showed before.
- **Its own visual** (in Custom): any of the 32, separate from what's live. Up to 6 different extra visuals at once.
- **Effects ON / OFF:** for Visual A, Visual B, the live visual and a surface's own visual. ON (the default) puts the FX faders, beat sync, drop hits, shake, tile and duotone on it. OFF shows the plain visual. Hue, saturation, exposure, invert, strobe, flash, blackout and master always apply. Bloom, text and film grain are only in the full show.
- **Neon outline** and **Palette colour**, which follow the current palette.
- **Images and videos** (drop them onto a surface), a **camera**, a solid colour or a test pattern.
- **Window onto one big picture** (Picture placement) makes one picture run across several surfaces.

**Beat:** each surface can pulse, flash on the kick, chase one after another, alternate or go random, from every bar to 4 times a beat.

**Looks 1–8:** a look stores what every surface shows, its colours, its beat movement and whether it's on. It never stores the shape, so switching looks can't move your alignment. Click a slot to switch, **Save a look** or Shift+click to save.

**On the APC40:** **CLIP STOP 1–8** switch looks, **SHIFT + CLIP STOP** saves one, **SHIFT + STOP ALL CLIPS** turns mapping on or off (off = the normal full picture).

**Saving:** the mapping is written to **mapping.json** in this folder (previous version: mapping.json.bak). Images and videos are kept in the browser on this computer, not in mapping.json, so add them again if you move to another PC. **Output shape** should match your projector if you line things up without the output window open.

This version drives one projector output.

## Controller map in the app
- Click **Map** in the top bar (or press **M**) for a full map of the APC40: every pad, button, knob and fader, what it does right now (including your own pad layout and the page you're on), every SHIFT combo, the keyboard and mouse controls, and which controls are still unused (dashed). Each pad shows a bar in its current light colour. It updates live while open. Press **M**, **Esc** or Close to hide it.

## APC40 mkII map
| Control | Does |
|---|---|
| Grid rows 1–2 | 16 visuals per page (32 in total). Pad = cut to it now. **SHIFT + pad** = load it as NEXT |
| USER | Flip visuals **page 1 / page 2** (its light is on for page 2). Also the **P** key, or click the gold page label left of the grid |
| DEV ON/OFF (device button 5) or PLAY | GO: transition to NEXT over one bar |
| SOLO 1–8 | Pick the transition: fade, dissolve, zoom, wipe, iris, blinds, pixelate, glitch |
| RECORD ARM 1–4 | Pick the transition: spin, flash, ripple, slide |
| RECORD ARM 5–8 | Transition length: 1 beat, 1 bar (default), 2 bars, 4 bars |
| SHIFT + DEV ON/OFF (or SHIFT + PLAY) | Next transition style (12): fade, dissolve, zoom, wipe, iris, blinds, pixelate, glitch, spin, flash, ripple, slide |
| Crossfader | Manual transition LIVE ↔ NEXT |
| Grid row 3 | **Profiles 1–8.** Pad = load that profile. The same pad again = back to what you had before it. **SHIFT + pad** = save the current look into it |
| CLIP STOP 1–8 | Projection mapping looks (SHIFT = save) |
| SHIFT + STOP ALL CLIPS | Projection mapping on / off |
| TRACK SELECT 1–8 | **FX bank:** next effect on that fader (SHIFT = previous) |
| Faders 1–8 | **The only control for each effect** (default Trails, Kaleido, Mirror, Chroma, LED Mosaic, Glitch, Zoom Punch, Liquid; swap them from the FX bank). Fader up = on (amount), fader at 0 = off. Effects start at 0 each time you open the app, until you move a fader | Trails and LED Mosaic fade in smoothly from the bottom of the fader. When TRAIL ZOOM or TRAIL SPIN is turned far from the middle, the Trails fader comes in faster, so the trails show from low on the fader too, and with a big zoom or spin the trails are drawn as one continuous streak instead of separate copies. Zoom Punch punches on every kick drum (on the BPM clock if there's no audio, or with beat sync) |
| Activator 1–8 | Beat-sync that FX. Kaleido turns half a segment per beat, Mirror swaps sides each beat, the rest pulse with the beat. **Without sync, nothing follows the BPM clock**: effects hold steady, and visuals only react to the real sound (AUDIO REACTIVITY knob) |
| Grid row 4 | Strobe, Flash (hold), Blackout (hold), Invert, Duotone, Shake, Tile, Freeze |
| Grid row 5 | Colour palettes |
| Scene launch 1–5 | Countdown · Happy New Year · Fireworks · Auto-VJ · Custom text |
| Track knobs | Speed, Zoom, Detail, Warp, **Audio reactivity**, Hue, Saturation, Colour cycle |
| Device knobs | Strobe rate, Trail zoom, Trail spin, Tile count, Shake, Text size, **Bloom**, Auto-VJ length |
| Master fader | Visual brightness (text overlays stay visible) |
| Cue level knob | Hue rotate. Spin it fast and it speeds up (up to 10x), like the tempo knob |
| Tempo knob | Fine BPM (hold SHIFT for coarse). Turn slowly for 0.1 BPM steps; spin it fast and it speeds up, up to 1 BPM per click |
| TAP TEMPO / SHIFT + TAP TEMPO | Tap BPM / sync beat 1 |
| NUDGE − / + | Shift the beat 20 ms earlier / later |
| Bank ◀ ▶ / ▲ ▼ | Previous/next visual / previous/next palette |
| SHIFT + REC | Trigger the midnight celebration manually |
| SESSION | Show/hide the interface |

## APC40 pad lights
- **Visual pads** light in each visual's actual colour, read from its thumbnail, so they change when you switch palettes. Unused visuals glow dimly. The **LIVE** visual is bright and pulses white on the beat. The **NEXT** visual blinks.
- **FX pads** light up only while that effect is on, each in its own colour (trails cyan, kaleido magenta, mirror blue, chroma red, mosaic green, glitch lime, zoom punch orange, liquid teal). They flash white on the beat when beat-synced.
- **Perform pads** light up only while active. Strobe white flickers in time with the strobe, blackout is red, invert is purple, duotone is pink, shake is orange, tile is yellow, freeze is ice blue.
- **Palette pads** show each palette's colour. The selected palette pulses on the beat.
- The small tile at the bottom-right of each on-screen pad shows the exact colour that pad is being told to show on the APC40.

**SHIFT:** hold SHIFT and press a visual to load it as NEXT. While SHIFT is held, the SHIFT chip in the top bar lights blue and the visual pads get a dashed outline.

**If the pads stay dark:** a yellow banner at the top of the screen says why and has a **Fix** button. Otherwise open **Settings → MIDI** and check the diagnostics.
- **"Full MIDI access: NO":** click **Allow light control** and accept the browser prompt ("control and reprogram your MIDI devices"). If you blocked it before, click the icon at the left of the address bar → Site settings → MIDI devices → Allow, then reload.
- **"Light output: not found"** or an error saying the port can't be opened: another program has the APC40 (Ableton, DJ software, a second Midnight VJ window). Close it, unplug and replug the APC40, then click **Re-scan MIDI**.
- **Test APC lights** runs a 4-second rainbow across the pads, so you can check the connection on its own.
- **Copy diagnostics** copies all of this as text, so you can paste it when asking for help.

**Single-colour buttons** (scene launch, activator, solo, record arm, USER, PLAY, DEV ON/OFF and the rest): every button that does something is lit. **Steady** means available, **blinking in time** means on or selected: an overlay that's showing, a beat-synced effect, the chosen transition and length, page 2, or a transition in progress (fast blink). Perform pads and empty profile slots glow dimly until used. Unused buttons stay dark. Buttons without a light on the hardware (some mkII buttons, possibly Shift, Nudge or the arrows) simply stay dark.

## New Year's Eve
- The countdown targets the next local midnight by default. You can change it under **Settings**.
- With **Auto-celebrate** on (the default), at 00:00 the app shows HAPPY NEW YEAR with the year, launches fireworks, flashes and switches to the gold palette.
- To rehearse, use **Settings → Test: 15 s from now**.

## Look settings (Settings → Look)
- **Render resolution:** 1080p by default (see Picture quality above).
- **Exposure:** overall brightness of the HDR image.
- **Film grain** and **Vignette:** subtle finishing touches. Both are on by default.

Your knob positions, texts, transition style and BPM are saved between sessions.
Edge or Chrome is required. Firefox doesn't support Web MIDI.
