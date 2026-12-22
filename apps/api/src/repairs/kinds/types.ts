import type { AppInfo, ProposeInput, RepairFailReason, RepairKind } from '@vigia/shared';
import type { GatekeeperDeps } from '../../gatekeeper-client/index.ts';

export interface PieceDeps {
  gatekeeper: () => GatekeeperDeps;
  listApps: () => Promise<AppInfo[]>;
}

export interface Prepared {
  appState: string | null;
  preview: { bytes: number; images: number } | null;
}

export interface RepairPiece {
  kind: RepairKind;
  /** Before the proposal is saved: checks it and returns what is kept (app state or estimate). */
  prepare: (deps: PieceDeps, input: ProposeInput) => Promise<Prepared>;
  /** On approval: null when it worked, or the reason it did not. */
  execute: (deps: PieceDeps, p: { app: string | null; appState: string | null }) => Promise<RepairFailReason | 'stale' | null>;
}
