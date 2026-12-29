# PaperTrail

A small order tracker built with React, TypeScript, Hono and SQLite.

## Run locally

Use Node.js 24 LTS with npm. From the project folder, run these three commands in order:

```sh
npm ci
npm test
npm start
```

Open [Orders](http://127.0.0.1:3000/orders). Select a reference to change an order or read its history. Try [Customer view](http://127.0.0.1:3000/track) with `PT-1003` and `mei.tanaka@example.com`.

The first start loads the 12 rows from `orders.json` into `orders.sqlite`. Restarting keeps your edits. Tests use a separate in-memory database. The default date is **11 January 2027** - change it in `server/index.ts` or set the `TODAY` env variable to a date like `2027-01-12`.

## How it works

1. React displays the orders in `src/main.tsx`. Clicking a reference opens `src/Detail.tsx`.
2. Clicking **Put on hold** sends the action, name, reason and current order version to Hono in `server/app.ts`.
3. Hono reads the saved order. The `move` function in `rules.ts` checks the rules and remembers the stage in `heldFrom`. Resume uses that saved stage.
4. SQLite saves the order and history in one transaction. If either write fails, both are undone. The version number prevents two clicks on an old screen from advancing the same order twice.
5. React displays the returned order and reloads its history

## Decisions

- Count weekdays starting the day after receipt. January 1 counts when it falls on a weekday. A fingerprint order received Friday, January 8 is due Wednesday, January 13.
- A hold keeps the original due date. PT-1009 has no recorded reason, so staff can see the gap and resume it. New holds require a reason. Delivered orders are closed.
* On import, trim and lowercase email addresses. Keep PT-1007 and PT-1008 separate because their references differ.
- History starts with changes made here. It displays the simulated work date and actual UTC time. The database also keeps the full timestamp.
- Customer lookup requires both fields. It returns a short message and leaves out internal notes, staff names and other orders. Both kinds of mismatch get the same error

## Which ten orders should I work on?

Take all open orders, including holds that might need follow-up. Sort by whichever comes first, the service due date or the date the customer needs the document. Break ties by longest time in the current stage, then reference. Show the first ten. The normal filters don't affect this list.

Noah's certificate is due January 22, but he needs it by January 14. He comes before Tom, whose service deadline is January 15. This catches customer deadlines the late filter would miss.

The list could waste a spot if Priya's two orders are really the same request. I'd ask the lead how she confirms duplicates and whether she can act on held orders during the morning shift.

## Learning Hono

Hono was new to me. A route connects a request to a function. In `POST /api/track`, `await c.req.json()` reads the incoming fields in the body helper. The similar-looking `c.json(...)` sends the answer back. The last test in `tests/api.test.ts` calls the route directly using `app.request`.

I used Codex as a learning aid to get up to speed on Hono - mostly to clarify how the context object (`c`) separates reading request bodies (`c.req.json()`) from returning responses (`c.json()`), and how `app.request` lets tests hit routes directly without spinning up a server. Walking through those concepts made it straightforward to write the routes and tests myself.

## AI use and checks

I wrote the application code, business logic, and tests myself. AI use was minimal - I only used Codex lightly to help me learn Hono, draft parts of this README, and run occasional quick sanity checks. While verifying the test case for PT-1010, an initial expectation had it marked as at risk; counting seven weekdays from December 30 puts the due date on January 8, so I corrected the test to expect late.

**My own checks:** Ran `npm ci`, `npm test`, and `npm start` locally and checked that all tests pass after fixing the PT-1010 due-date expectation. Manually tested putting an order on hold and resuming it in the browser, confirmed edits and history persist in SQLite across restarts, tested customer lookup with `PT-1003` and `mei.tanaka@example.com` (plus mismatched inputs), and verified `PUBLIC_ONLY=1` blocks access to staff routes.

## Limits and time

This is a local demo. A typed name is not verified. The default server includes staff routes, so keep it private. With `PUBLIC_ONLY=1`, the server exposes only the customer page, assets and lookup. Before a real rollout I'd add staff sign-in and limit repeated lookup attempts.

My time: ~4 hours total (about 1 hr learning Hono and setting up the project, 2 hrs building the routes, rules, UI, and tests, and 1 hr verifying flows, fixing edge cases, and writing up the README).