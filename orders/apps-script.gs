/**
 * Haturi Studio — campaign orders.
 *
 * Paste this whole file into the Apps Script editor of your orders Google Sheet
 * (Extensions → Apps Script), then deploy it as a web app. Step by step: orders/SETUP.md.
 *
 * One script serves every campaign. Prices, coupon codes and end dates are read from the
 * website (/campaigns.json), so a new campaign needs no change here. Each coupon code gets its own
 * tab in the sheet (e.g. ASHTOBORNO2026), created on its first order, so every event's orders stay apart.
 */

// ---- the only two settings ---------------------------------------------------------------
var SITE = 'https://haturi-studio.zlabz.workers.dev';
// Who gets an email for each new order. Leave '' to use the Google account that owns this script.
var OWNER_EMAIL = '';
// -------------------------------------------------------------------------------------------

var HEADERS = ['Timestamp (Dhaka)', 'Order ID', 'Name', 'Phone', 'Area', 'District', 'Address',
  'Quantity', 'Delivery charge', 'Total', 'Coupon', 'Note', 'Status'];
var STATUSES = ['Pending call', 'Confirmed', 'Making', 'Shipped', 'Delivered', 'Cancelled', 'No answer'];
var TZ = 'Asia/Dhaka';

function doPost(e) {
  var result;
  try {
    result = placeOrder(JSON.parse(e.postData.contents));
  } catch (err) {
    console.error(err);
    result = { ok: false, error: 'server', message: 'Something went wrong on our side. Message us your details and we will take the order there.' };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

// Opening the web app URL in a browser shows this: a quick way to check the deployment works.
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, service: 'Haturi Studio orders', campaigns: Object.keys(getCampaigns()) }))
    .setMimeType(ContentService.MimeType.JSON);
}

function placeOrder(d) {
  // bots fill the hidden "website" field; pretend it worked and write nothing
  if (d.website) return { ok: true, orderId: 'HS-RECEIVED' };

  var c = getCampaigns()[String(d.campaign || '')];
  if (!c) return fail('campaign', 'This offer could not be found. Message us and we will help.');
  if (Date.now() >= Date.parse(c.endsAt)) return fail('ended', 'This offer has ended.');

  var name = clean(d.name, 80);
  var phone = normalizePhone(d.phone);
  var area = d.area === 'inside' || d.area === 'outside' ? d.area : '';
  var district = area === 'outside' ? clean(d.district, 40) : '';
  var address = clean(d.address, 300);
  var qty = Math.round(Number(d.quantity));
  var note = clean(d.note, 300);

  if (name.length < 2) return fail('name', 'Please write your name.');
  if (!phone) return fail('phone', 'Please check the phone number.');
  if (!area) return fail('area', 'Choose a delivery area.');
  if (area === 'outside' && district.length < 2) return fail('district', 'Which district?');
  if (address.length < 6) return fail('address', 'Please write the full address.');
  if (!(qty >= 1 && qty <= c.maxQty)) return fail('quantity', 'Quantity must be 1 to ' + c.maxQty + '.');
  if (String(d.coupon || '').trim().toUpperCase() !== c.code) return fail('coupon', 'That coupon code is not valid.');

  var delivery = c.delivery[area];
  var total = c.offerPrice * qty + delivery;
  var requestId = clean(d.requestId, 64);
  var orderId;

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    // a retry after a dropped connection carries the same requestId: give back the same order
    var cache = CacheService.getScriptCache();
    var seen = requestId && cache.get('req:' + requestId);
    if (seen) return { ok: true, orderId: seen, total: total, repeat: true };

    var props = PropertiesService.getScriptProperties();
    var n = Number(props.getProperty('count:' + c.slug) || 0) + 1;
    orderId = c.orderPrefix + '-' + ('000' + n).slice(-Math.max(4, String(n).length));

    sheetFor(c.code).appendRow([
      Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'),
      orderId, text(name), text(phone), area === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka', text(district), text(address),
      qty, delivery, total, c.code, text(note), STATUSES[0],
    ]);
    SpreadsheetApp.flush();
    props.setProperty('count:' + c.slug, String(n));
    if (requestId) cache.put('req:' + requestId, orderId, 21600);
  } finally {
    lock.releaseLock();
  }

  try {
    notify(orderId, c, { name: name, phone: phone, area: area, district: district, address: address, qty: qty, delivery: delivery, total: total, note: note });
  } catch (err) {
    console.error('email failed', err); // the order is already in the sheet; a failed email must not fail it
  }
  return { ok: true, orderId: orderId, total: total };
}

// ---- helpers -------------------------------------------------------------------------------

function fail(error, message) { return { ok: false, error: error, message: message }; }

function clean(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }

// The leading apostrophe makes Sheets keep the value as typed: phone numbers keep their 0,
// and anything starting with = + - @ cannot run as a formula.
function text(v) { return v ? "'" + v : ''; }

/** Any Bangladeshi mobile number → 01XXXXXXXXX, or '' when it is not one. Same rules as src/lib/order.ts. */
function normalizePhone(input) {
  var bangla = '০১২৩৪৫৬৭৮৯';
  var s = String(input == null ? '' : input).split('').map(function (ch) {
    var i = bangla.indexOf(ch);
    return i >= 0 ? String(i) : ch;
  }).join('').replace(/[\s\-().]/g, '');
  if (s.charAt(0) === '+') s = s.slice(1);
  if (s.slice(0, 2) === '00') s = s.slice(2);
  if (s.slice(0, 3) === '880') s = s.slice(3);
  if (/^1\d{9}$/.test(s)) s = '0' + s;
  return /^01[3-9]\d{8}$/.test(s) ? s : '';
}

/** Campaign prices from the website, cached for 10 minutes; the last good copy is kept in case the site is unreachable. */
function getCampaigns() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('campaigns');
  if (hit) return JSON.parse(hit);
  var props = PropertiesService.getScriptProperties();
  try {
    var res = UrlFetchApp.fetch(SITE + '/campaigns.json', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('campaigns.json returned ' + res.getResponseCode());
    var body = res.getContentText();
    JSON.parse(body);
    cache.put('campaigns', body, 600);
    props.setProperty('campaigns', body);
    return JSON.parse(body);
  } catch (err) {
    console.error(err);
    var saved = props.getProperty('campaigns');
    if (saved) return JSON.parse(saved);
    throw err;
  }
}

/** The tab for a coupon code, created with headers, frozen first row and a Status dropdown on first use. */
function sheetFor(code) {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(code);
  if (sheet) return sheet;
  sheet = book.insertSheet(code);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#e3d8bf');
  sheet.setFrozenRows(1);
  var status = HEADERS.indexOf('Status') + 1;
  sheet.getRange(2, status, sheet.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(true).build());
  sheet.setColumnWidth(HEADERS.indexOf('Address') + 1, 280);
  return sheet;
}

function notify(orderId, c, o) {
  var to = OWNER_EMAIL || Session.getEffectiveUser().getEmail();
  if (!to) return;
  var body = [
    'New order ' + orderId + ' (' + c.slug + ')',
    '',
    'Name:     ' + o.name,
    'Phone:    ' + o.phone,
    'Area:     ' + (o.area === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka, ' + o.district),
    'Address:  ' + o.address,
    'Quantity: ' + o.qty,
    'Delivery: ৳' + o.delivery,
    'Total:    ৳' + o.total + ' (cash on delivery)',
    'Coupon:   ' + c.code,
    o.note ? 'Note:     ' + o.note : '',
    '',
    'Call to confirm, then update Status in the sheet:',
    SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  ].join('\n');
  MailApp.sendEmail({ to: to, subject: 'New order ' + orderId + ' — ' + o.name + ' — ৳' + o.total, body: body });
}

// ---- run these from the editor -----------------------------------------------------------

/** Run once after pasting: asks for permissions, checks the website, and sends you a test email. */
function setup() {
  var campaigns = getCampaigns();
  var codes = Object.keys(campaigns).map(function (k) { return campaigns[k].code; });
  codes.forEach(sheetFor);
  var to = OWNER_EMAIL || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(to, 'Haturi orders: setup worked', 'Orders for ' + codes.join(', ') + ' will arrive in:\n' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  console.log('Ready. Coupon tabs: ' + codes.join(', ') + '. Test email sent to ' + to);
}

/** Forget the cached campaign prices, e.g. right after you change a price on the website. */
function refreshCampaigns() {
  CacheService.getScriptCache().remove('campaigns');
  console.log(Object.keys(getCampaigns()));
}
