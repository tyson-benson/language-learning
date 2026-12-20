using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;

namespace Learner.Api;

public sealed record ExternalIdentity(string Issuer, string Subject);

public sealed record LearnerAccess(string Issuer, Guid TenantId, Guid ClientId, bool Enabled)
{
    public const string Scheme = "Learner";

    public ExternalIdentity? Authorize(ClaimsPrincipal principal)
    {
        var subject = principal.FindFirst("sub")?.Value;
        if (!Enabled || principal.Identity?.IsAuthenticated != true ||
            principal.FindFirst("iss")?.Value != Issuer || string.IsNullOrWhiteSpace(subject) ||
            !Guid.TryParse(principal.FindFirst("tid")?.Value, out var tenant) || tenant != TenantId ||
            !Guid.TryParse(principal.FindFirst("azp")?.Value, out var client) || client != ClientId ||
            principal.FindFirst("scp")?.Value.Split(' ').Contains("profile.readwrite") != true)
            return null;
        return new(Issuer, subject);
    }
}

public static class Authentication
{
    public static void AddLearnerAuthentication(this IServiceCollection services, IConfiguration config)
    {
        var issuer = config["LearnerIssuer"] ?? "";
        var tenant = Guid.Empty;
        var client = Guid.Empty;
        var audience = Guid.Empty;
        var enabled = bool.TryParse(config["LearnerEnableTestStore"], out var flag) && flag &&
            Uri.TryCreate(issuer, UriKind.Absolute, out var uri) && uri.Scheme == "https" &&
            uri.Host.EndsWith(".ciamlogin.com", StringComparison.OrdinalIgnoreCase) &&
            uri.Segments.Length == 3 && uri.Segments[2].TrimEnd('/') == "v2.0" &&
            Guid.TryParse(uri.Segments[1].TrimEnd('/'), out tenant) && tenant != Guid.Empty &&
            Guid.TryParse(config["LearnerClientId"], out client) && client != Guid.Empty &&
            Guid.TryParse(config["LearnerAudience"], out audience) && audience != Guid.Empty && audience != client;
        services.AddSingleton(new LearnerAccess(issuer, tenant, client, enabled));
        if (!enabled) return;

        services.AddAuthentication().AddJwtBearer(LearnerAccess.Scheme, options =>
        {
            options.Authority = issuer;
            options.MapInboundClaims = false;
            options.SaveToken = false;
            options.IncludeErrorDetails = false;
            options.BackchannelTimeout = TimeSpan.FromSeconds(5);
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = issuer,
                ValidAudience = audience.ToString(),
                ValidateIssuerSigningKey = true,
                ValidAlgorithms = [SecurityAlgorithms.RsaSha256],
                ClockSkew = TimeSpan.FromSeconds(30)
            };
        });
    }
}
