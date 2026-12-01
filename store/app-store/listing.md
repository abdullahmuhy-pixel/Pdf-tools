# App Store listing: Penwise

App Store Connect → **Apps → + → New App**: platform iOS, name below, primary language English (U.S.),
bundle ID `com.abdullahmuhy.penwise`, SKU `penwise-ios`, full access.

## App information
| Field | Value |
| --- | --- |
| Name (21/30) | `Penwise: Docs & Books` |
| Subtitle (29/30) | `PDF scanner, AI & bookkeeping` |
| Primary category | Productivity |
| Secondary category | Business |
| Content rights | Does not contain third-party content |
| Age rating | 4+ (answer **None** to every question; “Unrestricted web access”: **No**) |
| Privacy policy URL | `https://abdullahmuhy-pixel.github.io/Pdf-tools/privacy.html` |
| Terms of use (EULA) | Linked at the end of the description below. App Information → License Agreement: keep Apple’s standard EULA (the Penwise terms refer to it) |
| Support URL | `https://github.com/abdullahmuhy-pixel/Pdf-tools/issues` (or your own site) |
| Marketing URL | `https://abdullahmuhy-pixel.github.io/Pdf-tools/` |

## Version page
**Promotional text (145/170)**
```
New: AI tools. Summarize any document, listen to it, translate it into 50+ languages, or get a contract explained in plain words before you sign.
```

**Keywords (99/100)**
```
pdf,scanner,sign,contract,summarize,translate,read aloud,ocr,invoice,receipt,bookkeeping,accounting
```

**Description (2642/4000)**
```
Penwise brings your documents and your books together in one app.

PENWISE DOCS: YOUR DOCUMENTS, ON YOUR PHONE
• Document scanner with automatic edge detection, perspective correction and clean black-and-white or colour filters
• PDF editor: fill in forms, sign, add text, images and stamps, and edit existing text
• Letterheads and letters: design a company letterhead or use yours, then write letters on it
• PDF reader with search, night mode, highlighter and pen
• 38 PDF tools: merge, split, compress, rotate, OCR, convert Word and images, watermark, page numbers, redact and more
• My Files keeps every scan and result in one place
Your documents are processed on your device and never uploaded, unless you choose an AI tool.

PENWISE AI: UNDERSTAND ANY DOCUMENT
• Summarize: get a short summary of any PDF, Word file, scan or photo, then listen to it or ask questions like “When is the deadline?”
• Read Aloud: listen to any document, with each sentence highlighted as it is read
• Contracts: get a contract explained in plain words before you sign, with risky clauses flagged, or draft a new one
• Translate: translate documents into more than 50 languages and save them as Word or PDF

PENWISE BOOKS: BOOKKEEPING WITH AI
• Bank statements: import the CSV from your bank, or let AI read a PDF or photo of the statement
• Invoices and receipts: snap them; AI reads the supplier, amount and tax and matches them to payments
• Type what happened: “I paid Shell $45 for fuel today” and Penwise shows the entry for you to confirm
• Reports: income statement, sales tax / VAT / GST estimate, unpaid invoices and a plain-English summary
• Every currency, with your own tax name and rate
• Workspaces for a household, shop, small business or company

PLANS
Penwise is free to use. Penwise Pro and Penwise Business are optional auto-renewing subscriptions:
• Pro: 150 AI requests a month, contract drafting, up to 3 Books workspaces
• Business: everything in Pro, 1,000 AI requests a month shared with your team, team members with roles, up to 25 workspaces
Payment is charged to your Apple ID at confirmation of purchase. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period; your account is charged for renewal within 24 hours before the end of the period. Manage or cancel in Settings → your name → Subscriptions.

Terms of use: https://abdullahmuhy-pixel.github.io/Pdf-tools/terms.html
Privacy policy: https://abdullahmuhy-pixel.github.io/Pdf-tools/privacy.html

Penwise is not a lawyer, accountant or tax advisor. AI results can be wrong; check important documents with a professional.
```

## Screenshots (in `screenshots/`)
| App Store size | Files | Pixels |
| --- | --- | --- |
| iPhone 6.9" display | `iphone-1-docs.png` … `iphone-6-voice.png` | 1320 × 2868 |
| iPad 13" display | `ipad-1-books.png` … `ipad-3-docs.png` | 2064 × 2752 |

App Store Connect scales these down for smaller devices. They use demo data (a sample US plumbing business).

## In-app purchases (App Store Connect → your app → Subscriptions)
Create one **subscription group** called `Penwise`, then four auto-renewable subscriptions with these **exact product IDs**:

| Product ID | Reference name | Duration | Price (US) | Level |
| --- | --- | --- | --- | --- |
| `penwise_business_yearly` | Business yearly | 1 year | $99.99 | 1 (highest) |
| `penwise_business_monthly` | Business monthly | 1 month | $9.99 | 2 |
| `penwise_pro_yearly` | Pro yearly | 1 year | $39.99 | 3 |
| `penwise_pro_monthly` | Pro monthly | 1 month | $3.99 | 4 |

Apple sets local prices for other countries automatically (you can change them). Each subscription needs a display
name, a description and a review screenshot (a screenshot of the plans screen works). Submit them together with the
first app version.

## App Review information
- **Sign-in required:** Yes. Create a review account first: open the app → Books → *Create an account* with an email
  you control (for example `appreview@…`), confirm it, then give it Pro with the SQL in `../payments-and-ads-setup.md`
  §4 so the reviewer can try every feature. Enter that email and password here.
- **Notes for the reviewer** (paste):
```
Penwise is a document app (PDF scanner, editor, reader and AI tools) with a bookkeeping part (Penwise Books).
All PDF tools work without an account. The AI tools (Summarize, Read Aloud for scans, Contracts, Translate) and
Penwise Books use a free account; the demo account above is already on the Pro plan.
Subscriptions (Pro, Business) are sold with In-App Purchase on iOS. Users who subscribed on another platform can sign
in and use their plan (multiplatform service, guideline 3.1.3(b)); the iOS app does not link to any outside purchase.
Account deletion: Books → Account (top right) → Delete my account, also reachable from Docs → Settings → Account.
The camera is used only for scanning documents; the microphone only when the user taps the microphone in Books.
```
