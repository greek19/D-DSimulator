import { memoryToken } from "./effects.ts";
import { backendUrl, backendAnonKey } from "./backendConfig.ts";
import {
  parseCampaign,
  validateSettings,
  type CampaignGenerator,
  type CampaignSettings,
} from "./campaignGenerator.ts";
export class RemoteCampaignGenerator implements CampaignGenerator {
  private readonly accessCode: string;
  constructor(accessCode: string) {
    this.accessCode = accessCode;
  }
  async generate(input: CampaignSettings, signal?: AbortSignal) {
    const settings = validateSettings(input);
    const response = await fetch(backendUrl + "/functions/v1/dd-campaign", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: backendAnonKey,
        Authorization: "Bearer " + backendAnonKey,
      },
      body: JSON.stringify({ settings, accessCode: this.accessCode }),
      signal: signal ?? AbortSignal.timeout(35000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok)
      throw Error(
        typeof result?.error === "string"
          ? result.error
          : "Generazione AI non disponibile.",
      );
    return {
      ...parseCampaign(
        JSON.stringify({ ...result, masterNotes: "Memoria cifrata" }),
        settings,
      ),
      memory: memoryToken(result.memory),
    };
  }
}
