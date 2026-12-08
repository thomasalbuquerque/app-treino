export abstract class Entity<TId = string> {
  protected constructor(public readonly id: TId) {}

  equals(other?: Entity<TId>): boolean {
    return !!other && other.constructor === this.constructor && other.id === this.id;
  }
}

/** Marker base class for aggregate roots (consistency boundaries persisted as a whole). */
export abstract class AggregateRoot<TId = string> extends Entity<TId> {}
