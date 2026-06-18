import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { debtors, nextAppId } from '../store.js';
import type { Debtor } from '../store.js';
import type { Server } from 'socket.io';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'trabahobayad-secret-key-2025';

function getIO(req: Request): Server { return req.app.get('io') as Server; }

// =============================================================================
// JWT Middleware
// =============================================================================
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET) as { debtorId: string; role: string };
    (req as any).debtorId = decoded.debtorId;
    (req as any).role = decoded.role;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// =============================================================================
// POST /api/auth/register
// =============================================================================
router.post('/register', (req: Request, res: Response) => {
  const { fullName, phone, email, province, debtAmount, bankName, debtAccountNumber, monthlyIncome, skills, customSkills, hoursPerDay, deviceType, splitRatio, gcashNumber, savingsGoal, password } = req.body;

  if (!fullName || !phone || !debtAmount) {
    return res.status(400).json({ error: 'Kailangan ng pangalan, phone, at halaga ng utang' });
  }

  // Check if phone already registered
  for (const [, d] of debtors) {
    if (d.phone === phone) {
      return res.status(409).json({ error: 'Rehistrado na ang numerong ito. Mag-login na lang.' });
    }
  }

  const id = `debtor-${Date.now().toString(36)}-${phone.slice(-4)}`;

  const debtor: Debtor = {
    id, fullName, phone, email: email || '', province: province || '',
    debtAmount: Number(debtAmount), currentBalance: Number(debtAmount),
    withdrawableBalance: 0, totalGrossEarned: 0, totalPaidToDebt: 0,
    splitRatio: Number(splitRatio) || 0.70,
    skills: skills || [], customSkills: customSkills || [],
    hoursPerDay: Number(hoursPerDay) || 4, deviceType: deviceType || 'smartphone',
    bankName: bankName || '', debtAccountNumber: debtAccountNumber || '',
    monthlyIncome: Number(monthlyIncome) || 0, gcashNumber: gcashNumber || '',
    status: 'registered', holidayActive: false, holidayDays: 0,
    lastActiveAt: new Date().toISOString(), createdAt: new Date().toISOString(),
  };

  // Store password hash (for MVP, store as plain — in production use bcrypt)
  (debtor as any).password = password || phone.slice(-4); // Default PIN = last 4 digits of phone
  (debtor as any).agreedToTerms = false;
  (debtor as any).savingsGoal = Number(savingsGoal) || 0;

  debtors.set(id, debtor);

  // Issue JWT
  const token = jwt.sign({ debtorId: id, role: 'debtor' }, JWT_SECRET, { expiresIn: '30d' });

  // Notify agency
  const io = getIO(req);
  io.to('agency').emit('agency_update', { type: 'new_debtor', debtor: { id, fullName, debtAmount: debtor.debtAmount, status: 'registered' } });

  console.log(`[Auth] Registered: ${fullName} (${id}) phone=${phone} debt=₱${debtAmount}`);
  return res.status(201).json({ success: true, token, debtor: sanitizeDebtor(debtor) });
});

// =============================================================================
// POST /api/auth/login
// =============================================================================
router.post('/login', (req: Request, res: Response) => {
  const { phone, password } = req.body;

  if (!phone) return res.status(400).json({ error: 'Phone number required' });

  let foundDebtor: Debtor | null = null;
  for (const [, d] of debtors) {
    if (d.phone === phone) { foundDebtor = d; break; }
  }

  if (!foundDebtor) {
    return res.status(401).json({ error: 'Mali ang numero o password. Subukan ulit.' });
  }

  // Verify password (last 4 of phone or stored password)
  const storedPassword = (foundDebtor as any).password || foundDebtor.phone.slice(-4);
  const inputPassword = password || '';

  if (inputPassword !== storedPassword && inputPassword !== foundDebtor.phone.slice(-4)) {
    return res.status(401).json({ error: 'Mali ang numero o password. Subukan ulit.' });
  }

  // Issue JWT
  const token = jwt.sign({ debtorId: foundDebtor.id, role: 'debtor' }, JWT_SECRET, { expiresIn: '30d' });

  console.log(`[Auth] Login: ${foundDebtor.fullName} (${foundDebtor.id})`);
  return res.json({ success: true, token, debtor: sanitizeDebtor(foundDebtor) });
});

// =============================================================================
// GET /api/auth/me — Protected
// =============================================================================
router.get('/me', authMiddleware, (req: Request, res: Response) => {
  const debtorId = (req as any).debtorId;
  const debtor = debtors.get(debtorId);
  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });
  return res.json(sanitizeDebtor(debtor));
});

// =============================================================================
// PATCH /api/auth/me — Protected, update profile
// =============================================================================
router.patch('/me', authMiddleware, (req: Request, res: Response) => {
  const debtorId = (req as any).debtorId;
  const debtor = debtors.get(debtorId);
  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });

  const allowed = ['splitRatio', 'gcashNumber', 'savingsGoal', 'skills', 'customSkills', 'hoursPerDay', 'deviceType', 'province'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      (debtor as any)[key] = req.body[key];
    }
  }
  if (req.body.agreedToTerms) {
    (debtor as any).agreedToTerms = true;
    (debtor as any).termsAgreedAt = new Date().toISOString();
  }

  debtors.set(debtorId, debtor);
  return res.json({ success: true, debtor: sanitizeDebtor(debtor) });
});

// =============================================================================
// Helper — remove sensitive fields
// =============================================================================
function sanitizeDebtor(d: Debtor) {
  return {
    id: d.id, fullName: d.fullName, phone: d.phone, email: d.email, province: d.province,
    debtAmount: d.debtAmount, currentBalance: d.currentBalance,
    withdrawableBalance: d.withdrawableBalance, totalGrossEarned: d.totalGrossEarned,
    totalPaidToDebt: d.totalPaidToDebt, splitRatio: d.splitRatio,
    skills: d.skills, customSkills: d.customSkills,
    hoursPerDay: d.hoursPerDay, deviceType: d.deviceType,
    bankName: d.bankName, gcashNumber: d.gcashNumber,
    status: d.status, holidayActive: d.holidayActive, holidayDays: d.holidayDays,
    lastActiveAt: d.lastActiveAt, createdAt: d.createdAt,
    agreedToTerms: (d as any).agreedToTerms || false,
    savingsGoal: (d as any).savingsGoal || 0,
  };
}

// =============================================================================
// Seed demo debtor
// =============================================================================
const demoDebtor: Debtor = {
  id: 'debtor-demo-maria', fullName: 'Maria Santos', phone: '09171234001',
  email: 'maria@demo.com', province: 'Metro Manila',
  debtAmount: 45000, currentBalance: 45000, withdrawableBalance: 0,
  totalGrossEarned: 0, totalPaidToDebt: 0, splitRatio: 0.70,
  skills: ['Customer Service', 'Data Entry', 'Transcription'], customSkills: [],
  hoursPerDay: 6, deviceType: 'smartphone', bankName: 'BDO',
  debtAccountNumber: '1234567890', monthlyIncome: 0, gcashNumber: '09171234001',
  status: 'registered', holidayActive: false, holidayDays: 0,
  lastActiveAt: new Date().toISOString(), createdAt: new Date().toISOString(),
};
(demoDebtor as any).password = 'demo123';
(demoDebtor as any).agreedToTerms = true;
(demoDebtor as any).savingsGoal = 0;
debtors.set('debtor-demo-maria', demoDebtor);

export default router;
