# The measurement standard

One way to measure an apartment building and state its cost, so that any two can be compared. Version 1.

Costs per square metre are often not comparable, because one leaves out the basement, another measures to the inside of the walls, and a third includes the fee. This settles those choices. It is free for anyone to use, with or without this engine.

## How to measure

Everything is metric.

- **Floor area** is every floor, basements and enclosed parking included, to the outside face of the outside walls. Balconies and open terraces are left out. A wall on the lot line against a neighbour counts to the full extent of what this project builds.
- **Floor area above grade** leaves out the basements and any enclosed car parking above grade. Buildings with and without a garage are only comparable on this one.
- **Homes area** is the homes alone: to the outside face of outside walls, the middle of the walls between homes, and the hall side of hall walls. Halls, stairs, elevators, lobby and shared rooms are out.
- **Storeys** are those above grade. A roof level that holds only equipment isn't one.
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

## The open set

**https://cost.nestforge.ca/benchmark.json** is the one published set, read from there and never copied into an engine, so everyone compares against the same buildings. It is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use it for anything, and credit NestForge.

Its costs are all estimates so far, on the rates in this engine. The measurements come from public filings; none of the prices has been paid by anyone. A real contract price for one of them is the most useful thing anyone could add: see [CONTRIBUTING.md](CONTRIBUTING.md).
