# Toronto cost engine

An early estimate of what an apartment building costs to build in Toronto, worked out from its shape. You describe the building: the lot, the storeys, what is on each floor, the walls and windows. The engine measures it and prices it, by part of the building and by trade.

Give Claude this repository's link with your drawings or a description, and ask what the building would cost. If you'll use it often, add it as a plugin. The steps Claude follows are in [the skill](skills/price-a-building/SKILL.md), and another assistant can follow them too.

## Your information stays with you

- **The engine sends nothing**, to NestForge or anyone else. It runs where your Claude runs code: on your computer, or in Claude's own workspace when you use chat. It makes no network calls, has no account and keeps no usage counts. A test fails if that ever changes.
- **Looking up the benchmark sends nothing about your building.** You or your AI download one public file, and the comparing is done here.
- **Your AI is separate.** Its provider sees whatever you give it, drawings included, under that provider's own terms.
- **We only get what you choose to send.** If you submit a building, you open a GitHub issue yourself, or tell your AI to. Anyone who can see this repository can see the issue.

## What it is for

- A first cost for a building of 3 to about 50 storeys: walk-ups, mid-rises, mass timber, towers.
- Comparing options on the same lot: one more storey, wood or concrete, a garage or none.
- Seeing where the money goes, and what each figure rests on.

## What it isn't for

- **A tender, a loan, or anything someone has to sign.** Nobody has checked your building. Don't rely on it for a decision without a professional who has.
- **Prices to the dollar.** Well over half the cost of a typical building rests on draft rates. Each one is marked.
- **Anywhere but Toronto,** unless you replace the rates.
- **Land, charges, fees, financing or profit.** This is the cost of construction only.
- **Several buildings at once,** and shapes that are far from a rectangle, an L or a U. Those come out approximate.

## Start

**In a Claude chat**, with nothing to install: attach your drawings or describe the building, and paste this in.

    Use github.com/Freems88/toronto-cost-engine to price this building.

If Claude says it can't open the link, your account may not let chats reach GitHub. Add the plugin instead.

You get the build cost and its range, then two tables: the cost by trade, and the cost by element (foundations, structure, outside walls, plumbing and so on, each with its quantity and unit cost). Comparing it with the benchmark is extra.

**As a plugin**, on the web or in the desktop app, so you only have to ask:

1. Open [Customize, Plugins](https://claude.ai/customize/plugins), then **Add** and **Add marketplace**.
2. Enter `Freems88/toronto-cost-engine`, and add **Toronto cost engine**.
3. In any chat, ask what your building would cost to build.

It updates by itself if you turn on **Sync automatically** for it there.

**In Claude Code:**

    /plugin marketplace add Freems88/toronto-cost-engine
    /plugin install toronto-cost-engine@nestforge

**By hand, or with another AI:** you need [Node.js](https://nodejs.org) 18 or later. There is nothing to install.

    cd skills/price-a-building
    node price.js examples/1423-dufferin.json     price a worked building
    node price.js my-building.json                price yours
    node price.js --find balcony                  look up an input
    node price.js --rates brick                   look up a rate
    npm test                                      check the engine works here

A building is one small file. This is the least it takes:

```json
{
  "name": "Corner site, six storeys",
  "params": {
    "site": { "frontage": 30, "depth": 40 },
    "setbacks": { "front": 1, "rear": 7.5, "left": 0, "right": 3 },
    "sides": { "left": "party", "right": "exposed" },
    "floors": { "basement": 1, "commercial": 0, "residential": 6 },
    "structure": { "aboveGrade": "concrete" }
  }
}
```

Everything is in metres and square metres. Whatever you leave out is filled with a usual figure, and the result lists the ones that matter. A name or a choice the engine doesn't know stops the run and says what was probably meant.

## Compare it

Every building measured with this engine is described the same way, so any two can be set side by side. [STANDARD.md](STANDARD.md) says how: what is measured, to which face of the wall, and what a build cost includes.

The [open set](https://cost.nestforge.ca/benchmark.json) holds the Toronto buildings NestForge has measured, and grows as more are added. The engine doesn't go online, so download it first:

    curl -o benchmark.json https://cost.nestforge.ca/benchmark.json
    node price.js my-building.json --benchmark benchmark.json

In a chat, that download is often blocked. The engine still prices the building, and says it wasn't compared. On a paid Claude plan you can allow `cost.nestforge.ca` under Settings, Capabilities, Allowed websites.

`--record` writes your own building in the same format.

To see your building in 3D and on charts beside the open set, write a private file and open it at [cost.nestforge.ca/benchmark?own](https://cost.nestforge.ca/benchmark?own). Your browser reads it there; it isn't uploaded. [What is in it](STANDARD.md#the-private-file).

    node price.js my-building.json --private my-building.private.json

## Use your own rates

The rates here are a starting point. Yours are better. Find a rate's key with `--rates`, which also says what the big ones include and leave out, so you price the same thing. About half of those lines are still our reading, and say so.

Then add it to the building file in dollars per metric unit:

    "rates": { "B2010.cladbrick": 610, "D10.item": 42000 }

Your rates stay in your file.

## How good is it?

- The five buildings in `examples/` were measured from City filings and priced. The tests fail if any of them moves. They check that the engine still does what it did, and say nothing about real prices.
- We have very few real contract prices to test against. If you have one, that is the most useful thing you could send.
- With only the lot, footprint, storeys and structure, the total was typically 14% off our fully measured version of the same building, and sometimes far more. With each floor's uses, the stairs and the halls, it was typically 4%.
- Some rates have open questions: the same work may be priced twice, or not at all. Heat pump ducts, the crane for mass timber and paint on some walls are the main ones. A building's price lists the ones that touch it, and `--rates` shows them beside the rate. Nothing has been adjusted for them yet. If you know an answer, open an issue.

## Send something back

Corrections and measured buildings are welcome as issues. See [CONTRIBUTING.md](CONTRIBUTING.md). A building you measured can go on the [public benchmark](https://cost.nestforge.ca/benchmark), with your name on it.

## Licence

The code is under [Apache 2.0](LICENSE). The buildings in `examples/`, the open set and the standard are under [CC BY 4.0](skills/price-a-building/examples/LICENSE.md). Other credits are in [NOTICE](NOTICE).
