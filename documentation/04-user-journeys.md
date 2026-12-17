# 04 — User Journeys

## Journey 1: Personal Onboarding & First Subscription Intelligence (Aarav)
1. **Landing Page:** Arrives at SubTrack dark-first landing page with interactive 3D Subscription Orb and floating service cards. Clicks **Start Free** or **Launch Live Demo**.
2. **Authentication:** Registers or enters Personal Demo Workspace (`INR ₹` default).
3. **Add Subscriptions / Import CSV:**
   - Adds `Netflix Premium (₹649/mo)` manually via validated slide-over form, OR uploads a bank statement CSV where SubTrack detects recurring charges (`Spotify ₹119/mo`, `Google One ₹650/mo`, `Dropbox Plus ₹990/mo`).
4. **Dashboard & Health Score:**
   - Sees monthly spend, annual projection, and a **Health Score of 74/100** flagging two overlapping cloud storage subscriptions (`Google One` + `Dropbox Plus`).
5. **Action & Forecast:**
   - Cancels or pauses `Dropbox Plus` directly from Subscriptions; watches Monthly Spend, Annual Forecast, and Health Score recalculate immediately.
   - Exports upcoming renewals to Google/Apple Calendar via `.ics`.

---

## Journey 2: Price Hike & AI Financial Assistant Inquiry (Riya)
1. **Price Alert:** Opens **Spending Intelligence** and sees a warning badge on `Adobe Creative Cloud` (`₹4,230 → ₹4,990/mo`, `+18.0%`, `+₹9,120/yr` impact).
2. **Multi-Currency Check:** Switches currency lens between `INR (₹)` and `USD ($)` to verify mixed-currency freelance stack (`Figma $15/mo`, `Linear $8/mo`, `JioFiber ₹999/mo`).
3. **AI Financial Assistant:**
   - Asks: *"How much can I save if I cancel unused services?"*
   - Assistant executes `calculate_savings_opportunities` and `detect_overlapping_services`, returning exact savings breakdown (`₹11,880/yr` from cloud overlap + dormant trial) with tool provenance badges.

---

## Journey 3: Business SaaS Waste Audit & License Reclamation (Vikram — VP Finance)
1. **Environment Switch:** Toggles workspace header from **Personal** to **Business SaaS (Acme Fintech Pvt Ltd)**.
2. **Business Dashboard:** Views ₹3.42L/mo SaaS run-rate across 5 departments, 140 total seats, 21 unused seats (`15%` waste), and ₹4.1L/yr recoverable savings.
3. **License Management:**
   - Opens **SaaS Licenses**, sees `Figma Organization` (20 total / 14 assigned / 6 unused) and `Microsoft 365` (50 / 42 / 8 unused).
   - Inspects **Employees** filtered by *"Dormant > 30 days"* (authorized SSO sync timestamp), unassigns 2 dormant seats from departed contractors, and records seat reduction note.
4. **Audit Verification:**
   - Checks **Audit Logs** to confirm `LICENSE_UNASSIGNED` events were recorded with actor, timestamp (UTC), and resource ID.

---

## Journey 4: Enterprise Renewal Approval Workflow (Vikram + Meera)
1. **Renewal Queue:** Opens **Vendors & Contracts** and sees `Slack Business+` contract (`₹7,80,000/yr`, `autoRenew = true`) renewing in 18 days with a `+12%` vendor quote increase.
2. **Approval Decision:** Assigns Meera (IT Admin) as renewal owner and changes status to **Flag for Renegotiation** (to trim 5 unused seats before renewal).
3. **Audit Trail & Report:** Downloads the Business Utilization & Renewal Summary report for leadership review.

