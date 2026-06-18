// =============================================================================
// TrabahoBayad Backend — Socket.io Service
// =============================================================================
// Manages real-time WebSocket communication via Socket.io.
// Provides room-based event emission to debtor and agency clients.
//
// Room structure:
//   - debtor:{id} — Individual debtor rooms for balance/holiday updates
//   - agency:{id} — Agency rooms for payment notifications
//
// Requirements: 6.1, 6.2, 6.3, 10.5
// =============================================================================

import type { Server } from 'socket.io';
import type {
  BalanceUpdatePayload,
  PaymentReceivedPayload,
  HolidayUpdatePayload,
} from '../types/index.js';

// =============================================================================
// Module-level Socket.io server reference
// =============================================================================

let ioInstance: Server | null = null;

// Default agency ID for MVP (single-agency model)
const DEFAULT_AGENCY_ID = process.env.DEFAULT_AGENCY_ID || 'agency-001';

// =============================================================================
// SocketService Class (class-based interface)
// =============================================================================

export class SocketService {
  private io: Server;

  constructor(io: Server) {
    this.io = io;
  }

  /**
   * Emits a balance_update event to a specific debtor's room.
   * Requirement 6.1: Push balance updates within 2 seconds of split completion.
   */
  emitBalanceUpdate(debtorId: string, data: BalanceUpdatePayload): void {
    this.io.to(`debtor:${debtorId}`).emit('balance_update', data);
  }

  /**
   * Emits a payment_received event to the agency room.
   * Requirement 6.3: Notify agency in real-time when a payment is processed.
   */
  emitPaymentReceived(agencyId: string, data: PaymentReceivedPayload): void {
    this.io.to(`agency:${agencyId}`).emit('payment_received', data);
  }

  /**
   * Emits a holiday_update event to a specific debtor's room.
   * Requirement 6.2: Notify debtor of collection holiday state changes.
   */
  emitHolidayUpdate(debtorId: string, data: HolidayUpdatePayload): void {
    this.io.to(`debtor:${debtorId}`).emit('holiday_update', data);
  }
}

// =============================================================================
// Initialization
// =============================================================================

/**
 * Initializes the socket service with the Socket.io server instance.
 * Must be called once during server startup (from index.ts).
 */
export function initializeSocketService(io: Server): SocketService {
  ioInstance = io;
  return new SocketService(io);
}

/**
 * Returns the current SocketService instance.
 * Throws if the service has not been initialized yet.
 */
export function getSocketService(): SocketService {
  if (!ioInstance) {
    throw new Error('[SocketService] Not initialized. Call initializeSocketService(io) first.');
  }
  return new SocketService(ioInstance);
}

// =============================================================================
// Function-based helpers (used by split-engine.service.ts via dynamic import)
// =============================================================================

/**
 * Emits an event to a specific debtor's room.
 * Used by the split engine to push balance updates after split completion.
 *
 * Requirement 6.1: Emit balance_update within 2 seconds of split completion.
 * Requirement 10.5: Graceful degradation if socket is unavailable.
 */
export async function emitToDebtor(
  debtorId: string,
  event: string,
  data: unknown
): Promise<void> {
  if (!ioInstance) {
    console.warn('[SocketService] Cannot emit to debtor — service not initialized');
    return;
  }

  ioInstance.to(`debtor:${debtorId}`).emit(event, data);
}

/**
 * Emits an event to the default agency room.
 * Used by the split engine to notify the agency of incoming payments.
 *
 * Requirement 6.3: Emit payment_received to agency on split completion.
 * Requirement 10.5: Graceful degradation if socket is unavailable.
 */
export async function emitToAgency(
  event: string,
  data: unknown
): Promise<void> {
  if (!ioInstance) {
    console.warn('[SocketService] Cannot emit to agency — service not initialized');
    return;
  }

  ioInstance.to(`agency:${DEFAULT_AGENCY_ID}`).emit(event, data);
}

/**
 * Emits a holiday update to a specific debtor.
 * Called when collection holiday state changes (activation or expiration).
 *
 * Requirement 6.2: Notify debtor of collection holiday state changes.
 */
export async function emitHolidayUpdateToDebtor(
  debtorId: string,
  data: HolidayUpdatePayload
): Promise<void> {
  if (!ioInstance) {
    console.warn('[SocketService] Cannot emit holiday update — service not initialized');
    return;
  }

  ioInstance.to(`debtor:${debtorId}`).emit('holiday_update', data);
}
