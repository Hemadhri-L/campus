import nodemailer from 'nodemailer';

let transporter;

/**
 * Initialize the Gmail SMTP transporter (lazy singleton).
 */
function getTransporter() {
  if (transporter) return transporter;

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_PASS;

  if (!user || !pass) {
    console.warn('[EmailService] GMAIL_USER or GMAIL_PASS not set. Email sending will fail.');
  }

  transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });

  return transporter;
}

/**
 * Send an OTP verification email.
 * Uses both plain text and minimal HTML for maximum inbox delivery.
 *
 * @param {string} email - Recipient address
 * @param {string} otp   - 6-digit OTP code
 */
export async function sendOtpEmail(email, otp) {
  const sender = process.env.GMAIL_USER;
  const transport = getTransporter();

  const mailOptions = {
    from: `Smart Campus <${sender}>`,
    to: email,
    subject: 'Smart Campus Verification Code',

    // Plain-text version (fallback + anti-spam signal)
    text: [
      `Your verification code is: ${otp}`,
      '',
      'This code will expire in 5 minutes.',
      'If you did not request this, please ignore this email.',
      '',
      '- Smart Campus',
    ].join('\n'),

    // Minimal HTML version (no images, no links, no emojis)
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#333;">
        <h2 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#1e293b;">Smart Campus</h2>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#555;">
          Use the following code to verify your account. It expires in 5 minutes.
        </p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px;text-align:center;margin:0 0 20px;">
          <span style="font-size:28px;font-weight:700;letter-spacing:6px;color:#0f172a;">${otp}</span>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.4;color:#94a3b8;">
          If you did not request this code, you can safely ignore this email.
        </p>
      </div>
    `,
  };

  try {
    const info = await transport.sendMail(mailOptions);
    console.log('[EmailService] OTP sent to', email, '| messageId:', info.messageId);
    return true;
  } catch (error) {
    console.error('[EmailService] Failed to send OTP:', error.message);
    throw error;
  }
}
