# Mathlab: notes for agents

Static vanilla PWA. No build step, no dependencies, no backend: keep it that way. All visible text is pt-BR. Gamification (XP, levels, badges, streaks), automatic difficulty and content unlocking are explicitly forbidden by the product owner.

## Structure

- `index.html`: markup of every screen. Modules toggle and fill it.
- `css/styles.css`: all styles; tokens in `:root`.
- `js/core/`: no DOM access.
  - `rational.js`: exact fractions. Every mathematical value uses it, never floats.
  - `expression.js`: expression trees: evaluate, and lay out as display pieces.
  - `generators.js`: topic catalogue and draft generators per difficulty.
  - `questions.js`: verification, repetition avoidance, multiple-choice options.
  - `answers.js`: parsing of typed answers.
  - `session.js`: session state machine and sprint timer.
  - `storage.js`, `settings.js`, `stats.js`: validated `localStorage` access.
- `js/ui/`: one module per screen, plus `dom.js` (formatting and maths rendering).
- `js/pwa.js`: install prompt and update flow. `js/main.js`: navigation and wiring.
- `service-worker.js`, `manifest.webmanifest`, `_headers`, `icons/`, `fonts/`.

## Rules that are easy to break

- **Bump `VERSION` in `service-worker.js` on every release**, and list new files in `ASSETS`. Assets are served cache-first.
- The `<!--app-->` and `<!--/app-->` comments in `index.html` delimit what the service worker compares to detect a changed page. Keep them around the body content.
- A generator returns `{ kind, left, right?, given?, answer, traps }`. Kinds: `value`, `solve`, `blank`. `verify()` recomputes the answer from the displayed tree and discards anything that fails or has more than one solution. `traps` are typical wrong answers; duplicates and the right answer are filtered later.
- Fonts in `fonts/math*.woff2` are subsets: digits, `+ − × ÷ = ( ) / , . % ? : x s n m i` and little else. Words must use the UI font.
- Changing a topic `id` orphans its stored statistics.

## Decisions

- A question counts once, by its first attempt; skipping unanswered counts as wrong. This keeps accuracy honest and lets Precision end at exactly N questions. A wrong answer on the last Precision question ends the session at once.
- Sprints use wall-clock time and keep running in the background. Per-question time pauses while the app is hidden.
- The answer method cannot be switched during a sprint, because it is part of the record.
- After multiple-choice options appear, taps are ignored for 120 ms so a double tap does not answer the next question.
- Updates never activate by themselves during use: the notice shows outside sessions and the user applies it. `CHECK_CONTENT` also detects changed files when `VERSION` was not bumped.
- Headers live in `_headers`, not `netlify.toml`, so they travel with drag-and-drop deploys.
- The manifest link uses `crossorigin="use-credentials"` so it can load when the site requires a login.
