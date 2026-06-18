// =============================================================================
// TrabahoBayad Backend — Agency Dashboard API Routes
// =============================================================================
// GET /api/agency/portfolio   — Portfolio summary (total accounts, recovered, rate)
// GET /api/agency/triggers    — Last 50 NLP trigger events with confidence
// GET /api/agency/accounts    — Paginated debtor accounts (25/page)
// GET /api/agency/earnings    — Paginated earnings with split details (25/page)
// GET /api/agency/earnings/export — CSV download of all earnings
//
// Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.9
// =============================================================================

import { Router, type Request, type Response } from 'express';
import { db } from '../db/index.js';
import { debtors, splitTransactions, smsTriggers } from '../db/schema.js';
import { desc, sql, count } from 'drizzle-orm';

const router = Router();

const PAGE_SIZE = 25;

// =============================================================================
// GET /api/agency/portfolio
// Returns: { totalAccounts, totalRecovered, averageRecoveryRate }
// =============================================================================
router.get('/portfolio', async (_req: Request, res: Response): Promise<void> => {
  try {
    // Total accounts
    const accountsResult = await db
      .select({ total: count() })
      .from(debtors);
    const totalAccounts = accountsResult[0]?.total ?? 0;

    // Total recovered (sum of all debt_share from split transactions)
    const recoveredResult = await db
      .select({
        totalRecovered: sql<string>`COALESCE(SUM(${splitTransactions.debtShare}), 0)`,
      })
      .from(splitTransactions);
    const totalRecovered = parseFloat(recoveredResult[0]?.totalRecovered ?? '0');

    // Average recovery rate = (total recovered / total original debt) * 100
    const debtResult = await db
      .select({
        totalDebt: sql<string>`COALESCE(SUM(${debtors.debtAmount}), 0)`,
      })
      .from(debtors);
    const totalDebt = parseFloat(debtResult[0]?.totalDebt ?? '0');

    const averageRecoveryRate = totalDebt > 0
      ? parseFloat(((totalRecovered / totalDebt) * 100).toFixed(2))
      : 0;

    res.json({
      totalAccounts,
      totalRecovered,
      averageRecoveryRate,
    });
  } catch (error) {
    console.error('[Agency Route] Error fetching portfolio:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio data' });
  }
});

// =============================================================================
// GET /api/agency/triggers
// Returns: Last 50 NLP trigger events with confidence (0.00-1.00) and timestamp
// =============================================================================
router.get('/triggers', async (_req: Request, res: Response): Promise<void> => {
  try {
    const triggers = await db
      .select({
        id: smsTriggers.id,
        phoneNumber: smsTriggers.phoneNumber,
        message: smsTriggers.message,
        confidence: smsTriggers.confidence,
        isTriggered: smsTriggers.isTriggered,
        status: smsTriggers.status,
        createdAt: smsTriggers.createdAt,
      })
      .from(smsTriggers)
      .orderBy(desc(smsTriggers.createdAt))
      .limit(50);

    // Confidence is stored as 0-100 in DB, convert to 0.00-1.00 for display
    const formatted = triggers.map((t) => ({
      ...t,
      confidence: parseFloat((parseFloat(t.confidence) / 100).toFixed(2)),
    }));

    res.json({ triggers: formatted });
  } catch (error) {
    console.error('[Agency Route] Error fetching triggers:', error);
    res.status(500).json({ error: 'Failed to fetch trigger events' });
  }
});

// =============================================================================
// GET /api/agency/accounts?page=1
// Returns: Paginated (25/page) debtor accounts with status badges
// =============================================================================
router.get('/accounts', async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const offset = (page - 1) * PAGE_SIZE;

    const [accounts, totalResult] = await Promise.all([
      db
        .select({
          id: debtors.id,
          phoneNumber: debtors.phoneNumber,
          debtAmount: debtors.debtAmount,
          currentBalance: debtors.currentBalance,
          status: debtors.status,
          province: debtors.province,
          createdAt: debtors.createdAt,
        })
        .from(debtors)
        .orderBy(desc(debtors.createdAt))
        .limit(PAGE_SIZE)
        .offset(offset),
      db.select({ total: count() }).from(debtors),
    ]);

    const total = totalResult[0]?.total ?? 0;
    const totalPages = Math.ceil(total / PAGE_SIZE);

    res.json({
      accounts,
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error('[Agency Route] Error fetching accounts:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// =============================================================================
// GET /api/agency/earnings?page=1
// Returns: Paginated (25/page) earnings with split details
// =============================================================================
router.get('/earnings', async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const offset = (page - 1) * PAGE_SIZE;

    const [earnings, totalResult] = await Promise.all([
      db
        .select({
          id: splitTransactions.id,
          date: splitTransactions.createdAt,
          debtorId: splitTransactions.debtorId,
          grossAmount: splitTransactions.grossAmount,
          debtShare: splitTransactions.debtShare,
          debtorShare: splitTransactions.debtorShare,
          splitRatio: splitTransactions.splitRatio,
          debtorPhone: debtors.phoneNumber,
        })
        .from(splitTransactions)
        .leftJoin(debtors, sql`${splitTransactions.debtorId} = ${debtors.id}`)
        .orderBy(desc(splitTransactions.createdAt))
        .limit(PAGE_SIZE)
        .offset(offset),
      db.select({ total: count() }).from(splitTransactions),
    ]);

    const total = totalResult[0]?.total ?? 0;
    const totalPages = Math.ceil(total / PAGE_SIZE);

    res.json({
      earnings,
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error('[Agency Route] Error fetching earnings:', error);
    res.status(500).json({ error: 'Failed to fetch earnings' });
  }
});

// =============================================================================
// GET /api/agency/earnings/export
// Returns: CSV file with columns: date, debtor name, gross, debt_share, debtor_share
// =============================================================================
router.get('/earnings/export', async (_req: Request, res: Response): Promise<void> => {
  try {
    const allEarnings = await db
      .select({
        date: splitTransactions.createdAt,
        debtorPhone: debtors.phoneNumber,
        grossAmount: splitTransactions.grossAmount,
        debtShare: splitTransactions.debtShare,
        debtorShare: splitTransactions.debtorShare,
      })
      .from(splitTransactions)
      .leftJoin(debtors, sql`${splitTransactions.debtorId} = ${debtors.id}`)
      .orderBy(desc(splitTransactions.createdAt));

    // Build CSV content
    const csvHeader = 'date,debtor name,gross,debt_share,debtor_share';
    const csvRows = allEarnings.map((row) => {
      const date = row.date ?? '';
      const debtorName = row.debtorPhone ?? 'Unknown';
      const gross = row.grossAmount;
      const debtShare = row.debtShare;
      const debtorShare = row.debtorShare;
      return `${date},${debtorName},${gross},${debtShare},${debtorShare}`;
    });

    const csvContent = [csvHeader, ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="earnings-export.csv"');
    res.send(csvContent);
  } catch (error) {
    console.error('[Agency Route] Error exporting earnings:', error);
    res.status(500).json({ error: 'Failed to export earnings' });
  }
});

export default router;
