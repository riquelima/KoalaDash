import { EventEmitter } from "node:events";

export interface RealtimeBusEvent {
  type: "state_updated" | "alert" | "sync";
  revision: number;
  summary?: string;
  at: number;
  tenant?: string;
}

const globalForRealtime = globalThis as unknown as {
  __kdRealtimeBus?: EventEmitter;
  __kdRealtimeRevision?: number;
};

const bus =
  globalForRealtime.__kdRealtimeBus ||
  (() => {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForRealtime.__kdRealtimeBus = emitter;
    return emitter;
  })();

export function emitRealtimeEvent(
  tenant: string,
  type: RealtimeBusEvent["type"],
  summary?: string,
): RealtimeBusEvent {
  const rev = (globalForRealtime.__kdRealtimeRevision || 0) + 1;
  globalForRealtime.__kdRealtimeRevision = rev;
  const event: RealtimeBusEvent = {
    type,
    revision: rev,
    summary,
    at: Date.now(),
    tenant,
  };
  bus.emit("update", event);
  return event;
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeBusEvent) => void,
  tenant?: string,
): () => void {
  const wrapped = (event: RealtimeBusEvent) => {
    if (tenant && event.tenant && event.tenant !== tenant) return;
    listener(event);
  };
  bus.on("update", wrapped);
  return () => {
    bus.off("update", wrapped);
  };
}
