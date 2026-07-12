import { HttpStatus } from '@nestjs/common';
import { HttpException } from 'core/types/httpException.type';

/**
 * Opaque cursor for keyset pagination on (date DESC, id DESC) — see
 * docs/architecture.md §9. Just a base64-encoded JSON pair; the "opaque"
 * part matters for the API contract (clients must not parse it), not for
 * security, so no signing/encryption.
 */
interface Cursor {
  date: string;
  id: string;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export function decodeCursor(raw: string): Cursor {
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8'),
    ) as Partial<Cursor>;

    if (typeof parsed.date !== 'string' || typeof parsed.id !== 'string') {
      throw new Error('malformed cursor payload');
    }

    return parsed as Cursor;
  } catch {
    throw new HttpException({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'Invalid cursor.',
    });
  }
}
