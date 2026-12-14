# UsualPlate docs

UsualPlate is a SaaS restaurant ordering system for Pakistan: QR menu, meal preferences, add person, bill split, kitchen screen and POS, sold to restaurants on a monthly subscription.

This repository holds the documents and the clickable prototype only. Product development happens in a separate repository.

## Contents

| Path | What it is |
| --- | --- |
| [docs/business-document.md](docs/business-document.md) | Business document (Roman Urdu). Live version: https://claude.ai/artifact/8pA4RdVy6LMyoLHZVLG6gM |
| [docs/pitch-deck/UsualPlate-pitch-deck.pdf](docs/pitch-deck/UsualPlate-pitch-deck.pdf) | Pitch deck, 14 slides (English). Live version: https://claude.ai/artifact/PGCt5k5PFZLSpDHHVNmCpL |
| `docs/pitch-deck/source/` | Deck source: one HTML file per slide, plus `deck.css` and `deck.json` |
| [prototype/](prototype/) | Customer mobile prototype, plain HTML, CSS and JavaScript |

## Customer prototype

After scanning the table QR code the customer lands on a home page with six cards: Live Order, Call Waiter (with a reason), Order Status, Games (Tic Tac Toe against the computer, two players on one phone, or another table by invite; open `index.html?table=3` in a second tab to try it), Rewards (points by mobile number) and Review Us (low ratings go to the manager first). Live Order covers name, meal preferences, a menu sorted for each person, dish customisation, add person, order status with the kitchen ticket, and the bill split (own order or equal, cash 16% or card 8% tax).

Online (private, open while signed in to claude.ai): https://claude.ai/artifact/1zrYtc4ykHfganoh2MQKXh

Or open `prototype/index.html` in a browser, or serve the folder:

```powershell
cd prototype
python server.py
```

Then open http://localhost:8765 on a phone on the same Wi-Fi, or in a browser at phone width.

- **Staff screens:** `kitchen.html` (kitchen display), `pos.html` (UsualPlate POS portal, built for desktop with a sidebar and usable on phones; dine-in floor with table assignments, takeaway and delivery, add-ons and notes, discounts, service charge, split payments, receipts, refunds, dashboard, cash closing), `admin.html` (super admin: every restaurant's POS figures and activity, POS on/off) and `manager.html` (today's sales, customer preferences, menu with prices and sold-out switch, table QR codes, staff, tax rates). Staff sign in with email and password, then a 6-digit Google Authenticator code; the first sign-in shows a QR code to scan into the app (the demo has a "Skip for this demo" link). Demo accounts, all with password `demo1234`: `owner@`, `manager@`, `floor@`, `waiter@`, `waiter2@`, `cashier@` + `khyber.test` (Khyber Koyla Karahi), the same without `waiter2@` + `grillhouse.test` (Lahore Grill House), and `admin@usualplate.test` (super admin). These are prototype accounts only. Owners and managers also get a Menu module (add, edit, remove dishes and categories, sold out) and a Staff & HR module (staff accounts, attendance, payroll estimate); the super admin has both for every restaurant. Lists have date filters. The customer's phone plays a tone when the kitchen moves their order along. With `server.py` running, each restaurant's data is kept apart and the server refuses what a role may not do. An order placed on any phone shows up on the kitchen screen and POS on other devices within a couple of seconds, and the customer sees the kitchen's progress. Opened as plain files or through the claude.ai link, screens only share orders inside one browser.
- **Themes:** the palette button at the top switches between Desi Classic, Modern Cafe and Night Grill.
- **Demo shortcuts:** `?demo=menu`, `?demo=cart`, `?demo=status` or `?demo=bill` load a table of three (Ali, Sara with a nut allergy, Hamza vegetarian). Add `&theme=night`, `&pay=card` or `&split=equal`.
- **Tested** at 320, 375 and 430 px wide: no sideways scrolling, and every button is at least 44 px tall.

"Khyber Koyla Karahi" is the restaurant this demo is prepared for; the dish photos and prices come from its printed menu.

## Contact

| Name | WhatsApp |
| --- | --- |
| Nofel Shahzad | 0334 4381533 |
| Ahmad Ishaq | 0317 4485314 |
| Haziq Nadeem | 0334 4190427 |
