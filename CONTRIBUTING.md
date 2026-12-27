# Sending something back

Please open an issue. Pull requests aren't taken for now: this folder is made by a script, so a change here would be lost.

## A correction

Say what is wrong and show why: the building file, what the engine said, and what the drawing, the code or the quote says. For a rate, give the unit, what it includes, the year and the kind of building. Leave out names and anything you were asked to keep private.

## A measured building

A building you measured can go on the [public benchmark](https://cost.nestforge.ca/benchmark), with your name on it if you like.

From `skills/price-a-building/`, or ask Claude to do it:

    node price.js my-building.json --submit --drawings "City application 22 123456" --credit "Your name" --agree

This writes `my-building.submission.json` and sends nothing. Read it, then open a "Measured building" issue and paste it in. An issue is public.

- **Say what you measured from:** an application number or a public link. Don't attach the drawings. They belong to the architect.
- **Only buildings with public filings,** unless the owner agrees.
- **Your own rates are left out** unless you add `--include-rates`.
- **`--agree`** means your measurements are published under CC BY 4.0, credited to the name you gave.

Every building is checked by a person before it goes on the map. Some won't make it, and we'll say why.
