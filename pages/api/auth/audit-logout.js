import { createAuthAuditLog, AUDIT_ACTIONS } from '../../../lib/audit';
import { getServerSession } from 'next-auth';
import { authOptions } from './[...nextauth]';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session || !session.user?.id) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    await createAuthAuditLog(session.user.id, AUDIT_ACTIONS.LOGOUT);
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to log logout event' });
  }
}
