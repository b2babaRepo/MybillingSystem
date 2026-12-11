# Marg ERP hands-on check: clothes shop features

## Was a hands-on check possible?

### Takeaway
No. The hands-on Marg check was not possible in this session. Marg is installed and running, but the computer-use tool could not get access to its window, so nothing was observed on screen.

### Cited Findings
- C:\MARGERP exists, and three `margwin` processes are running. Their window title is "MARG ERP AI+|Silver|Ver-12-11-2026|LIC-TRIAL|...|OWBUSY-oWN BUSINES SYSTEM 2026-2027". So the OWBUSY test company is already open. — local process check (PowerShell Get-Process)
- computer-use request_access returned "doesn't match any installed or running application" for the names "margwin", "Marg ERP 9+" and "MARG ERP AI+". Marg is not in the Start-menu app list that the tool resolves names against. — computer-use tool output

### Inferences
- Marg was probably installed without a Start-menu shortcut that the resolver can see. Adding a Start-menu shortcut named for example "Marg ERP" might let access be granted next time. Another option is for the user to say the exact Start-menu name.

### Gaps
- None of these were observed: item master (size, colour, design, article, size-colour matrix), MRP or rate by size, HSN and GST 5%/18% switching by price, barcode label setup, sale bill entry with sizes, sale return or exchange, schemes and discounts, salesperson field, stock ageing, size/colour reports.
- No test data was entered and nothing was changed in Marg.
