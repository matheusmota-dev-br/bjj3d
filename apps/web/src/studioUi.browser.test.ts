// The studio gallery on its own: languages, opening and closing, the video's fallback, the cards.

import { expect, test, vi } from "vitest";
import { createStudioGalleryOverlay } from "./studioUi.ts";

const open = (s: ReturnType<typeof createStudioGalleryOverlay>) => { if (!s.isOpen()) s.toggle(); };

test("German without a language getter; English and Arabic when asked, re-read on every opening", () => {
  const plain = createStudioGalleryOverlay({ onJump: () => {} });
  expect(plain.element.querySelector("#studio-close-btn")!.getAttribute("aria-label")).toBe("Studio schließen");
  let lang = "ar";
  const s = createStudioGalleryOverlay({ getLang: () => lang, onJump: () => {} });
  document.body.append(s.element);
  const close = s.element.querySelector<HTMLButtonElement>("#studio-close-btn")!;
  expect(close.getAttribute("aria-label")).toBe("إغلاق الأستوديو");
  lang = "pt-BR";
  open(s);
  expect(close.getAttribute("aria-label")).toBe("Close Studio");
  s.element.remove();
});

test("opening puts the focus on the close button; closing tells only when asked and only if it was open", () => {
  const onClose = vi.fn();
  const onBeforeOpen = vi.fn();
  const s = createStudioGalleryOverlay({ onJump: () => {}, onClose, onBeforeOpen });
  document.body.append(s.element);
  s.toggle();
  expect(s.isOpen()).toBe(true);
  expect(onBeforeOpen).toHaveBeenCalledOnce();
  expect(document.activeElement!.id).toBe("studio-close-btn");
  s.toggle();
  expect(s.isOpen()).toBe(false);
  expect(onClose).toHaveBeenCalledOnce();
  // Closed already: nothing to tell. Closed from outside: no notice either.
  s.element.querySelector<HTMLButtonElement>("#studio-close-btn")!.click();
  s.toggle();
  s.close();
  expect(onClose).toHaveBeenCalledOnce();
  s.element.remove();
});

test("a card jumps to its move and closes; without onClose that is fine too", () => {
  const onJump = vi.fn();
  const s = createStudioGalleryOverlay({ onJump });
  open(s);
  const cards = s.element.querySelectorAll<HTMLButtonElement>("button.atlas-card");
  expect(cards).toHaveLength(12);
  cards[0].click();
  expect(onJump).toHaveBeenCalledWith({ type: "t", i: 22, reversed: false });
  expect(s.isOpen()).toBe(false);
});

test("a video that cannot play gives way to a short note", () => {
  const s = createStudioGalleryOverlay({ onJump: () => {} });
  const video = s.element.querySelector<HTMLVideoElement>("#studio-demo-video")!;
  video.dispatchEvent(new Event("error"));
  expect(video.hidden).toBe(true);
  expect(s.element.querySelector<HTMLElement>("#studio-video-fallback")!.hidden).toBe(false);
});
