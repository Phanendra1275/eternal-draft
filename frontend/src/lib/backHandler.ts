"use client";

type BackHandler = () => boolean | void;

const stack: Array<{ id: number; handler: BackHandler }> = [];
let nextId = 1;

/**
 * Register a LIFO Android hardware back-button handler while a modal, sheet,
 * fullscreen view, or inline editor is open.
 * Return `false` from the handler to let lower handlers / default navigation run.
 */
export function registerBackHandler(handler: BackHandler): () => void {
  const id = nextId++;
  stack.push({ id, handler });
  return () => {
    const idx = stack.findIndex((item) => item.id === id);
    if (idx !== -1) stack.splice(idx, 1);
  };
}

/**
 * Execute the topmost registered handler.
 * Returns `true` if a handler consumed the back event.
 */
export function dispatchBackButton(): boolean {
  for (let i = stack.length - 1; i >= 0; i--) {
    const result = stack[i].handler();
    if (result !== false) {
      return true;
    }
  }
  return false;
}
