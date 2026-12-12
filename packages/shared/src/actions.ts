import { z } from 'zod';

export const AppAction = z.enum(['restart', 'stop', 'start']);
export type AppAction = z.infer<typeof AppAction>;

/** The fresh 6-digit code travels with every action: nothing is done on a session alone. */
export const ActionRequestSchema = z.strictObject({
  action: AppAction,
  code: z.string().regex(/^\d{6}$/),
});
export type ActionRequest = z.infer<typeof ActionRequestSchema>;

export interface ActionResult {
  app: string;
  action: AppAction;
  ok: true;
}
