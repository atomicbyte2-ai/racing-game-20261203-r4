# NEON COAST GP — brainstorm

Game: a top-down arcade racer on canvas. Original name, tracks, cars. Two tracks,
6 cars (player + 5 AI), 3 laps, countdown start, results table, minimap, drift
skids + smoke, grass that costs real speed, AI that brakes early for corners.

## Ideas scored against the 5 judge criteria (1–5 each)

1. **Neon coastal sunset circuit** (CHOSEN) — warm sand run-off, teal sea edge,
   bold kerbs, hairpin + switchbacks. Completeness 5, fun 4, feel 4, look 5,
   structure 4. Total 22. Reads instantly in one screenshot: the track shape
   is the postcard.
2. Rain-soaked night street circuit — reflections, spray, headlights.
   Completeness 4, fun 4, feel 5, look 4, structure 4. Total 21. Dark scenes
   shrink badly to 300 px; night hurts criterion 1 readability.
3. Desert canyon rally with jumps — big air, dust clouds.
   Completeness 3, fun 4, feel 4, look 4, structure 3. Total 18. Jumps fight
   the top-down readability and the lap/finish clarity.
4. Snow and ice drift festival — low grip everywhere, big slides.
   Completeness 4, fun 3, feel 4, look 3, structure 4. Total 18. White-on-white
   washes out the track edge at small sizes.
5. Toy tabletop RC cars on a kitchen-table track — tiny cars, crumbs as hazards.
   Completeness 3, fun 3, feel 3, look 5, structure 3. Total 17. Charming but
   the track shape reads as a toy, not a race.
6. Retro 8-bit grand prix with power-ups — chunky pixels, item boxes.
   Completeness 4, fun 4, feel 3, look 3, structure 4. Total 18. Power-ups
   dilute "corners reward braking early" and risk looking like a clone.

## Pick

Idea 1. Two tracks: **Sunset Bay Loop** (fast loop, one hairpin, long straight
for slipstream battles) and **Harbor Switchbacks** (twisty S-curves, braking
zones). Cars told apart by silhouette and colour. HUD off the road. Camera
zooms out slightly at speed; skid marks and smoke make drift visible with no
sound; countdown lights make the start feel like a start.

## Lessons applied from earlier internal attempts

- Spawn grid cars on the real track centreline; seed lap progress from the grid
  spot so no lap counts right after GO.
- AI cars get full physics params (same car model as the player).
- Arc-length sampling never assumes uniform spacing (cumulative chord lengths).
- Grass costs real speed (cap + drag) so cutting corners never pays.
- AI corner speed from curvature with early braking so the field stays close;
  mild rubber-banding on top.
- Park finished AI cars (they cruise to a stop past the line, out of the way).
- Cover screenshot: clear drift with skid marks/smoke, readable LAP/POS/speed,
  wide camera so the track shape reads.
- Results screenshot: player shown as winner of a close finish.
- Tracks must not visually overlap themselves (control points spaced apart).
