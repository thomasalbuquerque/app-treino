import { z } from 'zod';
import { ErrorCode } from './enums.js';

export const Uuid = z.uuid();
export const IsoDateTime = z.iso.datetime({ offset: true });

export const ErrorResponse = z.object({
  error: z.object({ code: ErrorCode, message: z.string() }),
});
export type ErrorResponse = z.infer<typeof ErrorResponse>;
