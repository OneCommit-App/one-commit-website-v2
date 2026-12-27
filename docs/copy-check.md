# Review the public wording

Run `pnpm check:copy` to review possible promises in visible copy. The
scanner reports references to named data providers, free access, prices,
outcomes, reply rates, automatic sending and admissions chances.

It deliberately reports every matching phrase. A free start can be true,
and a legal disclaimer may contain a word like “guarantee.” Read the full
passage before changing it. The pricing and privacy tests separately
enforce verified facts.

The scanner reads JSX text, static string expressions, metadata, structured
data and references it can resolve from the app and components directories.
It does not run the website, inspect screenshots, or infer the meaning of
arbitrary functions. Use browser review for what it cannot infer.

Run `pnpm check:copy --strict` to fail on any finding or extraction warning.
Invalid arguments, parser errors and an empty scan fail in both modes.
`pnpm test:unit` includes copy-rule and extraction tests.
