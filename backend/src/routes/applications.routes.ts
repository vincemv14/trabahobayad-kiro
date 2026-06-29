import { Router, Request, Response } from 'express';
import type { Server } from 'socket.io';
import multer from 'multer';
import path from 'path';
import { applications, debtors, splitTransactions, gigListings, nextAppId, nextTxId, createNotification, workerRatings, nextRatingId, getDebtorAverageRating } from '../store.js';
import { updateMonthlyProgressAfterPayment } from './ptp.routes.js';

// File upload config
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, 'uploads/proof/'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${req.params.id}-${Date.now()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.docx', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

const router = Router();
function getIO(req: Request): Server { return req.app.get('io') as Server; }

// =============================================================================
// POST /api/applications — Debtor submits application with cover message
// =============================================================================
const TASK_LIMIT = 5;
const ACTIVE_STATUSES = ['pending', 'approved', 'in_progress', 'submitted'];

function getActiveTaskCount(debtorId: string): number {
  return applications.filter(a => a.debtorId === debtorId && ACTIVE_STATUSES.includes(a.status)).length;
}

router.post('/', (req: Request, res: Response) => {
  const { debtorId, gigId, taskTitle, amount, coverMessage } = req.body;
  if (!debtorId || !gigId || !taskTitle || !amount || !coverMessage) {
    return res.status(400).json({ error: 'Missing required fields (including coverMessage)' });
  }

  // 5-task limit check
  const activeCount = getActiveTaskCount(debtorId);
  if (activeCount >= TASK_LIMIT) {
    return res.status(400).json({
      error: 'task_limit_reached',
      message: 'Naabot mo na ang limitasyon ng 5 aktibong tasks. Kumpletuhin muna ang isa bago mag-apply ulit.',
      active_count: activeCount,
      limit: TASK_LIMIT,
    });
  }

  const debtor = debtors.get(debtorId);
  const skills = debtor?.skills || [];

  const app = {
    id: nextAppId(), debtorId, gigId, taskTitle, amount: Number(amount),
    coverMessage, skills,
    status: 'pending' as const, appliedAt: new Date().toISOString(),
  };
  applications.push(app);

  const workerId = `Worker #${debtorId.slice(-4).toUpperCase().padStart(4, '0')}`;
  const io = getIO(req);

  // Notify client of new application
  io.to('client_all').emit('new_application', {
    id: app.id, workerId, taskTitle, amount: app.amount,
    coverMessage, skills, appliedAt: app.appliedAt, status: 'pending',
  });

  // Update gig applicants count
  const gig = gigListings.find(g => g.id === gigId);
  if (gig) gig.applicantsCount = (gig.applicantsCount || 0) + 1;

  console.log(`[App] New application: ${app.id} from ${workerId} for "${taskTitle}"`);
  return res.status(201).json({ success: true, application: app });
});

// =============================================================================
// PATCH /api/applications/:id/approve — Client approves application
// =============================================================================
router.patch('/:id/approve', (req: Request, res: Response) => {
  const app = applications.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  if (app.status !== 'pending') return res.status(400).json({ error: 'Can only approve pending applications' });

  app.status = 'approved';
  app.approvedAt = new Date().toISOString();

  const io = getIO(req);
  // Notify debtor
  io.to(`debtor_${app.debtorId}`).emit('application_approved', {
    applicationId: app.id, gigId: app.gigId, taskTitle: app.taskTitle,
  });
  // Create notification
  const notif = createNotification(app.debtorId, 'application_approved', 'Na-approve ang iyong application!', `Na-approve ka para sa "${app.taskTitle}". Simulan mo na ang trabaho!`, '/gigs');
  io.to(`debtor_${app.debtorId}`).emit('notification', notif);

  io.to('client_all').emit('application_status_changed', { id: app.id, status: 'approved' });

  console.log(`[App] Approved: ${app.id} for "${app.taskTitle}"`);
  return res.json({ success: true, application: app });
});

// =============================================================================
// PATCH /api/applications/:id/reject — Client rejects application
// =============================================================================
router.patch('/:id/reject', (req: Request, res: Response) => {
  const app = applications.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  if (app.status !== 'pending') return res.status(400).json({ error: 'Can only reject pending applications' });

  app.status = 'rejected';
  app.rejectionReason = req.body.reason || '';

  const io = getIO(req);
  io.to(`debtor_${app.debtorId}`).emit('application_rejected', {
    applicationId: app.id, gigId: app.gigId, taskTitle: app.taskTitle,
    reason: app.rejectionReason,
  });

  io.to('client_all').emit('application_status_changed', { id: app.id, status: 'rejected' });

  console.log(`[App] Rejected: ${app.id} reason: "${app.rejectionReason}"`);
  return res.json({ success: true, application: app });
});

// =============================================================================
// PATCH /api/applications/:id/start — Debtor starts work (after approval)
// =============================================================================
router.patch('/:id/start', (req: Request, res: Response) => {
  const app = applications.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  if (app.status !== 'approved') return res.status(400).json({ error: 'Must be approved first' });

  app.status = 'in_progress';
  app.startedAt = new Date().toISOString();

  const io = getIO(req);
  const workerId = `Worker #${app.debtorId.slice(-4).toUpperCase().padStart(4, '0')}`;
  io.to('client_all').emit('application_status_changed', { id: app.id, status: 'in_progress', workerId, taskTitle: app.taskTitle });

  return res.json({ success: true, application: app });
});

// =============================================================================
// PATCH /api/applications/:id/submit — Debtor submits completed work with proof
// =============================================================================
router.patch('/:id/submit', upload.single('proofFile'), (req: Request, res: Response) => {
  const app = applications.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  if (app.status !== 'in_progress' && app.status !== 'submitted') return res.status(400).json({ error: 'Must be in_progress or resubmitting' });

  const proofText = req.body.submissionText || req.body.proofText || '';
  if (proofText.length < 20) return res.status(400).json({ error: 'Proof text must be at least 20 characters' });

  app.status = 'submitted';
  app.submittedAt = new Date().toISOString();
  app.submissionText = proofText;
  app.proofText = proofText;
  app.proofSubmittedAt = app.submittedAt;
  app.revisionCount = (app.revisionCount || 0);

  // Handle file upload
  if (req.file) {
    const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(path.extname(req.file.originalname).toLowerCase());
    app.proofType = isImage ? 'photo' : 'file';
    app.proofUrl = `/uploads/proof/${req.file.filename}`;
    app.proofFilename = req.file.originalname;
  } else {
    app.proofType = 'text';
  }

  const workerId = `Worker #${app.debtorId.slice(-4).toUpperCase().padStart(4, '0')}`;
  const io = getIO(req);
  io.to('client_all').emit('task_submitted', {
    id: app.id, workerId, taskTitle: app.taskTitle, amount: app.amount,
    submittedAt: app.submittedAt, submissionText: app.submissionText,
    proofType: app.proofType, proofUrl: app.proofUrl, proofFilename: app.proofFilename,
    status: 'submitted',
  });

  console.log(`[Submit] ${app.id} proof: ${app.proofType} — "${proofText.slice(0, 50)}"`);
  return res.json({ success: true, application: app });
});

// GET /api/applications/:id/proof — get proof details for client review
router.get('/:id/proof', (req: Request, res: Response) => {
  const app = applications.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  return res.json({
    proofType: app.proofType, proofUrl: app.proofUrl, proofText: app.proofText,
    proofFilename: app.proofFilename, proofSubmittedAt: app.proofSubmittedAt,
    submissionText: app.submissionText, revisionCount: app.revisionCount,
  });
});

// =============================================================================
// POST /api/applications/client/:id/approve — Client approves WORK and pays
// =============================================================================
router.post('/client/:id/approve', (req: Request, res: Response) => {
  const app = applications.find(a => a.id === req.params.id);
  if (!app) return res.status(404).json({ error: 'Not found' });
  if (app.status !== 'submitted') return res.status(400).json({ error: 'Can only pay for submitted work' });

  app.status = 'completed';
  app.completedAt = new Date().toISOString();

  // --- SPLIT ENGINE ---
  let debtor = debtors.get(app.debtorId);
  if (!debtor) {
    debtor = { id: app.debtorId, fullName: 'User', phone: '', email: '', province: '', debtAmount: 45000, currentBalance: 45000, withdrawableBalance: 0, totalGrossEarned: 0, totalPaidToDebt: 0, splitRatio: 0.70, skills: [], customSkills: [], hoursPerDay: 4, deviceType: 'smartphone', bankName: '', debtAccountNumber: '', monthlyIncome: 0, gcashNumber: '', status: 'earning', holidayActive: false, holidayDays: 0, lastActiveAt: new Date().toISOString(), createdAt: new Date().toISOString() };
    debtors.set(app.debtorId, debtor);
  }

  const grossAmount = app.amount;
  const splitRatio = debtor.splitRatio;
  let debtShare = Math.round(grossAmount * splitRatio * 100) / 100;
  const debtorShare = Math.round((grossAmount - debtShare) * 100) / 100;
  if (debtShare > debtor.currentBalance) debtShare = debtor.currentBalance;

  debtor.currentBalance = Math.max(0, debtor.currentBalance - debtShare);
  debtor.withdrawableBalance += debtorShare;
  debtor.totalGrossEarned += grossAmount;
  debtor.totalPaidToDebt += debtShare;
  debtor.status = 'earning';
  debtor.lastActiveAt = new Date().toISOString();
  if (!debtor.holidayActive) { debtor.holidayActive = true; debtor.holidayDays = 30; }
  if (debtor.currentBalance === 0) debtor.status = 'cleared';
  debtors.set(app.debtorId, debtor);

  // Record transaction
  splitTransactions.push({ id: nextTxId(), debtorId: app.debtorId, debtorName: debtor.fullName, taskTitle: app.taskTitle, grossAmount, debtShare, debtorShare, splitRatio, timestamp: app.completedAt! });

  // Update monthly payment progress (PTP system)
  updateMonthlyProgressAfterPayment(app.debtorId, grossAmount, debtShare);

  // Update gig
  const gig = gigListings.find(g => g.id === app.gigId);
  if (gig) gig.completedSlots++;

  const io = getIO(req);

  // Emit to debtor
  console.log(`[Split] Emitting to debtor_${app.debtorId}: ₱${grossAmount} → ₱${debtShare} debt + ₱${debtorShare} wallet`);
  io.to(`debtor_${app.debtorId}`).emit('balance_update', {
    newDebtBalance: debtor.currentBalance, debtPaid: debtShare, debtorEarned: debtorShare,
    newWithdrawable: debtor.withdrawableBalance, totalPaid: debtor.totalPaidToDebt,
    totalGrossEarned: debtor.totalGrossEarned, grossAmount, splitRatio,
    holidayActive: debtor.holidayActive, taskTitle: app.taskTitle,
  });

  io.to(`debtor_${app.debtorId}`).emit('payment_received', {
    taskTitle: app.taskTitle, grossAmount, debtShare, debtorShare, timestamp: app.completedAt,
  });

  // Payment notification
  const payNotif = createNotification(app.debtorId, 'task_approved', `Nabayaran ka na! ₱${grossAmount}`, `₱${debtShare} napunta sa utang, ₱${debtorShare} sa wallet mo. Galing!`, '/wallet');
  io.to(`debtor_${app.debtorId}`).emit('notification', payNotif);

  // Check milestones
  if (debtor.debtAmount > 0) {
    const pctPaid = ((debtor.debtAmount - debtor.currentBalance) / debtor.debtAmount) * 100;
    const milestones = [25, 50, 75, 100];
    const prevPct = ((debtor.debtAmount - (debtor.currentBalance + debtShare)) / debtor.debtAmount) * 100;
    for (const m of milestones) {
      if (prevPct < m && pctPaid >= m) {
        const msgs: Record<number, string> = { 25: 'Isang-kapat na ng utang mo ang nabayad! Magaling!', 50: 'KALAHATI NA! Grabe ang progress mo. Patuloy lang!', 75: 'Tatlong-kapat na! Halos nandoon ka na. Kaya mo ito!', 100: 'MALINIS NA ANG IYONG PANGALAN! Welcome sa bagong simula!' };
        const mNotif = createNotification(app.debtorId, 'milestone', `${m}% Milestone!`, msgs[m] || '', '/dashboard');
        io.to(`debtor_${app.debtorId}`).emit('notification', mNotif);
        break;
      }
    }
  }

  // Emit to agency
  io.to('agency').emit('agency_update', { type: 'payment', debtorId: app.debtorId, debtorName: debtor.fullName, amount: debtShare, newBalance: debtor.currentBalance, taskTitle: app.taskTitle, timestamp: app.completedAt });

  // Emit to client
  io.to('client_all').emit('application_status_changed', { id: app.id, status: 'completed' });

  return res.json({ success: true, application: app, split: { grossAmount, debtShare, debtorShare, splitRatio }, debtor });
});

// =============================================================================
// RATING SYSTEM — Client rates debtor after payment
// =============================================================================
router.post('/rate/:applicationId', (req: Request, res: Response) => {
  const { applicationId } = req.params;
  const { qualityScore, timelinessScore, communicationScore, feedback, clientId } = req.body;

  const app = applications.find(a => a.id === applicationId);
  if (!app) return res.status(404).json({ error: 'Application not found' });
  if (app.status !== 'completed') return res.status(400).json({ error: 'Can only rate completed tasks' });

  // Check if already rated
  const existing = workerRatings.find(r => r.applicationId === applicationId);
  if (existing) return res.status(409).json({ error: 'Already rated' });

  const quality = Math.max(1, Math.min(5, Number(qualityScore) || 3));
  const timeliness = Math.max(1, Math.min(5, Number(timelinessScore) || 3));
  const communication = Math.max(1, Math.min(5, Number(communicationScore) || 3));
  const overall = Math.round(((quality + timeliness + communication) / 3) * 10) / 10;

  const rating = {
    id: nextRatingId(), debtorId: app.debtorId, clientId: clientId || 'demo-client',
    applicationId, taskTitle: app.taskTitle,
    qualityScore: quality, timelinessScore: timeliness, communicationScore: communication,
    overallScore: overall, feedback: feedback || '', createdAt: new Date().toISOString(),
  };
  workerRatings.push(rating);

  // Notify debtor
  const avgRating = getDebtorAverageRating(app.debtorId);
  const io = getIO(req);
  const notif = createNotification(app.debtorId, 'rating_received', `May bagong rating ka: ${overall}/5 ⭐`, `Na-rate ka ng kliyente para sa "${app.taskTitle}". Overall average mo: ${avgRating.average}/5`, '/profile');
  io.to(`debtor_${app.debtorId}`).emit('notification', notif);

  console.log(`[Rating] ${app.debtorId} rated ${overall}/5 for "${app.taskTitle}"`);
  return res.status(201).json({ success: true, rating, averageRating: avgRating });
});

// GET /api/applications/ratings/:debtorId — get all ratings for a debtor
router.get('/ratings/:debtorId', (req: Request, res: Response) => {
  const ratings = workerRatings.filter(r => r.debtorId === req.params.debtorId);
  const avg = getDebtorAverageRating(req.params.debtorId);
  return res.json({ ratings, average: avg.average, count: avg.count });
});

// =============================================================================
// GET endpoints
// =============================================================================
router.get('/debtor/:debtorId', (req: Request, res: Response) => {
  const apps = applications.filter(a => a.debtorId === req.params.debtorId);
  return res.json({ applications: apps });
});

// GET /api/applications/task-count/:debtorId — get active task count and remaining slots
router.get('/task-count/:debtorId', (req: Request, res: Response) => {
  const activeCount = getActiveTaskCount(req.params.debtorId);
  return res.json({ active_count: activeCount, limit: TASK_LIMIT, remaining_slots: TASK_LIMIT - activeCount });
});

router.get('/client/all', (_req: Request, res: Response) => {
  const clientApps = applications.map(a => ({
    ...a, workerId: `Worker #${a.debtorId.slice(-4).toUpperCase().padStart(4, '0')}`,
  }));
  return res.json({ applications: clientApps });
});

router.get('/state/:debtorId', (req: Request, res: Response) => {
  const debtor = debtors.get(req.params.debtorId);
  if (!debtor) return res.json({ currentBalance: 0, withdrawableBalance: 0, totalPaidToDebt: 0, totalGrossEarned: 0, splitRatio: 0.70, holidayActive: false });
  return res.json(debtor);
});

export default router;
