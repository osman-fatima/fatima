const nodemailer = require('nodemailer');

function getMailer() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
}

async function sendEmail(to, subject, text) {
  const mailer = getMailer();
  if (!mailer) return 'not_configured';

  await mailer.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
  return 'sent';
}

async function sendSms(to, message) {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM_NUMBER) {
    return 'not_configured';
  }

  const credentials = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: TWILIO_FROM_NUMBER, Body: message }),
    }
  );

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Twilio rejected the message (${response.status}): ${details}`);
  }

  return 'sent';
}

async function notifyCustomer(appointment, subject, message) {
  const results = await Promise.allSettled([
    sendEmail(appointment.email, subject, message),
    sendSms(appointment.phone, message),
  ]);
  const [emailResult, smsResult] = results.map((result, index) => {
    if (result.status === 'fulfilled') return result.value;
    console.error(`Appointment ${index === 0 ? 'email' : 'SMS'} notification failed:`, result.reason);
    return 'failed';
  });

  return { email: emailResult, sms: smsResult };
}

module.exports = { notifyCustomer };
