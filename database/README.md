# Durable learner profiles

This first migration for [#1291](https://github.com/tyson-benson/language-learning/issues/1291)
covers identities and profile settings. It runs against a temporary SQL Server
LocalDB database in [CI](../.github/workflows/learner-database.yml).
The hosted worker still uses the disposable profile store. No hosted
database or production connection is created by this change.

## Run the rehearsal

On Windows with SQL Server LocalDB installed, run the following from the
repository root in Windows PowerShell.

```powershell
.\database\check-profiles.ps1
```

The script checks the engine before creating a new database with a random
name. It accepts no connection string. It uses synthetic learners, opens fresh
connections, tests two racing first visits and replacements, and checks that
an invalid language reference rolls the entire edit back. It applies the
migration twice, retires it and reapplies it. It drops only its own test
database on exit.

## Profile contract

Only a trusted API should execute `dbo.LearnerProfileV1`. Take the exact
issuer and subject from the [verified principal](../api/Learner.Api/Authentication.cs).
The procedure rejects an issuer longer than 384 UTF-16 code units or a
subject longer than 255 before conversion. Both values are private identity
data. Keep them out of logs. Never accept a learner ID as an ownership claim.

- A read takes the issuer and subject. The result contains the stable learner
  ID, a quoted revision tag and a nullable v1 profile. Concurrent first reads
  for a single identity share one allocation.
- A replacement also requires the current tag and the JSON serialization of a
  validated [Profile](../api/Learner.Api/Profile.cs). Validate incoming fields
  and time zones in the API before this call. SQL error 51004 means the client
  must reload the profile before submitting another edit. Do not retry with
  another tag automatically.
- A successful edit rotates the revision and replaces the preferences and
  enrolments together. Enrolments reference a language owned by that learner.
  Their order, course positions and explicit nulls survive a round trip.

## Migration and recovery

Run the [up script](001-profiles.up.sql) in order on one connection, splitting
only at the GO lines. Stop on any error and dispose of that connection.
The [down script](001-profiles.down.sql) retires the stored procedure and
retains all identities, revisions and settings. Reapplying the up script
restores access. Coordinate any future rollout with the caller so that the
API reports temporary unavailability while the procedure is retired. Never
fall back to a fresh identity when durable storage fails.

Device registrations, event receipts, projections, a .NET store implementation
and Azure SQL capacity and recovery checks remain separate work. Future
history must outlive changes to editable preferences and enrolments.
