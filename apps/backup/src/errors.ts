export type BackupErrorCode =
  | 'BACKUP_DUMP_FAILED'
  | 'BACKUP_SQLITE_FAILED'
  | 'BACKUP_ENCRYPT_FAILED'
  | 'BACKUP_UPLOAD_FAILED'
  | 'BACKUP_RECORD_FAILED'
  | 'BACKUP_CONFIG_INVALID'
  | 'RESTORE_DOWNLOAD_FAILED'
  | 'RESTORE_DECRYPT_FAILED'
  | 'RESTORE_CHECK_FAILED';

/** A backup or restore step failed; code says which part. Printed on stderr by main. */
export class BackupError extends Error {
  override name = 'BackupError';
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}

/** Code of a BackupError, or the fallback for anything else. */
export function codeOf(err: unknown, fallback: BackupErrorCode): BackupErrorCode {
  return err instanceof BackupError ? err.code : fallback;
}
