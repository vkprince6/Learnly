// Design tokens now live in @workspace/shared/src/tokens.ts (Milestone 5) — the
// single source of truth shared with the future web app. Re-exported here,
// unchanged shape, so hooks/useColors.ts and every existing consumer of this
// default import keep working with zero code changes.
import { tokens } from '@workspace/shared';

export default tokens;
