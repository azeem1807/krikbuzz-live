import { EventEmitter } from "node:events";

const BALL_RECORDED_EVENT = "ball:recorded";

export const ballEvents = new EventEmitter();

export function emitBallRecorded(payload) {
  ballEvents.emit(BALL_RECORDED_EVENT, payload);
}

export function onBallRecorded(listener) {
  ballEvents.on(BALL_RECORDED_EVENT, listener);
  return () => ballEvents.off(BALL_RECORDED_EVENT, listener);
}
