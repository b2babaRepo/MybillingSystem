# Portal helper

A small Windows program on the dealer's PC that fills the month's sales into a company's distributor portal
(Diversey eBizWiz first), using the shop's data from the app. The full plan is in
`reports/Diversey portal autofill helper plan.md`.

- `src/GroceryKhata.Helper.Core`: the vault (DPAPI, this Windows user only), settings, the server client, and the log.
- `src/GroceryKhata.Helper`: the window (WinForms), with Velopack start-up and the update check.
- `tests/GroceryKhata.Helper.Tests`: tests for the core.

Build and test: `dotnet test GroceryKhata.Helper.slnx`. Make an installer: `./pack.ps1 -Version 0.1.0`.

What stays on the PC: the portal user and password (or none, with "Type it myself every time") and the helper key,
each a separate DPAPI file under `%LocalAppData%\GroceryKhata\PortalHelper\secrets`. The server only ever gets the
pairing code and, later, the helper key; never the portal password. Logs hold only step names, IDs and counts, and
are deleted after 14 days.
