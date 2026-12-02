import type { Enums, Tables } from './database.types'

export type CleanupStatus = Enums<'cleanup_status'>
export type Cleanup = Tables<'cleanups'>
export type CleanupPin = Tables<'cleanup_map'>
export type Submission = Tables<'submissions'>
