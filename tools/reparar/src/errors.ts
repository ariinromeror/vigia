/** Every failure of the program has a name that starts with REPAIR_CLI_ and says what happened. */
export type RepairCliCode =
  | 'REPAIR_CLI_USAGE'
  | 'REPAIR_CLI_BAD_INPUT'
  | 'REPAIR_CLI_CONFIG_MISSING'
  | 'REPAIR_CLI_CONFIG_UNSAFE'
  | 'REPAIR_CLI_KEY_INVALID'
  | 'REPAIR_CLI_NETWORK'
  | 'REPAIR_CLI_RATE_LIMITED'
  | 'REPAIR_CLI_SERVER'
  | 'REPAIR_CLI_REFUSED'
  | 'REPAIR_CLI_CLIPBOARD';

export class RepairCliError extends Error {
  readonly code: RepairCliCode;

  constructor(code: RepairCliCode, message: string) {
    super(message);
    this.name = 'RepairCliError';
    this.code = code;
  }

  override toString(): string {
    return `${this.code}: ${this.message}`;
  }
}

/** The text Claude must say, word for word, when the key is refused. */
export const KEY_INVALID_TEXT =
  'La llave no vale (anulada o mal copiada). Crea otra en Vigía → Ajustes → Llave del Reparador y dile a Claude que la guarde.';
