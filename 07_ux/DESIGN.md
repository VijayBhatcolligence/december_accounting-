# Tally maker: visual redesign ("Tally, one level up")

The goal is to keep TallyPrime's layout (top bar, Gateway of Tally, right-hand key bar, label-and-colon field grid, yellow focus, Esc to go back) and make it clearly more polished than Tally, while staying dense, fast and keyboard-first.

## 1. Principles (from research)

| # | Principle | How it is applied here | Source |
|---|---|---|---|
| 1 | Keep Tally's anatomy. The home screen is a top bar, the Gateway menu in the main area and a button bar on the right. Enter goes forward, Esc goes back. Right-bar buttons are consistent across screens. | The shell is unchanged. The right bar shows the same keys on every screen. The Gateway hotkey letter stays the highlighted letter. | https://help.tallysolutions.com/?p=108972 · https://help.tallysolutions.com/docs/te9rel54/Maintaining_Company_Data/Company_Info/Gateway_of_Tally.htm · https://help.tallysolutions.com/?p=108854 |
| 2 | Right-align numbers and use tabular, lining figures. Column headers follow the alignment of their data. | `.num` sets `tabular-nums lining-nums` and `nowrap`. Numeric `th` cells are right-aligned. Amount columns have a fixed width (150 px, or 140 px in the voucher grid) so Particulars takes the rest of the row, as in Tally. | https://primer.style/product/components/data-table/guidelines · https://spectrum.adobe.com/page/table · https://v9.carbondesignsystem.com/components/data-table/usage |
| 3 | Use dense row heights. Carbon has 24/32/40/48 px row sizes and says header and body rows should match. | 28 px body rows and 30 px header rows (between Carbon's xs and sm sizes). Approval queue rows are 44 px because they hold buttons. | https://carbondesignsystem.com/components/data-table/style |
| 4 | Show shortcuts inline, next to the action. Linear and Primer put key hints in menus and tooltips so people learn them. | Every key-bar button and the "Esc back" hint get a `<kbd>` chip. The underlined Gateway letter remains the hint there. | https://primer.style/accessibility/patterns/keyboard-shortcuts · https://linear.app/features/level-up · https://knock.app/blog/how-to-design-great-keyboard-shortcuts |
| 5 | Make focus unmistakable. Atlassian draws its focus ring 2 px outside the element. | Tally's yellow is kept but softened (`#fff3b0` fill, amber border, 3 px amber halo). The label of the focused field turns bold. In the voucher grid the whole cell turns yellow. Buttons use a 2 px blue `:focus-visible` outline. | https://atlassian.design/foundations/radius · https://atlassian.design/components/focus-ring |
| 6 | Empty states should say what is (not) there and fit inside their table. | `td.empty` is a 64 px row with centred, muted text on a faint hatch, instead of a bare grey cell. | https://atlassian.design/components/empty-state · https://atlassian.design/content/designing-messages |
| 7 | Use colour sparingly and semantically, through a small token set (the Frappe "Espresso" and Primer approach). | One teal brand colour for chrome, one blue for primary actions, Tally yellow only for focus, red and green only for problem and done messages, amber for "waiting" chips. Neutral grey surfaces everywhere else. | https://frappe.io/design/espresso · https://github.com/frappe/frappe-ui · https://github.com/frappe/books |
| 8 | Follow accounting conventions in reports: group header rows, indented ledgers, a rule above the totals and a double rule under them. | `tr.group` rows are tinted and bold, `.indent` is 30 px, and `tr.total` has a 1 px rule above and a CSS-drawn double underline under each amount. | https://alistapart.com/2-tables-table-0-svg/ (left-align text, right-align numbers, consistent precision) |
| 9 | Meet WCAG AA contrast (4.5:1 or better) on every text and surface pair. | All token pairs are checked; ratios are in the palette table below. | https://atlassian.design/foundations/accessibility |

## 2. Visual spec

**Palette (light theme)**

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--bar` / `--bar-2` | `#0b4f63` / `#0f5f76` | Top bar (vertical gradient), Gateway title, key chip text | white text 8.6:1 |
| `--bar-ink-2` | `#c4dde5` | Secondary text on the bar (period, inactive role) | 6.0:1 on bar |
| `--page` | `#eef1f3` | App background | |
| `--card` / `--sunk` / `--head` | `#fff` / `#f6f8f9` / `#f2f6f7` | Panels, wells and key bar, panel title strip and table heads | |
| `--line` / `--line-2` | `#dde3e7` / `#c6cfd5` | Hairlines, input borders | |
| `--ink` / `--ink-2` / `--ink-3` | `#17212b` / `#4f5b67` / `#66727e` | Text, labels, notes and disabled text | 16:1, 7.0:1, 4.9:1 on white |
| `--accent` | `#1559a6` | Primary button, "+ Another item", menu tags | 6.9:1 |
| `--hot` | `#b42318` | Gateway hotkey letter | 6.5:1 |
| `--focus` / `--focus-line` | `#fff3b0` / `#c99a06` | Tally's yellow focus | |
| ok / bad / warn | `#146c43` on `#e6f4ec`, `#8c1d13` on `#fdeceb`, `#8a5a00` on `#fff6dc` | Done message, problem message, waiting chip | 4.5:1 or better |

**Type.** Inter (Google Fonts `<link>`, with a system UI fallback) and JetBrains Mono for error codes and set-up codes. Sizes: 11 px (uppercase table heads and section titles, +0.06–0.08em tracking), 12 px (notes, meta), 13 px (body and tables), 14 px (Gateway items, totals), 16 px (panel title). Amounts always use `tabular-nums`.

**Space and shape.** 4 px grid (4/8/12/16/24/32). Radius is 4 px (6 px for panels). Panel shadows are hairline; only the Gateway card has a deeper shadow.

**Components**

- **Top bar.** 44 px tall and sticky. Brand mark, then the company and GSTIN (semibold, with an ellipsis when too long), then "Books from …" (muted), then the role switch as a segmented control: dark track, white pill for the active role, and a small "Role" caption that is `aria-hidden`.
- **Gateway.** A 360 px card with a teal title strip. Section headers are uppercase captions with a hairline rule. Items are centred, 30 px tall, with the red hotkey letter. Focus and hover use the yellow fill with an amber inset line.
- **Key bar.** A 184 px sticky well. Each button shows a `kbd` chip and a label, gets a white card on hover and turns yellow when pressed. Esc is separated from the others.
- **Forms.** Label, colon, field grid (220 px label column). The colon is drawn as a background image so it never becomes part of the label text. Fields are 28 px tall. On focus the field turns yellow and its label turns bold. Notes sit under the field in 12 px muted text.
- **Voucher.** The header fields sit in a sunken well with two columns. The item grid has flush, borderless inputs, column separators, right-aligned quantity, rate and amount, and a tinted amount column. The focused cell turns fully yellow. "+ Another item" is a dashed ghost button. The entry preview is a framed card with a Dr/Cr column and totals with a double rule.
- **Reports.** The Day Book shows each voucher as a block separated by a stronger rule. The Trial Balance has tinted group header rows, indented ledgers, narrow amount columns and a Grand Total with a double rule.
- **Approvals.** 44 px queue rows: name in bold, meta muted, Approve (primary) and Send back/Reject at the right. Empty queues use the hatched empty-state row.
- **Messages.** `.problem` (red) and `.done` (green) are bordered alerts. The icon is a CSS background image, so no text is added. The error code is shown in a mono chip.
- **Status chips.** `.chip` is a pill with a dot: green "Ready", amber "Not yet" (Setup chain).
- **Create menu.** 38 px rows, the SET-code tag as a mono pill at the right, disabled rows greyed with the reason in italics.

## 3. Files changed

All files are under `/home/claude/agent_out/ui/web/`. Logic, props, API calls, keyboard handlers and all visible button and label texts are unchanged.

| File | Change |
|---|---|
| `src/styles.css` | Fully rewritten: tokens and every component style above. |
| `index.html` | Added Google Fonts preconnect and stylesheet `<link>` tags for Inter and JetBrains Mono. |
| `src/App.tsx` | Key bar: `Esc: Back` became `<kbd>Esc</kbd><span className="sr">: </span>Back` (and the same for F8, C, D, T and A). textContent and the accessible name are still exactly "Esc: Back" (checked with Playwright `getByRole(..., {exact:true})`). Added an `aria-hidden` "Role" caption inside the role group. |
| `src/ui.tsx` | Panel footer hint changed to `<kbd>Esc</kbd><span className="sr">: </span>back`. Its text is still "Esc: back". |
| `src/screens/TrialBalance.tsx` | Group rows now have `className="first group"`. |
| `src/screens/Approvals.tsx` | Tables now have `list list--queue`. Empty rows now have `className="muted empty"` with a `colSpan`. |
| `src/screens/DayBook.tsx` | The empty row gained the `empty` class. |
| `src/screens/SetupChain.tsx` | The id cell has `className="code"`. Ready / Not yet is wrapped in `<span className="chip">` (same text). |

Why `kbd` and `.sr` stay `display: inline`: Playwright and Chrome add a space around non-inline children (flex items, inline-flex, absolutely positioned elements) when they compute an accessible name. That turned "Esc: Back" into "Esc : Back". `.sr` therefore hides the colon with `font-size: 0`, and the key-bar buttons are `display: block`.

The TypeScript was checked with `tsc --noEmit` (strict, React 18 types) on the edited `src/`, with no errors. Note that `src/main.tsx` was not in the source copy; it is presumed to import `styles.css` as before.

## 4. Verification

- `preview.html` reproduces the markup of the Gateway, Ledger Creation (with problem and done messages), Sales voucher (grid and entry preview), Trial Balance and Approvals, using `web/src/styles.css`.
- `tools/shoot.js` takes Playwright Chromium screenshots at 1366×768 and 1920×1080 into `shots/`. It focuses one field per screen to show the yellow focus, and checks for overflow: none, apart from the intended `.sr`.
- `tools/a11y-check.js` checks that exact button names, label lookups and `getByText('Esc: back')` still resolve.
