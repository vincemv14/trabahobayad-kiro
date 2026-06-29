// =============================================================================
// TrabahoBayad — Platform Routes (Registration, Gigs, Client Tasks, Agency)
// =============================================================================

import { Router, Request, Response } from 'express';
import type { Server } from 'socket.io';
import { debtors, gigListings, splitTransactions, applications, clients, nextGigId, ptpRecords } from '../store.js';
import type { Debtor, GigListing } from '../store.js';

const router = Router();
function getIO(req: Request): Server { return req.app.get('io') as Server; }

// =============================================================================
// DEBTOR REGISTRATION
// =============================================================================
router.post('/register', (req: Request, res: Response) => {
  const { fullName, phone, email, province, debtAmount, bankName, debtAccountNumber, monthlyIncome, skills, customSkills, hoursPerDay, deviceType, splitRatio, gcashNumber } = req.body;

  if (!fullName || !phone || !debtAmount) return res.status(400).json({ error: 'Missing required fields' });

  const id = `debtor-${phone.replace(/\D/g, '').slice(-4)}`;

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
    totalWithdrawn: 0,
    lastActiveAt: new Date().toISOString(), createdAt: new Date().toISOString(),
  };

  debtors.set(id, debtor);

  // Notify agency
  const io = getIO(req);
  io.to('agency').emit('agency_update', { type: 'new_debtor', debtor: { id, fullName, debtAmount: debtor.debtAmount, status: 'registered' } });

  console.log(`[Register] New debtor: ${fullName} (${id}) debt=₱${debtAmount}`);
  return res.status(201).json({ success: true, debtor });
});

// GET /api/debtors/:id — Get debtor profile
router.get('/debtors/:id', (req: Request, res: Response) => {
  const debtor = debtors.get(req.params.id);
  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });
  return res.json(debtor);
});

// PATCH /api/debtors/:id/split-ratio
router.patch('/debtors/:id/split-ratio', (req: Request, res: Response) => {
  const debtor = debtors.get(req.params.id);
  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });
  const { splitRatio } = req.body;
  if (splitRatio !== 0.7 && splitRatio !== 0.8) return res.status(400).json({ error: 'Must be 0.7 or 0.8' });
  debtor.splitRatio = splitRatio;
  debtors.set(debtor.id, debtor);
  return res.json({ success: true, splitRatio });
});

// POST /api/wallet/withdraw
router.post('/wallet/withdraw', (req: Request, res: Response) => {
  const { debtorId, amount } = req.body;
  const debtor = debtors.get(debtorId);
  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });
  if (Number(amount) < 100) return res.status(400).json({ error: 'Minimum ₱100' });
  if (Number(amount) > debtor.withdrawableBalance) return res.status(400).json({ error: 'Insufficient balance' });

  // Check if active PTP is met — withdrawal locked until PTP commitment is fulfilled
  const activePtp = ptpRecords.find(p => p.debtorId === debtorId && p.status === 'pending');
  if (activePtp && activePtp.actualPaid < activePtp.promiseAmount) {
    const remaining = activePtp.promiseAmount - activePtp.actualPaid;
    return res.status(403).json({
      error: 'ptp_not_met',
      message: `Kumpletuhin muna ang PTP mo (₱${remaining.toLocaleString('en-PH')} pa ang kulang) bago mag-withdraw.`,
      ptpRemaining: remaining,
      ptpAmount: activePtp.promiseAmount,
      ptpPaid: activePtp.actualPaid,
    });
  }

  debtor.withdrawableBalance -= Number(amount);
  debtor.totalWithdrawn = (debtor.totalWithdrawn || 0) + Number(amount);
  debtors.set(debtor.id, debtor);

  // Emit withdrawal event to debtor's room so Dashboard/Profile update in real-time
  const io = getIO(req);
  io.to(`debtor_${debtor.id}`).emit('withdrawal_update', {
    newWithdrawable: debtor.withdrawableBalance,
    totalWithdrawn: debtor.totalWithdrawn,
    amountWithdrawn: Number(amount),
  });

  return res.json({ success: true, newBalance: debtor.withdrawableBalance, totalWithdrawn: debtor.totalWithdrawn });
});

// =============================================================================
// GIGS FEED
// =============================================================================
router.get('/gigs', (_req: Request, res: Response) => {
  const activeGigs = gigListings.filter(g => g.status === 'active');
  return res.json({ gigs: activeGigs });
});

// =============================================================================
// SMART SKILL MATCHING — GET /api/gigs/feed/:debtorId
// Rule-based scoring (fast, no AI API call needed)
// =============================================================================

// Category affinity map: skill → categories it matches well
const CATEGORY_AFFINITY: Record<string, string[]> = {
  'customer service': ['Online Tasks', 'Computer'],
  'data entry': ['Online Tasks', 'Computer'],
  'transcription': ['Online Tasks'],
  'social media': ['Creative', 'Online Tasks'],
  'content writing': ['Creative', 'Online Tasks'],
  'graphic design': ['Creative'],
  'video editing': ['Creative'],
  'virtual assistant': ['Online Tasks', 'Computer'],
  'delivery': ['Delivery', 'Errands'],
  'cleaning': ['Paglilinis'],
  'tutoring': ['Tutoring'],
  'warehouse': ['Delivery', 'Errands'],
};

function calculateMatchScore(debtor: { skills: string[]; customSkills: string[]; deviceType: string; province: string }, gig: GigListing): { score: number; matchedSkills: string[]; reasoning: string; hidden: boolean } {
  let score = 0;
  const reasons: string[] = [];
  const debtorSkillSet = new Set([...(debtor.skills || []), ...(debtor.customSkills || [])].map(s => s.toLowerCase()));
  const gigSkills = (gig.requiredSkills || []).map(s => s.toLowerCase());

  // LOCATION CHECK — hard filter for physical gigs
  const PHYSICAL_CATEGORIES = ['Delivery', 'Paglilinis', 'Repair', 'Errands'];
  const isPhysical = PHYSICAL_CATEGORIES.includes(gig.category);

  if (isPhysical && debtor.province) {
    // Physical gig: debtor must be in same province/area
    // If gig has no province set, assume available everywhere
    const gigProvince = (gig as any).province || '';
    if (gigProvince && gigProvince.toLowerCase() !== debtor.province.toLowerCase()) {
      // HARD DISQUALIFY — wrong location for physical gig
      return { score: 0, matchedSkills: [], reasoning: 'Hindi available sa iyong lokasyon.', hidden: true };
    }
    reasons.push('Malapit sa iyong lokasyon');
    score += 10;
  } else if (!isPhysical) {
    // Virtual gig — available everywhere, full location points
    score += 5;
    reasons.push('Virtual — pwede kahit saan');
  }

  // SKILL MATCH — up to 60 points
  const matchedSkills = gigSkills.filter(s => debtorSkillSet.has(s));
  const skillMatchRatio = gigSkills.length > 0 ? matchedSkills.length / gigSkills.length : 0.5;
  score += Math.round(skillMatchRatio * 60);
  if (matchedSkills.length > 0) reasons.push(`Tugma ang skill mo: ${matchedSkills.join(', ')}`);

  // CATEGORY AFFINITY — up to 20 points
  const debtorCategories = new Set<string>();
  debtorSkillSet.forEach(skill => {
    const cats = CATEGORY_AFFINITY[skill] || [];
    cats.forEach(c => debtorCategories.add(c));
  });
  if (debtorCategories.has(gig.category)) {
    score += 20;
    reasons.push('Tugma ang kategorya sa iyong expertise');
  }

  // DEVICE MATCH — up to 15 points
  const deviceLevels: Record<string, number> = { 'basic_android': 1, 'smartphone': 2, 'laptop': 3 };
  const debtorLevel = deviceLevels[debtor.deviceType] || 2;
  const needsLaptop = (gig.toolsNeeded || []).some(t => t.toLowerCase().includes('laptop') || t.toLowerCase().includes('desktop') || t.toLowerCase().includes('computer'));
  const gigLevel = needsLaptop ? 3 : 2;
  if (debtorLevel >= gigLevel) {
    score += 15;
    reasons.push('May tamang device ka');
  } else {
    score -= 10;
  }

  // Clamp
  score = Math.max(5, Math.min(100, score));

  const reasoning = reasons.length > 0
    ? reasons.slice(0, 2).join('. ') + '.'
    : score >= 40 ? 'Pwede mo itong subukan base sa iyong profile.' : 'Hindi gaanong tugma sa current skills mo.';

  return { score, matchedSkills, reasoning, hidden: false };
}

router.get('/gigs/feed/:debtorId', (req: Request, res: Response) => {
  const { debtorId } = req.params;
  const debtor = debtors.get(debtorId);

  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });

  const activeGigs = gigListings.filter(g => g.status === 'active');
  if (activeGigs.length === 0) return res.json({ highMatch: [], lowMatch: [] });

  // Score all gigs — filter out location-disqualified ones
  const scoredGigs = activeGigs.map(gig => {
    const { score, matchedSkills, reasoning, hidden } = calculateMatchScore(debtor, gig);
    return { ...gig, matchScore: score, matchReasoning: reasoning, matchedSkills, hidden };
  }).filter(g => !g.hidden).sort((a, b) => b.matchScore - a.matchScore);

  // Split into high and low match
  const highMatch = scoredGigs.filter(g => g.matchScore >= 40);
  const lowMatch = scoredGigs.filter(g => g.matchScore < 40);

  console.log(`[Match] Scored ${scoredGigs.length} gigs for ${debtor.fullName}: ${highMatch.length} high, ${lowMatch.length} low`);
  return res.json({ highMatch, lowMatch });
});

// Keep old endpoint for backward compat
router.post('/gigs/match/:debtorId', (req: Request, res: Response) => {
  const { debtorId } = req.params;
  const debtor = debtors.get(debtorId);
  if (!debtor) return res.status(404).json({ error: 'Debtor not found' });
  const activeGigs = gigListings.filter(g => g.status === 'active');
  const matches = activeGigs.map(gig => {
    const { score, reasoning, hidden } = calculateMatchScore(debtor, gig);
    return { ...gig, matchScore: score, matchReasoning: reasoning, hidden };
  }).filter(g => !g.hidden).sort((a, b) => b.matchScore - a.matchScore);
  return res.json({ matches });
});

// =============================================================================
// CLIENT TASK POSTING
// =============================================================================

// Category mapping: client form category → debtor gig feed tab
const CATEGORY_MAP: Record<string, string> = {
  'Data Entry': 'Online Tasks',
  'Transcription': 'Online Tasks',
  'Content Writing': 'Creative',
  'Image Annotation': 'Online Tasks',
  'Survey': 'Online Tasks',
  'Translation': 'Online Tasks',
  'Customer Support': 'Online Tasks',
  'Graphic Design': 'Creative',
  'Delivery': 'Delivery',
  'Cleaning': 'Paglilinis',
  'Computer Tasks': 'Computer',
  'Tutoring': 'Tutoring',
  'Errands': 'Errands',
  'Repair': 'Repair',
  'Other': 'Online Tasks',
};

router.post('/client/tasks', (req: Request, res: Response) => {
  const { title, description, category, requiredSkills, payoutAmount, payoutSpeed, slots, estimatedTime, submissionFormat, deadline, clientId, howToDo, toolsNeeded, tipsForSuccess } = req.body;

  if (!title || !payoutAmount) return res.status(400).json({ error: 'Title and payout required' });

  const client = clients.get(clientId || 'demo-client');
  const mappedTab = CATEGORY_MAP[category] || 'Online Tasks';

  const gig: GigListing = {
    id: nextGigId(), title, description: description || '',
    category: mappedTab, requiredSkills: requiredSkills || [],
    payoutAmount: Number(payoutAmount), payoutSpeed: payoutSpeed || 'Per task',
    payoutType: payoutSpeed || 'Per task', paymentTimeline: '24-48 oras',
    slots: Number(slots) || 1, filledSlots: 0, completedSlots: 0,
    platform: client?.name || 'Client', clientId: clientId || 'demo-client',
    status: 'active', estimatedTime: estimatedTime || '1-2 hours',
    submissionFormat: submissionFormat || 'Text Response',
    deadline: deadline || '', createdAt: new Date().toISOString(),
    fullDescription: description || '', howToDo: howToDo || [], toolsNeeded: toolsNeeded || [],
    skillLevel: 'Baguhan', tipsForSuccess: tipsForSuccess || [], applicantsCount: 0,
    whatToSubmit: req.body.whatToSubmit || 'Screenshot o file ng completed work', sampleOutput: '',
  };

  gigListings.push(gig);

  // Emit to all debtors with mapped tab info
  const io = getIO(req);
  io.to('all_debtors').emit('new_gig', {
    ...gig,
    mappedTab,
    clientCompanyName: client?.name || 'Client',
    postedAt: gig.createdAt,
  });

  console.log(`[Tasks] New gig posted: "${title}" ₱${payoutAmount} by ${gig.platform} → tab: ${mappedTab}`);
  return res.status(201).json({ success: true, gig, mappedTab });
});

// =============================================================================
// AGENCY DATA (all from real store — no mocks)
// =============================================================================
router.get('/agency/data', (_req: Request, res: Response) => {
  const allDebtors = Array.from(debtors.values());
  const totalPortfolio = allDebtors.reduce((s, d) => s + d.debtAmount, 0);
  const totalRecovered = allDebtors.reduce((s, d) => s + d.totalPaidToDebt, 0);
  const activeEarners = allDebtors.filter(d => d.status === 'earning').length;
  const holidayCount = allDebtors.filter(d => d.holidayActive).length;

  return res.json({
    portfolio: {
      totalAccounts: allDebtors.length,
      totalPortfolio,
      totalRecovered,
      recoveryRate: totalPortfolio > 0 ? Math.round((totalRecovered / totalPortfolio) * 10000) / 100 : 0,
      activeEarners,
      holidayCount,
    },
    debtors: allDebtors.map(d => ({
      id: d.id, fullName: d.fullName, debtAmount: d.debtAmount,
      currentBalance: d.currentBalance, totalGrossEarned: d.totalGrossEarned,
      splitRatio: d.splitRatio, status: d.status, holidayActive: d.holidayActive,
      lastActiveAt: d.lastActiveAt, createdAt: d.createdAt,
    })),
    transactions: splitTransactions.slice().reverse().slice(0, 50),
    applications: applications.slice().reverse().slice(0, 50),
  });
});

// =============================================================================
// AI FINANCIAL PLANNER
// =============================================================================
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';

router.post('/ai/financial-plan', async (req: Request, res: Response) => {
  const { debtorId } = req.body;
  const debtor = debtors.get(debtorId);

  const withdrawable = debtor?.withdrawableBalance || 0;
  const debtBalance = debtor?.currentBalance || 0;
  const province = debtor?.province || 'Philippines';
  const grossEarned = debtor?.totalGrossEarned || 0;
  const debtorShare = withdrawable;

  const prompt = `You are a caring Filipino financial advisor. A person just earned money from a gig task while paying off their debt.

Their situation:
- Just earned (gross): PHP ${grossEarned}
- Their share (30%): PHP ${debtorShare}
- Remaining debt: PHP ${debtBalance}
- Province: ${province}

Give them a short, warm, practical financial plan in Filipino (Tagalog) for their PHP ${debtorShare}.

Format as exactly 4 bullet points, each starting with • :
• Savings tip (suggest saving even PHP 20-50)
• Essential expenses to cover first (pamasahe, pagkain, load)
• One encouraging line about their debt progress
• One practical tip to earn more next time

Rules: Under 5 sentences total. Warm not preachy. Simple Filipino. Address as ka/ikaw. No markdown formatting, just plain text bullets.`;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    // Fallback advice if no API key
    return res.json({ success: true, advice: [
      { text: `Magtabi ka ng kahit PHP 30 — maliit man yan, malaki ang epekto sa future mo.`, type: 'savings' },
      { text: `Unahin mo muna ang pamasahe at pagkain mo para sa bukas. Load din kung kailangan.`, type: 'expenses' },
      { text: `Magaling ka! Unti-unti nang bumababa ang utang mo. Tuloy lang!`, type: 'progress' },
      { text: `Subukan mo rin mag-apply sa iba pang gig para mas mabilis kumita.`, type: 'tip' },
    ]});
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 300,
        temperature: 0.7,
      }),
    });

    if (!response.ok) throw new Error('Groq API error');

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || '';

    // Parse bullets
    const bullets = text.split('•').filter((b: string) => b.trim().length > 0).map((b: string, i: number) => ({
      text: b.trim(),
      type: i === 0 ? 'savings' : i === 1 ? 'expenses' : i === 2 ? 'progress' : 'tip',
    }));

    return res.json({ success: true, advice: bullets.length > 0 ? bullets : [{ text, type: 'general' }] });
  } catch (err) {
    console.error('[AI Planner] Error:', err);
    return res.json({ success: true, advice: [
      { text: `Magtabi ka ng kahit PHP 30 mula sa iyong PHP ${debtorShare}. Maliit man, malaki ang tulong.`, type: 'savings' },
      { text: `Unahin ang pamasahe at pagkain. Kung may matira, i-load mo para sa work.`, type: 'expenses' },
      { text: `Galing mo! PHP ${debtor?.totalPaidToDebt || 0} na ang nabayaran sa utang mo. Keep going!`, type: 'progress' },
      { text: `Mag-apply sa mas maraming gig — mas maraming tapusin, mas mabilis mababayaran ang utang.`, type: 'tip' },
    ]});
  }
});

export default router;
