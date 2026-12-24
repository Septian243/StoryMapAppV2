import nodemailer from 'nodemailer';
import { env } from './env';

export interface SendPasswordResetEmailInput {
  to: string;
  name: string;
  resetUrl: string;
}

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth:
    env.SMTP_USER && env.SMTP_PASS
      ? {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        }
      : undefined,
});

export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: SendPasswordResetEmailInput): Promise<void> {
  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'StoryMapApp — Reset Password',
    text: `Halo ${name},\n\nKami menerima permintaan untuk mengatur ulang kata sandi akun StoryMapApp Anda.\nBuka tautan berikut (berlaku 30 menit):\n${resetUrl}\n\nJika Anda tidak meminta ini, abaikan email ini.`,
    html: `
      <p>Halo <strong>${name}</strong>,</p>
      <p>Kami menerima permintaan untuk mengatur ulang kata sandi akun StoryMapApp Anda.</p>
      <p>Klik tautan berikut untuk membuat kata sandi baru (berlaku 30 menit):</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>Jika Anda tidak meminta pengaturan ulang kata sandi, abaikan email ini.</p>
    `,
  });
}
