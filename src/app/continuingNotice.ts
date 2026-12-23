import { nothing, render } from "lit-html";
import { ContinuingNotice } from "@/components/ContinuingNotice";
import { ensureBodyContainer } from "./bodyContainer";

const CONTAINER_ID = "continuing-notice-container";

export function showContinuingNotice(version: number): void {
  const notice = new ContinuingNotice(version, hideContinuingNotice);
  render(notice.render(), ensureBodyContainer(CONTAINER_ID));
}

export function hideContinuingNotice(): void {
  render(nothing, ensureBodyContainer(CONTAINER_ID));
}
