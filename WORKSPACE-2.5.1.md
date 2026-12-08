# SYNAX 2.5.1 — Usage timer repair

Based on the complete 2.5 archive. No schema changes or automatic allowance resets.
- Atomic D1 checkpoint closes expired heartbeat leases before starting a new interval, without charging the offline gap.
- Duplicate/older checkpoints do not overwrite newer usage; requests using revoked tokens cannot renew the lease.
- Logout revokes its token before finalizing the usage checkpoint.
- Client ignores stale time snapshots and estimates time only within the server's active lease.
- Lifecycle cleanup stops heartbeats when hidden/unloaded. Existing visibility-based accounting and 15-second network grace are retained.
- Previously overcharged usage is not automatically restored; the authorized admin may correct today's usage if appropriate.
- 108 offline tests passed on Node 22.16.0. Production build, deployment and live multi-device timing were not verified. Simultaneous sessions still share one account-level usage record.
