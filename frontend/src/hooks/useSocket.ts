import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseSocketOptions {
  /** Room to join on connect, e.g. 'debtor:abc123' or 'agency:xyz' */
  room: string;
  /** Map of event names to handlers */
  events?: Record<string, (data: unknown) => void>;
  /** Whether to connect immediately (default: true) */
  autoConnect?: boolean;
}

export interface UseSocketReturn {
  /** Whether the socket is currently connected */
  connected: boolean;
  /** Whether a reconnection attempt is in progress */
  reconnecting: boolean;
  /** Manual retry — reconnects and re-joins room */
  retry: () => void;
  /** Raw socket instance (null until first connect attempt) */
  socket: Socket | null;
}

// ---------------------------------------------------------------------------
// Constants — Exponential backoff config (Requirement 6.5)
// ---------------------------------------------------------------------------

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || 'http://localhost:3000';
const RECONNECTION_BASE_DELAY = 1_000;   // 1 second
const RECONNECTION_MAX_DELAY = 30_000;   // 30 seconds cap
const RECONNECTION_MAX_ATTEMPTS = 5;

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * useSocket — reusable Socket.io connection hook with exponential backoff.
 *
 * Features:
 * - Single socket per hook instance (one per room)
 * - Joins the specified room on connect
 * - Auto-reconnect with exponential backoff (1s base, 30s cap, max 5 attempts)
 * - Tracks connection state (connected, reconnecting)
 * - Exposes retry() for manual reconnection
 * - Cleanup on unmount (leave room, remove listeners, disconnect)
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.5, 6.6, 10.5, 10.8
 */
export function useSocket({ room, events, autoConnect = true }: UseSocketOptions): UseSocketReturn {
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const roomRef = useRef(room);
  const eventsRef = useRef(events);

  // Keep refs current to avoid stale closures in socket callbacks
  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  // --- Socket lifecycle ---
  useEffect(() => {
    if (!autoConnect) return;

    const socket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: RECONNECTION_MAX_ATTEMPTS,
      reconnectionDelay: RECONNECTION_BASE_DELAY,
      reconnectionDelayMax: RECONNECTION_MAX_DELAY,
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    // --- Connection events ---
    socket.on('connect', () => {
      setConnected(true);
      setReconnecting(false);
      // Join room on connect / reconnect
      socket.emit('join', roomRef.current);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('connect_error', () => {
      setConnected(false);
      setReconnecting(true);
    });

    // Socket.io Manager-level events for reconnection tracking
    socket.io.on('reconnect_attempt', () => {
      setReconnecting(true);
    });

    socket.io.on('reconnect', () => {
      setConnected(true);
      setReconnecting(false);
      // Re-join room after successful reconnect
      socket.emit('join', roomRef.current);
    });

    socket.io.on('reconnect_failed', () => {
      setConnected(false);
      setReconnecting(false);
    });

    // --- Register event listeners ---
    if (eventsRef.current) {
      for (const [eventName, handler] of Object.entries(eventsRef.current)) {
        socket.on(eventName, handler);
      }
    }

    // --- Cleanup on unmount ---
    return () => {
      // Leave room before disconnecting
      socket.emit('leave', roomRef.current);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
    // Re-create socket if room changes (new room = new connection context)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, autoConnect]);

  // --- Keep event listeners in sync when events map changes ---
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !events) return;

    // Re-register listeners when events reference changes
    for (const [eventName, handler] of Object.entries(events)) {
      // Remove old listener for this event before adding new one
      socket.off(eventName);
      socket.on(eventName, handler);
    }

    return () => {
      // Clean up only the user-defined event listeners
      for (const eventName of Object.keys(events)) {
        socket.off(eventName);
      }
    };
  }, [events]);

  // --- Manual retry ---
  const retry = useCallback(() => {
    const socket = socketRef.current;
    if (socket) {
      if (socket.connected) return; // Already connected, nothing to do
      setReconnecting(true);
      socket.connect();
    }
  }, []);

  return {
    connected,
    reconnecting,
    retry,
    socket: socketRef.current,
  };
}

export default useSocket;
