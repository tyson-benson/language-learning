using System.Data;

namespace Learner.Storage;

// Trusted maintenance operations only. No HTTP reset or restore endpoint.
public sealed partial class SqlJournal
{
    private sealed partial class Session
    {
        // Stored cursors never move. The device sees only receipts after
        // the last account reset, numbered from one again in each course.
        public long Generation { get; private set; } = 1;
        public long Boundary { get; private set; }
        public long AbsoluteCursor(long cursor) => checked(Boundary + cursor);
        public long RelativeCursor(long cursor) => cursor >= Boundary ? cursor - Boundary
            : throw new InvalidDataException("Invalid reset boundary.");

        public async Task LoadBoundary(CancellationToken ct)
        {
            using var read = Command($"""
                DECLARE @generation bigint = ISNULL((SELECT MAX(Generation)
                    FROM dbo.LearnerStudyReset WHERE LearnerId = @owner), 1);
                SELECT @generation, ISNULL((SELECT ThroughCursor FROM dbo.LearnerStudyBoundary
                    WHERE {Scope} AND Generation = @generation), CONVERT(bigint, 0));
                """);
            await using var row = await read.ExecuteReaderAsync(ct);
            if (!await row.ReadAsync(ct)) throw new InvalidDataException("Missing reset state.");
            Generation = row.GetInt64(0);
            Boundary = row.GetInt64(1);
        }

        public void CheckGeneration(long generation)
        {
            if (generation == Generation) return;
            // A database restored from an older backup must never tell a
            // more recent client to erase its unsent work.
            if (generation > Generation) throw new JournalStaleException();
            throw new DeviceRetiredException(Owner);
        }

        public async Task<long> AdvanceStudy(long next, CancellationToken ct)
        {
            if (!ResetsEnabled || next <= Generation || next > LearningEvent.MaxSafeInteger)
                throw new InvalidOperationException("Study reset unavailable.");

            using var reset = Command("""
                INSERT dbo.LearnerStudyReset (LearnerId, Generation) VALUES (@owner, @next);

                -- Include history for courses removed from the profile. If
                -- re-enrolled, they must never replay earlier activity.
                INSERT dbo.LearnerStudyBoundary (LearnerId, Generation, LanguageTag, CourseId, ThroughCursor)
                SELECT LearnerId, @next, LanguageTag, CourseId, MAX(ReceiptCursor)
                FROM dbo.LearnerEvent WHERE LearnerId = @owner
                GROUP BY LearnerId, LanguageTag, CourseId;

                UPDATE dbo.LearnerDevice SET RetiredGeneration = @next
                WHERE LearnerId = @owner AND RetiredGeneration IS NULL;
                UPDATE dbo.LearnerSyncDevice SET RetiredAt = SYSUTCDATETIME()
                WHERE LearnerId = @owner AND RetiredAt IS NULL;
                DELETE dbo.LearnerGuestSeed WHERE LearnerId = @owner;
                DELETE dbo.LearnerProjection WHERE LearnerId = @owner;
                UPDATE dbo.LearnerEnrolment SET ResumeSession = NULL WHERE LearnerId = @owner;
                UPDATE dbo.Learner SET ProfileTag = NEWID() WHERE LearnerId = @owner;
                """);
            reset.Parameters.Add("@next", SqlDbType.BigInt).Value = next;
            await reset.ExecuteNonQueryAsync(ct);
            return next;
        }
    }

    public Task<long> ResetStudyAsync(long expectedGeneration, CancellationToken ct = default) =>
        RunAsync(true, session =>
        {
            if (expectedGeneration != session.Generation) throw new JournalStaleException();
            return session.AdvanceStudy(session.Generation + 1, ct);
        }, ct, reset: true);

    // Only for an isolated restore. The trusted checkpoint must come from
    // outside the restored database. Never take a generation from a device.
    internal Task<long> ReconcileStudyAsync(Guid expectedOwner, long trustedGeneration, CancellationToken ct) =>
        RunAsync(true, session =>
        {
            if (session.Owner != expectedOwner) throw new UnauthorizedAccessException();
            if (!session.ResetsEnabled || trustedGeneration < session.Generation)
                throw new JournalStaleException();
            return trustedGeneration == session.Generation
                ? Task.FromResult(session.Generation)
                : session.AdvanceStudy(trustedGeneration, ct);
        }, ct, reset: true);
}
