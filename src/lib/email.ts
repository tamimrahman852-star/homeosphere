import nodemailer from "nodemailer";
export async function sendEmail(to: string, subject: string, text: string) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) { console.log("[email disabled: SMTP not configured]", subject); return false; }
  const t = nodemailer.createTransport({ host: SMTP_HOST, port: 587, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  await t.sendMail({ from: SMTP_USER, to, subject, text });
  return true;
}
