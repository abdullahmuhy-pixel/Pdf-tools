# Penwise: switching on payments and ads

The app side is done. Plans, limits, the upgrade screen, Google Play billing, App Store billing (for the iPhone app),
website checkout and ad spaces are all built. Each needs an account that only you can open. Until then:

| Not set up yet | What users see |
| --- | --- |
| Google Play subscriptions | The upgrade screen in the Android app shows an error when someone taps *Get Pro* |
| App Store subscriptions | The iPhone app shows an error when someone taps *Get Pro* |
| Paystack | On the website, *Get Pro* says “coming soon, subscribe in the Google Play app” |
| AdSense | Free users see a small “Penwise Pro: no ads” card where the ads will go |

Limits (10 / 150 / 1,000 AI requests, 1 / 3 / 25 workspaces, team invites on Business, contract drafting on Pro) work now.

---

## 1. Google Play subscriptions (Android app)

1. Play Console → your app → **Monetize → Products → Subscriptions → Create subscription**. Create four, each with
   one auto-renewing base plan:

   | Product ID | Base plan | Price |
   | --- | --- | --- |
   | `penwise_pro_monthly` | Monthly | $3.99 |
   | `penwise_pro_yearly` | Yearly | $39.99 |
   | `penwise_business_monthly` | Monthly | $9.99 |
   | `penwise_business_yearly` | Yearly | $99.99 |

   Play fills in local prices for other countries; change any you like (for example lower prices for South Africa,
   Nigeria or India).
2. Let the server check purchases:
   - Google Cloud Console → create a project (or use one) → **APIs & Services → enable “Google Play Android Developer API”**.
   - **IAM → Service accounts → Create**, then **Keys → Add key → JSON**. Download the file.
   - Play Console → **Users and permissions → Invite new user** → the service account’s email →
     permissions **View financial data** and **Manage orders and subscriptions**.
3. Supabase → project **Ace** → **Edge Functions → Secrets** → add:
   - `GOOGLE_PLAY_SERVICE_ACCOUNT` = the whole JSON file contents
   - `PLAY_PACKAGE_NAME` = `com.abdullahmuhy.penwise`
4. Build a new Android version with the GitHub workflow (Play Billing is now switched on in `android/twa-manifest.json`).
5. Test with a **licence tester** account (Play Console → Settings → License testing) so test purchases are free.

## 2. Website payments (Paystack)

Paystack works for businesses in South Africa, Nigeria, Ghana, Kenya and Côte d’Ivoire.

1. Create a Paystack account and finish the business verification.
2. Paystack Dashboard → **Plans → Create plan** four times (same names, prices and intervals as the table above).
   Copy each **plan code** (`PLN_...`).
3. Supabase → Edge Functions → Secrets:
   - `PAYSTACK_SECRET_KEY` = your live secret key (`sk_live_...`); use `sk_test_...` first to test
   - `PAYSTACK_PLAN_PRO_MONTHLY`, `PAYSTACK_PLAN_PRO_YEARLY`, `PAYSTACK_PLAN_BUSINESS_MONTHLY`, `PAYSTACK_PLAN_BUSINESS_YEARLY` = the plan codes
4. Paystack → **Settings → API Keys & Webhooks → Webhook URL**:
   `https://xovychuglovhvdapbmvu.supabase.co/functions/v1/penwise-paystack`

The website then shows *Get Pro* checkout, card payments renew automatically, and *Manage or cancel subscription*
opens Paystack’s own page.
Paystack charges in the plan’s currency (for a South African account usually rand); set the plan amounts to match the
dollar prices, or change `webPrices` / `webCurrency` at the top of `penwise.js` to show your currency.

## 2b. App Store subscriptions (iPhone app)

Create the same four product IDs as auto-renewable subscriptions in one group, and add the In-App Purchase key
secrets in Supabase. Step by step: `ios-app/README.md` (steps 5 and 6) and `store/app-store/listing.md`.

## 3. Ads (Google AdSense)

1. Sign up at adsense.google.com with the site `abdullahmuhy-pixel.github.io` (AdSense needs a site you control; a
   custom domain such as penwise.app is easier to get approved).
2. After approval: **Ads → By ad unit → Display ads** → create three units: *Home*, *Tools*, *Done*.
3. Put the IDs in `penwise.js` (top of the file):
   ```js
   adsenseClient: 'ca-pub-XXXXXXXXXXXXXXXX',
   adSlots: { home: '1111111111', tools: '2222222222', done: '3333333333' },
   ```
4. AdSense → **Privacy & messaging** → create a **European regulations (GDPR) message** and a **US states message**
   so visitors from those regions are asked for consent, as the privacy policy says.
5. Add an `ads.txt` file at the root of the site with the line AdSense gives you.

Ads only appear for Free users, and only on Home, All tools and the “Done!” screen. Never in documents, the
reader or editor, contract screens, AI results or Books. The iPhone app shows the Penwise Pro card instead of ads.

## 4. Giving someone a plan by hand

Supabase → SQL editor:
```sql
insert into public.bd_plans(user_id, plan, source, expires_at)
select id, 'pro', 'manual', now() + interval '1 year' from auth.users where email = 'friend@example.com'
on conflict (user_id) do update set plan = excluded.plan, source = 'manual', expires_at = excluded.expires_at;
```
