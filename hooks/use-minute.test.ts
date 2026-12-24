import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { subscribeToMinute } from "./use-minute";

const page = new EventTarget();

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-12-23T12:00:30Z") });
  vi.stubGlobal("document", page);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("um temporizador só, que acorda todos na virada do minuto", () => {
  const first = vi.fn();
  const second = vi.fn();
  const stopFirst = subscribeToMinute(first);
  const stopSecond = subscribeToMinute(second);

  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(29_999);
  expect(first).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 1]);
  vi.advanceTimersByTime(60_000);
  expect(first).toHaveBeenCalledTimes(2);

  stopFirst();
  expect(vi.getTimerCount()).toBe(1);
  stopSecond();
  expect(vi.getTimerCount()).toBe(0);
});

test("a aba que volta confere na hora; sem ninguém, nada escuta", () => {
  const listener = vi.fn();
  const stop = subscribeToMinute(listener);

  page.dispatchEvent(new Event("visibilitychange"));
  expect(listener).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(1);

  stop();
  page.dispatchEvent(new Event("visibilitychange"));
  expect(listener).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
