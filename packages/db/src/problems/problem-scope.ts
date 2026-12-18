import type { ProblemScope } from '@vigia/shared';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { problems } from '../schema/problems.ts';

/** SQL condition for one scope, with the same order as scopeOf. */
export function problemScopeWhere(scope: ProblemScope): SQL {
  const notTest = eq(problems.isTest, false);
  const conditions = {
    test: eq(problems.isTest, true),
    muted: and(notTest, isNotNull(problems.mutedBy)),
    startup: and(notTest, isNull(problems.mutedBy), eq(problems.startupOnly, true)),
    real: and(notTest, isNull(problems.mutedBy), eq(problems.startupOnly, false)),
  };
  // `and` of at least one condition is never undefined.
  return conditions[scope] as SQL;
}
