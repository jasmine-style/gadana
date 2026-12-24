# CHANGELOG — رعب الجدانة / THE LAST NIGHT

## v1.4 — Batch 3: gameplay depth, smarter creature, two endings
- Creature hears you: running, walking, crouching and noisy interactions all create noise events with different radii; when it hears one it stops, turns toward it, then walks there and searches around it before going back to patrol.
- Your flashlight matters: it widens the creature's sight range and makes you visible from further away. New flashlight button (or F) turns it off for stealth - the sight range shrinks to 65%.
- Distraction: a bottle in the inventory (button in the HUD, or G) smashes ~7m ahead and pulls the creature to the noise, which is the way past it.
- Hiding is tenser: if it was chasing and you hide close to it, it lingers, growls "حاسس بيك… ما تتحركش" and can still pull you out.
- New puzzle chain for variety: the gramophone has no power. Find a fuse in the kitchen drawer, then fix the fuse box on the storage wall - the study lights come on and the gramophone works. Objectives and quests follow the new steps.
- Two endings: leaving with the file after collecting all five evidence items gives "نهاية الحقيقة" (+200 XP); leaving early gives "نهاية الهروب" (+150 XP). The ending is shown on the chapter-end screen.
- Interaction now always picks the closest object at the moment you press, not a cached one from the previous frame.
- Save v3 stores the flashlight state and the power state.

## v1.3 — Batch 2: graphics, environment, characters, audio
- Audio rebuilt: separate buses (ambience / sfx / music) with a generated reverb send, so rooms sound like rooms.
- Footsteps now depend on the surface: wood in the rooms and corridors, tile in the kitchen and bathroom, dirt in the storage room.
- Music is dynamic: a tension layer (low pulsing fifth + dissonant filter) rises with the creature — calm rooms are near-silent on purpose, chase is loud. No more one constant loop.
- Creature audio is distance-aware (muffled when far, sharper when close) and panned left/right relative to where the player is looking.
- New ambient events: creaking wood, knocking pipes, wind gusts — random, positioned, and spaced so they do not repeat.
- Settings: separate sliders for music/tension and SFX, plus "تقليل الأصوات المفاجئة" which softens stingers.
- Environment: skirting boards along every wall (they stop at doorways) and door frames around all eight openings.
- The creature was rebuilt: taller and hunched, long arms with claws, forward-jutting head, glowing eyes with a small red light, and five tattered cloth panels that hang off the shoulders.
- Kept from v1.2: PBR-ish materials with bump maps, shadow-casting flashlight, curtains, rugs, framed pictures, broken chairs, books, dust motes, lamp fixtures.

## v1.2 — Batch 1 (phase 1): inventory, chapter flow, XP, controls, saving
- Inventory screen (HUD button, pause menu, or I) with icons, descriptions and "استُخدم" badges.
- Chapter 1 has a complete loop and a real ending: cabinet → key → study door → gramophone → safe → take the file → leave by the front door.
- XP for rooms, symbols, evidence, keys, puzzles, the safe, the file and the chapter bonus; shown in HUD, inventory and the chapter-end screen with a full breakdown.
- Camera sensitivity, button size (0.8–1.4x) and left/right hand layout in settings; the interact button now shows what it will interact with.
- Save format v2 (items, XP, rooms) with autosave every 20 seconds plus five named checkpoints.

## v1.1 — Landscape + Android build
- Fullscreen on first tap, landscape orientation lock, layout reworked for 844x390, rotate-to-landscape overlay.
- Character-select camera made responsive so both characters flank the panel in landscape.
- Android APK: WebView wrapper, offline assets, immersive fullscreen, landscape activity.

## v1.0 — Chapter 1 first playable
- 8 rooms, first-person movement, touch joystick + look drag, two observation puzzles (four symbols, gramophone code), 5 evidence items, creature AI (wander/listen/search/chase/return) with A* pathfinding, hiding spots, checkpoints, character choice with per-character ability, Arabic RTL UI, procedural audio.
