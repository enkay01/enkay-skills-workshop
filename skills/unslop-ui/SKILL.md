---
name: unslop-ui
description: "Review, fix, and build web or app interfaces that look templated or AI-generated. Use when building, critiquing, or polishing any UI, when the user invokes unslop-ui, make-good-ui, unslop the UI, or asks why an interface looks AI-generated. Applies gokhan's (@gkurttech) 30 rules from How to unslop your UI, parts 1, 2, and 3, with a final checks list."
---

# Unslop UI

Thirty rules from gokhan (@gkurttech), "How to unslop your UI, part 1" (X, 24 December 2026, https://x.com/gkurttech/status/2136014514784989589), "How to unslop your UI, part 2" (X, 25 December 2026, https://x.com/gkurttech/status/2136422260567314558), and "How to unslop your UI, part 3" (X, 27 December 2026, https://x.com/gkurttech/status/2137095387035128179). Each rule names a common pattern that makes an interface look generated, the fix, and the before and after example shown in the source threads.

Use these rules when you build a new interface or when you review an existing one. Each rule can be checked against the code or against a screenshot.

## Part 1

### 1. No colored left borders

Colored left borders on list rows, cards, alerts, and toasts are a default kit pattern. They add color without meaning.

**Fix:** Remove the left border. Use one neutral surface for every row, with spacing or a divider to separate rows. If a row truly needs a status, use a text label, and reserve color for exceptions (see rule 6).

**Before:** Every order row had its own left border color: blue, yellow, green, purple, red. **After:** Plain rows on one neutral surface with no left border.

### 2. Delete extra text

Helper paragraphs under every field restate the label and slow the reader down.

**Fix:** Keep the label and the control. Delete sentences that explain the obvious. Write labels that stand alone. Keep one short sentence only where a mistake would cost money or lose data.

**Before:** An export dialog carried a helper sentence under each field and a note under the button. **After:** Only the title, the labels Account, Dates, and Format, the controls, and the Export transactions button.

### 3. Never nest modals

A modal opened from a modal, opened from another modal, leaves the user with a stack of dialogs and a lost sense of place.

**Fix:** Use one modal at a time. Put the whole task in that dialog: inline fields, guest chips, expandable sections, or an inline search. If a destructive confirmation is needed, close the parent dialog first and then show one confirmation. Prefer inline undo for quick actions.

**Before:** Four stacked dialogs: New event, Add guests, Create group, Discard this group? **After:** One New event dialog with Title, Starts, Guests, Cancel, and Create event.

### 4. Write plain copy

Slogans, metaphors, and cheerful phrases make buttons and headings harder to scan.

**Fix:** Label a thing with its noun and an action with its verb. No puns, no taglines in the product UI, no Let's go buttons.

**Before:** "Your files, finally free", "Room to breathe", "Sleep well tonight", "Better together, not apart", "Goodbye, clutter!", button "Let's go!". **After:** "Files", "Storage", "Backups", "Shared folders", "Deleted files", with "Upload files", "Add storage", "Back up now", "Share folder", and "Delete forever".

### 5. Critique it, then delete more

Greetings, stat tiles, filter chips, and activity notes are added by default and rarely help the current task.

**Fix:** Go over every element and ask whether it helps the user finish the task on this screen. Delete what does not. After the first pass, critique the result again and delete more.

**Before:** A bookings page had "Welcome back, Sam. Here is what is happening today.", three stat tiles, four filter chips, and a "Booked 3 days ago on the website" line on every row. **After:** The title, the Add booking button, and rows with name, cabin, and dates only.

### 6. Badges are for exceptions

A colored pill on every row turns status into decoration and makes real problems hard to spot.

**Fix:** Normal states get plain text or nothing. Save colored badges, icons, and emphasis for exceptions the user must act on: delayed, failed, overdue, errors.

**Before:** Every shipment carried a badge: Delivered, On time, Delayed. **After:** Only the delayed shipment has a red Delayed badge. Normal shipments have no badge.

### 7. No layout shift

A loading placeholder with the wrong size jumps when real content arrives.

**Fix:** Reserve the final space before content loads. Give images width and height attributes or an aspect ratio. Make skeletons the same size and shape as the content they replace. Never swap a short placeholder for a taller element.

**Before:** A thin image placeholder grew into a full photo and pushed the room title, dates, and Book button down. **After:** The image slot kept its final height from the first frame.

### 8. Make the full row clickable

A small View button repeated in every row gives the user a tiny target and adds noise.

**Fix:** When the whole row opens the same destination, make the whole row the clickable target. Use a link or button that covers the row, add a hover state and a chevron at the end, and keep a real button only for row actions such as Add patient.

**Before:** Every patient row ended with a View button. **After:** No View buttons. Each row is clickable, shows a hover background, and ends with a chevron.

### 9. Study real apps

Patterns that users already know from established apps work better than invented layouts.

**Fix:** Before laying out a familiar screen, check how real products order the same fields and actions. Copy the convention. For a checkout, collect delivery details first, then put the total directly above the Place order button. For a form, put labels above inputs. Do not reorder familiar controls for visual effect.

**Before:** A checkout put Total above the delivery and card fields. **After:** Delivery fields came first, with Total and Place order at the bottom.

### 10. Use one skeleton

A loading state built from generic cards tells the user one layout is coming, then the app delivers another.

**Fix:** Render one skeleton that matches the final component: same row height, same columns, same leading avatar or icon, same count. Replace it in place so nothing moves.

**Before:** A messages screen loaded with a 2 by 2 grid of large cards, then switched to a list of avatar rows. **After:** The skeleton was a list of avatar rows matching the real messages, so the swap caused no shift.

## Part 2

### 11. No glows or gradients

Glows and multi-stop gradients on cards, pricing tiers, and buttons are a default AI-generated tell.

**Fix:** Use flat, neutral surfaces for cards and solid, high-contrast fills for primary buttons. Remove text glows, box glows, and decorative gradients.

**Before:** Vaultly's Studio plan card had a pink-to-purple-to-blue gradient price box and a purple-to-blue gradient Choose Studio button. **After:** Plain neutral card, dark text on white for "$24 per month", and a solid black Choose Studio button.

### 12. Emoji are not icons

Colored emoji used as navigation or list-row icons look inconsistent and informal.

**Fix:** Replace emoji with a single monochrome icon set that shares a consistent stroke weight and size.

**Before:** Pocketbook rows used emoji: money bag for Budget, rocket for Savings goals, fire for Bills, chart for Reports, party popper for Shared with, and gear for Settings. **After:** Plain monochrome line icons for every row.

### 13. No fake live dots

Pulsing green dots and "Live" badges placed on every item or on upcoming events train users to ignore real status indicators.

**Fix:** Reserve live dots for things actually happening right now. Remove redundant "Live" header pills and remove status dots from future or inactive items.

**Before:** Huddle Calls showed a green Live badge at the top and a glowing green dot on every row, including tomorrow's and next week's calls. **After:** Only "Design review" (started 4 minutes ago, with a Join button) kept the green dot; scheduled calls had no dot.

### 14. No eyebrow labels

Pill-shaped uppercase kicker or eyebrow tags above hero headings add visual clutter without helping the user act.

**Fix:** Delete the eyebrow label and let the heading and supporting line carry the section on their own.

**Before:** Clay and Kiln's card had a "POTTERY, REIMAGINED" pill above "Learn to throw a pot in six weeks". **After:** The pill was removed, leaving only the heading, schedule line, and action buttons.

### 15. Fix your scrollbar

Heavy default scrollbars cutting through a card or list make the layout look cramped and unfinished.

**Fix:** Do not trap short lists in a fixed-height box with a clunky scrollbar. Size containers to fit their content when possible, or use subtle overlay scrollbars that do not crowd row values.

**Before:** Nook and Beam's Orders card had a thick default scrollbar track running down the right edge beside the prices. **After:** The list showed its rows cleanly without an intrusive scrollbar track.

### 16. Buttons name the action

Generic button labels like Submit, OK, and Confirm force the user to re-read the surrounding row to know what will happen.

**Fix:** Name every button with the specific verb and noun of the action it triggers.

**Before:** Oakfield School's Setup rows ended with Submit, OK, and Confirm. **After:** Send invite, Create term, and Archive class.

### 17. Use fewer font sizes

Giving every line its own arbitrary font size fragments hierarchy and makes simple cards look noisy.

**Fix:** Stick to a small, deliberate set of type sizes (typically two or three: title, primary body/value, and secondary metadata).

**Before:** A "Haircut with Lena" card used seven different font sizes (66, 47, 26, 41, 22, 34, and 61). **After:** Three consistent sizes: 56 for the title, 36 for the date, salon name, and price, and 30 for the secondary lines.

### 18. Avoid unusual characters

Decorative typographic symbols, pilcrows, section signs, em dashes, and smart-quote clutter make UI copy feel artificial.

**Fix:** Use plain headings, standard punctuation, and normal spacing. Drop pilcrows (`¶`), section signs (`§`), decorative em dashes, and trailing ellipses.

**Before:** Tidewell Shoes' Returns screen used `¶ Returns`, `§ 1` through `§ 4`, curly quotes, em dashes ("3 days — often sooner", "We do — both ways"), and "Write to us...". **After:** Plain headings and direct sentences ("On your card in 3 days, often sooner", "We do, both ways", "Write to us and we'll reply today").

### 19. Don't invent numbers

Placeholder marketing metrics like "10,000+ Happy customers", "99.9% Uptime", and "10x Faster" erode trust and crowd out real product utility.

**Fix:** Remove fabricated marketing stats. Show real, task-relevant numbers or actual product state instead.

**Before:** Shelfwise's "Stock counts for small shops" screen showed `10,000+ Happy customers`, `99.9% Uptime`, and `10x Faster`. **After:** Real inventory rows: Oat milk (6 left), Rye bread (2 left), and Eggs (Order today).

### 20. Reuse components

Mixing different control types for identical settings forces the user to re-learn how to interact with each row.

**Fix:** Pick one control pattern for one kind of input and reuse it consistently across every matching row.

**Before:** Supperline's Notifications screen used a toggle for Bookings, a checkbox for Cancellations, a Yes dropdown for Reviews, and an On/Off segmented control for Payouts. **After:** Every row reused the same toggle switch.

## Part 3

### 21. Don't draw your photos

Illustrated gradient landscapes, abstract shapes, or drawn SVG pictures used where a photo belongs make listings and content look fake.

**Fix:** Use a real photograph of the actual place, person, or product. If no real photo exists, show no image or an honest neutral placeholder that says so. Never draw a decorative scene in CSS, SVG, or canvas to stand in for a photo.

**Before:** Harbor Stays listings used illustrated gradient landscapes with circles for City apartment, Log cabin, and Lake house. **After:** Each listing showed a real photo of the apartment, cabin, or lake house.

### 22. Never use the sparkles icon

Sparkle and magic-wand icons on buttons and inputs mark an interface as AI-generated and promise magic instead of naming the action.

**Fix:** Remove the sparkle icon from buttons, inputs, empty states, and labels. Keep the plain action label, or name the AI action by what it does. Check icon imports for Sparkles, Wand, and similar glyphs.

**Before:** Postbox email actions Summarize, Improve, and Shorten each carried a sparkles icon. **After:** The same plain text buttons with no icon.

### 23. Write dates and numbers one way

Mixing date styles and number formats across rows looks careless and makes values hard to compare.

**Fix:** Pick one date format and one number format and use them in every row, column, and screen. Use an unambiguous locale-appropriate date such as "Jan 4, 2027". Use the same currency style, separators, decimal places, and unit placement everywhere. Right-align numeric columns.

**Before:** An orders table mixed "Jan 4, 2027", "01/05/27", "2027-01-06", "7th of January", and "Friday"; amounts mixed "$1,250.00", "980 USD", "$1.4k", "2310$", and "$ 615". **After:** Every date was "Jan 4, 2027" style and every amount was "$1,250.00" style.

### 24. Use color only for meaning

Giving each icon tile, avatar, or row its own decorative color adds noise and teaches users that color carries no information.

**Fix:** Keep icon tiles, avatars, rows, and surfaces neutral. Use color only when it means something: an exception or alert, the selected item, a destructive action, or a chart series. Neutral elements get neutral fills.

**Before:** The Plants list gave every row a differently colored icon tile: purple, teal, orange, blue, and magenta. **After:** Every icon tile was neutral grey, and only the "Water today" row carried a red badge.

### 25. Highlight rows on hover

Clickable rows that do not change on hover leave users unsure whether the whole row is interactive.

**Fix:** Give every clickable row a subtle neutral background on hover that covers the full row, with a pointer cursor. Add a visible keyboard focus style too. Do not signal interaction with a small underlined word only.

**Before:** Appointment rows had no hover state, and the pointer sat on a plain row. **After:** The hovered row filled light grey across its full width.

### 26. One primary button

Several solid high-contrast buttons in one place compete with each other and hide the main action.

**Fix:** Allow exactly one primary solid button per screen, dialog, or card footer, and give it to the main action. Style other actions as secondary light-fill or outline buttons, or as text buttons. Keep destructive styling for destructive actions.

**Before:** Download, Duplicate, and Send invoice were all solid black on the invoice screen. **After:** Download and Duplicate were light grey secondary buttons, and only Send invoice was solid black.

### 27. Delete AI words

Seamlessly, effortless, unlock, supercharge, elevate, game-changing, cutting-edge, next-level, revolutionize, empower, and streamline fill space without saying what the product does.

**Fix:** State what the feature is and what the user does, using plain nouns and verbs. Delete adverb and adjective padding: "Seamlessly plan the week" becomes "Plan the week". If a sentence could describe any product, rewrite it or remove it.

**Before:** "Seamlessly plan the week"; "Unlock effortless shift swaps" with "Staff trade shifts in a game-changing way"; "Supercharge your time off" with "Approve requests seamlessly from your phone"; "Elevate your payroll" with "Export hours with cutting-edge precision". **After:** "Plan the week"; "Shift swaps" with "Staff trade shifts"; "Time off" with "Approve requests from your phone"; "Payroll" with "Export hours".

### 28. Use fewer borders

Borders around a card, around each section, around each row, and around each value make a screen look boxed in and noisy.

**Fix:** Use one surface per card without nested boxes. Group items with whitespace, section headings, and light dividers only where a separator is needed. Remove borders from inner rows and value chips. Keep one level of outline at most.

**Before:** The account card had an outer border, bordered Plan and Last bill sections, bordered rows, and bordered value pills. **After:** Flat sections with the label at left and the value at right, with no boxes or row borders.

### 29. Keep every page the same width

When each tab or page sets its own content width, padding, or margins, moving between pages feels like switching apps.

**Fix:** Define one content container with a fixed maximum width and horizontal padding, and reuse it on every page and tab. Headers, page titles, lists, and footers share the same left and right edges. Compare page screenshots against the same vertical guides to confirm.

**Before:** Pinebank's Overview filled the card width, while Cards and Settings had narrower, differently shifted content columns. **After:** Every tab used the same content width and margins.

### 30. Align everything exactly

Labels, inputs, headings, and buttons placed on slightly different left edges or widths look sloppy even when the gap is small.

**Fix:** Put labels, inputs, buttons, and headings on one shared left edge and spacing grid. Give form fields the same width unless a field has a real reason to differ. Use one spacing scale for vertical gaps. Check with alignment guides or by inspecting offsets in code instead of nudging values by eye.

**Before:** On the New client form, the Company label and input were narrower and offset, Contact was indented further, Phone sat on another edge, and Add client started at a different x position. **After:** All labels and inputs shared one left edge and width, and the button aligned to that edge.

## How to apply the rules

When building a new screen, start with the plain version. Use real photos, neutral surfaces and rows, flat solid fills, monochrome icons without sparkles, plain nouns and verbs for labels and buttons, one dialog per task, one primary button per screen, two or three type sizes, one date and number format, consistent controls, one content width, exact alignment to one grid, reserved space for async content, full row targets with hover highlights, and skeletons shaped like the final content.

When reviewing an existing screen, run the rules in order as an audit:

1. Remove colored left borders from rows, cards, and alerts.
2. Delete helper text that restates labels or explains the obvious.
3. Flatten nested dialogs into one dialog or one confirmation.
4. Rename slogans and cute button labels to plain nouns and verbs.
5. Delete elements that do not help the current task, then look again and delete more.
6. Keep colored badges only on exception states.
7. Reserve final dimensions for images, lists, and loading states.
8. Make rows clickable when the row is the action, and drop repeated View buttons.
9. Compare familiar screens against real apps and match their order.
10. Replace mismatched loading placeholders with one skeleton that matches the content.
11. Remove glows and decorative gradients from cards, surfaces, and buttons.
12. Replace emoji icons with a consistent monochrome icon set.
13. Remove fake live dots and redundant "Live" pills from non-live items.
14. Delete eyebrow labels above headings.
15. Remove clunky or unnecessary scrollbars.
16. Rename generic Submit, OK, and Confirm buttons to specific verb-noun actions.
17. Consolidate arbitrary font sizes down to two or three deliberate sizes.
18. Strip unusual characters (`¶`, `§`, decorative em dashes, trailing ellipses) from UI copy.
19. Replace invented marketing numbers with real product data or remove them.
20. Standardize mixed controls for identical settings onto one reused component.
21. Replace drawn or illustrated fake photos with real photographs or no image.
22. Remove sparkles and magic-wand icons from buttons, inputs, and labels.
23. Unify dates and numbers onto one format throughout the interface.
24. Remove decorative color from icons, tiles, and rows, keeping color only for meaning.
25. Add a full-row hover and focus highlight to every clickable row.
26. Keep one primary solid button per screen or dialog.
27. Delete AI filler words and state what the feature does in plain words.
28. Remove nested borders and boxed rows, keeping at most one level of outline.
29. Set one content width and padding for every page and tab.
30. Align labels, inputs, headings, and buttons to one exact grid.

Report each finding as the rule number, the element that breaks it, and the specific change. After editing, recheck the same list on the changed screen.

## Checks before finishing

Run these checks on the changed screens and fix every failure.

**Layout**

- Every page and tab shares one content width, horizontal padding, and title left edge (rules 29 and 30).
- Labels, inputs, buttons, and section headings sit on one left edge, and form inputs share one width (rule 30).
- No colored left borders on rows, cards, alerts, or toasts (rule 1).
- Every image, list, and loading placeholder reserves its final dimensions, so loading causes no shift (rule 7).
- Loading skeletons match the final content shape, columns, and row count (rule 10).
- Cards use at most one level of border, with no boxed inner rows or value chips (rule 28).
- Lists fit their container without an awkward scrollbar (rule 15).

**Interaction and buttons**

- One primary solid button per screen, dialog, or card footer (rule 26).
- Whole-row actions make the full row the target, with a chevron, pointer cursor, hover fill, and keyboard focus style (rules 8 and 25).
- No modal opens another modal; any confirmation comes after the parent closes (rule 3).
- No fake live dots, decorative badges, or colored tiles without a real state to report (rules 6, 13, and 24).
- At most one icon set, all monochrome, with no emoji and no sparkles or magic-wand icons (rules 12 and 22).
- Identical settings use the same control component everywhere (rule 20).

**Color and type**

- No decorative glows or gradients on surfaces, cards, or buttons (rule 11).
- Color appears only for meaning: exceptions, selection, destructive actions, or chart series (rule 24).
- Two or three font sizes per screen, no eyebrow labels, and no unusual characters such as `¶` or `§` (rules 14, 17, and 18).
- Real numbers only; no invented customer counts, uptime percentages, or speed claims (rule 19).

**Content**

- No helper paragraphs that restate a label or explain the obvious (rule 2).
- Copy uses plain nouns and verbs, with no slogans and no AI filler words such as seamlessly, unlock, supercharge, elevate, or cutting-edge (rules 4 and 27).
- Buttons name the exact action, not Submit, OK, or Confirm (rule 16).
- Dates use one format and numbers use one format in every row and screen (rule 23).
- Photos are real photographs, not drawn shapes or gradient illustrations (rule 21).
- Every element on the screen helps the user finish the task; anything else has been removed (rule 5).
