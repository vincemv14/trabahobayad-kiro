// =============================================================================
// TrabahoBayad — Centralized In-Memory Data Store (MVP Demo)
// =============================================================================
// Single source of truth for all app state. In production this would be PostgreSQL.

export interface Debtor {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  province: string;
  debtAmount: number;
  currentBalance: number;
  withdrawableBalance: number;
  totalGrossEarned: number;
  totalPaidToDebt: number;
  totalWithdrawn: number;
  splitRatio: number;
  skills: string[];
  customSkills: string[];
  hoursPerDay: number;
  deviceType: string;
  bankName: string;
  debtAccountNumber: string;
  monthlyIncome: number;
  gcashNumber: string;
  status: 'registered' | 'earning' | 'dormant' | 'cleared';
  holidayActive: boolean;
  holidayDays: number;
  lastActiveAt: string;
  createdAt: string;
}

export interface GigListing {
  id: string;
  title: string;
  description: string;
  category: string;
  requiredSkills: string[];
  payoutAmount: number;
  payoutSpeed: string;
  payoutType: string;
  paymentTimeline: string;
  slots: number;
  filledSlots: number;
  completedSlots: number;
  platform: string;
  clientId: string;
  status: 'active' | 'closed';
  estimatedTime: string;
  submissionFormat: string;
  deadline: string;
  createdAt: string;
  // Rich description fields
  fullDescription: string;
  howToDo: string[];
  toolsNeeded: string[];
  skillLevel: string;
  tipsForSuccess: string[];
  applicantsCount: number;
  whatToSubmit: string;
  sampleOutput: string;
}

export interface Application {
  id: string;
  debtorId: string;
  gigId: string;
  taskTitle: string;
  amount: number;
  coverMessage: string;
  skills: string[];
  status: 'pending' | 'approved' | 'rejected' | 'in_progress' | 'submitted' | 'completed';
  rejectionReason?: string;
  appliedAt: string;
  approvedAt?: string;
  startedAt?: string;
  submittedAt?: string;
  submissionText?: string;
  completedAt?: string;
  // Proof fields
  proofType?: 'photo' | 'file' | 'text' | 'url';
  proofUrl?: string;
  proofText?: string;
  proofFilename?: string;
  proofSubmittedAt?: string;
  revisionCount?: number;
  revisionReason?: string;
}

export interface SplitTransaction {
  id: string;
  debtorId: string;
  debtorName: string;
  taskTitle: string;
  grossAmount: number;
  debtShare: number;
  debtorShare: number;
  splitRatio: number;
  timestamp: string;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

// =============================================================================
// Store
// =============================================================================

export const debtors: Map<string, Debtor> = new Map();
export const gigListings: GigListing[] = [];
export const applications: Application[] = [];
export const splitTransactions: SplitTransaction[] = [];
export const clients: Map<string, Client> = new Map();

let appCounter = 1000;
let gigCounter = 100;
let txCounter = 5000;

export function nextAppId(): string { return `app-${++appCounter}`; }
export function nextGigId(): string { return `gig-${++gigCounter}`; }
export function nextTxId(): string { return `tx-${++txCounter}`; }

// Initialize demo client
clients.set('demo-client', {
  id: 'demo-client',
  name: 'ABC Company',
  email: 'client@demo.com',
  createdAt: new Date().toISOString(),
});

// =============================================================================
// SEED GIGS — Complete realistic descriptions
// =============================================================================
const seedGigs: Omit<GigListing, 'id'>[] = [
  {
    title: 'Customer Support Chat Agent', description: 'Sumagot ng mga tanong ng mga customer sa pamamagitan ng chat — walang tawag, text lang.',
    category: 'Online Tasks', requiredSkills: ['Customer Service', 'Data Entry'], payoutAmount: 850, payoutSpeed: 'Per shift', payoutType: 'Per shift', paymentTimeline: 'Lingguhanan',
    slots: 10, filledSlots: 4, completedSlots: 3, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '4-8 oras per shift', submissionFormat: 'Screenshot', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Bilang isang Customer Support Chat Agent, tutugon ka sa mga mensahe ng mga customer sa loob ng 8 oras na shift. Kasama sa trabaho ang pagsagot sa mga katanungan tungkol sa produkto, pag-process ng mga simpleng reklamo, at pag-redirect sa tamang departamento. Hindi kailangan ng tawag — lahat ay sa pamamagitan ng text chat lamang.',
    howToDo: ['I-login sa chat platform gamit ang credentials na ibibigay ng kliyente', 'Basahin ang FAQ at product guide na ibibigay (30 minuto)', 'Sagutin ang mga papasok na chat sa loob ng 2 minuto', 'Gamitin ang mga template na sagot para sa common na tanong', 'I-escalate ang mga kumplikadong issue sa supervisor', 'I-log ang lahat ng conversations sa end ng shift'],
    toolsNeeded: ['Laptop o desktop computer', 'Maaasahang internet connection (minimum 10 Mbps)', 'Headset (optional pero mas maginhawa)', 'Google Chrome browser'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Maging mabilis sumagot — target ay below 2 minuto', 'Laging maging professional at friendly', 'Huwag kalimutang i-check ang FAQ bago sumagot'],
    applicantsCount: 14, whatToSubmit: 'Screenshot ng chat dashboard na nagpapakita ng bilang ng conversations na nasagot + shift completion report', sampleOutput: 'Shift Report: 45 chats handled, 98% resolution rate, avg response time 1.5 min',
  },
  {
    title: 'Data Entry — Product Listings', description: 'Mag-encode ng impormasyon ng mga produkto mula sa isang dokumento papunta sa spreadsheet.',
    category: 'Computer', requiredSkills: ['Data Entry'], payoutAmount: 600, payoutSpeed: 'Per task', payoutType: 'Per task', paymentTimeline: '24-48 oras',
    slots: 15, filledSlots: 6, completedSlots: 4, platform: 'ABC Company', clientId: 'demo-client', status: 'active',
    estimatedTime: '2-4 oras para sa 100 produkto', submissionFormat: 'File Upload', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Kailangan naming i-encode ang impormasyon ng daan-daang produkto mula sa mga PDF at image files papunta sa Google Sheets template. Kasama sa trabaho ang: pangalan ng produkto, presyo, SKU number, at maikling description. Mahalaga ang katumpakan — bawat error ay idereport at itatama bago mabayaran.',
    howToDo: ['I-download ang source files mula sa link na ibibigay', 'Buksan ang Google Sheets template sa iyong Google account', 'Basahin ang bawat produkto sa source file', 'I-type ang impormasyon sa tamang column ng spreadsheet', 'Double-check ang bawat entry bago lumipat sa susunod', 'I-submit ang link ng completed spreadsheet'],
    toolsNeeded: ['Laptop o desktop', 'Google account (libre)', 'Internet connection', 'Marunong mag-Google Sheets (basic lang)'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Double-check ang lahat ng entries bago i-submit', 'Huwag magmadali — accuracy ang mahalaga', 'I-save ng madalas para hindi mawala ang progress'],
    applicantsCount: 18, whatToSubmit: 'Link sa completed Google Sheets na may view access para sa kliyente', sampleOutput: 'Google Sheets link with 100 rows filled: Product Name | Price | SKU | Description',
  },
  {
    title: 'Transcription — Tagalog Audio', description: 'Pakinggan ang mga Tagalog audio recordings at i-type ang bawat sinasabi nang verbatim.',
    category: 'Online Tasks', requiredSkills: ['Transcription'], payoutAmount: 1200, payoutSpeed: 'Per task', payoutType: 'Per audio minute', paymentTimeline: '24-48 oras',
    slots: 8, filledSlots: 2, completedSlots: 1, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '1 oras per 10 minuto ng audio', submissionFormat: 'File Upload', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Magtranscribe ng mga interview, podcast, o meeting recordings na nasa Tagalog. Kailangan mong i-type ang bawat salita nang eksakto — kasama ang mga "ah", "eh", "um" at iba pang filler words. Ang bawat audio file ay mga 10-15 minuto ang haba. Bayad ay per audio minute.',
    howToDo: ['I-download ang audio file mula sa link na ibibigay', 'Gamitin ang libreng oTranscribe.com para mas madaling mag-transcribe', 'I-play ang audio at i-type ang bawat salita — pwedeng i-pause at i-rewind', 'Sundin ang format: [00:00] Speaker: Sinabi niya...', 'I-proofread ang output bago i-submit', 'I-save bilang .docx o .txt at i-upload sa portal'],
    toolsNeeded: ['Laptop o desktop', 'Headphones o earphones (mas malinaw ang audio)', 'Internet connection', 'Google Docs o Microsoft Word'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Gamitin ang oTranscribe.com — libre at mas madali', 'I-proofread ang output 2x bago i-submit', 'Sundin ang timestamp format na nakalagay sa instructions'],
    applicantsCount: 9, whatToSubmit: 'Completed transcript file (.docx o .txt) na may timestamps', sampleOutput: '[00:00] Speaker 1: Magandang umaga po. Ano po ang ating topic ngayon?\n[00:05] Speaker 2: Ah, pag-uusapan natin ang tungkol sa...',
  },
  {
    title: 'Paghahatid ng Pagkain (Food Delivery)', description: 'Mag-deliver ng pagkain mula sa restaurant o tindahan papunta sa customer — gamit ang sariling motorsiklo.',
    category: 'Delivery', requiredSkills: ['Delivery'], payoutAmount: 120, payoutSpeed: 'Per delivery', payoutType: 'Per delivery', paymentTimeline: 'Ngayon (same day)',
    slots: 25, filledSlots: 10, completedSlots: 8, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '30-60 minuto bawat delivery', submissionFormat: 'Screenshot', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Bilang delivery rider, tatanggap ka ng mga order mula sa aming platform at ide-deliver sa tirahan ng customer. Mahalaga ang bilis at tamang komunikasyon sa customer. Ang bayad ay per successful delivery at may dagdag na tip mula sa customer kung masaya sila sa serbisyo.',
    howToDo: ['Tanggapin ang delivery order sa TrabahoBayad app', 'Puntahan ang restaurant o tindahan at sabihin ang order number', 'Kunin ang pagkain at i-confirm sa app', 'I-navigate sa delivery address gamit ang Google Maps', 'Makipag-ugnayan sa customer kung may tanong sa address', 'I-deliver ang pagkain at kumuha ng photo proof', 'I-mark as delivered sa app'],
    toolsNeeded: ['Motorsiklo o bisikleta (sariling sasakyan)', 'Smartphone na may data', 'Helmet (required)', 'Thermal bag para mainit ang pagkain (recommended)', 'Valid ID'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Laging may charger at powerbank', 'Maging maagap at friendly sa customer', 'I-text ang customer kung malapit ka na'],
    applicantsCount: 22, whatToSubmit: 'Photo ng matagumpay na delivery sa pintuan ng customer', sampleOutput: 'Photo of food package at customer doorstep with order number visible',
  },
  {
    title: 'Paglilinis ng Dorm o Bahay', description: 'Linisin ang dorm room, apartment, o bahay ayon sa checklist ng kliyente.',
    category: 'Paglilinis', requiredSkills: ['Cleaning'], payoutAmount: 350, payoutSpeed: 'Per session', payoutType: 'Per session', paymentTimeline: 'Ngayon (same day)',
    slots: 10, filledSlots: 3, completedSlots: 2, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '2-4 oras depende sa laki ng lugar', submissionFormat: 'Screenshot', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Ang trabahong ito ay nangangailangan ng maingat na paglilinis ng silid, sala, o buong bahay. Ibibigay ng kliyente ang cleaning supplies at detalyadong listahan ng dapat linisin. Kailangan mong kumuha ng before at after photos bilang proof ng iyong trabaho.',
    howToDo: ['Makipag-coordinate sa kliyente para sa oras at address', 'Dumating sa tamang oras — huwag magsabing late', 'Kumuha ng before photos ng bawat area', 'Linisin ayon sa checklist ng kliyente — sundin ang order', 'Gamitin ang cleaning supplies ng kliyente nang maayos', 'Kumuha ng after photos ng bawat area', 'Ipakita sa kliyente ang trabaho bago umalis', 'I-submit ang photos sa TrabahoBayad app'],
    toolsNeeded: ['Cleaning supplies — ibinibigay ng kliyente', 'Sariling transportasyon papunta sa lugar', 'Valid ID', 'Naka-presentable na damit'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Kumuha ng before/after photos para walang problema', 'Tanungin kung may special instructions ang kliyente', 'Maging maingat sa gamit ng kliyente'],
    applicantsCount: 7, whatToSubmit: 'Before at after photos ng bawat area na nilinis (minimum 6 photos)', sampleOutput: '6 photos: Kitchen before/after, Bathroom before/after, Living room before/after',
  },
  {
    title: 'Online Paid Surveys', description: 'Sagutin ang mga survey tungkol sa mga produkto at serbisyo — 5-15 minuto lang bawat isa.',
    category: 'Online Tasks', requiredSkills: ['Social Media'], payoutAmount: 80, payoutSpeed: 'Per survey', payoutType: 'Per survey', paymentTimeline: '24-48 oras',
    slots: 50, filledSlots: 25, completedSlots: 20, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '5-15 minuto bawat survey', submissionFormat: 'Screenshot', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Ang mga kumpanya ay nagbabayad para sa iyong opinyon tungkol sa kanilang mga produkto at serbisyo. Sagutin ang mga tanong nang tapat at kumpleto. Mas maraming survey ang matatanggap mo kung consistent ang iyong mga sagot at kumpleto ang iyong profile.',
    howToDo: ['Kumpletuhin ang iyong profile sa survey platform', 'Abangan ang available surveys sa dashboard', 'Basahin ang bawat tanong nang maingat bago sumagot', 'Sagutin nang tapat — hindi tatanggapin ang random o inconsistent na sagot', 'I-submit ang survey at hintayin ang confirmation', 'Ang kredito ay magiging available pagkatapos ng 24-48 oras'],
    toolsNeeded: ['Smartphone o computer', 'Internet connection', 'Email address'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Sagutin nang tapat — may quality check', 'Kumpletuhin ang profile para mas maraming survey', 'Consistent ang sagot — baka ma-reject kung magkaiba-iba'],
    applicantsCount: 30, whatToSubmit: 'Automatic — ang platform ang nagre-record ng completion', sampleOutput: 'Survey completion confirmation screen',
  },
  {
    title: 'Basic Canva Design', description: 'Gumawa ng simpleng social media posts, flyers, o banners gamit ang Canva.',
    category: 'Creative', requiredSkills: ['Graphic Design', 'Content Writing'], payoutAmount: 400, payoutSpeed: 'Per design', payoutType: 'Per design', paymentTimeline: '24-48 oras',
    slots: 8, filledSlots: 3, completedSlots: 2, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '1-3 oras bawat design', submissionFormat: 'File Upload', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Gagawa ka ng mga visual content para sa social media ng kliyente — Facebook posts, Instagram stories, flyers para sa events, o simpleng banners. Ibibigay ng kliyente ang mga details tulad ng kulay, logo, at text na ilalagay. Hindi kailangan ng professional design experience — kailangan lang marunong gamitin ang Canva.',
    howToDo: ['Basahin ang design brief ng kliyente nang maingat', 'Buksan ang Canva.com at gumawa ng libreng account kung wala pa', 'Piliin ang tamang template base sa uri ng design na kailangan', 'I-customize ang kulay, font, at layout ayon sa brief ng kliyente', 'I-upload ang logo o images ng kliyente kung may ibibigay', 'I-export bilang PNG o PDF (high quality)', 'I-submit ang file at ang Canva share link'],
    toolsNeeded: ['Laptop o tablet (mas madali kaysa phone)', 'Libreng Canva account (canva.com)', 'Internet connection', 'Basic na kaalaman sa Canva'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Sundin ang brand colors at fonts ng kliyente', 'Gumawa ng 2-3 options para makapili', 'I-check ang spelling at alignment'],
    applicantsCount: 11, whatToSubmit: 'PNG o PDF file ng completed design + Canva shareable link', sampleOutput: 'Instagram post 1080x1080px PNG with brand colors and text overlay',
  },
  {
    title: 'Image Labeling para sa AI Training', description: 'Mag-label o mag-annotate ng mga larawan para sa AI training datasets — sinusundan ng malinaw na instructions.',
    category: 'Online Tasks', requiredSkills: ['Data Entry'], payoutAmount: 250, payoutSpeed: 'Per batch', payoutType: 'Per batch', paymentTimeline: '24-48 oras',
    slots: 20, filledSlots: 8, completedSlots: 5, platform: 'TrabahoBayad', clientId: 'demo-client', status: 'active',
    estimatedTime: '1-2 oras per 100 images', submissionFormat: 'Screenshot', deadline: '', createdAt: new Date().toISOString(),
    fullDescription: 'Ang mga AI companies ay nangangailangan ng mga tao para i-label ang mga larawan para matuto ang kanilang AI. Halimbawa: paglalagay ng box sa paligid ng mga tao sa larawan, o pagsasabi kung anong bagay ang nasa larawan. May malinaw na instructions at examples bago magsimula.',
    howToDo: ['Pumunta sa labeling platform link na ibibigay ng kliyente', 'Basahin ang labeling guidelines nang maingat — may examples ito', 'Simulan ang labeling — bawat larawan ay may specific na instruction', 'Sundin ang guidelines nang eksakto — quality ang pinaka-mahalaga', 'I-submit ang completed batch', 'Aabisuhan ka kung may corrections na kailangan'],
    toolsNeeded: ['Computer o laptop (mas preferred kaysa phone para sa accuracy)', 'Internet connection', 'Matiyagang mata — may maraming larawan'],
    skillLevel: 'Baguhan', tipsForSuccess: ['Sundin ang guidelines nang eksakto', 'Huwag magmadali — quality over quantity', 'I-zoom in kung hindi sigurado sa label'],
    applicantsCount: 16, whatToSubmit: 'Automatic sa labeling platform — i-click lang ang Submit Batch', sampleOutput: 'Batch completion: 100/100 images labeled with 95%+ accuracy',
  },
];

// Seed the gig listings
seedGigs.forEach((g, i) => {
  gigListings.push({ ...g, id: `gig-seed-${i + 1}` } as GigListing);
});

// =============================================================================
// PTP & PAYMENT ARRANGEMENT SYSTEM
// =============================================================================

export interface PaymentArrangement {
  id: string;
  debtorId: string;
  agencyId: string;
  monthlyTarget: number;
  arrangementStartDate: string;
  dueDay: number;
  totalMonths: number;
  status: 'active' | 'completed' | 'defaulted' | 'modified';
  notes: string;
  createdAt: string;
}

export interface PtpRecord {
  id: string;
  debtorId: string;
  arrangementId: string;
  promiseDate: string;
  promiseAmount: number;
  actualPaid: number;
  status: 'pending' | 'kept' | 'broken' | 'partial';
  channel: 'sms' | 'email' | 'app' | 'call';
  notes: string;
  createdAt: string;
}

export interface MonthlyProgress {
  id: string;
  debtorId: string;
  arrangementId: string;
  monthYear: string; // '2025-06'
  targetAmount: number;
  earnedAmount: number;
  paidToDebt: number;
  status: 'in_progress' | 'met' | 'short' | 'overdue';
  updatedAt: string;
}

export const paymentArrangements: PaymentArrangement[] = [];
export const ptpRecords: PtpRecord[] = [];
export const monthlyProgress: MonthlyProgress[] = [];

let arrangementCounter = 100;
let ptpCounter = 200;
let progressCounter = 300;

export function nextArrangementId(): string { return `arr-${++arrangementCounter}`; }
export function nextPtpId(): string { return `ptp-${++ptpCounter}`; }
export function nextProgressId(): string { return `prog-${++progressCounter}`; }

// =============================================================================
// NOTIFICATION SYSTEM
// =============================================================================

export interface Notification {
  id: string;
  debtorId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl: string;
  createdAt: string;
  readAt?: string;
}

export const notifications: Notification[] = [];
let notifCounter = 500;
export function nextNotifId(): string { return `notif-${++notifCounter}`; }

export function createNotification(debtorId: string, type: string, title: string, message: string, actionUrl: string = ''): Notification {
  const notif: Notification = { id: nextNotifId(), debtorId, type, title, message, isRead: false, actionUrl, createdAt: new Date().toISOString() };
  notifications.push(notif);
  return notif;
}

// =============================================================================
// CLIENT RATING SYSTEM
// =============================================================================

export interface WorkerRating {
  id: string;
  debtorId: string;
  clientId: string;
  applicationId: string;
  taskTitle: string;
  qualityScore: number; // 1-5
  timelinessScore: number; // 1-5
  communicationScore: number; // 1-5
  overallScore: number; // calculated average
  feedback: string;
  createdAt: string;
}

export const workerRatings: WorkerRating[] = [];
let ratingCounter = 700;
export function nextRatingId(): string { return `rating-${++ratingCounter}`; }

export function getDebtorAverageRating(debtorId: string): { average: number; count: number } {
  const ratings = workerRatings.filter(r => r.debtorId === debtorId);
  if (ratings.length === 0) return { average: 0, count: 0 };
  const avg = ratings.reduce((sum, r) => sum + r.overallScore, 0) / ratings.length;
  return { average: Math.round(avg * 10) / 10, count: ratings.length };
}
