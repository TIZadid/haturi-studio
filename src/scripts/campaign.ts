import { normalizePhone, quote, taka, type Area } from '../lib/order';

interface Pricing {
  campaign: string; offerPrice: number; regularPrice: number; delivery: Record<Area, number>; maxQty: number;
  code: string; endsAt: number; endpoint: string; product: string;
}

const TIMEOUT_MS = 25_000;

export function startGallery() {
  const track = document.querySelector<HTMLElement>('[data-track]');
  if (!track) return;
  const dots = [...document.querySelectorAll<HTMLButtonElement>('[data-dot]')];
  const slides = [...track.children] as HTMLElement[];
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) {
      const i = slides.indexOf(e.target as HTMLElement);
      dots.forEach((d, j) => d.classList.toggle('is-on', j === i));
      const count = document.querySelector('[data-count]');
      if (count) count.textContent = String(i + 1).padStart(2, '0');
    }
  }, { root: track, threshold: 0.6 });
  slides.forEach((s) => io.observe(s));
  dots.forEach((d, i) => d.addEventListener('click', () => slides[i].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })));

  // desktop: arrows and arrow keys step one photo at a time; the arrows hide at either end
  const prev = document.querySelector<HTMLButtonElement>('[data-gallery-prev]');
  const next = document.querySelector<HTMLButtonElement>('[data-gallery-next]');
  const step = (dir: number) => {
    const w = slides[0]?.getBoundingClientRect().width ?? track.clientWidth;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: dir * (w + gap), behavior: 'smooth' });
  };
  const ends = () => {
    if (prev) prev.disabled = track.scrollLeft <= 4;
    if (next) next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  };
  prev?.addEventListener('click', () => step(-1));
  next?.addEventListener('click', () => step(1));
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  track.addEventListener('scroll', ends, { passive: true });
  ends();
}

export function startSticky() {
  const bar = document.querySelector<HTMLElement>('[data-sticky]');
  const order = document.getElementById('order');
  if (!bar || !order) return;
  const io = new IntersectionObserver(([e]) => bar.classList.toggle('is-away', e.isIntersecting || e.boundingClientRect.top < 0), { threshold: 0 });
  io.observe(order);
}

function endOffer() { document.documentElement.dataset.offer = 'ended'; }

export function startOrderForm() {
  const found = document.querySelector<HTMLFormElement>('[data-order-form]');
  if (!found) return;
  const form: HTMLFormElement = found;
  const pricing = JSON.parse(form.dataset.pricing!) as Pricing;
  const $ = <T extends Element>(sel: string) => form.querySelector<T>(sel)!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const submit = $<HTMLButtonElement>('[data-submit]');
  const failed = $<HTMLElement>('[data-failed]');
  const district = $<HTMLElement>('[data-district]');
  const qty = field('quantity');
  const started = Date.now();
  // one id per order attempt: a retry after a dropped connection is recognised by the sheet, not doubled
  let requestId = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let sending = false;

  // the page might stay open past the deadline
  const msLeft = pricing.endsAt - Date.now();
  if (msLeft <= 0) endOffer(); else if (msLeft < 2 ** 31 - 1) setTimeout(endOffer, msLeft);

  const area = (): Area | '' => (form.querySelector<HTMLInputElement>('input[name="area"]:checked')?.value as Area) ?? '';

  function render() {
    const q = quote(pricing, Number(qty.value), area());
    $('[data-sum-qty]').textContent = String(q.qty);
    $('[data-sum-regular]').textContent = taka(q.regular);
    $('[data-sum-saved]').textContent = `−${taka(q.saved)}`;
    $('[data-sum-save]').textContent = taka(q.saved);
    $('[data-sum-delivery]').textContent = area() ? taka(q.delivery) : 'Choose an area';
    $('[data-sum-total]').textContent = taka(q.total);
    const outside = area() === 'outside';
    district.hidden = !outside;
    field('district').required = outside;
  }

  qty.addEventListener('change', () => { qty.value = String(quote(pricing, Number(qty.value), '').qty); render(); });
  form.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => b.addEventListener('click', () => {
    qty.value = String(quote(pricing, Number(qty.value) + Number(b.dataset.step), '').qty);
    render();
  }));
  form.addEventListener('input', (e) => {
    render();
    (e.target as Element).closest('.field')?.classList.remove('is-bad');
  });
  field('phone').addEventListener('blur', () => {
    const v = field('phone').value.trim();
    const n = normalizePhone(v);
    // tidy a good number in place; a bad one is flagged on submit, because an error appearing on blur
    // shifts the layout and makes a thumb already on its way miss the button
    if (n) field('phone').value = n;
  });

  function mark(name: string, bad: boolean) {
    form.querySelector(`[data-err-for="${name}"]`)?.closest('.field')?.classList.toggle('is-bad', bad);
  }

  function collect() {
    const text = (n: string) => field(n).value.trim();
    return {
      campaign: pricing.campaign, requestId,
      name: text('name'), phone: normalizePhone(text('phone')) ?? '', area: area(),
      district: area() === 'outside' ? text('district') : '', address: text('address'),
      quantity: quote(pricing, Number(qty.value), '').qty, coupon: pricing.code, note: text('note'),
      website: field('website').value, elapsed: Date.now() - started,
    };
  }

  function validate(d: ReturnType<typeof collect>) {
    const bad = {
      name: d.name.length < 2,
      phone: !d.phone,
      area: !d.area,
      district: d.area === 'outside' && d.district.length < 2,
      address: d.address.length < 6,
    };
    for (const [k, v] of Object.entries(bad)) mark(k, v);
    const first = Object.entries(bad).find(([, v]) => v)?.[0];
    if (first) {
      const el = first === 'area' ? form.querySelector<HTMLInputElement>('input[name="area"]') : field(first);
      el?.focus({ preventScroll: true });
      el?.closest('.field')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (d.phone) field('phone').value = d.phone;
    return true;
  }

  function busy(on: boolean) {
    sending = on;
    submit.disabled = on;
    submit.setAttribute('aria-busy', String(on));
  }

  function showFailure(message?: string) {
    if (message) $('[data-failed-msg]').textContent = message;
    failed.hidden = false;
    failed.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function showThanks(orderId: string) {
    const thanks = document.querySelector<HTMLElement>('[data-thanks]')!;
    thanks.querySelector('[data-order-id]')!.textContent = orderId;
    form.hidden = true;
    thanks.hidden = false;
    const title = document.getElementById('order-title');
    if (title) title.textContent = 'Order placed';
    document.querySelector('[data-sticky]')?.remove();
    document.getElementById('order')!.scrollIntoView({ behavior: 'smooth', block: 'start' });
    thanks.focus({ preventScroll: true });
  }

  async function send() {
    if (sending) return;
    const d = collect();
    if (!validate(d)) return;
    failed.hidden = true;
    busy(true);
    // a filled honeypot or an instant submit is a bot: act as if it worked and send nothing
    if (d.website || d.elapsed < 2500) {
      await new Promise((r) => setTimeout(r, 900));
      busy(false);
      return showThanks(`${pricing.campaign.slice(0, 3).toUpperCase()}-RECEIVED`);
    }
    // read at send time, so the endpoint can be swapped in tests
    const endpoint = (JSON.parse(form.dataset.pricing!) as Pricing).endpoint;
    if (!endpoint) {
      busy(false);
      return showFailure('Online ordering is not switched on yet. Message us your details and we will take the order there.');
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      // text/plain keeps this a "simple" request, which Google Apps Script accepts without a CORS preflight
      const res = await fetch(endpoint, { method: 'POST', body: JSON.stringify(d), signal: ctrl.signal, redirect: 'follow' });
      const out = await res.json() as { ok: boolean; orderId?: string; error?: string; message?: string };
      if (out.ok && out.orderId) return showThanks(out.orderId);
      if (out.error === 'ended') { endOffer(); return; }
      if (out.error === 'phone') { mark('phone', true); field('phone').focus(); return; }
      showFailure(out.message);
    } catch {
      showFailure();
    } finally {
      clearTimeout(timer);
      busy(false);
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  $('[data-retry]').addEventListener('click', () => send());
  $('[data-copy]').addEventListener('click', async (e) => {
    const d = collect();
    const q = quote(pricing, d.quantity, d.area);
    const lines = [
      `Order: ${pricing.product} × ${q.qty} (code ${pricing.code})`,
      `Name: ${d.name}`, `Phone: ${d.phone || field('phone').value}`,
      `Area: ${d.area === 'outside' ? `Outside Dhaka, ${d.district}` : 'Inside Dhaka'}`,
      `Address: ${d.address}`, d.note && `Note: ${d.note}`,
      `Total: ${taka(q.total)} (cash on delivery)`,
    ].filter(Boolean).join('\n');
    const btn = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(lines); btn.textContent = 'Copied. Paste it in the message'; }
    catch { window.prompt('Copy your order details:', lines); }
  });

  // a new attempt after editing the order gets a fresh id
  form.addEventListener('change', () => { if (failed.hidden) requestId = crypto.randomUUID?.() ?? `${Date.now()}`; });
  render();
}
