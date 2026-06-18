/**
 * Seed script for TrabahoBayad demo profiles.
 *
 * Creates:
 * - 1 agency record
 * - 4 demo debtors (Maria, Ronnie, Ana, Ben)
 * - 12 sample gigs across skill categories and provinces
 *
 * Run via: npx tsx src/db/seed.ts
 */

import 'dotenv/config';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is not set');
}

const sql = neon(databaseUrl);
const db = drizzle(sql, { schema });

// ─── Fixed UUIDs (for demo panel references) ────────────────────────────────

export const DEMO_IDS = {
  agency: 'a0000000-0000-4000-8000-000000000001',
  maria: 'd0000000-0000-4000-8000-000000000001',
  ronnie: 'd0000000-0000-4000-8000-000000000002',
  ana: 'd0000000-0000-4000-8000-000000000003',
  ben: 'd0000000-0000-4000-8000-000000000004',
  gigs: {
    g1: 'g0000000-0000-4000-8000-000000000001',
    g2: 'g0000000-0000-4000-8000-000000000002',
    g3: 'g0000000-0000-4000-8000-000000000003',
    g4: 'g0000000-0000-4000-8000-000000000004',
    g5: 'g0000000-0000-4000-8000-000000000005',
    g6: 'g0000000-0000-4000-8000-000000000006',
    g7: 'g0000000-0000-4000-8000-000000000007',
    g8: 'g0000000-0000-4000-8000-000000000008',
    g9: 'g0000000-0000-4000-8000-000000000009',
    g10: 'g0000000-0000-4000-8000-000000000010',
    g11: 'g0000000-0000-4000-8000-000000000011',
    g12: 'g0000000-0000-4000-8000-000000000012',
  },
} as const;

// ─── Seed Data ───────────────────────────────────────────────────────────────

async function seed() {
  console.log('🌱 Seeding TrabahoBayad demo data...\n');

  // 1. Create agency record
  console.log('📋 Creating agency...');
  await db.insert(schema.agencies).values({
    id: DEMO_IDS.agency,
    name: 'CollectPH Solutions',
    xenditAccountId: 'xnd_sandbox_agency_001',
  });
  console.log('   ✓ Agency: CollectPH Solutions\n');

  // 2. Create demo debtors
  console.log('👤 Creating demo debtors...');

  const demoDebtors = [
    {
      id: DEMO_IDS.maria,
      phoneNumber: '+639171234001',
      skills: ['customer service', 'data entry', 'virtual assistant', 'email management'],
      hoursPerDay: 6,
      deviceType: 'smartphone' as const,
      province: 'Metro Manila',
      debtAmount: '45000.00',
      currentBalance: '45000.00',
      creditorName: 'BDO Unibank',
      splitRatio: '0.70',
      withdrawableBalance: '0.00',
      status: 'active' as const,
      xenditVaId: 'xnd_va_maria_001',
      gcashLinked: true,
      onboardingStep: 3,
      lastLoginAt: new Date(),
    },
    {
      id: DEMO_IDS.ronnie,
      phoneNumber: '+639171234002',
      skills: ['rider', 'logistics', 'warehouse', 'packing'],
      hoursPerDay: 8,
      deviceType: 'basic_android' as const,
      province: 'Cebu',
      debtAmount: '28000.00',
      currentBalance: '28000.00',
      creditorName: 'Home Credit',
      splitRatio: '0.70',
      withdrawableBalance: '0.00',
      status: 'active' as const,
      xenditVaId: 'xnd_va_ronnie_001',
      gcashLinked: true,
      onboardingStep: 3,
      lastLoginAt: new Date(),
    },
    {
      id: DEMO_IDS.ana,
      phoneNumber: '+639171234003',
      skills: ['graphic design', 'content writing', 'social media', 'video editing'],
      hoursPerDay: 4,
      deviceType: 'laptop' as const,
      province: 'Davao del Sur',
      debtAmount: '62000.00',
      currentBalance: '62000.00',
      creditorName: 'Security Bank',
      splitRatio: '0.70',
      withdrawableBalance: '0.00',
      status: 'onboarding' as const,
      xenditVaId: 'xnd_va_ana_001',
      gcashLinked: false,
      onboardingStep: 2,
      lastLoginAt: null,
    },
    {
      id: DEMO_IDS.ben,
      phoneNumber: '+639171234004',
      skills: ['encoding', 'filing', 'scanning', 'photocopying'],
      hoursPerDay: 3,
      deviceType: 'basic_android' as const,
      province: 'Pampanga',
      debtAmount: '15000.00',
      currentBalance: '15000.00',
      creditorName: 'Cebuana Lhuillier',
      splitRatio: '0.70',
      withdrawableBalance: '0.00',
      status: 'holiday' as const,
      xenditVaId: 'xnd_va_ben_001',
      gcashLinked: true,
      onboardingStep: 3,
      lastLoginAt: new Date(),
    },
  ];

  await db.insert(schema.debtors).values(demoDebtors);

  for (const debtor of demoDebtors) {
    const name = debtor.phoneNumber.endsWith('001')
      ? 'Maria'
      : debtor.phoneNumber.endsWith('002')
        ? 'Ronnie'
        : debtor.phoneNumber.endsWith('003')
          ? 'Ana'
          : 'Ben';
    console.log(
      `   ✓ ${name} — ${debtor.skills.join(', ')} | ₱${debtor.debtAmount} | ${debtor.status} | ${debtor.province}`
    );
  }
  console.log('');

  // 3. Create sample gigs (12 gigs across skill categories and provinces)
  console.log('💼 Creating sample gigs...');

  const demoGigs = [
    // BPO / Customer Service gigs
    {
      id: DEMO_IDS.gigs.g1,
      title: 'Customer Support Chat Agent',
      description:
        'Handle customer inquiries via live chat for an e-commerce platform. Respond to order status, returns, and general questions.',
      requiredSkills: ['customer service', 'email management'],
      requiredDevice: 'smartphone' as const,
      province: 'Metro Manila',
      payAmount: '500.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g2,
      title: 'Data Entry - Insurance Claims',
      description:
        'Encode insurance claim forms into the digital system. Requires attention to detail and fast typing.',
      requiredSkills: ['data entry', 'encoding'],
      requiredDevice: 'smartphone' as const,
      province: 'Metro Manila',
      payAmount: '350.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g3,
      title: 'Virtual Assistant - Schedule Management',
      description:
        'Manage calendar, set appointments, and send reminders for a small business owner.',
      requiredSkills: ['virtual assistant', 'email management'],
      requiredDevice: 'smartphone' as const,
      province: null,
      payAmount: '600.00',
      status: 'active',
    },
    // Delivery / Logistics gigs
    {
      id: DEMO_IDS.gigs.g4,
      title: 'Food Delivery Rider - Cebu City',
      description:
        'Deliver food orders within Cebu City area. Must have own motorcycle or bicycle.',
      requiredSkills: ['rider', 'logistics'],
      requiredDevice: 'basic_android' as const,
      province: 'Cebu',
      payAmount: '450.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g5,
      title: 'Warehouse Packer - Night Shift',
      description:
        'Pack and label parcels for next-day delivery. Night shift (10pm - 6am). Located in Mandaue.',
      requiredSkills: ['warehouse', 'packing'],
      requiredDevice: 'basic_android' as const,
      province: 'Cebu',
      payAmount: '550.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g6,
      title: 'Parcel Sorting - Logistics Hub',
      description:
        'Sort and organize parcels by destination at a logistics hub. Physical work, AC facility.',
      requiredSkills: ['logistics', 'packing'],
      requiredDevice: 'basic_android' as const,
      province: 'Pampanga',
      payAmount: '400.00',
      status: 'active',
    },
    // Creative / Digital gigs
    {
      id: DEMO_IDS.gigs.g7,
      title: 'Social Media Content Creator',
      description:
        'Create 5 social media posts per day for a local restaurant. Includes caption writing and basic graphic design.',
      requiredSkills: ['social media', 'content writing', 'graphic design'],
      requiredDevice: 'laptop' as const,
      province: 'Davao del Sur',
      payAmount: '800.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g8,
      title: 'Video Editor - Short-Form Content',
      description:
        'Edit TikTok and Reels videos for a content creator. Must know CapCut or similar tools.',
      requiredSkills: ['video editing'],
      requiredDevice: 'laptop' as const,
      province: null,
      payAmount: '1000.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g9,
      title: 'Graphic Designer - Product Catalog',
      description:
        'Design product images and catalog pages for an online shop. Adobe or Canva experience preferred.',
      requiredSkills: ['graphic design'],
      requiredDevice: 'laptop' as const,
      province: 'Metro Manila',
      payAmount: '750.00',
      status: 'active',
    },
    // Basic / Office gigs
    {
      id: DEMO_IDS.gigs.g10,
      title: 'Document Scanning & Filing',
      description:
        'Scan physical documents and organize digital files. On-site at a law office in Pampanga.',
      requiredSkills: ['scanning', 'filing'],
      requiredDevice: 'basic_android' as const,
      province: 'Pampanga',
      payAmount: '300.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g11,
      title: 'Photocopy & Encoding - Government Office',
      description:
        'Assist with photocopying and encoding forms at a government satellite office.',
      requiredSkills: ['photocopying', 'encoding'],
      requiredDevice: 'basic_android' as const,
      province: 'Pampanga',
      payAmount: '280.00',
      status: 'active',
    },
    {
      id: DEMO_IDS.gigs.g12,
      title: 'Blog Writer - Health & Wellness',
      description:
        'Write 500-word articles on health and wellness topics in Filipino. SEO knowledge a plus.',
      requiredSkills: ['content writing'],
      requiredDevice: 'laptop' as const,
      province: null,
      payAmount: '650.00',
      status: 'active',
    },
  ];

  await db.insert(schema.gigs).values(demoGigs);

  for (const gig of demoGigs) {
    console.log(
      `   ✓ ${gig.title} — ₱${gig.payAmount} | ${gig.province ?? 'Remote'}`
    );
  }
  console.log('');

  console.log('✅ Seed complete! Demo data ready.\n');
  console.log('Demo Debtor IDs:');
  console.log(`   Maria:  ${DEMO_IDS.maria}`);
  console.log(`   Ronnie: ${DEMO_IDS.ronnie}`);
  console.log(`   Ana:    ${DEMO_IDS.ana}`);
  console.log(`   Ben:    ${DEMO_IDS.ben}`);
  console.log(`   Agency: ${DEMO_IDS.agency}`);
}

seed()
  .then(() => {
    console.log('\n🎉 Done!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  });
