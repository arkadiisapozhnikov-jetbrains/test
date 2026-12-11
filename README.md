# Calculator

A calculator for the browser: plain HTML, CSS and JavaScript modules, no runtime dependencies and no build step.

- Expressions with `+ − × ÷ ^ %` and parentheses, evaluated by a small recursive-descent parser (no `eval`)
- Live result preview while typing
- Keyboard input
- History of the last 20 calculations; click an entry to edit it again
- Light and dark themes (follows the system setting), responsive layout

## Run

Requires Node.js 22.22.2 or newer.

```sh
npm install
npm start        # http://localhost:8000 (set PORT to change it)
```

The app is static, so any web server that serves the repository root works too. Opening `index.html`
straight from disk does not, because browsers refuse to load ES modules from `file://`.

## Test

```sh
npm test                 # unit and UI tests
npm run test:coverage    # same, and fails if coverage of src/ drops below the thresholds
```

Tests use Node's built-in test runner. The UI tests load the real `index.html` into
[jsdom](https://github.com/jsdom/jsdom) and drive it with clicks and key presses.

GitHub Actions runs `npm run test:coverage` on Node 22 and 24 for every pull request and every push
to `main` (`.github/workflows/ci.yml`).

## Layout

| Path | Purpose |
| --- | --- |
| `src/engine.js` | Tokenizer and parser: `evaluate('2+3*4')` returns `14` |
| `src/format.js` | Number formatting for the display |
| `src/calculator.js` | Input state machine: `press(state, key)` returns the next state |
| `src/ui.js` | DOM binding: renders state, handles clicks and the keyboard |
| `index.html`, `styles.css` | Markup and styling |
| `scripts/serve.js` | Static server for local development |
| `test/` | Tests for each module |

## Behaviour notes

- Precedence, highest first: parentheses, `%`, `^` (right-associative), unary minus, `× ÷`, `+ −`.
  So `-2^2` is `-4` and `2^3^2` is `512`.
- `%` divides the value before it by 100: `200×10%` is `20`.
- Results are rounded to 15 significant digits, so `0.1+0.2` shows `0.3`.
- `=` closes any parentheses left open.
- After a result, an operator continues from it and a digit starts a new calculation. Backspace
  brings back the expression that produced the result so it can be corrected.

| Key | Action |
| --- | --- |
| `0`–`9` `.` `,` | Digits and decimal point |
| `+` `-` `*` `x` `/` `^` `%` `(` `)` | Operators and parentheses |
| `Enter` `=` | Evaluate |
| `Backspace` | Delete the last character |
| `Escape` `Delete` | Clear |
