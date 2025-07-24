import { prisma } from '../../lib/prisma';
import nodemailer from 'nodemailer';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end('Method Not Allowed');
  }
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user)
    return res.status(200).json({ message: 'If the email exists, a reset link will be sent.' });
  // Generate token and expiry
  const token = Math.random().toString(36).substr(2) + Date.now().toString(36);
  const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await prisma.user.update({
    where: { id: user.id },
    data: { resetToken: token, resetTokenExpiry: expires },
  });
  // Send email
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_PASS },
  });
  const resetUrl = `${process.env.NEXTAUTH_URL}/auth/reset-password?token=${token}`;
  await transporter.sendMail({
    to: email,
    subject: 'Password Reset Request',
    html: `<p>Click <a href="${resetUrl}">here</a> to reset your password. This link is valid for 1 hour.</p>`,
  });
  return res.status(200).json({ message: 'If the email exists, a reset link will be sent.' });
}
