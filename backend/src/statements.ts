import { ApiError } from './errors.js';
import type { Statement } from './models.js';

function ymd(date: Date): string {
  const year = date.getUTCFullYear().toString().padStart(4, '0');
  const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const day = date.getUTCDate().toString().padStart(2, '0');
  return `${year}${month}${day}`;
}

export function fanStatement(
  minAge: number,
  restrictedCountries: string[],
  today: Date = new Date(),
): Statement[] {
  if (minAge < 0) throw new Error('minAge must be non-negative');
  const cutoff = new Date(
    Date.UTC(today.getUTCFullYear() - minAge, today.getUTCMonth(), today.getUTCDate()),
  );
  const statement: Statement[] = [
    {
      type: 'AttributeInRange',
      attributeTag: 'dob',
      lower: '19000101',
      upper: ymd(cutoff),
    },
  ];
  if (restrictedCountries.length > 0) {
    statement.push({
      type: 'AttributeNotInSet',
      attributeTag: 'countryOfResidence',
      set: restrictedCountries,
    });
  }
  return statement;
}

export function managerStatement(raw: string | null): Statement[] {
  if (raw === null || raw.trim() === '') {
    throw new ApiError(
      501,
      'manager_statement_not_configured',
      'Set FAN_VERIFIER_MANAGER_STATEMENT_JSON before using the club_manager purpose.',
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new ApiError(
      500,
      'manager_statement_invalid',
      `FAN_VERIFIER_MANAGER_STATEMENT_JSON is not valid JSON: ${String(error)}`,
    );
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new ApiError(
      500,
      'manager_statement_invalid',
      'FAN_VERIFIER_MANAGER_STATEMENT_JSON must be a non-empty JSON array.',
    );
  }
  return parsed as Statement[];
}
