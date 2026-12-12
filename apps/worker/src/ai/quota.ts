import type { ProviderName, TokenUse } from './ai-types.ts';

export interface QuotaLimits {
  groqPerMinute: number;
  groqPerDay: number;
  /** Monthly spend cap for Claude, in cents. */
  claudeMonthlyCapCents: number;
}

// Free-tier numbers are cautious guesses (Groq's page lists no free limits); Arin can change them later.
export const DEFAULT_LIMITS: QuotaLimits = {
  groqPerMinute: 20,
  groqPerDay: 500,
  claudeMonthlyCapCents: 500,
};

/** Where yesterday's numbers live (the database, in the real worker). */
export interface UsageSource {
  callsToday(provider: ProviderName): Promise<number>;
  monthCostCents(provider: ProviderName): Promise<number>;
}

// Cents per 1M tokens: Claude Haiku 5.5 is $0.10 in / $0.50 out. Dollars are counted as euros: cautious.
const PRICE_CENTS_PER_MTOK: Record<ProviderName, { in: number; out: number }> = {
  groq: { in: 0, out: 0 },
  claude: { in: 10, out: 50 },
};

/** Whole cents, rounded up so a real call never counts as zero (the cap errs on the safe side). */
export function costCents(provider: ProviderName, use: TokenUse): number {
  const p = PRICE_CENTS_PER_MTOK[provider];
  const cents = (use.tokensIn * p.in + use.tokensOut * p.out) / 1_000_000;
  return cents === 0 ? 0 : Math.max(1, Math.ceil(cents));
}

export class Quota {
  private readonly minuteCalls: number[] = [];
  private readonly limits: QuotaLimits;
  private readonly usage: UsageSource;
  private readonly now: () => number;

  constructor(limits: QuotaLimits, usage: UsageSource, now: () => number = Date.now) {
    this.limits = limits;
    this.usage = usage;
    this.now = now;
  }

  /** Call right before using a provider so the per-minute window counts it. */
  markCall(provider: ProviderName): void {
    if (provider === 'groq') this.minuteCalls.push(this.now());
  }

  async allows(provider: ProviderName): Promise<boolean> {
    if (provider === 'claude') {
      return (await this.usage.monthCostCents('claude')) < this.limits.claudeMonthlyCapCents;
    }
    const cutoff = this.now() - 60_000;
    while (this.minuteCalls.length > 0 && (this.minuteCalls[0] ?? 0) <= cutoff) {
      this.minuteCalls.shift();
    }
    if (this.minuteCalls.length >= this.limits.groqPerMinute) return false;
    return (await this.usage.callsToday('groq')) < this.limits.groqPerDay;
  }
}
