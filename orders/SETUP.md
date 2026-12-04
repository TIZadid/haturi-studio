# Connect the order form to a Google Sheet

About 10 minutes, once. After this, every order from a campaign page (like /finisher) lands in
your sheet as a new row, and you get an email for each one.

## 1. Make the sheet

1. Go to **sheets.google.com** (signed in to the Google account that should own the orders).
2. Click **Blank spreadsheet**. Name it **Haturi orders** (top left).
3. You don't need to add any columns. The script creates a tab per coupon code (e.g. `ASHTOBORNO2026`) with all the headers.

## 2. Add the script

1. In the sheet, open **Extensions → Apps Script**. A new tab opens with a file called `Code.gs`.
2. Delete everything in it.
3. Open `orders/apps-script.gs` from this folder, copy **all** of it, and paste it into `Code.gs`.
4. Optional: to send order emails to a different address, put it between the quotes on the line
   `var OWNER_EMAIL = '';`. Left empty, emails go to the account that owns the sheet.
5. Click the **Save** icon (or Ctrl+S).

## 3. Run setup once (gives permission)

1. In the toolbar's function menu (next to **Debug**), choose **setup**, then click **Run**.
2. Google asks for permission. Click **Review permissions**, then pick your account.
3. You will see "Google hasn't verified this app". That's normal for your own script:
   click **Advanced → Go to (unsafe)**, then **Allow**.
4. The log at the bottom should say `Ready. Coupon tabs: ASHTOBORNO2026`. Check your inbox for the
   "setup worked" email. The sheet now has an `ASHTOBORNO2026` tab.

## 4. Publish it as a web app

1. Click **Deploy → New deployment**.
2. Click the gear icon next to "Select type" and choose **Web app**.
3. Set:
   - Description: `orders`
   - Execute as: **Me**
   - Who has access: **Anyone**. This is needed so the website can send orders. People can only add orders through it; they can't read the sheet.
4. Click **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
5. Paste the URL into a new browser tab. You should see something like
   `{"ok":true,"service":"Haturi Studio orders","campaigns":["finisher"]}`.

## 5. Put the URL on the site

Open `src/config/site.ts`, paste the URL between the quotes on `orderEndpoint: '',`, save, and deploy
(`npm run deploy`). Or send the URL to whoever looks after the site.

## Day to day

- New rows arrive with **Status = Pending call**. After calling, pick a status from the dropdown:
  Confirmed, Making, Shipped, Delivered, Cancelled or No answer.
- Order IDs count up on their own (HS-FIN-0001, HS-FIN-0002 …), even if you delete rows.
- Don't rename the tabs or reorder the columns. Adding columns to the right is fine.

## Changing the script later

Paste the new code, save, then **Deploy → Manage deployments → pencil icon → Version: New version → Deploy**.
That keeps the same URL. Making a *new* deployment instead gives a new URL, which would then need to go on the site.

## A new campaign

Nothing to do here. Once the new campaign page is live on the site, the script picks up its prices
within 10 minutes and its coupon's tab appears with the first order. To make it pick them up at once, run
**refreshCampaigns** from the function menu.
