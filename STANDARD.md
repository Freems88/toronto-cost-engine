# The measurement standard

One way to measure an apartment building and state its cost, so that any two can be compared. Version 1.

Costs per square metre are often not comparable, because one leaves out the basement, another measures to the inside of the walls, and a third includes the fee. This settles those choices. It is free for anyone to use, with or without this engine.

## How to measure

Everything is metric.

- **Floor area** is every floor, basements and enclosed parking included, to the outside face of the outside walls. Balconies and open terraces are left out. A wall on the lot line against a neighbour counts to the full extent of what this project builds.
- **Floor area above grade** leaves out the basements and any enclosed car parking above grade. Buildings with and without a garage are only comparable on this one.
- **Homes area** is the homes alone: to the outside face of outside walls, the middle of the walls between homes, and the hall side of hall walls. Halls, stairs, elevators, lobby and shared rooms are out.
- **Storeys** are those above grade. A roof level that holds only equipment isn't one.
- **Declare any workaround.** If a tool can't take what is drawn and an input was bent to get round it, say which one, what is drawn and what was entered. A figure that only comes out right in total isn't measured.
- **Measure off the plans.** An architect's area table often follows a different definition, set by the zoning by-law. Use it as a check, and say why it differs.

## What the build cost includes

- **In:** every trade, materials and labour, and the general conditions (site staff, hoists, temporary works).
- **Out:** the builder's fee, insurance, contingencies, escalation, land, city charges, design fees, financing and sales tax.
- **Say its kind.** `estimate` is worked out from draft rates. `contract` is a real price for the same scope. Never mix them without saying so.
- **Say its date.** Costs from different years aren't comparable until one is moved to the other's date.

A range matters more than a single figure. Costs of similar buildings vary by a third or more.

## The format

A set is one JSON file: `format` (`toronto-building-benchmark`), `version` (1), `source`, `licence`, and `buildings`, a list of records.

| Field | What it is | Value | Needed |
| --- | --- | --- | --- |
| `id` | A short name, unique in the set | text | yes |
| `name` | The building, usually its address | text | yes |
| `stage` | Built, under construction, approved or in review | Built, Under construction, Approved, In review |  |
| `storeys` | Storeys above grade | number | yes |
| `storeysBelow` | Storeys below grade | number | yes |
| `homes` | Homes | number | yes |
| `structure` | Main structure above grade | Concrete, Mass timber, Wood frame, Steel, Precast plank, ICF, Modular, Other | yes |
| `structureAssumed` | true where the drawings don't name the structure | true or false |  |
| `housing` | supportive: housing with shared dining and support rooms; else blank | supportive |  |
| `floorArea` | Gross floor area, m²: every floor, basements too, to the outside face of the outside walls | number | yes |
| `floorAreaAbove` | The same above grade, less any enclosed car parking, m² | number | yes |
| `homesArea` | Area of the homes, m²: to the outside face of outside walls, the middle of walls between homes and the hall side of hall walls | number | yes |
| `buildCost` | Trade cost and general conditions, dollars. Leaves out the builder's fee, insurance, contingencies, escalation, land, charges, fees and financing | number | yes |
| `perM2` | buildCost ÷ floorArea | number | yes |
| `perM2Above` | buildCost ÷ floorAreaAbove | number | yes |
| `perHome` | buildCost ÷ homes | number | yes |
| `costKind` | estimate: worked out from draft rates. contract: a real price for the same scope | estimate, contract | yes |
| `costDate` | The date the dollars are of, YYYY-MM-DD | text | yes |
| `draft` | true while the study is still being checked | true or false |  |
| `page` | Where to read more | text |  |

`node price.js my-building.json --record` writes one.

### The private file

`node price.js my-building.json --private my-building.private.json` writes a set of one building with a `detail` beside it, so it can be seen, in 3D and in numbers, next to the published buildings at [cost.nestforge.ca/benchmark?own](https://cost.nestforge.ca/benchmark?own). The page reads the file in your browser and blocks itself from sending anything. The file is yours: nothing here publishes it, and it holds your costs, at your own rates if you gave any. It never lists the rates themselves, but someone could work one out by dividing a cost by its quantity, so keep it as private as they are.

`detail` is an object by building `id`. It is optional: a reader that doesn't know it can ignore it, and a file with the record alone still opens, on its totals.

| Part | What it is | Needed |
| --- | --- | --- |
| `floor` | Floor area by use, m²: `homes` homes; `let` leased and community space; `support` shared dining and support rooms (supportive housing); `parking` car and bike parking; `amenity` amenity rooms; `halls` halls and lobbies; `stairs` stairs; `elevators` elevators; `service` shafts, service rooms, mechanical, storage | yes |
| `cost` | Build cost by part, dollars: `below` foundations, basement and site; `structure` structure; `envelope` walls, windows and roof; `stairs` stairs; `interiors` interiors, fittings and appliances; `services` services (elevator, plumbing, HVAC, fire, electrical); `gc` general conditions, and labour lost to height on towers | yes |
| `cells` | Build cost line by line, dollars, by element and trade package: `"B2010\|masonry": 412000` | yes |
| `counts` | How many: `baths`, `kitchens`, `stairsInside`, `stairsOutside`, `elevators` | yes |
| `elementQty` | Quantity of each element, by its code, in its own metric unit |  |
| `level2Qty` | The same by element group, such as `B20` |  |
| `packageQty` | Quantity of each trade package that has one, such as m² of formwork |  |
| `cellQty` | Each line's part of its package's quantity |  |
| `floorAbove` | Area by the same uses on the floors above grade only, m², parking above grade included |  |
| `below` | What the basement holds, m²: the uses above, and `cars` for parking |  |
| `parkingAbove` | Enclosed car parking above grade, m² |  |
| `lotArea` | Lot area, m² |  |
| `workarounds` | Inputs that aren't as drawn, because the engine couldn't take what is drawn: a list, each with `input`, `drawn`, `entered` and `effect`. Empty: none. Left out: the file doesn't say |  |
| `ownRates` | How many of your own rates were used, never which |  |
| `model` | The building as the engine takes it: its lot, storeys, walls, windows and rooms, as in `INPUTS.md`, so the page can draw it in 3D. It holds no rates and no contract prices. Left out: no drawing |  |

`floor` has to add up to `floorArea`, and `cost` and `cells` to `buildCost`, each within 1%.

## The open set

**https://cost.nestforge.ca/benchmark.json** is the one published set, read from there and never copied into an engine, so everyone compares against the same buildings. It is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use it for anything, and credit NestForge.

Its costs are all estimates so far, on the rates in this engine. The measurements come from public filings; none of the prices has been paid by anyone. A real contract price for one of them is the most useful thing anyone could add: see [CONTRIBUTING.md](CONTRIBUTING.md).
