import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import agencyRoutes from './routes/agency.routes.js';
import smsRoutes from './routes/sms.routes.js';
import onboardingRoutes from './routes/onboarding.routes.js';
import debtorRoutes from './routes/debtor.routes.js';
import walletRoutes from './routes/wallet.routes.js';
import taskRoutes from './routes/task.routes.js';
import demoRoutes from './routes/demo.routes.js';
import applicationsRoutes from './routes/applications.routes.js';
import platformRoutes from './routes/platform.routes.js';
import authRoutes from './routes/auth.routes.js';
import ptpRoutes from './routes/ptp.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  },
});

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Store io instance on app for routes to access (avoids circular imports)
app.set('io', io);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/agency', agencyRoutes);
app.use('/api/sms', smsRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/debtors', debtorRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api', platformRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', ptpRoutes);
app.use('/api/notifications', notificationsRoutes);

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Debtor joins their room
  socket.on('join:debtor', (debtorId: string) => {
    socket.join(`debtor_${debtorId}`);
    socket.join('all_debtors');
    console.log(`Socket ${socket.id} joined debtor_${debtorId} + all_debtors`);
  });

  // Client joins client room
  socket.on('join:client', (clientId: string) => {
    socket.join(`client_${clientId}`);
    socket.join('client_all');
    console.log(`Socket ${socket.id} joined client_${clientId} + client_all`);
  });

  // Agency joins agency room
  socket.on('join:agency', () => {
    socket.join('agency');
    console.log(`Socket ${socket.id} joined agency`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, () => {
  console.log(`TrabahoBayad server running on port ${PORT}`);
});

export { app, io, httpServer };
