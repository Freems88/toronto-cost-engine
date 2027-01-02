# Input reference

Made from the engine by a script. Don't read it whole: `node price.js --find balcony` prints the inputs that match a word.

Everything is metric. Left and right are seen from the street, facing the building. A blank default means the engine works the value out.

## Lot (`site`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `site.frontage` | Frontage | m | `10.06` |
| `site.depth` | Depth | m | `37.2` |
| `site.outline` | Outline of the site in lot coordinates, [[x, y], ...] | text | blank |

## Setbacks at grade (`setbacks`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `setbacks.front` | Front | m | `0` |
| `setbacks.rear` | Rear | m | `3` |
| `setbacks.left` | Left side | m | `0` |
| `setbacks.right` | Right side | m | `0` |

## Side conditions (`sides`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `sides.left` | Left side | `party` Party wall; `exposed` Exposed | `party` |
| `sides.right` | Right side | `party` Party wall; `exposed` Exposed | `party` |

## Neighbour heights (`neighbourHeight`)

Height above grade of the building next door on a party side. Blank = at least as tall as this one. Above it, the lot-line wall counts as exposed (no openings).

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `neighbourHeight.left` | Left neighbour | m | blank |
| `neighbourHeight.right` | Right neighbour | m | blank |

## Street or lane past the lot line (`beyondLotLine`)

For spatial separation in the Building Code (OBC 3.2.3.1): a side or rear wall may only be glazed up to a share set by its distance to the lot line. Where that side faces a lane or a flanking street, the distance runs to its centre line: enter half its width here. 0 = a neighbouring lot.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `beyondLotLine.left` | Left side | m | `0` |
| `beyondLotLine.right` | Right side | m | `0` |
| `beyondLotLine.rear` | Rear | m | `0` |

## Existing building to demolish (`demolition`)

The floor area of whatever stands on the lot now and comes down: every floor above grade (any basement is in the rate). 0 = nothing to demolish; the line stays listed at $0.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `demolition.area` | Floor area to demolish (above-grade floors; any basement is in the rate; 0 = none) | m² | `0` |

## Railway crash wall (`crashWall`)

A thick concrete wall beside a railway that keeps a derailed train out of the building. Where it stands in the basement it takes the place of the basement wall, so only the extra thickness is added. Its concrete, steel and forms are at the building’s own rates; the steel in it is a draft.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `crashWall.length` | Length along the tracks, with its returns (0 = none) | m | `0` |
| `crashWall.height` | Height, from the footing to its top | m | `0` |
| `crashWall.thickness` | Thickness | m | `0.76` |
| `crashWall.side` | Drawn on which side | `rear` Rear; `left` Left, seen from the street; `right` Right, seen from the street | `rear` |
| `crashWall.top` | Drawn: its top above the ground (blank = its height less the basements) | m | blank |
| `crashWall.turn` | Drawn: length round the rear left corner, or the front corner of a side (blank = shared evenly) | m | blank |
| `crashWall.apart` | Stands clear of the garage (none of the basement wall is taken off) | true / false | `false` |

## Heritage wall kept (`heritage`)

An old wall that stays while the building behind it goes. A temporary steel frame holds it (its steel goes with the height squared, because the wall stands free), on concrete ballast or on caissons of its own, one a frame. Then the solid wall is restored, its windows replaced and the wall tied to the new structure. Where it stands in for new wall, add a wall row with the cladding “Kept heritage wall” (Façade, with all inputs) so the new cladding and glass come out. Most rates are placeholders (draft).

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `heritage.length` | Length along the ground (0 = none) | m | `0` |
| `heritage.height` | Height | m | `0` |
| `heritage.openings` | Windows and doors (share of the wall) | share, 0 to 1 | `0.25` |
| `heritage.method` | How it is kept | `held` Held in place by a temporary frame; `rebuilt` Taken down, stored and rebuilt; `whole` The old building stays whole | `held` |
| `heritage.support` | The frame stands on | `ballast` Concrete ballast; `caissons` Its own caissons | `ballast` |
| `heritage.caissonSpacing` | Caisson spacing | m | `4` |
| `heritage.caissonToe` | Caissons past the dig | m | `3` |
| `heritage.caissonMin` | Caisson depth, least | m | `6` |
| `heritage.masonry` | Wall | `brick` Brick; `stone` Stone | `brick` |
| `heritage.condition` | Restoration | `light` Light; `typical` Typical; `heavy` Heavy | `typical` |
| `heritage.windows` | Windows | `replica` Replica windows; `modern` Modern windows in the old openings | `replica` |

**`heritage.roofs`**: An old pitched roof that stays and is repaired, in place of a new roof there.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `floor` | The floor under it, such as L4 | text |
| `area` | New roof it stands in for, on plan | m² |
| `parapet` | Parapet that is not built there | m |
| `slope` | Its sloped area over its area on plan (1.2 if blank) | number |

**`heritage.pieces`**: A kept wall of several heights.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `length` | Length | m |
| `from` | Bottom | m |
| `to` | Top | m |
| `whole` | Its own building stays, so no frame or ties for this piece | true / false |

## Services (`services`)

A Part 9 multiplex (three storeys or fewer, 600 m² or less) is priced with a standard 400 A underground hydro service. Where the street can’t carry it, Toronto Hydro needs an upgrade (a transformer or a line extension), several times the cost: set it once you know. Larger (Part 3) buildings add a central water loop, a booster pump, high-building systems, a larger water service or a transformer where each one’s cause is met (placeholder thresholds, listed in the assumptions). A fire pump comes in with a high building (homes on a floor over 18 m); street pressure really decides it, so set it once a hydrant flow test is known.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `services.hydroUpgrade` | Hydro upgrade needed (Part 9: transformer or line extension) | true / false | `false` |
| `services.heating` | Heating, cooling and hot water (Part 3) | `auto` By size (central loop on larger buildings); `inSuite` In-unit equipment; `central` Central water loop; `geothermal` Geothermal boreholes (on a central loop) | `auto` |
| `services.delivery` | Heat and cooling in the homes (central loop or geothermal) | `air` A heat pump and ducts in each home; `radiant` Radiant floors, heating and cooling | `air` |
| `services.ventilation` | Unit ventilation (Part 3) | `erv` An ERV in each unit; `exhaust` Exhaust fans (washrooms, kitchen), air from the corridor | `erv` |
| `services.firePump` | Fire pump | `auto`; `yes`; `no` | `auto` |

## Stormwater tank (`stormwater`)

The City asks most new buildings to hold back a big storm. By size: poured with the basement where there is one, else buried on the site; a small multiplex has none. The volume and the rates are placeholders (draft): enter what the drawings show.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `stormwater.type` | Where it is | `auto` By size and basement; `poured` Poured concrete, in the building; `buried` Buried on the site; `none` None | `auto` |
| `stormwater.volume` | What it holds (blank = by the size of the lot) | m³ | blank |

## Geothermal boreholes (`geothermal`)

Used when heating is set to geothermal boreholes. The cost follows the metres drilled (boreholes × depth), plus a setup for each drilling job. Every figure here is a placeholder. A flag says when the boreholes don’t fit the site or cover only part of the need. Enter the pump room as mechanical area below grade.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `geothermal.boreholes` | Boreholes (blank = from the floor area, as many as fit) | count | blank |
| `geothermal.depth` | Depth of each | m | `259` |
| `geothermal.spacing` | Spacing | m | `5.5` |
| `geothermal.metresPerM2` | Metres of borehole per m² of floor above grade | number | `0.71` |
| `geothermal.plantKept` | Boiler and cooling plant kept beside a full borefield | share, 0 to 1 | `0.1` |
| `geothermal.setups` | Drilling setups (1; a share when several buildings are drilled together) | number | `1` |
| `geothermal.utilityOwned` | A utility owns the boreholes and charges for them | true / false | `false` |

## Storeys (`floors`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `floors.basement` | Basement levels | count | `0` |
| `floors.commercial` | Commercial storeys (retail at grade) | count | `0` |
| `floors.residential` | Residential storeys | count | `5` |

## Floor-to-floor heights (`heights`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `heights.basement` | Basement (P2 and below) | m | `3` |
| `heights.p1` | P1, first level below grade (blank = from what it carries) | m | blank |
| `heights.p1Services` | P1 services zone under the slab at grade (parking P1) | m | `0.6` |
| `heights.commercial` | Commercial | m | `4.5` |
| `heights.residential` | Residential | m | `3` |
| `heights.groundFloor` | Residential ground floor (blank = as residential) | m | blank |
| `heights.parapet` | Parapet / guard | m | `1` |
| `heights.groundAboveGrade` | Ground floor above grade (with a basement) | m | `0` |
| `heights.soffitEdge` | Soffit edge depth under an overhang | m | `0.3` |
| `heights.mechTransferExtra` | Mechanical transfer floor, extra height (under each stepback; 0 = none) | m | `0.45` |

**`heights.byFloor`** (m, one entry a floor): The height of a floor that differs from the rest, floor to floor, as drawn: { "L8": 3.85, "L9": 6 }

Rarely changed, by name and default: `heights.mechTransferAt` ().

## Tower on a podium (`plateCap`)

For a tower of typical floors on a podium. The podium storeys keep their outline (the lot less the setbacks and any stepbacks). Every storey above them bigger than the max tower plate comes in by the same distance on each side until it is at that area, so the tower sits centred on the podium. Stepbacks still apply as the least on each side (a 3 m tower stepback, say), and a higher stepped floor smaller than the cap (a penthouse) keeps its own size. Podium 0 = the whole building is the tower. The cap is on the rectangle: an L or U notch comes off after. Plate 0 = none.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `plateCap.area` | Max tower plate (0 = none) | m² | `0` |
| `plateCap.podium` | Podium storeys (keep their outline) | count | `0` |

## Stepbacks (`stepbacks`)

Total stepback from the base outline, from that storey up. Storey 1 = first floor above grade. Blank sides carry over from the row above. A negative figure is a floor reaching out past the base outline (a cantilever over a smaller floor below), as far as the lot line; its underside is priced as an insulated soffit. Corner cut: with the plan shape Cut corners, that storey’s own cut from there up (0 = square).

**`stepbacks`**: A row for each storey where the outline changes. The figures are the total stepback from the ground outline (lot less setbacks), not from the floor below. A side left out carries over from the row before; a negative figure reaches out past the outline.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `fromStorey` | Storey it starts at (1 is the ground floor) | count |
| `front` | Front | m |
| `rear` | Rear | m |
| `left` | Left, seen from the street | m |
| `right` | Right | m |
| `cut` | Corner cut, with shape cutCorners | m |
| `cutAt` | Which corners are cut | `all`; `front`; `rear`; `left`; `right`; `frontLeft`; `frontRight`; `rearLeft`; `rearRight` |

## City design guidelines (`guidelines`)

The City’s Mid-Rise (2025) and Tall Building (2013) design guidelines, as numbers with their sections. Raise flags, never block. Auto: a building no taller than the street is wide is checked as a mid-rise, a taller one as a tall building (the Tall Building Guidelines’ definition); up to 4 storeys, neither. The 2025 mid-rise guidelines were adopted by Planning and Housing Committee for evaluating applications, not by City Council (draft). Guidelines, not the zoning.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `guidelines.use` | Check the massing against | `auto` Auto (by height against the street width); `midRise` Mid-rise; `midRiseTaller` Mid-rise taller than the street (deep lot, 3.1c); `tall` Tall building; `none` None | `auto` |
| `guidelines.streetWidth` | Street width (0 = measured in front of a picked lot; enter Official Plan Map 3’s to use it) | m | `0` |

## Plan shape (`shape`)

An L or U is the plate less a notch, from the storey you give up; the notch is placed on the plate at that storey, so an L or U tower sits on its podium (basements fill the outline; outside the building their roof is a deck at grade, priced as B1020d). L: the notch sits at one corner, width along the frontage, depth into the lot. U: a courtyard centred on one side. Stepbacks still trim the outside; the notch stays put. Courtyard walls glaze at the rear-face ratio; corridors run along each wing (placeholder). Tapered (wedge lots): the side walls follow the side lot lines, each coming in (or going out, below 0) by the amount given between the street wall and the rear wall; the street and rear walls stay straight. Party sides as usual; an exposed angled side is a blank wall on its lot line for now (draft). A stepped floor stays a rectangle inside the side walls. Cut corners: a tower’s near-oval plate; the corners come off at 45°, the cut given along each wall, on all four or the ones you pick (never on a party line, and basements stay square). A stepback row can give its storey its own cut. The cut walls glaze at the side ratio; no premium for the angled corners (placeholder).

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `shape.type` | Shape | `rect` Rectangle; `L` L (notch at a corner); `U` U (courtyard on one side); `taper` Tapered (wedge lot); `cutCorners` Cut corners (45°) | `rect` |
| `shape.corner` | L: notch at corner | `rearRight` Rear right; `rearLeft` Rear left; `frontRight` Front right; `frontLeft` Front left | `rearRight` |
| `shape.side` | U: open to | `rear` Rear; `street` Street; `left` Left side; `right` Right side | `rear` |
| `shape.width` | Notch width (along the side it opens to) | m | `0` |
| `shape.depth` | Notch depth (into the plate) | m | `0` |
| `shape.fromStorey` | From storey | count | `1` |
| `shape.throughFrom` | With shape U: the storey from which the courtyard is cut right through the plate, leaving two towers on one base | count | blank |
| `shape.taperLeft` | Tapered: left side in at the rear (− out) | m | `0` |
| `shape.taperRight` | Tapered: right side in at the rear (− out) | m | `0` |
| `shape.cut` | Cut corners: cut along each wall | m | `0` |
| `shape.cutAt` | Cut corners: which | `all` All four; `front` The two at the front; `rear` The two at the rear; `left` The two on the left; `right` The two on the right; `frontLeft` Front left; `frontRight` Front right; `rearLeft` Rear left; `rearRight` Rear right | `all` |

**`shape.notches`**: Notches of some floors only, one row each (shape.type 'L' or 'U'). On the storeys a row names they stand in for the shape's own notch, each placed on that storey's outline.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `floors` | Storeys, such as "2-3" | text |
| `side` | The side it is open to | `street`; `rear`; `left`; `right` |
| `width` | Width along that side | m |
| `depth` | Depth into the floor | m |
| `at` | Where it starts, from the floor's left or front end (blank = centred) | m |

Rarely changed, by name and default: `shape.placedAt` (blank), `shape.at` (blank).

## Roof (`roof`)

A gable roof goes over a rectangular, wood-framed top storey: a flat ceiling with an attic over it (floor areas don’t change), no parapet, and no overhang past a party line. Lower roofs stay flat. The pitch, overhang, covering and every pitched-roof rate are placeholders (draft).

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `roof.type` | Top roof | `flat` Flat (membrane and parapet); `gable` Gable (pitched, attic over a flat ceiling) | `flat` |
| `roof.pitch` | Pitch (rise in 12) | number | `6` |
| `roof.overhang` | Overhang past the walls | m | `0.4` |
| `roof.ridge` | Ridge runs | `auto` Along the longer side; `frontage` Along the frontage (gables on the sides); `depth` Front to back (gables on the street and rear) | `auto` |
| `roof.covering` | Covering | `metal` Standing seam metal; `shingle` Asphalt shingles | `metal` |

Rarely changed, by name and default: `roof.guardLength` (0).

## Below grade (`belowGrade`)

A below-grade garage usually takes as much of the site as it can. "The site" runs the basement levels to the property line less the shoring offset (600 mm minimum for soldier piles or caisson walls, up to about 900 mm), shored all round; on a party side it goes to the property line. The site is `site.outline`, or else the lot. The building above stays as entered; the garage roof outside it is a deck, and the site works follow the site too.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `belowGrade.extent` | Basement follows | `building` The building (basement under its own outline); `site` The site (garage to the property line, less the offset) | `building` |
| `belowGrade.shoringOffset` | Shoring offset (property line to the outside face of the basement wall) | m | `0.6` |
| `belowGrade.wallLength` | Garage wall as drawn, or the part that is this building's own where a garage is shared | m | blank |

**`belowGrade.rows`**: Where the garage is drawn, one row a level, with belowGrade.extent 'site'. Without rows it sits in the middle of the lot, the shoring offset in from every line. A level with no row follows the one above it, and must fit inside it. Two rows of one level are two pieces that stand apart. Ground floor past the garage is priced on the ground, with its own footings.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `level` | Level below grade: 1 is the top one (blank = every level) | count |
| `left` | Left lot line to the outside of its wall (blank = the shoring offset) | m |
| `right` | Right lot line to its wall | m |
| `front` | Front lot line to its wall | m |
| `rear` | Rear lot line to its wall | m |
| `outline` | Or its outline, [[x, y], ...] in m from the left and front lot lines | text |

## Uses on each floor (`useMix`)

Rows for the same floor share it. Give each use an area or a share; leave both blank on one row and it takes the rest. Frontage = metres of street face it occupies (the rest goes to the remainder row). A single-floor row (e.g. L2) overrides its band. With no commercial storeys the ground floor is residential (its own rows: lobby and units); retail on a lot under 20 m wide is flagged.

**`useMix`**: What is on each floor. Keys: basement, commercial, residential, ground, or one floor (L2, B1), which overrides its band. One row a use. Give an area or a share; the row with neither takes the rest. Areas here include the row's share of stairs, elevators and halls: to enter areas as drawn, use `drawn.floors` in the building file instead.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `use` | The use | `residential`; `residentialLobby`; `retail`; `office`; `amenity`; `loading`; `garbage`; `bikes`; `storage`; `mechanical`; `parking` |
| `area` | Area | m² |
| `share` | Share of the floor | share, 0 to 1 |
| `frontage` | Length along the street | m |

## Unit mix (`suites`)

Share of units by count, average unit area, and metres of in-unit partition per unit (placeholder lengths; height follows the floor-to-floor height). Room lists and fixture sets are in data/assumptions/suite-types.js (placeholder values).

**`suites.suiteTypes`**: The homes, one row a type. The shares (mix) add to 1. The engine divides the floor left for homes by these areas to count the homes, so compare its count with yours.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `id` | A short name | text |
| `name` | Its name | text |
| `area` | Average area of one home | m² |
| `mix` | Share of the homes, by count | share, 0 to 1 |
| `count` | How many (a note only) | count |
| `partitionLength` | Walls inside one home (studio 9, one bedroom 20, two 27, three 34) | m |
| `kitchenetteLength` | Kitchenette: length of cabinets | m |
| `kitchenetteCooktop` | Kitchenette: has a cooktop | true / false |
| `rooms` | Rooms in one home: { bedroom, den, closet, fullBath, powder, kitchen, kitchenette, laundry } | text |

Rarely changed, by name and default: `suites.suiteEntryDoors` (1), `suites.kitchenFloorArea` (6).

## Finishes (`finishes`)

Unit floors: tile in washrooms and laundry (and kitchens when ticked), the chosen flooring elsewhere. Wall tile at the tub or shower at minimum; the vanity wall too; or every washroom wall (high-end). Placeholder areas per room are in data/assumptions/suite-types.js. Kitchens: basic is about $18,000 a home in cabinets, countertops and appliances, standard about $22,750 (a standard package: fridge, range, hood or microwave, dishwasher), high-end about $29,000. The level is about finish, not about rental or condo: a rental built to last can cost as much or more. Rough carpentry: wood blocking and backing, equipment backboards and roof edge nailers, in any building that isn't wood framed; a wood frame's crew does it as part of the framing.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `finishes.suiteFloor` | Unit flooring (outside tiled rooms) | `resilient` Vinyl plank / laminate; `engineered` Engineered hardwood; `hardwood` Solid hardwood | `resilient` |
| `finishes.kitchenTile` | Tile kitchen floors | true / false | `false` |
| `finishes.suiteWallTile` | Unit wall tile | `tub` Tub / shower surround; `vanity` Tub / shower + vanity wall; `throughout` Throughout the washroom; `none` None | `tub` |
| `finishes.kitchens` | Kitchens: finish level | `basic` Basic; `standard` Standard; `high` High-end | `standard` |
| `finishes.roughCarpentry` | Rough carpentry allowance (1 = the draft, 0 = none) | number | `1` |

## Shared kitchens & laundry (`shared`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `shared.kitchens` | Shared kitchens (0 = an appliance set per amenity room) | count | `0` |
| `shared.kitchenLength` | Cabinet run in all of them | m | `0` |
| `shared.kitchenSinks` | Sinks | count | `0` |
| `shared.washers` | Shared washers | count | `0` |
| `shared.dryers` | Shared dryers | count | `0` |
| `shared.washrooms` | Shared washrooms (a toilet and a sink each) | count | `0` |

## Parking (`parking`)

Stackers and car elevators are counted as entered, and only their machinery is priced (placeholder rates). They don’t change the number of stalls: set the area per stall to match. Add a pit as basement area.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `parking.areaPerStall` | Area per stall (incl. aisles, ramps) | m² | `32` |
| `parking.ceilingInsulation` | Garage ceiling under heated rooms, share insulated | share, 0 to 1 | `1` |
| `parking.pitStackers` | Spaces in pit stackers (platforms rise and drop) | count | `0` |
| `parking.puzzleStackers` | Spaces in semi-automated stackers (platforms also slide) | count | `0` |
| `parking.carElevators` | Car elevators | count | `0` |

## Bicycle and visitor parking (`mobility`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `mobility.bikeRequired` | By-law bicycle parking required | true / false | `true` |
| `mobility.visitorStalls` | Visitor stalls, of all the stalls (they need no outlet for a car) | count | `0` |

Rarely changed, by name and default: `mobility.bikeZone` (1), `mobility.nonResExemptArea` (2000), `mobility.evResidentialShare` (1), `mobility.eBikeShare` (0.15), `mobility.bikeAreaSingle` (1.62), `mobility.bikeAreaStacked` (0.915).

## Wall build-up & window position (`wall`)

GEA and the areas by use are to the outside face, so wall thickness stays inside them; it only reduces the floor area that takes finishes. Window position splits the reveal between outside (sills, flashing, cladding returns) and inside (stools, drywall returns). Inline is the usual high-performance choice: least thermal bridging at the frame.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `wall.claddingZone` | Cladding + cavity | m | `0.05` |
| `wall.exteriorInsulation` | Exterior insulation | m | `0.15` |
| `wall.structure` | Structure / stud | m | `0.15` |
| `wall.interiorFinish` | Interior finish + service zone | m | `0.05` |
| `wall.partyThickness` | Party wall thickness | m | `0.25` |
| `wall.windowPosition` | Window position | `inline` Inline (centred in insulation); `outie` Outie (outer face of insulation); `innie` Innie (at structure) | `inline` |
| `wall.frameDepth` | Window frame depth | m | `0.1` |
| `wall.cladding` | Cladding material | `mixed` Mixed / not chosen (generic allowance); `fibreCement` Fibre cement panel; `metalPanel` Metal panel; `metalSiding` Metal siding; `brick` Brick veneer; `stone` Stone veneer; `porcelain` Porcelain panel; `precast` Architectural precast; `stucco` Stucco / EIFS; `none` None (exposed block) | `mixed` |
| `wall.backup` | Backup wall | `steelStud` Steel stud; `block` Concrete block; `woodStud` Wood stud; `clt` CLT panel (mass timber); `none` None (insulated precast carries it); `icf` ICF (set by an ICF structure) | `steelStud` |
| `wall.precastFace` | Face of the precast panels, for the whole building: plain; thin real brick cast in, red (brick), dark or light; brickPattern, concrete cast to a brick pattern and stained; or relief, panels shaped in deep relief with coloured tile set in | `plain`; `brick`; `brickDark`; `brickLight`; `brickPattern`; `relief` | `plain` |

**`wall.faces`**: Walls that differ from the building's main cladding. Applied in order, each a share of the whole wall there.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `face` | Face (blank = every face) | `street`; `rear`; `left`; `right` |
| `floors` | Storeys, such as "2-8" (blank = every storey) | text |
| `share` | Share of that wall (blank = all) | share, 0 to 1 |
| `cladding` | Cladding; perforated: a metal screen on a garage open to the air, with nothing behind it | `mixed`; `brick`; `stone`; `porcelain`; `metalPanel`; `metalSiding`; `precast`; `stucco`; `fibreCement`; `perforated`; `none`; `kept` |
| `backup` | Backup wall | `steelStud`; `block`; `woodStud`; `clt`; `none`; `icf` |
| `between` | Beside window wall: share of the solid part that is this cladding, the rest the system's panels (blank = the building's claddedShare) | share, 0 to 1 |

**`wall.extra`**: Outside wall the modelled outline leaves out (jogs, recesses, stair towers).

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `floors` | Storeys | text |
| `length` | Extra length a floor | m |

**`wall.meets`**: Where another building of the same project stands against this one, so a wall is not priced twice.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `floors` | Storeys | text |
| `face` | Face | `street`; `rear`; `left`; `right` |
| `as` | open: the floor runs on. theirs: the wall is the other building's. own: a blank wall of its own | `open`; `theirs`; `own` |
| `at` | Start along the wall | m |
| `length` | Length | m |
| `on` | court: the walls inside a notch (blank = the outer walls) | `court` |

**`wall.fins`**: Metal fins on the outside walls, one row a kind. They are over the walls, whose own areas and cost don't move. The engine adds none by itself.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `name` | What they are | text |
| `length` | Metres of fin, measured | m |
| `count` | Or: how many (with height); or lines a floor (run across) | count |
| `height` | How tall each is | m |
| `spacing` | Or: one every so many metres of wall | m |
| `floors` | Storeys, such as 7-66 (blank = all) | text |
| `face` | Side (blank = all) | `street`; `rear`; `left`; `right` |
| `run` | Which way they run | `up`; `across` |
| `depth` | How far they stand out (blank = 0.2) | m |

**`wall.frames`**: Masonry-clad piers and level bands that stand clear of the wall at the outer edge of its balconies, one row a stretch. They are over the walls, whose own areas and cost don't move.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `name` | What they are | text |
| `floors` | Storeys, such as 3-7 (blank = all) | text |
| `face` | Side (blank = all) | `street`; `rear`; `left`; `right` |
| `spacing` | A pier every so many metres | m |
| `width` | Width of a pier | m |
| `bands` | How many level bands over that height | count |
| `band` | Height of a band | m |
| `off` | How far out from the wall they stand (blank = 1.5) | m |

## Glazing (`glazing`)

Each face’s glazing is a share of its wall. Punched windows sit on a 0.9 m sill, about the window width wide: stacked floor over floor, staggered (alternate floors shift) or grouped: the same windows gathered in twos or threes with a mullion between them and wide piers between groups, each group one ganged unit (one frame, sill and reveal round it), so less perimeter, sill and reveal for the same glass. The mullion width and its rate are placeholders (draft). Storefront stays as it is.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `glazing.storefront` | Storefront uses (share of wall) | share, 0 to 1 | `0.8` |
| `glazing.street` | Upper street face | share, 0 to 1 | `0.4` |
| `glazing.rear` | Rear face | share, 0 to 1 | `0.3` |
| `glazing.side` | Exposed sides | share, 0 to 1 | `0.2` |
| `glazing.windowWidth` | Window width (punched) | m | `1.4` |
| `glazing.pattern` | Window pattern | `stacked` Stacked (evenly spaced, floor over floor); `staggered` Staggered (alternate floors shift); `grouped` Grouped (in twos or threes, wide piers) | `stacked` |
| `glazing.groupSize` | Grouped: windows per group (1 = evenly spaced) | count | `2` |
| `glazing.groupGap` | Grouped: mullion between windows | m | `0.1` |
| `glazing.system` | Upper-floor glazing system | `punched` Punched windows; `windowWall` Window wall (floor to floor); `curtainWall` Curtain wall | `punched` |
| `glazing.panes` | Glazing: double or triple | `double` Double glazed (the code level); `triple` Triple glazed | `double` |
| `glazing.interiorArea` | Interior glazing (allowance) | m² | `0` |
| `glazing.claddedShare` | Cladding between window wall, share of the solid part | share, 0 to 1 | `0` |

**`glazing.faces`**: Glass that differs from the building's shares, by face and storey, read off the elevations. The last row that fits a wall wins. The code's limit near a lot line still applies, unless the row says `drawn: true`: the drawings show this much glass there, so it is priced as drawn and flagged.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `face` | Face (blank = every face); court: the walls inside a notch, otherwise at the rear share | `street`; `rear`; `left`; `right`; `court` |
| `floors` | Storeys, such as "1" or "2-7" (blank = every storey) | text |
| `share` | Window, as a share of the whole wall there | share, 0 to 1 |
| `drawn` | true where the drawings show windows the code's usual limit wouldn't allow | true / false |

## Bay windows (`bays`)

Bays and balconies go on floors with units (an amenity or office floor opts out). They share each face in equal slots.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `bays.street` | Bays per floor: street | count | `2` |
| `bays.rear` | Bays per floor: rear | count | `0` |
| `bays.left` | Bays per floor: left | count | `0` |
| `bays.right` | Bays per floor: right | count | `0` |
| `bays.width` | Bay width | m | `2.4` |
| `bays.projection` | Projection | m | `0.6` |
| `bays.shape` | Shape | `canted` Canted 45°; `box` Box | `canted` |
| `bays.onCommercial` | Bays on commercial storeys | true / false | `false` |
| `bays.onGround` | Bays on a residential ground floor | true / false | `false` |
| `bays.glazing` | Bay glazing | share, 0 to 1 | `0.6` |
| `bays.toStorey` | Bays up to storey (blank = all) | count | blank |

## Balconies (`balconies`)

Recessed balconies come off GEA and add back and return walls; their decks over enclosed rooms need waterproofing. Projecting balconies are outside GEA and need a thermal break at the slab edge. A Juliette is a guard across a door opening, with no platform. Rows: a face on the storeys a row names (e.g. 2-5, 7) takes its rows instead of the count and type above; several rows make a mix, laid along the wall in row order; count 0 = none there; blank width or depth = the defaults above. Cut corners (with that plan shape): the count is for the whole floor, shared among its cut corners; each corner’s balconies stand side by side on one platform along the cut, with a divider between them.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `balconies.street` | Per floor: street | count | `0` |
| `balconies.rear` | Per floor: rear | count | `0` |
| `balconies.left` | Per floor: left | count | `0` |
| `balconies.right` | Per floor: right | count | `0` |
| `balconies.width` | Width | m | `3` |
| `balconies.depth` | Depth | m | `1.8` |
| `balconies.type` | Type | `recessed` Recessed; `projecting` Projecting; `juliette` Juliette (guard at a door, no platform) | `recessed` |
| `balconies.glazing` | Recess back-wall glazing | share, 0 to 1 | `0.7` |
| `balconies.guardHeight` | Guard height | m | `1.07` |
| `balconies.toStorey` | Balconies up to storey (blank = all) | count | blank |
| `balconies.julietteWidth` | Juliette width | m | `1.8` |

**`balconies.rows`**: Balconies that differ by floor or face, in place of the per-face counts.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `floors` | Storeys, such as "2-5, 7" | text |
| `face` | Face | `street`; `rear`; `left`; `right`; `corner` |
| `type` | Type | `projecting`; `recessed`; `juliette` |
| `count` | How many a floor (0 = none there) | count |
| `width` | Width of each | m |
| `depth` | Depth | m |
| `on` | With an L or U: the outer walls or the notch's | `outer`; `court` |
| `gallery` | An open walkway the homes are reached by | true / false |
| `guard` | Length of railing as measured | m |

## Porches (`porches`)

An open deck at the ground floor level outside the street or rear wall, outside GEA. Steps go down to grade from its outer edge at the end it is set to (one riser per riser height of the floor above grade), with a guard on the open edges where the drop is over 0.6 m. A ground floor bay on the same wall keeps its footprint.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `porches.streetWidth` | Street porch: width along the wall (0 = none) | m | `0` |
| `porches.streetDepth` | Street porch: depth | m | `0` |
| `porches.streetAlign` | Street porch: where on the wall | `left` Left end; `centre` Centred; `right` Right end | `centre` |
| `porches.rearWidth` | Rear porch: width along the wall (0 = none) | m | `0` |
| `porches.rearDepth` | Rear porch: depth | m | `0` |
| `porches.rearAlign` | Rear porch: where on the wall | `left` Left end; `centre` Centred; `right` Right end | `centre` |
| `porches.stairWidth` | Steps: width | m | `0.914` |
| `porches.tread` | Steps: tread (run) | m | `0.28` |
| `porches.guardHeight` | Guard height | m | `0.9` |
| `porches.canopy` | Canopy over each porch | true / false | `false` |

## Extras (what only some buildings have) (`extras`)

Items most buildings don’t have. Each is counted as entered and priced on its own line at a draft rate. No floor area changes.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `extras.greenRoof` | Green roof | m² | `0` |
| `extras.roofScreens` | Screens on the roof (noise, wind, equipment) | m² | `0` |
| `extras.solarPanels` | Solar panels | m² | `0` |
| `extras.platformLifts` | Platform lifts | count | `0` |
| `extras.escalators` | Escalators (flights; a pair is 2) | count | `0` |
| `extras.elevatorStops` | Stops of other elevators (bikes, garage, shops) | count | `0` |
| `extras.openFloorBeams` | Floor held on beams over open ground | m² | `0` |
| `extras.openTerraces` | Terraces on their own slab over open ground | m² | `0` |
| `extras.retainingWalls` | Retaining walls outside (face) | m² | `0` |
| `extras.earthBerms` | Earth berms, railway or noise (soil) | m³ | `0` |
| `extras.waterTreatment` | Groundwater treatment systems (drained garage) | count | `0` |
| `extras.firewalls` | Firewalls inside the building, block (one face) | m² | `0` |
| `extras.basementGlass` | Basement windows and patio doors | m² | `0` |
| `extras.underpinning` | Underpinning of old walls that stay | m² | `0` |
| `extras.slidingEntrances` | Automatic sliding entrances, besides the doors counted | count | `0` |
| `extras.revolvingDoors` | Revolving doors, besides the doors counted | count | `0` |
| `extras.skylights` | Skylights, about 1.3 × 1.8 m each | count | `0` |
| `extras.dormers` | Dormers, small and gabled, about 2.3 m wide each | count | `0` |
| `extras.storageLockers` | Storage lockers, about 1.2 × 1.5 m each | count | `0` |
| `extras.balconyDividers` | Balcony dividers, about 1.5 m wide and 2 m high each | count | `0` |
| `extras.blinds` | Homes given window blinds | count | `0` |
| `extras.windowWells` | Window wells | count | `0` |
| `extras.ramps` | Ramps outside | m² | `0` |
| `extras.playgrounds` | Playgrounds | m² | `0` |
| `extras.sportCourts` | Outdoor sport courts | m² | `0` |
| `extras.canopies` | Canopies over the doors | m² | `0` |
| `extras.outbuildings` | Small separate sheds | m² | `0` |
| `extras.commercialKitchens` | Commercial kitchens | count | `0` |
| `extras.pools` | Pools | count | `0` |
| `extras.sloshTank` | Water tank that steadies a tower in the wind (inside volume) | m³ | `0` |
| `extras.massDamper` | Steel weight that steadies a tower instead (tonnes) | count | `0` |
| `extras.movedHouse` | Old brick house moved aside and back (its area on the ground) | m² | `0` |
| `extras.keptHouse` | Old buildings that stay whole, renewed inside (floor area) | m² | `0` |

## Egress approach (`egress`)

Drives stairs, elevators and corridor or lobby area on unit floors. Point access = one stair and elevator per core; cores = largest unit floor ÷ max area per core. No common core = units entered from outside or by private stairs inside them (a sixplex): no common stair, corridor or lobby. Placeholder assumptions.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `egress.regime` | Approach | `corridor` Corridor (2 stairs); `pointAccess` Point access (single stair per core); `manual` Manual (core inputs + %); `private` No common core (private entries and stairs) | `corridor` |
| `egress.corridorWidth` | Corridor width | m | `1.8` |
| `egress.corridorLengthFactor` | Corridor length (share of long side) | share, 0 to 1 | `0.8` |
| `egress.corridorStairs` | Stairs (corridor) | count | `2` |
| `egress.exteriorStair` | An open steel exit stair outside, as the second way out | true / false | `false` |
| `egress.exteriorStairLanding` | Its landings per floor (m²) | m² | `5` |
| `egress.exteriorStairAt` | Drawn at which end of the rear wall | `auto` Auto (right, clear of a rear porch); `left` Left, seen from the street; `right` Right, seen from the street | `auto` |
| `egress.coreLobbyArea` | Lobby per core (point access) | m² | `10` |
| `egress.maxPlatePerCore` | Max floor area per core | m² | `450` |
| `egress.layout` | Form of the typical floor (a drawing only, no cost) | `corridor`; `crossHall`; `compact`; `wrap`; `point` | blank |

**`egress.homeStairs`**: Stairs that belong to homes, and outside steps, one row a flight.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `place` | Where | `inside`; `outside` |
| `from` | Starts at (L1, B1 or grade) | text |
| `to` | Ends at | text |
| `count` | How many the same | count |
| `width` | Width | m |
| `risers` | Risers | count |
| `landing` | Landing area | m² |
| `x` | Drawing only: foot, from the left wall | m |
| `y` | Drawing only: foot, from the front wall | m |
| `dir` | Drawing only: the way it climbs | `left`; `right`; `front`; `back` |

## Core (every floor) (`core`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `core.stairs` | Stairs | count | `2` |
| `core.stairArea` | Area per stair | m² | `16` |
| `core.scissor` | Scissor stairs (pairs share a shaft) | true / false | `false` |
| `core.scissorArea` | Area per scissor stair shaft (two stairs) | m² | `24` |
| `core.elevators` | Elevators | count | `1` |
| `core.elevatorArea` | Area per elevator shaft | m² | `7` |
| `core.elevatorStops` | Stops per elevator (0 = every floor) | count | `0` |
| `core.lowElevators` | Of them, to the lower floors only | count | `0` |
| `core.lowElevatorsTo` | Top storey they reach | count | `0` |
| `core.riserArea` | Risers / shafts | m² | `2` |
| `core.serviceArea` | Extra service room area per floor | m² | `0` |
| `core.stairRiser` | Stair riser height | m | `0.185` |

**`core.lowerStairs`**: Exit stairs that serve only some floors, beside the full-height ones.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `from` | Storey it starts at (1 ground, 0 first level below grade) | count |
| `to` | Storey it ends at | count |

Rarely changed, by name and default: `core.stairGoing` (0.28), `core.popup` (false).

## Sprinklers (`sprinklers`)

A sprinkler system throughout is priced on all GEA, plus a control valve a floor and one water entry a building; a standpipe in each shared stair comes in over three storeys, or 14 m to the top ceiling. Small Part 9 buildings (the City’s sixplexes) have none, but protect openings near an exterior exit stair with window sprinklers: enter how many windows, priced per window plus one water supply set.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `sprinklers.system` | Sprinkler system throughout | true / false | `true` |
| `sprinklers.windowSprinklers` | Window sprinklers (protected windows) | count | `0` |

## Doors (`doors`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `doors.homeGarages` | Homes with their own garage | count | `0` |
| `doors.homeGarageWidth` | Width of a home’s garage door | m | `2.7` |
| `doors.servicePerFloor` | Service room doors per floor | count | `2` |
| `doors.roofAccess` | Roof access doors | count | `1` |
| `doors.balconyGrade` | Balcony and terrace doors of homes | `home` Home grade; `heavy` Heavy use (institutional) | `home` |

Rarely changed, by name and default: `doors.retailRear` (1), `doors.loadingMan` (1), `doors.amenityDeck` (1).

## Garbage chute (`waste`)

The chute drops from the top unit floor to the garbage room, with a chute room (tile floor, wall tile part way up, a hollow metal door) on each unit floor above it. Blank = one chute wherever there is a garbage room with units above it; 0 = none. Chute rooms sit inside the services allowance. The chute, intakes, controls and compactor are in the HVAC package.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `waste.chutes` | Chutes (blank = one if there is a garbage room) | count | blank |
| `waste.roomsPerFloor` | Chute rooms on a floor (the chutes share one) | count | `1` |
| `waste.roomArea` | Area of a chute room | m² | `3` |
| `waste.roomWidth` | Chute room width | m | `1.5` |
| `waste.wainscotHeight` | Wall tile height in chute rooms | m | `1.2` |

## Partitions (`partitions`)

Wall area on one face per m² of GEA. The overall ratio applies to every floor area except parking and retail / office, which take their own ratio (leave one blank and it uses the overall ratio). The measured walls (in-unit, stair and elevator enclosures, corridor walls) are backed out of the total and the rest is carried as other partitions. With the overall ratio blank there is no total; the Quantities tab shows what is measured. Units side by side (a stacked townhouse): from the storey given, a wall between each pair runs the full depth of the plate, in place of the usual estimate of walls between units. Service and storage rooms below grade and on the lowest storeys have block walls in a concrete building; above the storey given they are drywall.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `partitions.overallRatio` | Overall ratio (m² wall, one face, per m² GEA) | number | `1.5` |
| `partitions.parkingRatio` | Parking ratio (whole garage levels below grade) | number | `0.25` |
| `partitions.garageConcreteWalls` | Concrete ramp walls and walls between stalls, over that ratio (m² a m² of garage) | number | `0.03` |
| `partitions.commercialRatio` | Retail / office ratio | number | `1` |
| `partitions.stairWidth` | Stair width (for core wall length) | m | `2.6` |
| `partitions.coreWallLength` | Core walls per floor, as measured (0 = usual rule) | m | `0` |
| `partitions.homesAcross` | Units side by side: how many (0 = usual rule) | count | `0` |
| `partitions.homesAcrossFrom` | Side by side from storey | count | `2` |
| `partitions.serviceWalls` | Service and storage room walls, low in the building | `block` Concrete block; `drywall` Drywall on studs | blank |
| `partitions.blockStoreys` | Block up to storey (0 = below grade only) | count | `2` |

**`partitions.demisingLengths`** (m, one entry a floor): Metres of wall between homes on a floor, measured off its plan, in place of the usual rule: { "L5": 40 }

Rarely changed, by name and default: `partitions.checkTolerance` (0.2).

## Net area allowances (share of GEA) (`allowances`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `allowances.circulation` | Circulation | share, 0 to 1 | `0.08` |
| `allowances.walls` | Walls & structure | share, 0 to 1 | `0.03` |
| `allowances.services` | Services (shafts, closets, chute rooms) | share, 0 to 1 | `0.01` |

**`allowances.halls`** (m², one entry a floor): The hall on a floor, in place of the usual share: { "B1": 34 }

## Structure (for trade quantities) (`structure`)

Another above-grade structure brings its own walls; switching back gives the building’s own back. Turns areas into the units trades price in: m³ of ready-mix and placing, m² of formwork and finishing, kg of rebar (thickness × density). Rebar density is blank until you set it.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `structure.slabThickness` | Suspended slab thickness | m | `0.2` |
| `structure.slabOnGradeThickness` | Slab on grade thickness | m | `0.15` |
| `structure.basementWallThickness` | Basement wall thickness | m | `0.3` |
| `structure.rebarDensity` | Rebar density to 10 storeys (kg per m³) | number | `110` |
| `structure.rebarByHeight` | Rebar density rises with height above 10 storeys (×1.15 to ×1.5) | true / false | `true` |
| `structure.podiumSlabThickness` | Slab under the wood or timber floors (blank = by rule) | m | blank |
| `structure.basementSlabThickness` | Slab thickness inside the basement | m | `0.25` |
| `structure.gradeSlabThickness` | Slab thickness at grade over the basement | m | `0.35` |
| `structure.transferThickness` | Transfer zone thickness | m | `0.9` |
| `structure.transferShare` | Transfer zone (share of the slab at grade) | share, 0 to 1 | `0.7` |
| `structure.wallTransfers` | Price transfers under bearing walls above grade (plank, ICF, light-gauge steel) | true / false | `false` |
| `structure.wallBeamWidth` | Width of a beam under a stepped-in bearing wall | m | `0.6` |
| `structure.formworkByElement` | Formwork at a concrete building’s rates (when comparing with concrete) | true / false | `false` |
| `structure.stairWalls` | Stair walls | `stud` | blank |
| `structure.steelFrameKg` | Steel frame in a wood or steel stud building (kg, takeoff) | text | `0` |
| `structure.beamConcrete` | Concrete in a beam, m³ per m² formed, where a row gives none | number | `0.3` |
| `structure.coreWalls` | Core walls | `block` Concrete block; `concrete` Cast-in-place concrete; `clt` CLT | blank |
| `structure.coreWallThickness` | Concrete core wall thickness | m | `0.25` |
| `structure.shearDemisingShare` | Demising walls built as concrete shear walls | share, 0 to 1 | blank |
| `structure.shearWallThickness` | Shear wall thickness | m | `0.225` |
| `structure.partyWalls` | Party walls | `block` Concrete block; `concrete` Cast-in-place concrete | blank |
| `structure.partyWallThickness` | Concrete party wall thickness | m | `0.25` |
| `structure.aboveGrade` | Above-grade structure | `concrete` Cast-in-place concrete; `massTimber` Mass timber (CLT + glulam) over a concrete podium; `woodFrame` Wood frame (dimensional lumber) over a concrete podium or slab; `hollowcore` Hollowcore plank on block bearing walls (block and plank); `icf` ICF walls with hollowcore plank floors; `steelDeck` Steel frame with composite steel deck; `lightGauge` Load-bearing light-gauge steel with a composite deep deck | `concrete` |
| `structure.timberFromStorey` | Wood, timber, steel or plank from storey | count | `2` |
| `structure.toppingThickness` | Topping on CLT floors | m | `0.075` |
| `structure.steelPerM2` | Steel frame, kg per m² of floor | number | `40` |
| `structure.encapsulation` | Mass timber: encapsulated or exposed | `encapsulated` Encapsulated (Type X over the timber); `exposed` Exposed (services premium, no ceiling cavity) | blank |
| `structure.timberGrid` | Mass timber grid (beams and columns) | m | `6` |
| `structure.columnSize` | Basement column size (square) | m | `0.6` |
| `structure.aboveColumnSize` | Column size above grade (square) | m | `0.45` |
| `structure.aboveColumnShare` | Columns on floors of homes, share of the grid | share, 0 to 1 | blank |
| `structure.innerColumnShare` | Inside columns on floors with no homes, share of the grid | share, 0 to 1 | `1` |
| `structure.shearPieceLength` | Length of a piece of concrete wall between homes | m | `5` |
| `structure.parapets` | Parapets | `concrete` Cast-in-place concrete; `framed` Framed (studs and sheathing) | blank |
| `structure.parapetThickness` | Concrete parapet thickness | m | `0.2` |
| `structure.formworkExtras` | Formwork extras (curbs, beams, bulkheads, strips) | share, 0 to 1 | `0.06` |

**`structure.openColumns`**: Concrete columns standing outside under the floors above.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `count` | How many | count |
| `height` | Height | m |
| `width` | Width | m |
| `depth` | Depth | m |
| `round` | Diameter, if round | m |
| `floor` | Storey they stand on, such as L3 (the ground floor if left out) | text |
| `at` | Drawing only: where each one stands, [from the left lot line, from the front], one pair for each, m | text |

**`structure.canopies`**: Drawing only: flat roofs on columns outside the walls. Their cost is extras.canopies, by area, or extras.openTerraces for a terrace.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `x` | From the left lot line | m |
| `y` | From the front lot line | m |
| `width` | Width | m |
| `depth` | Depth | m |
| `top` | Top, above grade | m |
| `thick` | Thickness (0.3 if left out) | m |

**`structure.beams`**: Concrete beams under the slabs, one row a floor or a kind: the formed area and concrete of a takeoff, or the beams' own size. The engine counts none by itself.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `floor` | Storey they stand under the floors of, such as L2 or B1 | text |
| `form` | Formed area, from a takeoff | m² |
| `concrete` | Their concrete, m³ (blank = by structure.beamConcrete) | number |
| `count` | Or: how many the same | count |
| `length` | Length | m |
| `width` | Width | m |
| `depth` | Depth below the slab | m |

**`structure.openToBelow`** (m², one entry a floor): Part of a floor that is not built, open to the double-height space below: { "L2": 240 }. It is not floor area; the walls round it stay

Rarely changed, by name and default: `structure.plankThickness` (0.203), `structure.plankTopping` (0.05), `structure.plankSpan` (9), `structure.deckConcrete` (0.127), `structure.encapsulateAbove` (6), `structure.glulamBeamWidth` (0.265), `structure.glulamBeamDepth` (0.6), `structure.glulamColumnSize` (0.4), `structure.columnsPerWall` (0.87).

## What height adds (towers) (`tall`)

What a tall concrete building needs that a short one doesn’t, each worked out from its own cause: the load on a column, the rise of the elevators, the water pressure, the wind and the climb. Nothing is added to a short building. Most of the figures are placeholders (draft). Turn one off to see what it costs.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `tall.steady` | Water tank against sway on slender towers | true / false | `true` |
| `tall.systems` | Second water main, backup fire pumps, power and stair fans part way up | true / false | `true` |
| `tall.lobbyDoors` | Doors closing off the elevator lobbies (may be optional) | true / false | `true` |
| `tall.site` | Taller crane, climbing screens, BMU, wall test, aircraft lights | true / false | `true` |
| `tall.outriggers` | Sets of outrigger walls (blank = none) | count | blank |
| `tall.bmu` | BMUs (blank = one past a 150 m drop; enter 1 for a difficult shape) | count | blank |
| `tall.waterZones` | Water pressure zones in all (blank = by the height) | count | blank |
| `tall.loopBreaks` | Breaks in the water loop (blank = by the height) | count | blank |
| `tall.highFireZones` | High fire zones (blank = by the height) | count | blank |
| `tall.backupPumps` | Backup fire pumps (blank = by the height) | count | blank |
| `tall.upperRooms` | Electrical rooms and stair fans part way up (blank = by the height) | count | blank |
| `tall.bmuTrack` | BMU track along the roof (0 = it stands on a fixed mast) | m | `0` |
| `tall.structure` | Stronger concrete, larger columns, thicker walls | true / false | `true` |
| `tall.elevators` | Faster elevators | true / false | `true` |
| `tall.mechanical` | Water pressure zones, loop breaks, high fire zone | true / false | `true` |
| `tall.facade` | Heavier walls and windows for the wind | true / false | `true` |
| `tall.labour` | Labour lost to hoisting and crew travel | true / false | `true` |
| `tall.pumping` | Concrete pumping | true / false | `true` |

Rarely changed, by name and default: `tall.tallFrom` (200), `tall.slenderTank` (9), `tall.tankShare` (0.0075), `tall.outriggerThickness` (0.8), `tall.access.on` (true), `tall.access.anchorsFrom` (12), `tall.access.anchorSpacing` (3), `tall.access.davitsFrom` (20), `tall.access.davitSpacing` (6), `tall.access.davitsTo` (150), `tall.access.davitArms` (2), `tall.secondWaterFrom` (84), `tall.backupPumpFrom` (128), `tall.sectionHeight` (200), `tall.screensFrom` (60), `tall.windFull` (100), `tall.wallsFromStoreys` (15), `tall.coreWallPerStorey` (0.001639344262295082), `tall.shearWallPerStorey` (0.0021803278688524593), `tall.loadFactor` (1.3), `tall.edgeTributary` (3.5), `tall.columnSteel` (0.02), `tall.strengthFrom` (0.27), `tall.strengthTo` (0.61), `tall.elevatorTime` (35), `tall.elevatorBaseSpeed` (1.75), `tall.elevatorSpeeds` ([1,1.75,2.5,3.5,4,5,6,7,8]), `tall.waterMax` (550), `tall.waterMin` (250), `tall.loopHeight` (100), `tall.hoseMin` (690), `tall.hoseMax` (1207), `tall.standpipeMax` (2070), `tall.windFrom` (45), `tall.labourPerFloor` (0.01), `tall.labourFromStoreys` (15), `tall.pumpedShare` (0.2), `tall.pumpedPerStorey` (0.018).

## Foundations & excavation (`foundation`)

A column grid over the lowest plate sets interior and perimeter pads; a strip footing runs under the perimeter walls; without a basement, a frost wall and stub columns. Shored = vertical cut at the shoring line; unshored = workspace plus a battered slope (bigger dig, more backfill). On auto each side is shored only if it is a party wall or its yard is too narrow to slope. With a depth to shale, digging in it costs more, its sound face is held by bolts and shotcrete, and footings or caissons can stand on it. Where the ground floor reaches past a garage, that part is a slab on the ground with its own footings and frost walls, stepped down beside the garage. With the groundwater above the dig, the raft is checked against water uplift and anchored where the building over it is too light (indicative depths: contours.nestforge.ca). Placeholder sizes.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `foundation.excavation` | Bulk excavation | `auto` Auto (shored side by side where it can't slope); `shored` Shored; `unshored` Unshored (sloped) | `auto` |
| `foundation.workspace` | Workspace around footings & walls | m | `0.6` |
| `foundation.batter` | Batter when unshored (h : v) | number | `1` |
| `foundation.columnGrid` | Column grid | m | `7.5` |
| `foundation.stripWidth` | Strip footing width | m | `0.9` |
| `foundation.stripDepth` | Strip footing depth | m | `0.4` |
| `foundation.padSize` | Interior pad size | m | `2` |
| `foundation.perimeterPadSize` | Perimeter pad size | m | `2.4` |
| `foundation.padDepth` | Pad depth (at the minimum size) | m | `0.6` |
| `foundation.frostDepth` | Frost depth (no basement) | m | `1.2` |
| `foundation.frostWallThickness` | Frost wall thickness | m | `0.25` |
| `foundation.stubSize` | Stub column size | m | `0.4` |
| `foundation.subbase` | Granular sub-base | m | `0.3` |
| `foundation.backfillReuse` | Dug material reused as backfill | share, 0 to 1 | `0` |
| `foundation.spanFromGarage` | Ground floor past the garage: slab spans this far from its wall, then sits on the ground | m | `1.5` |
| `foundation.stepSlope` | Footings beside a garage step down: steepest rise from its foot (v : h) | number | `0.7` |
| `foundation.foundingDepth` | Founding depth, no basement (blank = frost depth) | m | blank |
| `foundation.bearingPressure` | Allowable bearing (kPa) | number | `300` |
| `foundation.floorLoad` | Load per m² of concrete floor (kPa) | number | `12` |
| `foundation.timberFloorLoad` | Load per m² of wood floor (kPa) | number | `7` |
| `foundation.tallBearingPressure` | Allowable bearing, tall building (kPa) | number | `600` |
| `foundation.frostBearing` | Allowable bearing, pads past the garage (kPa) | number | `150` |
| `foundation.raftAbove` | Raft when pads cover over (share of plate) | number | `0.5` |
| `foundation.type` | Foundation | `pads` Pads and strip footing; `raft` Raft; `caissons` Caissons to shale (needs its depth) | blank |
| `foundation.groundwaterDepth` | Groundwater below grade | m | blank |
| `foundation.raftThickness` | Raft thickness | m | `0.9` |
| `foundation.raftCaissons` | Caissons under the raft | count | `0` |
| `foundation.raftCaissonDiameter` | Their diameter | m | `1.3` |
| `foundation.raftCaissonLength` | Their length | m | `20` |
| `foundation.shaleDepth` | Shale below grade (blank = not known) | m | blank |
| `foundation.shaleWeathered` | Weathered shale on top, that can be ripped | m | `1` |
| `foundation.shaleBearing` | Allowable bearing on sound shale (kPa) | number | `3500` |
| `foundation.deepFrom` | Shoring, digging and walls cost more each metre below | m | `7` |
| `foundation.deepWallGrowth` | Basement wall thicker for each metre below that | m | `0.01` |
| `foundation.waterTaken` | Water level the dig is pumped dry from, where groundwater isn’t given | m | `5` |
| `foundation.rigPlatformWidth` | Platform for the shoring’s drill rigs, width | m | `12` |
| `foundation.rigPlatformDepth` | Platform for the shoring’s drill rigs, depth | m | `0.7` |
| `foundation.rigPlatformFrom` | Dig that starts to need that platform | m | `3` |
| `foundation.rigPlatformFull` | Dig that needs all of it | m | `6` |
| `foundation.shalePileSocket` | Shoring piles carried into sound shale | m | `2` |
| `foundation.shalePileSpacing` | Shoring piles apart | m | `3` |
| `foundation.rampSlope` | Slope of a truck ramp into the hole | share, 0 to 1 | `0.15` |
| `foundation.pitLabourLoss` | Crews’ time lost for each level below the first | share, 0 to 1 | `0.02` |
| `foundation.shaleShotcrete` | Shale face with shotcrete (share) | number | `0.5` |
| `foundation.shaleProtection` | Shale face with a protection layer (share) | number | `1` |
| `foundation.caissonBearing` | Caisson bearing on sound shale (kPa) | number | `8000` |
| `foundation.caissonSocket` | Caissons into sound shale | m | `1.5` |
| `foundation.caissonMin` | Caisson diameter, least | m | `0.9` |
| `foundation.caissonCapDepth` | Caisson cap depth | m | `1.2` |
| `foundation.deadShare` | Dead part of the floor loads (against uplift) | share, 0 to 1 | `0.75` |
| `foundation.upliftFactor` | Margin on water uplift (×) | number | `1.1` |
| `foundation.anchorCapacity` | Uplift anchor capacity (kN) | number | `1000` |
| `foundation.anchorBond` | Anchors into sound shale | m | `6` |
| `foundation.anchorLength` | Anchor length, shale depth not known | m | `15` |
| `foundation.tub.area` | A stepped or sloped raft reaching past the lowest floor, measured off the drawings in place of the flat one: its area along the slopes (0 = none) | m² | `0` |
| `foundation.tub.edge` | The same raft: its outer edge | m | `0` |
| `foundation.tub.dig` | The same raft: the whole excavation, m³ | number | `0` |
| `foundation.tub.fill` | The same raft: all the backfill, m³ | number | `0` |
| `foundation.tub.shoring` | The same raft: all the shoring | m² | `0` |

Rarely changed, by name and default: `foundation.dugWith` ([]), `foundation.deckFloorLoad` (9), `foundation.perimeterPads` (blank).

## Planning & daylight limits (`rules`)

Raise flags, never block. Tower plate limit applies to tall buildings on tower floors (Toronto 750 m², Tall Building Design Guidelines 3.2.1). Tower floors from storey 0 = the storeys above the base, read from the plates. Unit depth from a window wall is the daylight check.

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `rules.stormStorage` | Stormwater held, m³ per m² of lot, where no volume is given | number | `0.035` |
| `rules.maxTowerPlate` | Max tower floorplate | m² | `750` |
| `rules.tallFromStoreys` | Tall building above (storeys) | count | `12` |
| `rules.scissorFromStoreys` | Scissor stairs make sense from (storeys) | count | `6` |
| `rules.towerFromStorey` | Tower floors from storey (0 = above the base) | count | `0` |
| `rules.maxSuiteDepth` | Max unit depth from a window | m | `12` |

Rarely changed, by name and default: `rules.treeSoilDepth` (1), `rules.part9Storeys` (3), `rules.firewallParts` (1), `rules.centralPlantSuites` (100), `rules.boosterOverStoreys` (6), `rules.highBuildingFloor` (18), `rules.voiceOver` (36), `rules.standpipeStoreys` (3), `rules.standpipeHeight` (14), `rules.generatorKw` (100), `rules.generatorKwPerM` (6.5), `rules.largeServiceSuites` (60), `rules.transformerOverKva` (300), `rules.kvaPerSuite` (5), `rules.commercialKvaPerM2` (0.05), `rules.kvaPerElevator` (20), `rules.parcelFit` (0.05), `rules.retailMinFrontage` (20), `rules.multiplexServiceSuites` (8), `rules.wetGroupsPerStack` (2), `rules.suiteFeederRun` (20), `rules.alarmDevicesPerSuite` (2), `rules.alarmDevicesPerFloor` (4), `rules.serviceVolts` (208), `rules.smallHomeServices` (0.5), `rules.smallHomeArea` (20), `rules.smallHomeFullArea` (30), `rules.radiantWattsPerM2` (45), `rules.radiantDuctShare` (0.5).

## building (`building`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `building.width` | A fixed building width whatever the lot (0 = lot less setbacks) | m | `0` |
| `building.depth` | A fixed building depth (0 = lot less setbacks) | m | `0` |

Rarely changed, by name and default: `building.side` (left).

## partyShare (`partyShare`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `partyShare.left` | Share of a party wall this building pays for, left | share, 0 to 1 | `1` |
| `partyShare.right` | The same, right | share, 0 to 1 | `1` |

## siteWorks (`siteWorks`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `siteWorks.fenceLength` | Fence at the side and rear lot lines (blank = all of the open ones; 0 = none) | m | blank |
| `siteWorks.hardscapeShare` | Paving, share of the open site | share, 0 to 1 | `0.35` |
| `siteWorks.driveShare` | Asphalt drive or surface parking, share of the open site | share, 0 to 1 | `0` |
| `siteWorks.boulevardDepth` | Depth of the city boulevard rebuilt along the street | m | `3` |
| `siteWorks.boulevardMeasured` | Boulevard measured along the frontage | true / false | `true` |
| `siteWorks.streetTreeSpacing` | Street trees, one every | m | `8` |

## crown (`crown`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `crown.steel` | Steel behind a screen at the top, kg per m² of screen | number | `40` |
| `crown.wallThickness` | Concrete wall behind a screen at the top, thickness | m | `0.3` |
| `crown.lean` | Drawing only: a top storey whose end wall slopes in, m at its top: { "L85": { "left": 6.6 } } | text | blank |

**`crown.screens`**: Walls and screens past the roof, or past floors that step back, that finish the top or hide the plant, one row each. They are over the building's own walls and roofs.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `name` | What it is | text |
| `above` | Storey whose top it stands on, such as L66 (blank = the top one) | text |
| `length` | Length | m |
| `height` | Height | m |
| `area` | Area, in place of length and height | m² |
| `path` | Its line in plan, [[x, y], ...] in m from the left and front lot lines | text |
| `panels` | Flat pieces of a sloped one, [[[x, y, z], ...], ...], z from the top of that storey | text |
| `skin` | What it is made of | `glass`; `louvre`; `none` |
| `backup` | What holds it | `steel`; `concrete`; `none` |
| `steel` | Steel behind it, kg per m² (blank = crown.steel) | number |
| `backupArea` | Concrete wall behind it, where not the same area | m² |
| `thickness` | Its thickness (blank = crown.wallThickness) | m |

## bridge (`bridge`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `bridge.slab` | Enclosed bridge: thickness of its floor and roof slabs | m | `0.2` |
| `bridge.floorBeam.width` | Enclosed bridge: edge beams at the floor, width | m | `0.4` |
| `bridge.floorBeam.depth` | The same beams: depth under the slab | m | `0.8` |
| `bridge.roofBeam.width` | Enclosed bridge: edge beams at the roof, width | m | `0.3` |
| `bridge.roofBeam.depth` | The same beams: depth under the slab | m | `0.5` |
| `bridge.column` | Enclosed bridge: side of a square column, its concrete | m | `0.5` |
| `bridge.wall` | Enclosed bridge: thickness of its walls | m | `0.2` |

**`bridge.rows`**: Enclosed bridges outside, from this building to another, one row each, read off the drawings. Each part is priced under its own element and trade, at the building's own rates. Not in the floor area. Drawn where `at` and `to` say it stands. The engine adds none by itself.

| Field | What it is | Unit or choices |
| --- | --- | --- |
| `name` | What it is | text |
| `length` | Length, wall to wall | m |
| `width` | Width over its walls | m |
| `height` | Its floor to its roof (blank = 3) | m |
| `glass` | Glass, share of its two long sides | share, 0 to 1 |
| `spandrel` | Spandrel panels, share of its two long sides; the rest is solid wall | share, 0 to 1 |
| `band` | Clad band at the floor's edge, its height | m |
| `parapet` | Wall over the roof, its height | m |
| `columns` | Columns under it | count |
| `columnClear` | Ground to its underside | m |
| `columnFace` | Round one column's cladding | m |
| `cladding` | Solid walls, parapet and columns | `brick`; `stone`; `porcelain`; `metalPanel`; `metalSiding`; `precast`; `fibreCement` |
| `bandCladding` | The band at the floor's edge (blank = the same) | `brick`; `stone`; `porcelain`; `metalPanel`; `metalSiding`; `precast`; `fibreCement` |
| `doors` | Fire-rated door leaves at its ends | count |
| `joints` | Movement joints where it meets the buildings | count |
| `share` | The part of it that is this building's (blank = all) | share, 0 to 1 |
| `at` | For drawing: where its centre line meets this building, [x, y] in m from the left and front lot lines | text |
| `to` | For drawing: where it meets the other building, [x, y] | text |
| `columnsAt` | For drawing: m from `at` to each pair of its columns, such as [9.4, 21.9] | text |

## tgs (`tgs`)

Rarely changed, by name and default: `tgs.birdGlass` (false), `tgs.treeSoil` (false), `tgs.coolRoof` (false), `tgs.lowFlow` (false), `tgs.wallInsulation` (false), `tgs.roofInsulation` (false), `tgs.airSealing` (false).

## terraces (`terraces`)

Rarely changed, by name and default: `terraces.privateDepth` (blank).

## amenity (`amenity`)

Rarely changed, by name and default: `amenity.outdoorPerSuite` (2), `amenity.outdoorMin` (40), `amenity.roofDeck` (false).

## bylaw (`bylaw`)

| Input | What it is | Unit or choices | Default |
| --- | --- | --- | --- |
| `bylaw.type` | Check yards against typical by-law setbacks for this building type (none = no check) | text | `auto` |

## townhouse (`townhouse`)

Rarely changed, by name and default: `townhouse` (blank).

