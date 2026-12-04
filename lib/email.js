export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendPasswordEmail({ email, url }) {
  if (!emailConfigured()) throw new Error('Email delivery is not configured.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      reply_to:
        process.env.EMAIL_REPLY_TO || 'contact@nothinglessthanangels.band',
      to: [email],
      subject: 'Set your Nothing Less Than Angels password',
      text: `Set or reset your site password using this link:\n\n${url}\n\nThis link expires in one hour. If you did not request this, you can ignore it.`,
    }),
  });
  if (!response.ok) throw new Error('Email delivery failed. Please try again.');
}
