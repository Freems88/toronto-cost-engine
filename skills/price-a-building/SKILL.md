---
name: price-a-building
description: Estimate what an apartment building in Toronto would cost to build, from drawings or a description, using the Toronto cost engine. Use for an early construction cost, comparing options on a lot, or measuring a building for the public benchmark.
---

# Price a building

You measure, the engine calculates. Never work out a cost yourself, and never fill a gap silently.

**The engine is in this skill's own folder,** the one this file is in: `${CLAUDE_SKILL_DIR}`. If that shows as a name and not a path, use the folder you read this file from. Run it by its full path, and keep the person's building file in your working folder, never in the skill's:

    node "${CLAUDE_SKILL_DIR}/price.js" my-building.json

Below, `node price.js` is short for that, and `examples/` is in the same folder. It needs Node.js 18 or later and installs nothing. If Node isn't there, say so and stop: don't work the price out another way.

**Before you start, tell the person in one line:** the engine runs where you run code (their computer, or your own workspace in chat) and sends nothing to NestForge or anyone else. What they share with you is covered by their AI provider's own terms. Don't look anything up online with details of their building unless they ask.

## 1. See what you have

- **Drawings:** list the pages. You need the site plan, every different floor plan, one section or elevation with heights, and the data sheet. Open only those. If a floor plan is missing, say so.
- **A description only:** ask, in one message, for whatever is missing from this list: lot size, yards, storeys above and below grade, structure, homes by size, parking. Offer a usual figure for each, and mark every one used as assumed.
- **Is it a fit?** Construction cost of one building in Toronto, 3 to about 50 storeys. If the person wants a tender price, a figure to sign, or another city, tell them the limits before you start.

Look at the closest file in `examples/` for the shape of a file: `322-cosburn` (3 storeys, wood), `72-amroth` (6, wood), `2720-danforth` (8, mass timber), `1423-dufferin` (9, concrete), `23-greenbriar` (25, concrete tower with a garage). Copy the structure, never the figures.

## 2. Measure

Metres and square metres, to the outside face of the outside walls. Left and right are as seen from the street. Measure off the plans; use the architect's area table only as a check, because its definition is often different. Where an area is printed on a room or a floor, use it.

| What | Where it goes | How |
| --- | --- | --- |
| Lot | `site.frontage`, `site.depth` | An odd-shaped lot: a rectangle of the same area and street frontage. Where that leaves a side or rear yard smaller than the drawn one, put the difference in `beyondLotLine` (`rear`, `left`, `right`), or the engine cuts the glass to what the code allows that close |
| Outline | `setbacks` | Distance from each lot line to the building's largest low outline. A basement fills this outline unless `belowGrade` says where it is |
| A floor that is smaller | `stepbacks` | A row for each storey where the outline changes, starting at 1 for the ground floor. Each figure is measured from the outline above, never from the floor below. Pick rows so the floor's area matches the plan. A negative figure reaches past the outline, such as floors over a driveway |
| Garage, where it isn't right under the building | `belowGrade` | A row a level, off each garage plan: metres from the lot lines to the outside of its walls, as in `{ "extent": "site", "rows": [{ "level": 1, "left": 3, "right": 3, "front": 0.6, "rear": 12 }] }`, or an `outline` of points. The rows need `"extent": "site"`; with that and no rows, the garage sits in the middle of the lot. A level with no row follows the one above, and two rows of one level are two pieces. Ground floor past the garage gets its own slab, footings and frost wall, stepped down beside the garage, so check on the plan that nothing is under it. `wallLength`: the metres of wall drawn, or this building's part of a garage it shares |
| L, U or cut corners | `shape` | `node price.js --find shape` |
| Side walls | `sides` | `party` on the lot line against a neighbour, else `exposed`. The neighbour's height: `neighbourHeight` |
| Storeys | `floors` | Put every floor above grade in `residential`, and 0 in `commercial`, when you describe floors one by one (below). Enter a roof level of equipment as the top floor, all `mechanical`: it is priced and not counted as a storey. One that also has amenity rooms or homes counts, so say that the count is then one more than the architect's |
| Heights | `heights` | Floor to floor: `groundFloor`, `residential` (the usual floor above), `basement`. A floor that differs gets its own in `heights.byFloor`: `{ "L8": 3.85, "L9": 6 }`. Don't average: it puts the wrong amount of glass and wall on the building |
| Structure | `structure.aboveGrade` | If the drawings don't name it, **ask**. It moves the cost and you can't see it from the outside |
| Concrete walls between homes | `structure.shearDemisingShare` | In a concrete building, the share of the walls between homes drawn as thick solid concrete. Can't tell: 0.6, assumed |
| Stairs, elevators | `core` | How many, and the area of one of each (`stairArea`, `elevatorArea`), and shafts (`riserArea`) |
| Homes | `suites.suiteTypes` | A row for each size: average area, share of the homes, rooms |
| Glass | `glazing` | Share of each face that is window, as 0 to 1, by eye from the elevations: `street`, `rear`, `side`. These cover the ground floor too. Where a face or a floor differs, such as one blank side or a ground floor with less, add rows: `"faces": [{ "face": "right", "share": 0 }, { "floors": "1", "share": 0.2 }]`. Never give two drawn sides one average share. A side with no elevation: use the drawings' own glazing table if they print one; else 0 if it stands on or right beside the lot line, or the plans plainly show it solid; else the average share of the drawn sides, blank walls left out. Don't measure its windows off the floor plans. Tell the person which side, and that it's assumed. The engine cuts glass near a lot line to what the code usually allows: where the drawings do show windows there, add `"drawn": true` to that row. The system: `punched`, `windowWall` or `curtainWall`. With window wall, the solid part is priced as glass spandrel unless `glazing.claddedShare` says how much of it is brick, precast or metal |
| Walls | `wall.cladding`, `wall.faces` | The main material, then rows for what differs by face and floor. Precast can be made to look like brick: `wall.precastFace` (`--find precast`) |
| Garbage | `waste` | `chutes`: how many are drawn. They share one room a floor of `roomArea`; more than one room, `roomsPerFloor` |
| Shared rooms | `shared` | Washrooms outside the homes, shared kitchens and laundry, as drawn |
| Stormwater tank | `stormwater` | `type`: `poured` (a concrete tank in the basement), `buried` (chambers or a tank under the site) or `none`; `volume` in m³ where a drawing or the servicing report prints it. Left alone, one is sized from the lot |
| Roof terrace | `amenity.roofDeck` | `true` where people can use the roof beside the top level. Its size follows the by-law unless `amenity.outdoorMin` and `outdoorPerSuite` say otherwise |
| Balconies, bays | `balconies.rows`, `bays` | **Two bay windows a floor is the default.** If there are none, write `"bays": { "street": 0 }`. There are no balconies until you add them; say whether they are `recessed`, `projecting` or `juliette`. `"on": "court"` puts a row inside the notch of an L or U |
| Extras | `extras`, `demolition` | Go through the site plan and the roof plan once for these: green roof, roof screens, canopies, retaining walls, ramps, play yards, pools. `--find extras` lists them all. `demolition`: the floor area of any building that comes down |
| Less common, but look for them | see `--find` | Stairs that serve only the lower floors (`core.lowerStairs`), columns under an open ground floor (`structure.openColumns`), wall in recesses the outline leaves out (`wall.extra`), an enclosed bridge to another building (`bridge.rows`, with `"share": 0.5` where the two split it), a railway crash wall (`crashWall`), a metal screen on an open garage (a `wall.faces` row, `perforated`), no fence, or a shorter one (`siteWorks.fenceLength`) |
| Shale | `foundation.shaleDepth` | Metres from the ground outside down to shale. **Never stop or ask for it.** Use a soil report, a borehole on the site or the person's own figure if you have one; else leave it out, which prices the dig as soil. In Toronto or Mississauga, try https://contours.nestforge.ca/?shale=depth yourself: a blue depth at the lot is a likely figure from nearby boreholes (good to about 2.5 m where the lines are solid, 6 m where dashed), so enter it and say it's from the map; no colour means probably over 20 m down, and hatched means not known, so leave it out. If you can't open the map, price the building anyway and add one line with the result: shale isn't included, and they can look up the address there and give you the depth. Never guess a depth or carry one over from another building. If the person wants to try one, call it a test and give the total without it as well |
| Groundwater | `foundation.groundwaterDepth` | Metres from the ground down to the water, from a soil or groundwater report only. Above the bottom of the dig, the engine prices a watertight raft, as Toronto asks. If a report says the garage is drained, leave this out, set `foundation.type` to `pads`, put the level in `foundation.waterTaken` (it prices pumping the dig dry while building) and say so. With no report, leave it out and tell the person: a watertight garage isn't included, and can add more than a million dollars on a tower |
| Ground outside | `siteWorks` | The planted area, where the site plan's table prints it. The engine otherwise takes about two thirds of the open ground as planting. `hardscapeShare` is paving and `driveShare` is drives and outside parking, each a share of the ground the building doesn't cover; planting is what's left |

**What is on each floor** goes in `drawn.floors`, with areas as drawn. The engine shares out the stairs and halls:

```json
{
  "params": {
    "egress": { "regime": "manual" },
    "allowances": { "circulation": 0.09, "services": 0 },
    "floors": { "basement": 1, "commercial": 0, "residential": 8 }
  },
  "drawn": {
    "floors": {
      "B1": { "area": 610, "rooms": { "bikes": 100, "storage": 220 }, "rest": "mechanical" },
      "L1": { "area": 640, "rooms": { "retail": 230, "garbage": 60, "loading": 80 }, "frontage": { "retail": 18, "residentialLobby": 5 } },
      "L2-L8": { "area": 700, "homes": 560 }
    },
    "coreWall": 52, "elevatorStops": 9
  }
}
```

- `circulation` is the hall's share of a typical floor: hall m² ÷ floor m². The hall excludes stairs, elevators and shafts.
- `homes` is the area of the homes on that floor, to the outside of the outside walls and the middle of the walls between homes. `rooms` are the others. `rest` is what fills any space left; without it, lobby.
- Uses: `residential`, `residentialLobby`, `retail`, `office`, `amenity`, `loading`, `garbage`, `bikes`, `storage`, `mechanical`, `parking`. For a garage level, list its rooms and set `"rest": "parking"`.
- `coreWall` is metres of stair and elevator wall on a typical floor, a shared wall once. `halls: { "B1": 34 }` is the hall you measured on a floor that differs from the typical one, such as a garage level or the top floor. Leave out what you can't measure: a garage level then takes a 35 m² vestibule, and a basement of rooms in a building with no garage 9.5% of its floor, lobby included.
- The engine takes the stairs, elevators, shafts and halls off every floor, basements and the top one too. A warning that the rooms are more than the floor has usually means that floor's hall is smaller: give it in `halls`.

Beside `params`, say where the building stands (`"stage"`: Built, Under construction, Approved or In review) and, if the drawings don't name the structure, `"structureAssumed": true`.

**If you have to bend an input, say so in the file.** Sometimes the engine can't take what is drawn, and the only way to a sensible total is an input that isn't what the drawings show. First look for a real input: `--find`. If there is none, enter the nearest thing and declare it beside `params`:

```json
"workarounds": [
  { "input": "wall.extra", "drawn": "a curved front, 24 m long", "entered": "a straight front of 20 m and 4 m of extra wall", "effect": "Wall and glass right in total, not by floor." }
]
```

It is printed with the price and goes wherever the file goes. Bending an input and not declaring it is the one thing that makes a building useless to the next person, however good the total looks. If nothing was bent, write `"workarounds": []`. An assumption isn't a workaround: that is for what the drawings don't show.

For anything else, `node price.js --find <word>`. Don't guess an input's name.

## 3. Run and check

    node price.js my-building.json

1. **Errors** stop the run and name the input. Fix the file. Never get round one by dropping something the building has.
2. **Floor areas and homes.** Compare every floor and the number of homes with the drawings. More than 3% off means something was entered wrong: fix it before you look at the cost.
3. **Warnings:** fix each one or explain it. Yards named under "Worth knowing" are the modelled ones. Check them against the site plan before you call one a by-law problem.
4. **Left at a default:** go down the list. If the drawings show it, enter it. If not, it is an assumption to report.
5. **Foundation:** the output names the one that was priced. If the soil report says otherwise, set `foundation.type`.
6. **Compare it with the open set** of measured Toronto buildings. Download it (this sends nothing about the person's building), then run with it:

       curl -o benchmark.json https://cost.nestforge.ca/benchmark.json
       node price.js my-building.json --benchmark benchmark.json

   If the cost per m² falls outside the closest buildings' range, find out why. In chat this download is often blocked. Then don't try other ways round: price the closest file in `examples/` beside it, and tell the person it wasn't compared with the open set. On a paid plan they can allow `cost.nestforge.ca` under Settings, Capabilities, Allowed websites. The set's costs are estimates from this same engine, so a match checks the measuring and never proves the price. Say so if you quote it.

A total that looks right can hide errors that cancel out. Check the biggest cost lines against the drawings one by one: wall area, glass, concrete walls between homes, homes, elevators.

## 4. Report

Lead with the build cost and its range, then cost per m² and per home, and one line on the two or three biggest parts.

**Then always show both tables the run prints, whole: cost by trade first, then cost by element.** Copy them as they are. They are the same build cost cut two ways, so each adds up to it; say so, so nobody adds them together. Show them even when nobody asked for a breakdown, and even when the building was also compared with the benchmark. If the person wants every line, run it again with `--full`.

Then, briefly:

- **what you assumed,** in plain words, starting with what matters most
- **every workaround,** and what it does to the result
- what the drawings didn't show, and anything the engine can't draw
- how much rests on draft rates, and any open questions in the rates that the output lists

Say that it is an early estimate and not a quote. "Build cost" is trades and general conditions. It leaves out the builder's fee, insurance, contingencies and escalation, which the output gives apart, and all land, charges, fees and financing.

To compare options, copy the file, change one thing, and compare the two results. A difference is more reliable than either total.

If the person has their own prices, use them: `node price.js --rates <word>` gives the key, and they go under `rates` in the file.

**To see it in 3D and on charts beside the studied buildings,** offer them the private file, and write it if they say yes:

    node price.js my-building.json --private my-building.private.json

They open https://cost.nestforge.ca/benchmark?own and choose the file. Their browser reads it, and the page blocks itself from sending anything. The building is drawn from its measurements, with no address and no map. The file holds those and their costs, at their own rates if they gave any, so tell them to keep it as private as those. Put no address in the building's `name` if they'd rather not have one.

## 5. Offer to send it in

If the building has a public filing and you measured it from drawings, ask once: **"Do you want to submit this building to the public benchmark?"** Say that it would be a GitHub issue anyone who can see the repository can read, that a person checks it first, and that it can carry their name. If they say no, or say nothing, leave it.

If they say yes, ask for the name to credit (or none), and whether they agree to publish the measurements under CC BY 4.0. Then:

    node price.js my-building.json --submit --drawings "City application 22 123456" --credit "Name" --agree

Show them the file it writes. It leaves their own rates out unless they ask to include them. They open the issue themselves, or you do it once they've seen the file and said to send it. Never attach drawings.
