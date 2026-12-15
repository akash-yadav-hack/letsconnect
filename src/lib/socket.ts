import type { Socket } from "socket.io-client";

let activeSocket: Socket | null = null;

export function registerActiveSocket(socket: Socket | null) {
  activeSocket = socket;
}

export function disconnectActiveSocket() {
  if (!activeSocket) return;
  activeSocket.disconnect();
  activeSocket = null;
}
