import { inviteUrl, type HostAccess, type Sheet } from "./lobby.ts";
import type { CampaignSettings } from "./campaignGenerator.ts";

// Hints only. The session, not an invite, decides which rules the server applies.
export function setupLink(
  base: string,
  host: HostAccess,
  seat: number,
  settings: Pick<CampaignSettings, "dice" | "rules" | "practice">,
) {
  const url = new URL(inviteUrl(base, host, seat));
  const params = new URLSearchParams(url.hash.slice(1));
  if (settings.dice === "physical") params.set("dice", "physical");
  if (settings.rules === "5e") params.set("rules", "5e");
  if (settings.practice) params.set("practice", "1");
  url.hash = params.toString();
  return url.toString();
}
export function lobbyStorageKey(practice?: true) {
  return practice ? "dd-practice-host-v1" : "dd-lobby-host-v1";
}
export function practiceInvite(hash: string) {
  return new URLSearchParams(hash.replace(/^#/, "")).get("practice") === "1";
}
export function prefill(s: Sheet, hash: string) {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  return !s.characterName && !s.ready && p.get("dice") === "physical"
    ? { ...s, dice: "physical" as const }
    : s;
}
