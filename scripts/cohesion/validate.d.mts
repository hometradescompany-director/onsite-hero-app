// Ambient types for the cohesion validation script (plain .mjs, consumed by tests).
export interface CohesionIssue {
  code: string;
  message?: string;
  [key: string]: unknown;
}

export interface CohesionResult {
  ok: boolean;
  errors: CohesionIssue[];
  warnings?: CohesionIssue[];
  metrics: Record<string, number>;
  [key: string]: unknown;
}

export function validateRightsBoundary(input: {
  rootDir: string;
  packageJson?: unknown;
  rights?: unknown;
}): CohesionResult;

export function validateBaseline(input: Record<string, unknown> & { rootDir: string }): CohesionResult;
