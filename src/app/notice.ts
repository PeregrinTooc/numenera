import { nothing, render } from "lit-html";
import { Notice } from "@/components/Notice";
import { ensureBodyContainer } from "./bodyContainer";

export function showNotice(testId: string, message: string): void {
  const notice = new Notice(testId, message, () => hideNotice(testId));
  render(notice.render(), noticeContainer(testId));
}

export function hideNotice(testId: string): void {
  render(nothing, noticeContainer(testId));
}

function noticeContainer(testId: string): HTMLElement {
  return ensureBodyContainer(`${testId}-container`);
}
