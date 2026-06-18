import { Router, Request, Response } from 'express';
import type { Server } from 'socket.io';
import { notifications, createNotification } from '../store.js';

const router = Router();
function getIO(req: Request): Server { return req.app.get('io') as Server; }

// POST /api/notifications — create + emit
router.post('/', (req: Request, res: Response) => {
  const { debtorId, type, title, message, actionUrl } = req.body;
  if (!debtorId || !title) return res.status(400).json({ error: 'debtorId and title required' });

  const notif = createNotification(debtorId, type || 'info', title, message || '', actionUrl || '');
  const io = getIO(req);
  io.to(`debtor_${debtorId}`).emit('notification', notif);

  return res.status(201).json({ success: true, notification: notif });
});

// GET /api/notifications/:debtorId
router.get('/:debtorId', (req: Request, res: Response) => {
  const debtorNotifs = notifications
    .filter(n => n.debtorId === req.params.debtorId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50);
  return res.json({ notifications: debtorNotifs });
});

// GET /api/notifications/:debtorId/unread-count
router.get('/:debtorId/unread-count', (req: Request, res: Response) => {
  const count = notifications.filter(n => n.debtorId === req.params.debtorId && !n.isRead).length;
  return res.json({ count });
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', (req: Request, res: Response) => {
  const notif = notifications.find(n => n.id === req.params.id);
  if (!notif) return res.status(404).json({ error: 'Not found' });
  notif.isRead = true;
  notif.readAt = new Date().toISOString();
  return res.json({ success: true });
});

// PATCH /api/notifications/read-all/:debtorId
router.patch('/read-all/:debtorId', (req: Request, res: Response) => {
  const now = new Date().toISOString();
  notifications.filter(n => n.debtorId === req.params.debtorId && !n.isRead).forEach(n => { n.isRead = true; n.readAt = now; });
  return res.json({ success: true });
});

export default router;
