# Data safety form: answers for Penwise

Play Console → **Policy and programs → App content → Data safety**.

## Overview questions
| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS everywhere) |
| Do you provide a way for users to request that their data is deleted? | **Yes**: in the app (Books → Account → Delete my account) and at `https://abdullahmuhy-pixel.github.io/Pdf-tools/delete-account.html` |

“Shared” means given to a third party for its own use. Supabase (storage) and Anthropic (AI) process data **on Penwise’s behalf** as service providers, which Play does **not** count as sharing. So answer **not shared** for those. The exception is **ads on the Free plan**: Google AdSense collects data for its own advertising purposes, so the ad-related rows below are marked **shared**. (The Android app shows web ads inside Chrome, not an ads SDK, but declare them anyway to be safe.)

## Data types
| Category → type | Collected? | Optional? | Processed ephemerally? | Purposes |
| --- | --- | --- | --- | --- |
| Personal info → **Email address** | Yes | Required for Books and the AI tools (not needed for the other Docs tools) | No | App functionality, Account management |
| Financial info → **Other financial info** (transactions, invoices, balances the user enters or imports) | Yes | Optional (only if Books is used) | No | App functionality |
| Photos and videos → **Photos** (receipt or statement photos the user chooses to read with AI) | Yes | Optional | **Yes** (sent to the AI to read, not stored) | App functionality |
| Files and docs → **Files and docs** (documents the user chooses to summarize, translate, have explained or read with AI) | Yes | Optional | **Yes** (sent to the AI for that request, not stored) | App functionality |
| App activity → **Other user-generated content** (typed or spoken commands, data-entry rows) | Yes | Optional | No (rows are stored; commands are not) | App functionality |
| App activity → **Other actions** (count of AI requests per workspace or account) | Yes | Required for AI features | No | App functionality (fair-use limits) |
| Financial info → **Purchase history** (plan, subscription reference, renewal date) | Yes | Optional (only when subscribing) | No | App functionality, Account management |
| Device or other IDs → **Device or other IDs** (ad cookies / identifiers used by Google AdSense on the Free plan) | Yes, **shared** with Google | Optional (only on the Free plan; removed by upgrading) | No | Advertising or marketing |
| App activity → **App interactions** (ad views and clicks, measured by Google AdSense on the Free plan) | Yes, **shared** with Google | Optional (Free plan) | No | Advertising or marketing, Analytics |

## Not collected
Location, contacts, calendar, SMS, call logs, health, messages, web browsing history, crash logs, diagnostics, and audio recordings (speech is turned into text by the phone’s or browser’s own speech service; Penwise receives only the text).

Documents in Penwise Docs stay on the device and are **not** collected, except a document the user sends to an AI tool for that one request (covered by “Files and docs” above).

## Security practices
- Data encrypted in transit: **Yes**
- Users can request data deletion: **Yes**
- Committed to Play Families policy: **No** (app is not for children)

## Ads declaration
Play Console → App content → **Ads**: “Yes, my app contains ads.” Ads are shown only on the Free plan, never inside documents, the reader/editor, contract screens, AI results or Books.
