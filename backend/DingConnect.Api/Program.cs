using System.Text.Json;
using System.Text.RegularExpressions;
using DingConnect.Api.Models;
using DingConnect.Api.Options;
using DingConnect.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.Configure<DingConnectOptions>(builder.Configuration.GetSection(DingConnectOptions.SectionName));
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = null;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});

var isDevelopment = builder.Environment.IsDevelopment();

builder.Services.AddHttpClient<IDingOAuthService, DingConnectTokenProvider>((sp, client) =>
{
    var options = sp.GetRequiredService<IOptions<DingConnectOptions>>().Value;
    if (Uri.TryCreate(options.TokenUrl, UriKind.Absolute, out var tokenUri))
    {
        client.BaseAddress = tokenUri;
    }
}).ConfigurePrimaryHttpMessageHandler(() =>
{
    return new HttpClientHandler
    {
        ServerCertificateCustomValidationCallback = isDevelopment
            ? HttpClientHandler.DangerousAcceptAnyServerCertificateValidator
            : null
    };
});

builder.Services.AddHttpClient<IDingConnectClient, DingConnectClient>((sp, client) =>
{
    var options = sp.GetRequiredService<IOptions<DingConnectOptions>>().Value;
    if (Uri.TryCreate(options.BaseUrl, UriKind.Absolute, out var apiUri))
    {
        client.BaseAddress = apiUri;
    }
}).ConfigurePrimaryHttpMessageHandler(() =>
{
    return new HttpClientHandler
    {
        ServerCertificateCustomValidationCallback = isDevelopment
            ? HttpClientHandler.DangerousAcceptAnyServerCertificateValidator
            : null
    };
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("frontend", policy =>
    {
        policy.WithOrigins(
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "https://localhost:5173",
                "https://127.0.0.1:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
else
{
    app.UseHttpsRedirection();
}

app.UseCors("frontend");

var allowedCountryIsos = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "BD", "IN", "PK", "AF", "US", "CU", "IE", "BR" };
var defaultCountries = new List<DingCountry>
{
    new("BD", "Bangladesh", new[] { new DingCountryDialing("880", 9, 13) }, new[] { "BD" }),
    new("IN", "India", new[] { new DingCountryDialing("91", 10, 15) }, new[] { "IN" }),
    new("PK", "Pakistan", new[] { new DingCountryDialing("92", 10, 14) }, new[] { "PK" }),
    new("AF", "Afghanistan", new[] { new DingCountryDialing("93", 11, 11) }, new[] { "AF" }),
    new("US", "United States", new[] { new DingCountryDialing("1", 10, 11) }, new[] { "US" }),
    new("CU", "Cuba", new[] { new DingCountryDialing("53", 8, 12) }, new[] { "CU" }),
    new("IE", "Ireland", new[] { new DingCountryDialing("353", 10, 13) }, new[] { "IE" }),
    new("BR", "Brazil", new[] { new DingCountryDialing("55", 10, 13) }, new[] { "BR" }),
};

var api = app.MapGroup("/api");

api.MapPost("/login", async (IDingOAuthService oauthService, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    try
    {
        await oauthService.GetAccessTokenAsync(cancellationToken);
        return Results.Ok(new { Status = "OK" });
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Login token fetch failed.");
        return Results.Problem("Login failed. Please try again.", statusCode: StatusCodes.Status502BadGateway);
    }
});

api.MapGet("/countries", async (IDingConnectClient dingClient, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    try
    {
        var countries = await dingClient.GetCountriesAsync(cancellationToken) ?? Array.Empty<DingCountry>();
        var filtered = countries.Where(c => allowedCountryIsos.Contains(c.CountryIso)).ToList();
        if (filtered.Count > 0)
        {
            return Results.Ok(filtered);
        }
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Countries lookup failed, serving fallback list.");
    }

    return Results.Ok(defaultCountries);
});

api.MapPost("/lookup", async ([FromBody] TopupLookupRequest request, IDingConnectClient dingClient, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    if (!IsValidAccountNumber(request.AccountNumber))
    {
        return Results.BadRequest("accountNumber must start with '+' followed by 7-15 digits.");
    }

    var language = string.IsNullOrWhiteSpace(request.LanguageCode) ? "en" : request.LanguageCode;

    try
    {
        var lookups = await dingClient.GetAccountLookupAsync(request.AccountNumber, cancellationToken);
        if (lookups.Count == 0)
        {
            return Results.Ok(new TopupLookupResponse("NO_MATCH", null, null, null, null, Array.Empty<AccountLookupMatch>()));
        }

        if (lookups.Count > 1)
        {
            return Results.Ok(new TopupLookupResponse("MULTIPLE_MATCH", null, null, null, null, lookups));
        }

        var match = lookups.First();
        return await BuildLookupResultAsync(request.AccountNumber, match.ProviderCode, match.CountryIso, match.RegionCode, language, match, dingClient, logger, cancellationToken);
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Lookup failed for {AccountNumber}", request.AccountNumber);
        return Results.Problem("Lookup failed. Please try again.", statusCode: StatusCodes.Status502BadGateway);
    }
});

api.MapPost("/lookup/select", async ([FromBody] TopupLookupSelectRequest request, IDingConnectClient dingClient, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    if (!IsValidAccountNumber(request.AccountNumber))
    {
        return Results.BadRequest("accountNumber must start with '+' followed by 7-15 digits.");
    }

    if (string.IsNullOrWhiteSpace(request.ProviderCode) || string.IsNullOrWhiteSpace(request.CountryIso))
    {
        return Results.BadRequest("providerCode and countryIso are required.");
    }

    var language = string.IsNullOrWhiteSpace(request.LanguageCode) ? "en" : request.LanguageCode;

    try
    {
        var sourceMatch = new AccountLookupMatch(request.AccountNumber, request.ProviderCode, request.CountryIso, request.RegionCode, null, null);
        return await BuildLookupResultAsync(request.AccountNumber, request.ProviderCode, request.CountryIso, request.RegionCode, language, sourceMatch, dingClient, logger, cancellationToken);
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Lookup select failed for {AccountNumber}", request.AccountNumber);
        return Results.Problem("Lookup selection failed. Please try again.", statusCode: StatusCodes.Status502BadGateway);
    }
});

var topupApi = api.MapGroup("/topup");

topupApi.MapPost("/confirm", async ([FromBody] TopupTransferRequest request, IDingConnectClient dingClient, ILogger<Program> logger, CancellationToken cancellationToken) =>
{
    return await ExecuteTransferAsync(dingClient, request, logger, cancellationToken);
});

app.Run();

static bool IsValidAccountNumber(string value) => Regex.IsMatch(value ?? string.Empty, @"^\+\d{7,15}$");

static async Task<IResult> BuildLookupResultAsync(
    string accountNumber,
    string providerCode,
    string countryIso,
    string? regionCode,
    string languageCode,
    AccountLookupMatch? sourceMatch,
    IDingConnectClient dingClient,
    ILogger logger,
    CancellationToken cancellationToken)
{
    var targetAccount = sourceMatch?.AccountNumber ?? accountNumber;
    var products = await dingClient.GetProductsAsync(targetAccount, cancellationToken);

    var productSkuCodes = products
        .Select(p => p.SkuCode)
        .Where(s => !string.IsNullOrWhiteSpace(s))
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();

    if (productSkuCodes.Length > 0)
    {
        var detailedProducts = await dingClient.GetProductsBySkuCodesAsync(productSkuCodes, cancellationToken);
        if (detailedProducts.Count > 0)
        {
            products = detailedProducts;
        }
    }

    var skuCodes = products.Select(p => p.SkuCode).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
    IEnumerable<DingProductDescription> descriptions = Array.Empty<DingProductDescription>();

    if (skuCodes.Length > 0)
    {
        descriptions = await dingClient.GetProductDescriptionsAsync(new[] { languageCode }, skuCodes, cancellationToken);
    }

    DingProvider? provider = null;
    try
    {
        var providers = await dingClient.GetProvidersAsync(new[] { providerCode }, new[] { countryIso }, string.IsNullOrWhiteSpace(regionCode) ? null : new[] { regionCode }, cancellationToken);
        provider = providers.FirstOrDefault();
    }
    catch (Exception ex)
    {
        logger.LogWarning(ex, "Provider lookup failed for {ProviderCode}/{Country}/{Region}", providerCode, countryIso, regionCode);
    }

    provider ??= sourceMatch is null
        ? new DingProvider(providerCode, providerCode, countryIso, regionCode, null)
        : new DingProvider(
            providerCode,
            string.IsNullOrWhiteSpace(sourceMatch.ProviderName) ? providerCode : sourceMatch.ProviderName!,
            countryIso,
            regionCode,
            sourceMatch.ProviderLogoUrl);

    var detected = new DetectedOperator(providerCode, countryIso, regionCode);

    return Results.Ok(new TopupLookupResponse("OK", detected, provider, products, descriptions, null));
}

static async Task<IResult> ExecuteTransferAsync(
    IDingConnectClient dingClient,
    TopupTransferRequest request,
    ILogger logger,
    CancellationToken cancellationToken)
{
    if (!IsValidAccountNumber(request.AccountNumber))
    {
        return Results.BadRequest("accountNumber must start with '+' followed by 7-15 digits.");
    }

    if (string.IsNullOrWhiteSpace(request.SkuCode))
    {
        return Results.BadRequest("skuCode is required.");
    }

    if (request.SendValue <= 0)
    {
        return Results.BadRequest("sendValue must be greater than zero.");
    }

    var normalizedAccount = request.AccountNumber.StartsWith('+')
        ? request.AccountNumber.TrimStart('+')
        : request.AccountNumber;

    var transferRequest = new SendTransferRequest(
        SkuCode: request.SkuCode,
        SendValue: request.SendValue,
        AccountNumber: normalizedAccount,
        DistributorRef: $"DC-{Guid.NewGuid():N}");

    try
    {
        var success = await dingClient.SendTransferAsync(transferRequest, cancellationToken);
        return Results.Ok(new { Status = success ? "SUCCESS" : "FAILED" });
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Top-up confirmation failed for {AccountNumber}", request.AccountNumber);
        return Results.Problem("Top-up request failed. Please try again.", statusCode: StatusCodes.Status502BadGateway);
    }
}
