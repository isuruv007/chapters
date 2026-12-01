# chapters

Interactive site for **ur mate.** electrolytes (Cola) by CHAPTERS Australia — the user's real product. Sachet = stick pack (~15.6 × 3.1 cm) matching the product photo: glossy black film, italic "ur mate." + red dot, ELECTROLYTES with red rules, red COLA pill, red cola wave with bubbles, green book-and-sprout CHAPTERS Australia mark, black left crimp / red right crimp, back fin seal. Nutrition figures on the site and pack back are PLACEHOLDERS until the user supplies real ones. Built on the PRIMO playbook (`~/Projects/primo`, skill `interactive-product-site`).

## Stack
- Static HTML/CSS/JS, no build step. Three.js r170 (importmap `three` → `./vendor/three.module.min.js`), Lenis 1.1.13.
- All local/offline: libs `vendor/`, fonts `fonts/` (Archivo variable wdth/wght, Archivo Black, Inter; OFL), photos `img/` (Unsplash; `<name>.jpg` desktop, `<name>-m.jpg` 9:16 mobile crop).
- `sachet3d.js` = shared product module: `createSachet()` (pillow pouch, crimped seals, tear strip, foil inside, canvas label with gloss wordmark) and `createGlass()` (reflective shell + transmissive water, `setFill/setMix/setShatter`). Reuse it for shop/cart.
- `main.js` = scene + scroll choreography + particle physics (powder, plume/fizz/foam, burst droplets, sparks); `backdrop.js` = living environment (smoke + swaying beams tinted by per-chapter `mood`, photo chapters with noise-dissolve, floor with caustics/contact shadows, DOF dust); `hud.js` = orientation/attention layer (segmented progress, flip chapter counter, Next cue, contents list, 3D-pinned hotspot); `snap.js` = one-gesture-per-stop snapping (ported from PRIMO).

## Scroll story
Sections carry `data-pose` / `data-pose-m` JSON; poses inherit from the previous section. Keys: camT camY camD lookX lookY offX | sx sy sz rx ry rz ss spin tear | pour mix fizz fill gs gx | burst drift gather | photo (0 studio, 1 run, 2 ultra, 3 swim, 4 work; blended directly stop-to-stop) | mood (backdrop.js MOODS index).
`data-hot='{"t":"notch|mouth|sachet|surface|glass","label":"…","side":"l"}'` pins a hotspot to the product for that stop; `data-chapter` / `data-title` drive the HUD.
Pose is exact when the section's centre is at the viewport centre (same rule as snap.js).

## Commands
- Run: `python3 -m http.server 5174` (5173 is PRIMO). Phone: http://<Mac LAN IP>:5174
- Check JS: `node --check` is unavailable on this Mac (no node); test with Playwright in `/tmp/pwvenv` (`/tmp/chap/shots.py W H tag [indices]` screenshots every stop; set `chapters.settle = true` to skip pose damping).

## Pour reference (v4)
Motion modelled on frame-stepped stock previews (Storyblocks, watermarked, reference only, not shipped): a torn foil sachet held 15–60° below horizontal, rocked/tapped so powder leaves in pulses as a narrow column; contents float as a raft then sink in fingers. Powder uses real ballistics in 10× slow motion (glass = 12 cm → g ≈ 82 units/s²); each grain starts where the mouth was at release.

## Endless pour (v6)
Pose key `orbit` (0..1) on the two pour stops: camera orbits on its own (time-driven), unwinding to the nearest full turn when `orbit` drops so it hands back to the scroll poses. Approach illusion without moving closer: Shepard-zoom haze/bokeh in backdrop.js (`uZoom`, `uZoomAmt`), dust streaming toward the lens (`uFwd`, `uFlow`), and dolly-zoom breathing (FOV widens while camD shrinks to keep the subject the same size).

## Electrolyte rain + reversal (v7)
Burst droplets are one continuous JS simulation (SP/SV arrays: burst velocity → linear drag → slow gravity → per-drop terminal speed); a drop only respawns at the top of the view after leaving it, so the explosion flows into endless rain with world-space parallax as the camera revolves through Run→Work. Mist falls the same way in its shader (`uFall`, wraps only below the view). `rain` fades sparks/streaks and drops the shards. Between Work and Inside (`gather` 0→1) the sachet reappears open first, everything streams into its mouth, then the strip flies back (tear forced 1→0 over gather 0.72–0.96) and a seam flash seals it.

## Pacing (v8)
`PACE` in main.js plays tear/burst/rain/gather at fixed speeds (units per second) instead of following scroll; `chapters.isBusy()` is true while one is playing and snap.js holds forward steps until it finishes (backward always allowed). Burst: glass trembles, then CSS `--shx/--shy` screen shake + camera jolt/roll. Pour reverted to a still, steep sachet with a steady stream + soft haze particles (no rocking/taps).

## Three-act reversal (v10)
In `frame`, everything after the pose loop draws from `V` (a copy of `cur`), which the reversal overrides while `gather` plays (paced 0.15/s ≈ 6.7 s): A 0–0.30 rain/mist/shards rebuild the glass of cola; B 0.35–0.72 sachet hangs open over the glass, powder shader runs with negative time so grains rise into the mouth, cola clears; C 0.75–0.96 sachet turns upright to the Inside pose, glass sinks, strip returns and seals. Rain: only drops with `keep` (~30%) respawn; terminal speed 0.09–0.2.

## Rules / gotchas
- Transmission can't see other transmissive objects: the glass is a transparent Fresnel shell, the WATER is the transmissive mesh. Don't make the glass transmissive again.
- Reflections come from the custom dark softbox `studioEnvironment()` in main.js; RoomEnvironment washed the liquid out grey.
- Backdrop (studio + photos) is drawn inside WebGL so the water refracts it.
- Rendering goes through EffectComposer (vendor/postprocessing): RenderPass → UnrealBloom → lens (fringing, grain, vignette) → OutputPass (tone mapping). Use `composer.render()`, not `renderer.render()`.
- Headless SwiftShader runs ~3 fps: wait ≥3 s per screenshot or text/flip animations look missing.
- Keep reduced-motion, no-WebGL fallback, 390px mobile, zero console errors, no horizontal overflow.
- Real brand (not fictional): footer says design preview + placeholder nutrition; the join form sends nothing.
- Long-form notes, decisions and history live in the vault (~/vault/chapters/), not here.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
