// POST /api/contact: custom Actor request form on www.panixailab.com.
// Checks: same-site origin, honeypot field, Cloudflare Turnstile, field lengths, email format.
// Then hands the message to the private panix-contact-mailer Worker (service binding MAILER),
// which emails admin@panixailab.com. Bindings and the TURNSTILE_SECRET secret are set on the Pages project.

const LIMITS = { name: 100, email: 200, company: 120, sites: 1000, data: 3000, frequency: 40, budget: 40, message: 5000 };
const FREQ = ['One-time', 'Daily', 'Weekly', 'Monthly', 'Not sure yet'];
const BUDGET = ['', 'Under $100', '$100 - $500', '$500 - $2,000', 'Over $2,000', 'Not sure yet'];
const ORIGINS = ['https://www.panixailab.com', 'https://panixailab.com', 'https://panix-website.pages.dev'];
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin') || '';
  const okOrigin = ORIGINS.includes(origin) || origin.endsWith('.panix-website.pages.dev');
  if (!okOrigin) return reply(403, { ok: false, error: 'Request blocked.' });

  let f;
  try {
    const type = request.headers.get('content-type') || '';
    f = type.includes('application/json') ? await request.json() : Object.fromEntries(await request.formData());
  } catch { return reply(400, { ok: false, error: 'Could not read the form.' }); }

  // Honeypot: real visitors never see or fill this field.
  if (f.website_url) return reply(200, { ok: true });

  const clean = {};
  for (const [k, max] of Object.entries(LIMITS)) {
    const v = String(f[k] ?? '').replace(/\r\n/g, '\n').trim();
    if (v.length > max) return reply(400, { ok: false, error: `The ${k} field is too long.` });
    clean[k] = v;
  }
  if (!clean.name) return reply(400, { ok: false, error: 'Please enter your name.' });
  if (!EMAIL_RE.test(clean.email)) return reply(400, { ok: false, error: 'Please enter a valid email address.' });
  if (!clean.sites) return reply(400, { ok: false, error: 'Please add the website you need data from.' });
  if (!clean.data) return reply(400, { ok: false, error: 'Please describe the data you need.' });
  if (clean.frequency && !FREQ.includes(clean.frequency)) clean.frequency = '';
  if (!BUDGET.includes(clean.budget)) clean.budget = '';

  if (!env.TURNSTILE_SECRET || !env.MAILER) return reply(503, { ok: false, error: 'The form is not available right now. Please email admin@panixailab.com.' });

  const token = String(f['cf-turnstile-response'] || '');
  const ip = request.headers.get('cf-connecting-ip') || '';
  const ver = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
  }).then(r => r.json()).catch(() => ({ success: false }));
  if (!ver.success) return reply(400, { ok: false, error: 'The security check failed. Please reload the page and try again.' });

  const page = (request.headers.get('referer') || '').slice(0, 300);
  const res = await env.MAILER.fetch('https://mailer.internal/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...clean, page }),
  }).catch(() => null);
  const out = res ? await res.json().catch(() => ({})) : {};
  if (!res || !res.ok || !out.ok) return reply(502, { ok: false, error: 'Your message could not be sent. Please email admin@panixailab.com.' });

  return reply(200, { ok: true });
}
