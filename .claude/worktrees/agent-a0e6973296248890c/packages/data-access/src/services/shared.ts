/** Optimistic-concurrency token sent back on every update / state transition (doc 05 §2). */
export interface VersionInput {
  version: number;
}
