import QRCode from 'qrcode';
import { hashPassword } from '../auth/password.ts';
import { checkTotp, createTotpSecret, totpUri } from '../auth/totp.ts';
import { normalizeUsername, UsernameError } from '../auth/username.ts';
import { ConfigError, loadConfig } from '../config.ts';
import { closeDb, createDb, DatabaseError, MigrationError, runMigrations, users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { CryptoError } from '../security/crypto.ts';
import { FirstUserError, insertFirstUser } from '../auth/first-user.ts';
import { createTerminalPrompt, PromptError } from './prompt.ts';
import type { Prompt } from './prompt.ts';

export class CreateUserError extends Error {
  override name = 'CreateUserError';
}

export interface CreateUserDeps {
  db: Db;
  masterKey: Buffer;
  prompt: Prompt;
  print: (text: string) => void;
  now: () => number;
  newSecret: () => string;
}

const MAX_TRIES = 3;

async function askPassword(prompt: Prompt): Promise<string> {
  const password = await prompt.askHidden('Password (12 to 256 characters): ');
  const repeat = await prompt.askHidden('Repeat password: ');
  if (password.length < 12 || password.length > 256) {
    throw new CreateUserError('create-user: password must be 12 to 256 characters');
  }
  if (password !== repeat) throw new CreateUserError('create-user: passwords do not match');
  return password;
}

async function confirmCode(deps: CreateUserDeps, secret: string): Promise<number> {
  for (let i = 1; i <= MAX_TRIES; i++) {
    const code = (await deps.prompt.ask('6-digit code from the app: ')).trim();
    const check = checkTotp(secret, code, deps.now(), null);
    if (check.ok) return check.step;
    deps.print(`Code not valid (${String(i)} of ${String(MAX_TRIES)}).`);
  }
  throw new CreateUserError('create-user: 3 wrong codes, nothing was saved');
}

export async function createUser(deps: CreateUserDeps): Promise<void> {
  const existing = await deps.db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) {
    throw new CreateUserError('create-user: a user already exists; v1 supports only one');
  }
  const username = normalizeUsername(await deps.prompt.ask('Username: '));
  const password = await askPassword(deps.prompt);
  const secret = deps.newSecret();
  const qr = await QRCode.toString(totpUri(secret, username), { type: 'terminal', small: true });
  deps.print('Scan this QR code with your authenticator app:');
  deps.print(qr);
  const step = await confirmCode(deps, secret);
  await insertFirstUser(deps.db, deps.masterKey, {
    username,
    passwordHash: await hashPassword(password),
    totpSecret: secret,
    step,
  });
  deps.print(`User "${username}" created.`);
}

const KNOWN_ERRORS = [
  ConfigError,
  UsernameError,
  CreateUserError,
  FirstUserError,
  DatabaseError,
  MigrationError,
  CryptoError,
  PromptError,
];

if (import.meta.main) {
  const prompt = createTerminalPrompt();
  let db: Db | undefined;
  try {
    const config = loadConfig(process.env);
    db = await createDb({ nodeEnv: config.nodeEnv, ...(config.databaseUrl !== undefined && { databaseUrl: config.databaseUrl }) });
    await runMigrations(db);
    await createUser({
      db,
      masterKey: config.masterKey,
      prompt,
      print: (text) => process.stdout.write(`${text}\n`),
      now: Date.now,
      newSecret: createTotpSecret,
    });
  } catch (error) {
    // DB errors can carry query params, so only our own named errors show their message.
    const known = error instanceof Error && KNOWN_ERRORS.some((E) => error instanceof E);
    const text = known ? error.message : `create-user: unexpected ${(error as Error).name}`;
    process.stderr.write(`${text}\n`);
    process.exitCode = 1;
  } finally {
    prompt.close();
    if (db) await closeDb(db);
  }
}
