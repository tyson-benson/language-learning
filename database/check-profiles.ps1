# Windows PowerShell 5.1, built-in System.Data.SqlClient, Node 24 and LocalDB.
# No connection parameter, named production database or credential is accepted.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:OS -ne 'Windows_NT') { throw 'The profile rehearsal requires Windows LocalDB.' }

$database = 'LearnerCheck_' + [guid]::NewGuid().ToString('N')
function Open-LearnerConnection([string]$catalog) {
    $connection = [System.Data.SqlClient.SqlConnection]::new(
        "Data Source=(localdb)\MSSQLLocalDB;Integrated Security=True;Pooling=False;Connect Timeout=60;Initial Catalog=$catalog")
    $connection.Open()
    return $connection
}

function Assert-LearnerCheck([bool]$condition, [string]$message) {
    if (-not $condition) { throw $message }
}

function Invoke-LearnerMigration([string]$direction) {
    $sql = Get-Content -LiteralPath "$PSScriptRoot/001-profiles.$direction.sql" -Raw
    $connection = Open-LearnerConnection $database
    try {
        $command = $connection.CreateCommand()
        foreach ($batch in ($sql -split '(?im)^[ \t]*GO[ \t]*\r?$')) {
            $command.CommandText = $batch
            [void]$command.ExecuteNonQuery()
        }
    } finally { $connection.Dispose() }
}

function Get-LearnerCount([string]$sql) {
    $connection = Open-LearnerConnection $database
    try {
        $command = $connection.CreateCommand()
        $command.CommandText = $sql
        return $command.ExecuteScalar()
    } finally { $connection.Dispose() }
}

function Test-ProfileSummary([int]$profiles, [int]$languages, [int]$enrolments) {
    $connection = Open-LearnerConnection $database
    try {
        $command = $connection.CreateCommand()
        $command.CommandText = Get-Content -LiteralPath "$PSScriptRoot/profile-summary.sql" -Raw
        $reader = $command.ExecuteReader()
        try {
            Assert-LearnerCheck ($reader.Read() -and $reader.FieldCount -eq 4) 'Expected four summary fields.'
            Assert-LearnerCheck ($reader['DatabaseName'] -ceq $database -and
                $reader['Profiles'] -eq $profiles -and $reader['Languages'] -eq $languages -and
                $reader['Enrolments'] -eq $enrolments) 'Incorrect profile summary.'
            Assert-LearnerCheck (-not $reader.Read() -and -not $reader.NextResult()) 'Unexpected extra summary results.'
        } finally { $reader.Dispose() }
    } finally { $connection.Dispose() }
}

function New-LearnerCommand($connection, $subject, $issuer, $tag, $body) {
    $command = $connection.CreateCommand()
    $command.CommandType = [System.Data.CommandType]::StoredProcedure
    $command.CommandText = 'dbo.LearnerProfileV1'
    $values = @{ Issuer = $issuer; Subject = $subject }
    if ($null -ne $tag) { $values.ExpectedTag = $tag }
    if ($null -ne $body) { $values.Profile = $body }
    foreach ($key in $values.Keys) {
        $parameter = $command.Parameters.Add('@' + $key, [System.Data.SqlDbType]::NVarChar, -1)
        $parameter.Value = $values[$key]
    }
    return $command
}

function Read-LearnerResult($reader) {
    try {
        if (-not $reader.Read()) { throw 'No profile row was returned.' }
        $profile = $null
        if (-not $reader.IsDBNull(2)) { $profile = ConvertFrom-Json -InputObject $reader.GetString(2) }
        return [pscustomobject]@{ Id = $reader.GetGuid(0); Tag = $reader.GetString(1); Profile = $profile }
    } finally { $reader.Dispose() }
}

function Invoke-LearnerProfile([string]$subject, [string]$issuer = 'issuer-A', $tag, $body) {
    # Every call opens a new physical session, including the first read after rollback.
    $connection = Open-LearnerConnection $database
    try {
        $command = New-LearnerCommand $connection $subject $issuer $tag $body
        return Read-LearnerResult ($command.ExecuteReader())
    } finally { $connection.Dispose() }
}

function Assert-LearnerFailure([int]$number, [scriptblock]$action) {
    try { [void](& $action) } catch {
        $cause = $_.Exception.GetBaseException()
        if ($cause -is [System.Data.SqlClient.SqlException] -and $cause.Number -eq $number) { return }
        throw
    }
    throw "Expected SQL error $number."
}

function Test-StagingJournal {
    $tool = Join-Path $PSScriptRoot 'staging-journal.mjs'
    node --test "$PSScriptRoot/staging-journal.test.mjs"
    Assert-LearnerCheck ($LASTEXITCODE -eq 0) 'Portal batch generation failed.'
    $preview = node $tool Worker | Out-String
    Assert-LearnerCheck ($LASTEXITCODE -eq 0) 'Unable to generate the journal preview.'
    $apply = node $tool Worker --apply | Out-String
    Assert-LearnerCheck ($LASTEXITCODE -eq 0) 'Unable to generate the journal migration.'
    Assert-LearnerFailure 51030 { Get-LearnerCount $apply }

    # Replace just the Azure admission checks for this random LocalDB fixture.
    # Neither the generator nor this script accepts a connection or database.
    function ConvertTo-LocalJournalBatch([string]$batch) {
        $guard = "IF ISNULL(CONVERT(int, SERVERPROPERTY('IsLocalDB')),0) <> 1 OR DB_NAME() <> N'$database' "
        $local = $batch -replace '(?s)IF NOT \(ISNULL\(.*?(?=    THROW 51030,)', $guard
        return $local.Replace("AND type = 'E'", "AND type = 'S'")
    }

    $preview = ConvertTo-LocalJournalBatch $preview
    $apply = ConvertTo-LocalJournalBatch $apply
    [void](Get-LearnerCount 'CREATE USER Worker WITHOUT LOGIN;')
    Assert-LearnerFailure 51032 { Get-LearnerCount $apply }
    [void](Get-LearnerCount 'GRANT EXECUTE ON OBJECT::dbo.LearnerProfileV1 TO Worker;')
    Assert-LearnerCheck ((Get-LearnerCount $preview) -ceq 'Preview rolled back') 'Preview failed.'
    Assert-LearnerCheck ((Get-LearnerCount 'SELECT COUNT(*) FROM dbo.LearnerMigration') -eq 1) 'Preview changed schema.'
    Assert-LearnerCheck ((Get-LearnerCount $apply) -ceq 'Applied') 'Journal was not applied.'
    Assert-LearnerFailure 51031 { Get-LearnerCount $apply }
    Assert-LearnerCheck ((Get-LearnerCount "SELECT IS_ROLEMEMBER('LearnerJournalRuntime','Worker')") -eq 1) 'Missing journal grant.'
}

function Test-LearnerRace([string]$document) {
    # Keep two independent sessions open and start both commands before
    # collecting either result. A repeated first visit must get one identity.
    $left = Open-LearnerConnection $database
    try {
        $right = Open-LearnerConnection $database
        try {
            $a = New-LearnerCommand $left 'Race' 'issuer-A' $null $null
            $b = New-LearnerCommand $right 'Race' 'issuer-A' $null $null
            $firstRead = $a.ExecuteReaderAsync()
            $secondRead = $b.ExecuteReaderAsync()
            $first = Read-LearnerResult ($firstRead.GetAwaiter().GetResult())
            $second = Read-LearnerResult ($secondRead.GetAwaiter().GetResult())
            Assert-LearnerCheck ($first.Id -eq $second.Id -and $first.Tag -ceq $second.Tag) 'Concurrent sign-in split the account.'

            $a = New-LearnerCommand $left 'Race' 'issuer-A' $first.Tag ($document.Replace('Ren','Left'))
            $b = New-LearnerCommand $right 'Race' 'issuer-A' $second.Tag ($document.Replace('Ren','Right'))
            $firstWrite = $a.ExecuteReaderAsync()
            $secondWrite = $b.ExecuteReaderAsync()
            $winners = @()
            foreach ($pending in @($firstWrite, $secondWrite)) {
                try {
                    $winners += Read-LearnerResult ($pending.GetAwaiter().GetResult())
                } catch {
                    $cause = $_.Exception.GetBaseException()
                    if ($cause -isnot [System.Data.SqlClient.SqlException] -or $cause.Number -ne 51004) { throw }
                }
            }
            Assert-LearnerCheck ($winners.Count -eq 1) 'Expected exactly one concurrent save.'
            $final = Invoke-LearnerProfile 'Race'
            Assert-LearnerCheck ($final.Tag -ceq $winners[0].Tag -and
                $final.Profile.displayName -ceq $winners[0].Profile.displayName) 'Concurrent overwrite.'
        } finally { $right.Dispose() }
    } finally { $left.Dispose() }
}

$master = Open-LearnerConnection 'master'
$created = $false
try {
    $admin = $master.CreateCommand()
    $admin.CommandText = "SELECT CONVERT(int, SERVERPROPERTY('IsLocalDB'))"
    Assert-LearnerCheck ($admin.ExecuteScalar() -eq 1) 'Refusing non-LocalDB server.'
    $admin.CommandText = "CREATE DATABASE [$database]"
    [void]$admin.ExecuteNonQuery()
    $created = $true

    Invoke-LearnerMigration 'up'
    Invoke-LearnerMigration 'up'
    $active = 'SELECT COUNT(*) FROM dbo.LearnerMigration WHERE VersionNumber = 1 AND RetiredAt IS NULL'
    Assert-LearnerCheck ((Get-LearnerCount $active) -eq 1) 'Missing active migration.'
    $first = Invoke-LearnerProfile 'Alice'
    $other = Invoke-LearnerProfile 'alice'
    $tenant = Invoke-LearnerProfile 'Alice' -issuer 'issuer-a'
    Assert-LearnerCheck ($null -eq $first.Profile -and $first.Tag -cmatch '^"[0-9a-f]{32}"$') 'Unexpected first visit.'
    Assert-LearnerCheck ($first.Id -ne $other.Id -and $first.Id -ne $tenant.Id -and $first.Tag -ne $other.Tag) 'Identity collision.'
    Test-ProfileSummary 0 0 0
    $document = @'
{
  "version":1,"displayName":"Ren","timeZone":"Australia/Sydney","dailyMinutes":25,
  "languages":[
    {"language":"zh","readingAid":"none","speechSpeed":"natural","level":"intermediate","dailyMinutes":10},
    {"language":"ja","readingAid":"kana","speechSpeed":"slow","level":"beginner","dailyMinutes":15}
  ],
  "enrolments":[
    {"language":"ja","course":"ja-other","resume":"B01-E01-S002"},
    {"language":"ja","course":"ja-aobane","resume":"B01-E01-S009"},
    {"language":"zh","course":"zh-market","resume":null}
  ]
}
'@
    Assert-LearnerFailure 51004 { Invoke-LearnerProfile 'unknown' -tag $first.Tag -body $document }
    Assert-LearnerCheck ((Get-LearnerCount 'SELECT COUNT(*) FROM dbo.Learner') -eq 3) 'Unknown write created a learner.'
    $saved = Invoke-LearnerProfile 'Alice' -tag $first.Tag -body $document
    Assert-LearnerCheck ($saved.Id -eq $first.Id -and $saved.Tag -cne $first.Tag) 'Profile tag did not rotate.'
    Test-ProfileSummary 1 2 3
    Assert-LearnerFailure 51004 { Invoke-LearnerProfile 'Alice' -tag $first.Tag -body $document }
    Assert-LearnerFailure 51004 { Invoke-LearnerProfile 'alice' -tag $saved.Tag -body $document }
    Assert-LearnerCheck ($null -eq (Invoke-LearnerProfile 'alice').Profile) 'Another learner received a profile.'

    # A valid language belonging only to Alice must not satisfy alice's foreign key.
    $invalid = ConvertFrom-Json -InputObject $document
    $invalid.languages = @($invalid.languages[0])
    $broken = ConvertTo-Json -InputObject $invalid -Depth 5 -Compress
    Assert-LearnerFailure 547 { Invoke-LearnerProfile 'alice' -tag $other.Tag -body $broken }
    Assert-LearnerFailure 547 { Invoke-LearnerProfile 'Alice' -tag $saved.Tag -body $broken }
    $again = Invoke-LearnerProfile 'Alice'
    Assert-LearnerCheck ($again.Tag -ceq $saved.Tag -and $again.Profile.enrolments.Count -eq 3) 'Failed replacement lost data.'
    $renamed = Invoke-LearnerProfile 'Alice' -tag $saved.Tag -body ($document.Replace('Ren','Renamed'))
    Assert-LearnerCheck ($renamed.Id -eq $first.Id -and $renamed.Tag -cne $saved.Tag) 'Rename changed identity or reused the tag.'

    Test-LearnerRace $document
    Invoke-LearnerMigration 'down'
    Assert-LearnerCheck ((Get-LearnerCount $active) -eq 0) 'Migration remained active.'
    Assert-LearnerFailure 2812 { Invoke-LearnerProfile 'Alice' }
    Invoke-LearnerMigration 'up'
    $reopened = Invoke-LearnerProfile 'Alice'
    $profile = $reopened.Profile
    Assert-LearnerCheck ($reopened.Id -eq $first.Id -and $reopened.Tag -ceq $renamed.Tag) 'Lost stable learner or revision.'
    Assert-LearnerCheck ($profile.displayName -ceq 'Renamed' -and $profile.dailyMinutes -eq 25 -and
        $profile.timeZone -ceq 'Australia/Sydney') 'Lost shared settings.'
    Assert-LearnerCheck ($profile.languages[0].language -eq 'zh' -and $profile.languages[1].readingAid -eq 'kana' -and
        $profile.languages[1].speechSpeed -eq 'slow') 'Lost language settings or order.'
    Assert-LearnerCheck ($profile.enrolments[0].course -eq 'ja-other' -and $profile.enrolments[0].resume -ceq 'B01-E01-S002' -and
        $profile.enrolments[1].course -eq 'ja-aobane' -and $profile.enrolments[1].resume -ceq 'B01-E01-S009' -and
        $profile.enrolments[2].course -eq 'zh-market' -and $null -eq $profile.enrolments[2].resume) 'Lost independent course positions.'
    Test-StagingJournal
    $after = Invoke-LearnerProfile 'Alice'
    Assert-LearnerCheck ($after.Id -eq $first.Id -and $after.Tag -ceq $renamed.Tag) 'Journal migration changed a profile.'
    Write-Output 'LocalDB profile migration, identity isolation, concurrent and conditional writes, resume and rollback passed.'
} finally {
    try {
        if ($created) {
            $admin.CommandText = "DROP DATABASE [$database]"
            [void]$admin.ExecuteNonQuery()
        }
    } finally { $master.Dispose() }
}
