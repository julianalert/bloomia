// Meta (Facebook and Instagram) ads: what the site tells Meta, browser side. The tag is put on
// the pages by components/meta-pixel.tsx.
//
// Meta files this site under health, so the rule is strict: Meta gets the name of a step
// (page seen, assessment completed, pay button pressed, order paid) and the amount of an order.
// Never an answer, a symptom, a name, an email, or the part of an address after the "?".

/** The "Bloomia" dataset of the agency's Meta business. The ad account holds other sites' too. */
export const META_PIXEL_ID = "1192673099931012";

/** What an order is worth. The amount charged is set in app/api/create-checkout/route.ts. */
const ORDER_VALUE = 27;
const ORDER_CURRENCY = "USD";

export const ORDER_PATH = "/order";
export const SUCCESS_PATH = "/success";

/** Pages whose visit is told to Meta. A buyer's Protocol (/protocol/…) never is. */
// A buyer's private pages (/extras, /program, /protocol) are never in this list.
const SEEN_PATHS = new Set(["/", "/assessment", "/result", ORDER_PATH]);

/** The last paid order told to Meta, so a reload does not count it twice. */
const REPORTED_KEY = "bloomia_meta_purchase";

// Where storing an advertising cookie needs a yes. The site does not ask, so the tag is not
// loaded there at all. Meta has no setting per region, so the device's time zone decides:
// every European zone, and the European islands filed under other names.
const CONSENT_ZONES = /^(Europe\/|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)$|Arctic\/Longyearbyen$|Asia\/(Nicosia|Famagusta)$)/;

interface Fbq {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
  disablePushState: boolean;
  allowDuplicatePageViews: boolean;
}

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

/** Only on the real site, outside the zones where an advertising cookie needs a yes. */
export function metaAllowed(): boolean {
  if (!/^(www\.)?getbloomia\.com$/.test(window.location.hostname)) return false;
  try {
    // Our own test browsers: set bloomia_internal to "1" in the site's local storage and
    // nothing done there (a test purchase included) is told to Meta.
    if (window.localStorage.getItem("bloomia_internal") === "1") return false;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return Boolean(zone) && !CONSENT_ZONES.test(zone);
  } catch {
    return false;
  }
}

function loadPixel() {
  if (window.fbq) return;
  const fbq = function () {
    // Meta's own snippet queues `arguments` objects, so this one does too.
    // eslint-disable-next-line prefer-rest-params
    const args = arguments;
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  // Left alone, the script reports every address the visitor moves to. Page views are sent
  // by hand, below.
  fbq.disablePushState = true;
  // Without this the script sends one page view per page load and drops the later ones.
  fbq.allowDuplicatePageViews = true;
  window.fbq = window._fbq = fbq;
  // No reading of buttons, of form fields or of the page's own data: only the events below.
  fbq("set", "autoConfig", false, META_PIXEL_ID);
  fbq("init", META_PIXEL_ID);
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
}

/** The address without what follows the "?", for good. The browser's own call: the router never sees it. */
function bareAddress() {
  History.prototype.replaceState.call(window.history, window.history.state, "", window.location.pathname);
}

/**
 * Called on every page, once the page itself has read its address. Tells Meta the page was
 * seen, or, on the confirmation page, that an order was paid.
 */
export function trackMetaPage(): void {
  try {
    if (!metaAllowed()) return;
    const path = window.location.pathname;
    if (path === SUCCESS_PATH) {
      trackPurchase();
      return;
    }
    if (!SEEN_PATHS.has(path)) return;
    loadPixel();
    // A link from one of our emails carries the order id (/order?id=…): no page view then.
    if (path === ORDER_PATH && window.location.search) return;
    window.fbq?.("track", "PageView");
  } catch {
    /* the tag must never break the page */
  }
}

/**
 * Stripe sends the buyer back to /success?session_id=cs_live_…: that reference is how a paid
 * order is known here. Test payments (cs_test_…) are not told to Meta.
 */
function trackPurchase() {
  const reference = new URLSearchParams(window.location.search).get("session_id");
  if (!reference || !reference.startsWith("cs_live_")) return;
  // Meta's script reads the address when it sends, so the reference leaves the address first.
  bareAddress();
  try {
    if (localStorage.getItem(REPORTED_KEY) === reference) return;
    localStorage.setItem(REPORTED_KEY, reference);
  } catch {
    /* private mode: the address is bare now, so a reload reports nothing */
  }
  loadPixel();
  // eventID lets Meta count an order once, should it ever also be sent from the server.
  window.fbq?.("track", "Purchase", { value: ORDER_VALUE, currency: ORDER_CURRENCY }, { eventID: reference });
}

/** The assessment was completed. Sent only where the tag is already loaded. */
export function trackMetaLead(): void {
  try {
    window.fbq?.("track", "Lead");
  } catch {
    /* ignore */
  }
}

/**
 * The pay button was pressed. The order page's address can carry the order id (/order?id=…),
 * so for the time of the call the address is the bare path, then put back: the page still
 * needs the id to start the payment.
 */
export function trackMetaCheckout(): void {
  try {
    const fbq = window.fbq;
    // Not loaded yet: the event would wait, then be sent with the full address.
    if (!fbq?.callMethod) return;
    const address = window.location.href;
    const replace = History.prototype.replaceState;
    const waiting = fbq.queue.length;
    try {
      replace.call(window.history, window.history.state, "", window.location.pathname);
      fbq("track", "InitiateCheckout", { value: ORDER_VALUE, currency: ORDER_CURRENCY });
    } finally {
      // Held back instead of sent (Meta's own settings still loading): dropped, for the same reason.
      if (fbq.queue.length > waiting) fbq.queue.length = waiting;
      replace.call(window.history, window.history.state, "", address);
    }
  } catch {
    /* ignore */
  }
}
