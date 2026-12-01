# Penwise

*Penwise* is a pen-and-paper office in one app. It has two parts: **Penwise Docs** (the PDF tools, reader and scanner, all running on your device) and **Penwise Books** (bookkeeping with AI and voice).

**A PDF editor, letterhead & letter writer, a PDF reader, a document scanner and 38 PDF tools in one HTML file — no uploads, no server, no account. Plus Penwise Books: AI and voice bookkeeping for households, shops and businesses.**

Everything runs in your browser. Your files never leave your device.

🔗 **[abdullahmuhy-pixel.github.io/Pdf-tools](https://abdullahmuhy-pixel.github.io/Pdf-tools)**

---

## Highlights

### ✏️ PDF Editor (Edit · Fill & Sign · Annotate · Pages)
- **Fill forms right on the page** — text boxes, multi-line fields, checkboxes, radio buttons, drop-downs and signature fields. Values are saved into the real PDF form fields, with an option to flatten
- **Signatures** — draw (smooth, pressure-aware), type in 4 handwriting styles, or upload a photo (background removed automatically). Up to 8 signatures are remembered on the device
- **Edit existing text** — tap a line to change it; the original font style, size and colours are matched
- **Add** text boxes (font, size, bold/italic, colour), images, white-out, boxes, circles, lines, arrows, ticks, crosses, dots, today's date and stamps (Approved, Paid, Draft…)
- Everything can be selected, moved, resized, recoloured, duplicated and deleted, with full **undo / redo**
- **Pages** — rotate, insert blank, duplicate, move up/down, extract or delete pages
- Works on rotated pages; keyboard shortcuts on desktop (Ctrl+Z/Y/S/D, Delete, arrow keys)

### 🏢 Letterheads & Letters
- **Design a letterhead** for any business: 6 styles (Classic, Modern, Bold band, Minimal, Sidebar, Elegant), logo (white backgrounds removed automatically), company name, tagline, address, phone, email, website, registration/VAT footer, brand colour and font — with a live preview
- **Upload a ready-made letterhead** (image or PDF). Full-page or header-only (with optional footer image); the writing area is **detected automatically** and can be fine-tuned
- **Write letters** on any letterhead: date, reference, recipient, greeting, bold subject line, body (justify option), closing, saved signature, name and title, enclosures. Long letters flow onto more pages with page numbers; letterhead on every page or the first page only
- Letters are saved as PDFs in My Files and **can be re-opened and edited any time** — or finished in the PDF editor
- Blank letterhead page in the PDF editor, or download the letterhead itself as a PDF

### 📖 PDF Reader
- Smooth continuous scrolling that stays fast on long documents (pages render only when near the screen)
- Pinch, Ctrl + scroll or double-tap to zoom; fit-to-width
- Search with highlighted matches and next/previous
- Page thumbnails and table of contents (outline)
- Day, sepia and night reading modes
- Selectable, copyable text
- Remembers the page you were on
- Opens password-protected PDFs
- **Annotate:** highlighter, pen and eraser — all saved into the PDF
- Share, download, print and document info

### 📷 Document Scanner
- Full-screen camera with live document-edge detection
- Auto-capture when the document is steady, flash/torch, single or batch mode
- Import photos from the gallery (auto-detected too)
- Drag the 4 corners or the edges, with a magnifier, to fine-tune the crop
- Perspective correction straightens skewed photos
- Filters: **Magic colour** (removes shadows), Lighten, Grayscale, **Black & white** (adaptive threshold)
- Rotate, reorder and delete pages; apply a filter to all pages
- Save as PDF (fit image, A4 or Letter) or JPG

### ✨ AI tools (Summarize · Read Aloud · Contracts · Translate)
- **Summarize:** a PDF, Word file, text, scan or photo → short, medium or detailed summary in any language, with action points; listen to it, save it as PDF/Word, or ask questions about the document
- **Read Aloud:** listen to any document with the device's own voices (free, private, offline); the current sentence is highlighted, tap any sentence to jump, change speed and voice. Scans and photos are read by AI first
- **Contracts:** *Explain* a contract before signing (money, dates, how to end it, risky clauses flagged Serious / Careful / Normal, questions to ask) or *Draft* one (service, employment, rental, NDA, sale, vehicle, loan, consulting, partnership or custom) for any country, then edit and save it
- **Translate:** documents into 50+ languages (long documents in parts), save as Word or PDF (any script, including Arabic and Chinese), or listen to the translation
- Uses the same free Penwise account as Books. Only the chosen document is sent

### 📱 Apps
- **Android** (Google Play): Trusted Web Activity in `android/`, built by `.github/workflows/android.yml`
- **iPhone and iPad** (App Store): Capacitor app in `ios-app/` with StoreKit purchases, built and uploaded by `.github/workflows/ios.yml`. Setup: [ios-app/README.md](ios-app/README.md), listing: [store/app-store/listing.md](store/app-store/listing.md)

### 💳 Plans
- **Free** (with a few ads): all PDF tools, read aloud, 10 AI requests a month, 1 Books workspace
- **Pro** ($3.99/month or $39.99/year): no ads, 150 AI requests, contract drafting, 3 workspaces
- **Business** ($9.99/month or $99.99/year): 1,000 AI requests shared with the team, team invites, 25 workspaces
- Limits are enforced on the server (`bookdesk-ai`, `bd_create_org`, invite policy); payments through Google Play Billing (Android app), the App Store (iPhone app) or Paystack (website) via `penwise-billing` / `penwise-paystack`. Shared client code: `penwise.js`. Setup: [store/payments-and-ads-setup.md](store/payments-and-ads-setup.md)

### 📒 Penwise Books — `books.html`
- **Bank statements:** import the bank's CSV, or let AI read a PDF or photo of the statement (opening + transactions must equal the closing balance)
- **Invoices & receipts:** AI reads supplier, number, total and tax, flags each one for checking, skips ones already captured and matches them to bank payments
- **Scan → books:** in My Files, any scan or PDF has **Add to Books**, and Books can pick straight from My Files
- **Rules** remember which account a supplier goes to; **reconcile** to the cent, with checks for gaps in the running balance, duplicates and uncategorised lines
- **Reports:** income statement (or money in/out for households), tax estimate (VAT, GST or sales tax), unpaid invoices, AI-written plain-English summary; CSV exports for Xero and Sage
- **Any currency:** each workspace picks its own currency (US dollars by default in the US, any ISO currency elsewhere) and its own tax name and rate
- **Voice or typed commands:** "I paid Shell $45 for fuel today", "Invoice Maria Lopez $250 for repairs due in 30 days", "How much did we spend on fuel this month?" — changes are shown for confirmation first
- **Workspaces & teams:** personal, small business, shop or company; invite people as Admin, Bookkeeper or View only

Unlike Penwise Docs, Penwise Books uses an online account (Supabase) so books can be shared and used on any device. AI runs on the server through the `bookdesk-ai` edge function; documents are sent only when the user chooses to read them. Backend files: [`bookdesk/`](bookdesk/).

### 📁 My Files
- Every scan, opened PDF and tool result is kept on the device (IndexedDB)
- Thumbnails, search, sort, filter by type
- Rename, duplicate, share, download, delete; multi-select to merge, share or delete
- Send any file straight into another tool, or pick from My Files inside any tool

---

## Tools

| Category | Tools |
|---|---|
| **Scan** | Document Scanner, QR Code (create/read), Enhance Image, Business Card, Study Cards |
| **View & Edit** | PDF Reader, Edit PDF, Fill & Sign, Letterhead & Letters, Signature, Fill Forms, Watermark, Page Numbers, Header & Footer, Edit Metadata |
| **Convert** | Create PDF, Image → PDF, Text → PDF, HTML → PDF, Word → PDF, PDF → JPG, PDF → Text, PDF → Word, OCR |
| **Organize** | Merge, Split, Organize pages, Rotate, Delete pages, Insert page, Crop, Resize pages |
| **Optimize** | Compress, Grayscale, Flatten, Extract images |
| **Security** | Unlock PDF (remove password), Redact |

---

## Features

- ✅ **Private** — no uploads, no tracking, no cookies, no ads
- ✅ **Works offline** after the first visit
- ✅ **Installable PWA** — add to home screen on Android, iOS or desktop; can open PDFs from the OS ("Open with")
- ✅ **Phone-first** — bottom navigation, sheets, touch gestures, and the back button works
- ✅ **Light, dark or automatic theme**
- ✅ **Open source** — MIT licence

---

## Libraries used

| Library | Purpose |
|---------|---------|
| [pdf-lib](https://pdf-lib.js.org/) | PDF creation and editing |
| [PDF.js](https://mozilla.github.io/pdf.js/) | Rendering, text layer and search |
| [Mammoth.js](https://github.com/mwilliamson/mammoth.js) | DOCX to HTML |
| [Tesseract.js](https://tesseract.projectnaptha.com/) | OCR |
| [docx](https://docx.js.org/) | PDF to Word |
| [qrcode](https://github.com/soldair/node-qrcode) / [jsQR](https://github.com/cozmo/jsQR) | QR codes |

The scanner's edge detection, perspective correction and filters are written from scratch in plain JavaScript (no OpenCV), so the app stays a single file.

---

## Deploy your own

### GitHub Pages (recommended)
1. Fork this repo
2. Go to **Settings → Pages**
3. Source: **Deploy from branch → main → / (root)**
4. Your site will be live at `https://yourusername.github.io/pdf-tools`

### Local use
Open `index.html` in a modern browser. (The camera and offline mode need `https://` or `localhost`.)

---

## Licence

MIT — free to use, modify, and distribute.
