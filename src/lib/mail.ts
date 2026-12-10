/**
 * Mail versturen via SMTP (mailbox van de klant) of Brevo, afhankelijk van site.form.provider.
 * Beide verbindingen zijn versleuteld: SMTP via TLS (poort 465) of STARTTLS (587), Brevo via HTTPS.
 */
import { WorkerMailer } from 'worker-mailer';
import { site } from '../site.config';

export type Mail = {
  subject: string;
  html: string;
  text: string;
  replyTo: { email: string; name: string };
};

export type MailSecrets = { SMTP_PASSWORD?: string; BREVO_API_KEY?: string };

export class MailConfigError extends Error {}

export async function sendMail(mail: Mail, secrets: MailSecrets): Promise<void> {
  const { form } = site;

  if (form.provider === 'smtp') {
    if (!secrets.SMTP_PASSWORD) throw new MailConfigError('SMTP_PASSWORD ontbreekt');
    const secure = form.smtp.port === 465;
    await WorkerMailer.send(
      {
        host: form.smtp.host,
        port: form.smtp.port,
        secure,
        startTls: !secure,
        credentials: { username: form.smtp.username, password: secrets.SMTP_PASSWORD },
        authType: ['plain', 'login'],
        socketTimeoutMs: 15000,
        responseTimeoutMs: 15000,
      },
      {
        from: form.from,
        to: { email: form.to, name: site.name },
        reply: mail.replyTo,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      },
    );
    return;
  }

  if (!secrets.BREVO_API_KEY) throw new MailConfigError('BREVO_API_KEY ontbreekt');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': secrets.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: form.from,
      to: [{ email: form.to, name: site.name }],
      replyTo: mail.replyTo,
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
    }),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
}
