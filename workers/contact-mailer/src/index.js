// Private mailer for the website contact form.
// Not reachable from the internet (workers_dev off, no routes). The Pages Function
// /api/contact calls it through a service binding after it has validated the request.
// Sends only to the verified destination address set in wrangler.jsonc, free on every plan.

const TO = 'admin@panixailab.com';
const FROM = { email: 'website@panixailab.com', name: 'Panix AI Labs website' };

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LABELS = [
  ['name', 'Name'],
  ['email', 'Email'],
  ['company', 'Company'],
  ['sites', 'Website(s) to scrape'],
  ['data', 'Data needed'],
  ['frequency', 'How often'],
  ['budget', 'Budget'],
  ['message', 'Message'],
];

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    let f;
    try { f = await request.json(); } catch { return Response.json({ ok: false, error: 'bad_json' }, { status: 400 }); }
    if (!f || !f.name || !f.email) return Response.json({ ok: false, error: 'missing_fields' }, { status: 400 });

    const rows = LABELS.filter(([k]) => f[k]).map(([k, label]) => [label, String(f[k])]);
    const text = rows.map(([l, v]) => `${l}:\n${v}`).join('\n\n') + `\n\n--\nSent from the contact form on ${f.page || 'www.panixailab.com'}`;
    const html = `<div style="font:14px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;color:#0a0a0a;max-width:640px">
<h2 style="font-size:18px;margin:0 0 16px">New custom Actor request</h2>
<table style="border-collapse:collapse;width:100%">${rows.map(([l, v]) => `<tr><td style="padding:8px 12px 8px 0;vertical-align:top;color:#71717a;white-space:nowrap">${esc(l)}</td><td style="padding:8px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table>
<p style="margin:20px 0 0;color:#71717a;font-size:12px">Reply to this email to answer ${esc(f.name)} directly. Sent from ${esc(f.page || 'www.panixailab.com')}.</p></div>`;

    try {
      const res = await env.MAIL.send({
        to: TO,
        from: FROM,
        replyTo: { email: String(f.email), name: String(f.name) },
        subject: `Custom Actor request: ${String(f.name).slice(0, 80)}${f.company ? ` (${String(f.company).slice(0, 60)})` : ''}`,
        text,
        html,
      });
      return Response.json({ ok: true, id: res && res.messageId });
    } catch (e) {
      console.error('send failed', e && e.code, e && e.message);
      return Response.json({ ok: false, error: (e && e.code) || 'send_failed' }, { status: 502 });
    }
  },
};
