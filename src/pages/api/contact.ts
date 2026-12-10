/**
 * Verwerkt het contactformulier.
 * 1. verzendlimiet per IP-adres (Cloudflare Rate Limiting)
 * 2. honeypot + verplichte velden controleren
 * 3. Turnstile-token controleren bij Cloudflare
 * 4. mail versturen via SMTP of Brevo (zie src/lib/mail.ts)
 *
 * De gegevens worden nergens opgeslagen: ze gaan alleen door naar de mailbox.
 *
 * Geheimen (in Cloudflare als Secret, nooit in de code):
 *   TURNSTILE_SECRET_KEY + SMTP_PASSWORD of BREVO_API_KEY
 */
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { site } from '../../site.config';
import { sendMail, MailConfigError, type MailSecrets } from '../../lib/mail';

export const prerender = false;

type Env = MailSecrets & {
  TURNSTILE_SECRET_KEY?: string;
  CONTACT_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
};

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const POST: APIRoute = async ({ request, redirect }) => {
  const wantsJson = request.headers.get('accept')?.includes('application/json');
  const fail = (error: string, status = 400) =>
    wantsJson ? Response.json({ error }, { status }) : redirect('/bedankt?status=fout', 303);
  const ok = () => (wantsJson ? Response.json({ ok: true }) : redirect('/bedankt', 303));

  const vars = env as unknown as Env;
  const ip = request.headers.get('cf-connecting-ip') ?? '';

  // Verzendlimiet: zie "ratelimits" in wrangler.jsonc
  if (vars.CONTACT_LIMITER && ip) {
    const { success } = await vars.CONTACT_LIMITER.limit({ key: ip });
    if (!success) return fail('Je hebt net al een bericht verstuurd. Probeer het binnen een minuut opnieuw.', 429);
  }

  // Alleen formulieren vanaf de eigen site aanvaarden
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail('Ongeldige aanvraag.', 403);

  const form = await request.formData();
  const get = (key: string) => String(form.get(key) ?? '').trim();

  // Bot vulde de honeypot in: doe alsof het gelukt is
  if (get('website')) return ok();

  const name = get('name').slice(0, 120);
  const email = get('email').slice(0, 200);
  const phone = get('phone').slice(0, 40);
  const message = get('message').slice(0, 5000);
  const subject = get('subject').slice(0, 150).replace(/[\r\n]/g, ' ') || 'Nieuwe aanvraag via de website';
  const page = get('page').slice(0, 200);

  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail('Vul je naam, een geldig e-mailadres en je bericht in.');
  }
  if (get('privacy') !== 'ja') return fail('Gelieve akkoord te gaan met de privacyverklaring.');

  // Turnstile
  if (!vars.TURNSTILE_SECRET_KEY) return fail('Het formulier is nog niet volledig ingesteld.', 500);
  const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({
      secret: vars.TURNSTILE_SECRET_KEY,
      response: get('cf-turnstile-response'),
      remoteip: ip,
    }),
  })
    .then((r) => r.json() as Promise<{ success: boolean }>)
    .catch(() => ({ success: false }));
  if (!verify.success) return fail('De spamcontrole is mislukt.');

  const rows: [string, string][] = [
    ['Naam', name],
    ['E-mail', email],
    ...(phone ? ([['Telefoon', phone]] as [string, string][]) : []),
    ['Pagina', page],
  ];
  const html = `
    <h2>${escape(subject)}</h2>
    <table cellpadding="6" style="border-collapse:collapse">
      ${rows.map(([k, v]) => `<tr><td><strong>${k}</strong></td><td>${escape(v)}</td></tr>`).join('')}
    </table>
    <p><strong>Bericht</strong></p>
    <p>${escape(message).replace(/\n/g, '<br>')}</p>`;
  const text = `${subject}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nBericht:\n${message}`;

  try {
    await sendMail(
      {
        subject: `${subject} – ${name.replace(/[\r\n]/g, ' ')}`,
        html,
        text,
        replyTo: { email, name: name.replace(/[\r\n]/g, ' ') },
      },
      vars,
    );
  } catch (err) {
    console.error('Mailfout', site.form.provider, err);
    if (err instanceof MailConfigError) return fail('Het formulier is nog niet volledig ingesteld.', 500);
    return fail('Je bericht kon niet verzonden worden.', 502);
  }

  return ok();
};

export const ALL: APIRoute = () => new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
