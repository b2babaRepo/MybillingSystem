# Email Password Reset Best Practices (ASP.NET Core + Postgres, India SMB SaaS)

## OWASP guidance: tokens, hashing, expiry, single use, rate limits, enumeration, sessions, notification

### Takeaway
OWASP's Forgot Password Cheat Sheet asks for: a random token from a cryptographic RNG, tied to one user, stored securely, short-lived and single use; reset requests rate-limited without locking the account; the same response whether or not the account exists; sessions ended after the reset; and a notification email afterwards.

### Cited Findings
- **Generation and storage:** Generate tokens with a cryptographically secure RNG, long enough to resist brute force, linked to one user, and stored securely following the Password Storage Cheat Sheet. JWTs are possible but add their own risks. — [OWASP Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **Expiry and single use:** Tokens and codes should expire after a suitable period and be invalidated once used. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **Rate limiting:** Rate-limit reset requests per account to stop email or SMS flooding, and consider a CAPTCHA. Don't lock accounts because of forgot-password activity, since that becomes a denial-of-service lever. Also rate-limit attempts to use URL tokens. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **No user enumeration:** Return the same message whether or not the account exists, and keep response times consistent (send asynchronously, or run the same code path either way). — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **Reset links (URL tokens):** Never build the reset URL from the Host header. Hard-code the domain or check it against an allow-list, and use HTTPS. Set `Referrer-Policy: no-referrer` on the reset page. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **Reset codes (PINs):** Use 6–12 digit numeric PINs sent over a side channel. Spacing the digits makes them easier to read. Once a PIN is entered, issue a limited session that can only set a new password. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **Sessions:** After a reset, either offer to end other sessions or end them automatically. When recovering a compromised account, invalidate all sessions and any outstanding reset tokens. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **Notification:** Send a confirmation email after the password changes, never containing the password itself. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- **NIST SP 800-63B rev 4:**
  - Out-of-band secrets must be at least 6 decimal digits and are invalid if not completed within 10 minutes (§3.1.3.2). — [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
  - They need rate limiting if under 64 bits of entropy, and issuing a new secret must not reset the failed-attempt count (§3.1.3.2). — [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
  - Consecutive failures are capped at no more than 100 (§3.2.2). — [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
- **NIST on email:** Email must not be used for out-of-band *authentication*, but codes that confirm an email address or serve as recovery codes are explicitly excluded from that ban (§3.1.3.1). Look-up/recovery secrets must be at least 6 digits and usable only once (§3.1.2). — [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)

### Inferences
- **Concrete design for the custom approach (built on the cited rules):** table `password_reset_tokens(id, user_id, token_hash bytea, purpose, created_at, expires_at, used_at, attempts, request_ip)`.
  - Generate 32 random bytes with `RandomNumberGenerator.GetBytes(32)`, encode them Base64Url for the link, and store only SHA-256(token). Unlike passwords, a fast hash is fine for high-entropy tokens.
  - Expiry: 15–30 min for a link, 10 min for a 6-digit code (matching NIST).
  - On use, mark it used in the same transaction, delete the user's other outstanding tokens, and bump a per-user `security_stamp`/token version so existing JWTs or cookies are rejected.
  - Rate-limit with ASP.NET Core `RateLimiter` per IP and per identifier, roughly 3–5 requests per hour.
- For 6-digit codes the entropy is only about 20 bits, so cap verification attempts per code (around 5) and per account; don't rely on expiry alone.

### Gaps
- OWASP doesn't name a specific expiry duration; the 15–30 min link window above is common practice, not a cited figure.
- I didn't read the NIST §4.2 account-recovery notification text (the page was truncated).

## Link vs 6-digit code; mobile; email verification

### Takeaway
Both are acceptable. A 6-digit code works better for a mobile/PWA flow where the email app and the browser differ, because it avoids in-app-browser and session-handoff problems. A link is easier on desktop. A hybrid email (code plus link) is a reasonable choice.

### Cited Findings
- OWASP endorses both URL tokens and 6–12 digit PINs, with a limited "set new password" session after the PIN is entered. — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- NIST treats email confirmation codes and recovery codes as permitted, not as banned email OOB authentication. — [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
- Microsoft notes that turning on required confirmation for a site that already has users locks those users out. Its workarounds are to mark existing users as confirmed or to batch-send confirmation emails. — [Microsoft Learn: Account confirmation and password recovery](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/accconfirm)
- Microsoft's sample disables provider click-tracking on these emails, which keeps tracking redirects from rewriting the token links. — [Microsoft Learn](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/accconfirm)

### Inferences
- **Email as an optional add-on:** Make email an optional "recovery email" added in Profile, verified with a 6-digit code before it can be used for reset. Never send a reset to an unverified address, because a typo would hand the account to whoever owns that address.
- **Existing users:** Don't force verification on them; treat accounts with no verified email as "no email reset available".
- **Localisation:** Localise the emails (Hindi and Gujarati, since the app already has those languages).

### Gaps
- I found no authoritative UX study comparing links and codes on Indian mobile users.

## Fallbacks for users without email (SMS/WhatsApp OTP, admin-assisted)

### Takeaway
Indian khata apps such as OkCredit have no passwords at all: sign-in and recovery are a mobile-number OTP. For phone-number users, phone OTP (SMS or WhatsApp) is the natural reset channel, and admin-assisted reset is the last resort.

### Cited Findings
- **OkCredit:** Only the registered mobile number plus instant OTP can log in. — [OkCredit FAQ](https://okcredit.in/faq)
- OkCredit data is backed up against the phone-number account and recovered on a new device by OTP. — [OkCredit App Store](https://apps.apple.com/in/app/okcredit-udhar-bahi-khata/id1488748286)
- **PhonePe:** Suggests the OTP login option when the password is forgotten. — [PhonePe help](https://cms.phonepe.com/en/myhelp/onboarding-faqs/what-if-i-am-unable-login-or-register/i-am-trying-login-my-existing-account/password-related-issues)
- **IndiaMART:** Offers "OTP on Email" login as an alternative. — [IndiaMART help](https://help.indiamart.com/?p=39998)

### Inferences
- **Recommended channel order:**
  1. Verified email (code or link).
  2. SMS/WhatsApp OTP to the verified phone. Cost and DLT registration apply to SMS in India.
  3. Admin-assisted reset: the platform admin or shop owner issues a one-time temporary password or reset link and must verify identity out-of-band. Log it in the audit trail, force a password change at next login, and notify the user.
- Staff accounts under a shop owner can be reset by the owner. That is a common SMB pattern but not cited here.

### Gaps
- No Khatabook, Vyapar or Zoho recovery docs turned up in the search, so their flows are unverified.
- SMS DLT and WhatsApp template costs were not researched.

## Email providers (pricing, India, DNS, .NET)

### Takeaway
On cost, Amazon SES ($0.10/1k, Mumbai region available) and ZeptoMail (Zoho, Indian company, about $2–2.50 per 10k credit) are cheapest. Brevo (300/day free) and Resend (3,000/month free) have the most usable free tiers for a small app. SendGrid no longer has a free plan, and Postmark's free tier is tiny.

### Cited Findings
- **Amazon SES:**
  - $0.10 per 1,000 outbound emails. — [AWS SES pricing](https://aws.amazon.com/ses/pricing/)
  - The free tier was 3,000/month for 12 months. An AWS blog says the SES-specific free tier ended for new customers on 21 July 2026, but I couldn't confirm that date elsewhere. New AWS accounts may get up to $200 in credits instead. — [AWS Messaging Blog](https://aws.amazon.com/blogs/messaging-and-targeting/introducing-amazon-simple-email-service-ses-pricing-plans/); [AWS SES pricing](https://aws.amazon.com/ses/pricing/)
- **Zoho ZeptoMail:**
  - Pay-as-you-go credits, each covering 10,000 emails and valid 6 months; the first credit is free. — [ZeptoMail pricing](https://www.zoho.com/zeptomail/pricing.html)
  - Third parties list $2–$2.50 per credit; I found no official INR price. — [G2](https://www.g2.com/products/zoho-zeptomail/pricing); [Capterra India](https://www.capterra.in/software/1018886/zeptomail)
- **Resend:** Free tier of 3,000/month with a 100/day cap and 1 domain; about $20/month for 50k. — [devtoolpicks 2026](https://devtoolpicks.com/blog/resend-vs-postmark-vs-mailgun-solo-developers-2026) (third-party)
- **Brevo:** Free at 300 emails/day. — [Courier compare](https://www.courier.com/integrations/compare/brevo-vs-resend) (third-party)
- **Postmark:** Free developer tier of 100/month; from $15/month for 10k. — [devtoolpicks](https://devtoolpicks.com/blog/resend-vs-postmark-vs-mailgun-solo-developers-2026) (third-party)
- **SendGrid:**
  - Free plans retired from 28 May 2025; new accounts now get a 60-day trial at 100/day. — [Twilio changelog](https://www.twilio.com/en-us/changelog/changes-coming-to-sendgrid-s-free-plans)
  - Essentials costs $19.95/month for 50k. — [Twilio pricing](https://www.twilio.com/en-us/pricing/email-api)
- Microsoft recommends an email service over raw SMTP, because SMTP is hard to secure and keep out of spam. — [Microsoft Learn](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/accconfirm)

### Inferences
- **Provider recommendation:** Start with ZeptoMail (India-based, transactional-only, cheap, free first credit) or Brevo free. Use SES Mumbai if already on AWS, keeping in mind SES starts in sandbox and needs a production-access request.
- **Integration:** Hide the provider behind an `IEmailSender`-style interface. Every provider offers SMTP, so MailKit gives portability; use a provider SDK or HTTP API if you need webhooks.
- **DNS:** Publish SPF, DKIM (provider CNAME/TXT records) and DMARC (start at `p=none` with rua reports, then move to quarantine) on a sending subdomain, for example `mail.yourdomain`. Gmail and Yahoo bulk-sender rules made these effectively mandatory. This is general knowledge and not fetched here.
- **Click tracking:** Disable it for reset emails.

### Gaps
- Exact India inbox-placement data by provider was not found.
- Resend, Brevo and Postmark pricing comes from third-party pages, not vendor pages.
- Whether ZeptoMail and SES pricing is quoted in INR, and whether GST applies, is unverified.

## ASP.NET Core Identity built-in tokens vs custom

### Takeaway
Identity's `GeneratePasswordResetTokenAsync`/`ResetPasswordAsync` produce stateless Data Protection tokens with a 1-day default lifespan, which you can configure. They are effectively invalidated by the security stamp changing, but are not strictly single-use or stored. If the app doesn't already use Identity (it appears to have custom auth), a small custom hashed-token table is simpler and meets OWASP more directly.

### Cited Findings
- The built-in Identity user tokens default to a 1-day timeout; `DataProtectionTokenProviderOptions.TokenLifespan` changes it, for example to 3 hours. A custom provider can set a separate lifespan per token type. — [Microsoft Learn](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/accconfirm)
- Identity provides `GenerateEmailConfirmationTokenAsync`, `RequireConfirmedEmail` and `IEmailSender` hooks. — [Microsoft Learn](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/accconfirm)

### Inferences
- **If you use Identity's tokens:**
  - Shorten the lifespan to 15–60 min.
  - Rely on the SecurityStamp rotation on reset. That makes the token effectively single use and lets you invalidate cookies via `SecurityStampValidator`, but JWT-based APIs need their own version check.
  - Base64Url-encode the token in the link.
- Identity also has a 6-digit `EmailTokenProvider` (TOTP-based) suited to code-style resets. This is from general knowledge and should be checked against the API docs.
- **If you build it custom:** follow the design in section 1 (hashed token, `used_at`, attempt cap, token version bump, notification email).

### Gaps
- I didn't confirm from docs how the SecurityStamp interacts with reset tokens; that comes from framework source knowledge.
- I didn't check whether this codebase uses Identity.
