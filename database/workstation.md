# Query staging from VS Code

Install Microsoft's [MSSQL extension](https://learn.microsoft.com/en-us/sql/tools/visual-studio-code-extensions/mssql/mssql-database-connections)
and save a connection named **Aobane staging**. Use a workforce Entra
account with permission to connect to the database and read the three
profile tables. An Aobane learner login grants no database access.

| Setting | Value |
| --- | --- |
| Server | `sql-learn-stage-3mlwzpgyj3hei.database.windows.net,1433` |
| Database | `learner-stage` |
| Authentication | Microsoft Entra ID – Universal with MFA |
| Tenant | The workforce directory that owns the Azure subscription |
| Encrypt | Mandatory |
| Trust server certificate | Off |

Sign in interactively. Keep passwords and tokens out of connection
profiles and the repository. The Function uses its own managed identity.

## Allow one workstation address

If Azure SQL blocks the connection, verify that the public IPv4 address
it reports matches your network's outbound address, including any VPN.
Only an authorised administrator should add a
[firewall rule](https://learn.microsoft.com/en-us/azure/azure-sql/database/firewall-configure).
Use **Add Firewall Rule** in the extension or the SQL server's **Networking**
page in Azure. Set the start and end to that same verified address. The
server rule covers every database on the server and anyone sharing that
address still needs database credentials.

Keep **Selected networks** and the existing `learner-api-subnet` rule.
Leave the Azure services exception off. Allow a few minutes for the change
to take effect. Retain a rule between sessions only for an explicitly
approved fixed address.

## Check the connection

Open [profile-summary.sql](profile-summary.sql), select **Aobane staging**
and run the query. Expect one row with `learner-stage` and the counts of
saved profiles, language preferences and enrolments. A profile can have
several languages or no enrolments. Guest activity stays on the device.

If the serverless database is waking up, wait about a minute and reconnect.
For error 40613 that persists, check the [free allowance](../docs/learner-storage.md#deployment-decision)
in Azure. Disconnect after querying so the database can pause. In the
portal, delete any temporary workstation rule under **Networking** and
save the change. Disconnecting alone leaves the rule in place.
