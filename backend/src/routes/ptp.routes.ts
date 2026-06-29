import { Router, Request, Response } from 'express';
import type { Server } from 'socket.io';
import { paymentArrangements, ptpRecords, monthlyProgress, debtors, nextArrangementId, nextPtpId, nextProgressId, createNotification } from '../store.js';

const router = Router();
function getIO(req: Request): Server { return req.app.get('io') as Server; }

// =============================================================================
// POST /api/arrangements — Create payment arrangement (agency sets up)
// =============================================================================
router.post('/arrangements', (req: Request, res: Response) => {
  const { debtorId, monthlyTarget, startDate, dueDay, totalMonths, notes } = req.body;
  if (!debtorId || !monthlyTarget) return res.status(400).json({ error: 'debtorId and monthlyTarget required' });

  const arr = {
    id: nextArrangementId(), debtorId, agencyId: 'demo-agency',
    monthlyTarget: Number(monthlyTarget), arrangementStartDate: startDate || new Date().toISOString().slice(0, 10),
    dueDay: Number(dueDay) || 30, totalMonths: Number(totalMonths) || 12,
    status: 'active' as const, notes: notes || '', createdAt: new Date().toISOString(),
  };
  paymentArrangements.push(arr);

  // Create first month progress
  const now = new Date();
  const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prog = {
    id: nextProgressId(), debtorId, arrangementId: arr.id,
    monthYear, targetAmount: Number(monthlyTarget), earnedAmount: 0, paidToDebt: 0,
    status: 'in_progress' as const, updatedAt: new Date().toISOString(),
  };
  monthlyProgress.push(prog);

  console.log(`[PTP] Arrangement created for ${debtorId}: ₱${monthlyTarget}/month`);
  return res.status(201).json({ success: true, arrangement: arr, currentMonth: prog });
});

// =============================================================================
// GET /api/arrangements/:debtorId — Get active arrangement
// =============================================================================
router.get('/arrangements/:debtorId', (req: Request, res: Response) => {
  const arr = paymentArrangements.find(a => a.debtorId === req.params.debtorId && a.status === 'active');
  if (!arr) return res.json({ arrangement: null });
  return res.json({ arrangement: arr });
});

// =============================================================================
// GET /api/arrangements/:debtorId/progress — Monthly progress
// =============================================================================
router.get('/arrangements/:debtorId/progress', (req: Request, res: Response) => {
  const { debtorId } = req.params;
  const arr = paymentArrangements.find(a => a.debtorId === debtorId && a.status === 'active');
  if (!arr) return res.json({ progress: null });

  const now = new Date();
  const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  let prog = monthlyProgress.find(p => p.debtorId === debtorId && p.monthYear === monthYear);
  if (!prog) {
    prog = { id: nextProgressId(), debtorId, arrangementId: arr.id, monthYear, targetAmount: arr.monthlyTarget, earnedAmount: 0, paidToDebt: 0, status: 'in_progress', updatedAt: new Date().toISOString() };
    monthlyProgress.push(prog);
  }

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dueDate = new Date(now.getFullYear(), now.getMonth(), arr.dueDay > daysInMonth ? daysInMonth : arr.dueDay);
  const daysUntilDue = Math.max(0, Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const remaining = Math.max(0, arr.monthlyTarget - prog.paidToDebt);
  const onTrack = prog.paidToDebt >= (arr.monthlyTarget * (now.getDate() / daysInMonth));

  return res.json({
    progress: prog,
    currentMonth: monthYear,
    target: arr.monthlyTarget,
    earnedSoFar: prog.earnedAmount,
    paidSoFar: prog.paidToDebt,
    remaining,
    onTrack,
    daysUntilDue,
    percentage: arr.monthlyTarget > 0 ? Math.round((prog.paidToDebt / arr.monthlyTarget) * 100) : 0,
  });
});

// =============================================================================
// POST /api/ptp — Log Promise to Pay
// =============================================================================
router.post('/ptp', (req: Request, res: Response) => {
  const { debtorId, arrangementId, promiseDate, promiseAmount, channel, notes } = req.body;
  if (!debtorId || !promiseAmount) return res.status(400).json({ error: 'debtorId and promiseAmount required' });

  const ptp = {
    id: nextPtpId(), debtorId, arrangementId: arrangementId || '',
    promiseDate: promiseDate || new Date().toISOString().slice(0, 10),
    promiseAmount: Number(promiseAmount), actualPaid: 0,
    status: 'pending' as const, channel: channel || 'app', notes: notes || '',
    createdAt: new Date().toISOString(),
  };
  ptpRecords.push(ptp);

  const debtor = debtors.get(debtorId);
  const debtorName = debtor?.fullName || 'Debtor';
  const io = getIO(req);

  // Notify agency immediately
  io.to('agency').emit('agency_update', {
    type: 'new_ptp',
    debtorId, debtorName,
    promiseDate: ptp.promiseDate,
    promiseAmount: ptp.promiseAmount,
    channel: ptp.channel,
    notes: ptp.notes,
    timestamp: ptp.createdAt,
  });

  // Schedule due-date reminder notifications for the debtor
  const dueDate = new Date(ptp.promiseDate);
  const now = new Date();
  const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const fmt = (n: number) => `₱${n.toLocaleString('en-PH')}`;

  // Create notifications based on days until due
  const reminders = [
    { days: 15, title: '15 araw bago mag-due', msg: `Kumusta ka! 15 araw na lang bago mag-due ang iyong PTP na ${fmt(ptp.promiseAmount)}. Mag-gig na para maabot ang target!` },
    { days: 10, title: '10 araw bago mag-due', msg: `${fmt(ptp.promiseAmount)} ang pangako mo sa ${new Date(ptp.promiseDate).toLocaleDateString('fil-PH')}. 10 araw na lang — tuloy lang ang pagsisikap!` },
    { days: 5, title: '5 araw na lang!', msg: `Malapit na! ${fmt(ptp.promiseAmount)} ang kailangan mo sa loob ng 5 araw. Tingnan ang mga available na gig ngayon.` },
    { days: 1, title: 'BUKAS NA ANG DUE DATE!', msg: `Bukas na ang due date ng iyong PTP! ${fmt(ptp.promiseAmount)} ang kailangan. Kumpletuhin ang gig ngayon para hindi mapagod.` },
  ];

  reminders.forEach(r => {
    if (daysUntilDue >= r.days) {
      // Schedule via setTimeout for MVP (in production: use a proper job scheduler)
      const delayMs = (daysUntilDue - r.days) * 24 * 60 * 60 * 1000;
      if (delayMs > 0 && delayMs < 30 * 24 * 60 * 60 * 1000) { // Only schedule within 30 days
        setTimeout(() => {
          const notif = createNotification(debtorId, 'due_date_reminder', r.title, r.msg, '/dashboard');
          io.to(`debtor_${debtorId}`).emit('notification', notif);
          console.log(`[PTP Reminder] ${r.days} days before due for ${debtorName}`);
        }, delayMs);
      }
    }
  });

  // If due date is within 15 days, also send immediate notification to confirm
  if (daysUntilDue <= 15 && daysUntilDue > 0) {
    const immNotif = createNotification(debtorId, 'ptp_logged', 'Naka-record na ang iyong PTP', `Pangako: ${fmt(ptp.promiseAmount)} sa ${new Date(ptp.promiseDate).toLocaleDateString('fil-PH')}. Aabisuhan ka sa 15, 10, 5, at 1 araw bago due.`, '/dashboard');
    io.to(`debtor_${debtorId}`).emit('notification', immNotif);
  }

  console.log(`[PTP] Logged: ${debtorName} promises ${fmt(ptp.promiseAmount)} by ${ptp.promiseDate} (${daysUntilDue} days)`);
  return res.status(201).json({ success: true, ptp });
});

// =============================================================================
// GET /api/ptp/:debtorId — All PTPs for a debtor
// =============================================================================
router.get('/ptp/:debtorId', (req: Request, res: Response) => {
  const records = ptpRecords.filter(p => p.debtorId === req.params.debtorId);
  return res.json({ ptpRecords: records });
});

// GET /api/ptp/:debtorId/active — Get active PTP with progress
router.get('/ptp/:debtorId/active', (req: Request, res: Response) => {
  const activePtp = ptpRecords.find(p => p.debtorId === req.params.debtorId && p.status === 'pending');
  if (!activePtp) {
    // Check for most recent kept PTP
    const keptPtp = ptpRecords.filter(p => p.debtorId === req.params.debtorId && p.status === 'kept').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    return res.json({ activePtp: null, lastKeptPtp: keptPtp || null, withdrawalLocked: false });
  }
  const progress = activePtp.promiseAmount > 0 ? Math.round((activePtp.actualPaid / activePtp.promiseAmount) * 100) : 0;
  const remaining = Math.max(0, activePtp.promiseAmount - activePtp.actualPaid);
  const daysUntilDue = Math.ceil((new Date(activePtp.promiseDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return res.json({
    activePtp, progress, remaining, daysUntilDue,
    withdrawalLocked: activePtp.actualPaid < activePtp.promiseAmount,
  });
});

// =============================================================================
// PATCH /api/ptp/:id/status — Update PTP status
// =============================================================================
router.patch('/ptp/:id/status', (req: Request, res: Response) => {
  const ptp = ptpRecords.find(p => p.id === req.params.id);
  if (!ptp) return res.status(404).json({ error: 'PTP not found' });
  ptp.status = req.body.status || ptp.status;
  if (req.body.actualPaid !== undefined) ptp.actualPaid = Number(req.body.actualPaid);
  return res.json({ success: true, ptp });
});

// =============================================================================
// GET /api/ptp/summary — Monthly summary for agency
// =============================================================================
router.get('/ptp/summary/all', (_req: Request, res: Response) => {
  const now = new Date();
  const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentProgress = monthlyProgress.filter(p => p.monthYear === monthYear);

  const metCount = currentProgress.filter(p => p.status === 'met').length;
  const onTrackCount = currentProgress.filter(p => p.status === 'in_progress' && p.paidToDebt > 0).length;
  const atRiskCount = currentProgress.filter(p => p.status === 'in_progress' && p.paidToDebt === 0).length;

  return res.json({ month: monthYear, met: metCount, onTrack: onTrackCount, atRisk: atRiskCount, total: currentProgress.length });
});

// GET /api/ptp/stats/:debtorId — PTP statistics for a debtor
router.get('/ptp/stats/:debtorId', (req: Request, res: Response) => {
  const records = ptpRecords.filter(p => p.debtorId === req.params.debtorId);
  const total = records.length;
  const kept = records.filter(p => p.status === 'kept').length;
  const broken = records.filter(p => p.status === 'broken').length;
  const partial = records.filter(p => p.status === 'partial').length;
  const pending = records.filter(p => p.status === 'pending').length;
  const keptRate = total > 0 ? Math.round((kept / total) * 100) : 0;
  return res.json({ total, kept, broken, partial, pending, keptRate });
});

// GET /api/ptp/broken/all — All broken PTPs (agency use)
router.get('/ptp/broken/all', (_req: Request, res: Response) => {
  const broken = ptpRecords.filter(p => p.status === 'broken');
  const enriched = broken.map(p => {
    const debtor = debtors.get(p.debtorId);
    return { ...p, debtorName: debtor?.fullName || 'Unknown' };
  });
  return res.json({ brokenPtps: enriched });
});

// GET /api/ptp/all — All PTPs for agency overview
router.get('/ptp/all', (_req: Request, res: Response) => {
  const enriched = ptpRecords.map(p => {
    const debtor = debtors.get(p.debtorId);
    return { ...p, debtorName: debtor?.fullName || 'Unknown' };
  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return res.json({ ptpRecords: enriched });
});

export default router;

// =============================================================================
// Helper: Update monthly progress after split payment (called from applications route)
// =============================================================================
export function updateMonthlyProgressAfterPayment(debtorId: string, grossAmount: number, debtShare: number) {
  const now = new Date();
  const monthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Update monthly progress
  const prog = monthlyProgress.find(p => p.debtorId === debtorId && p.monthYear === monthYear);
  if (prog) {
    prog.earnedAmount += grossAmount;
    prog.paidToDebt += debtShare;
    prog.updatedAt = new Date().toISOString();

    const arr = paymentArrangements.find(a => a.debtorId === debtorId && a.status === 'active');
    if (arr && prog.paidToDebt >= arr.monthlyTarget) {
      prog.status = 'met';
    }
  }

  // Update active PTP record's actualPaid
  const activePtp = ptpRecords.find(p => p.debtorId === debtorId && p.status === 'pending');
  if (activePtp) {
    activePtp.actualPaid += debtShare;
    // Check if PTP commitment is met
    if (activePtp.actualPaid >= activePtp.promiseAmount) {
      activePtp.status = 'kept';
      // Notify debtor that PTP is fulfilled — withdrawal now unlocked
      createNotification(debtorId, 'ptp_kept', 'Natupad mo ang iyong PTP! 🎉', `Nabayaran mo na ang ₱${activePtp.promiseAmount.toLocaleString('en-PH')} na ipinangako mo. Pwede ka nang mag-withdraw ng iyong kita sa wallet!`, '/wallet');
    }
  }
}
