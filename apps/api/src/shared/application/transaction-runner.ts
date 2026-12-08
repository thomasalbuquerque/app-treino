/** Runs a unit of work atomically. Repositories called inside `fn` share the transaction. */
export interface TransactionRunner {
  run<T>(fn: () => Promise<T>): Promise<T>;
}
export const TRANSACTION_RUNNER = Symbol('TransactionRunner');

/** No-op runner for in-memory tests. */
export class ImmediateTransactionRunner implements TransactionRunner {
  run<T>(fn: () => Promise<T>): Promise<T> {
    return fn();
  }
}
