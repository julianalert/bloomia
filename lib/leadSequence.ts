// Shared by the lead email cron (/api/abandoned-cart) and /api/unsubscribe.
//
// bloomia_protocol_orders.abandoned_email_sent holds the ids of the lead emails already sent
// to an order. UNSUBSCRIBED is a marker stored in that same array when the
// person asks to stop receiving them, so no extra column is needed.
export const UNSUBSCRIBED = 0;
