using System.Globalization;
using System.Net.Http.Headers;
using System.Text.Json;
using DingConnect.Api.Models;
using DingConnect.Api.Options;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;

namespace DingConnect.Api.Services;

public interface IDingConnectClient
{
    Task<IReadOnlyList<AccountLookupMatch>> GetAccountLookupAsync(string accountNumber, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DingProduct>> GetProductsAsync(
        string accountNumber,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DingProduct>> GetProductsBySkuCodesAsync(
        IEnumerable<string> skuCodes,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DingProvider>> GetProvidersAsync(
        IEnumerable<string>? providerCodes,
        IEnumerable<string>? countryIsos,
        IEnumerable<string>? regionCodes,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DingCountry>> GetCountriesAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DingProductDescription>> GetProductDescriptionsAsync(IEnumerable<string>? languageCodes, IEnumerable<string>? skuCodes, CancellationToken cancellationToken = default);
    Task<bool> SendTransferAsync(SendTransferRequest request, CancellationToken cancellationToken = default);
}

public class DingConnectClient : IDingConnectClient
{
    private readonly HttpClient _client;
    private readonly DingConnectOptions _options;
    private readonly IDingOAuthService _oauthService;
    private readonly ILogger<DingConnectClient> _logger;

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public DingConnectClient(HttpClient client, IOptions<DingConnectOptions> options, IDingOAuthService oauthService, ILogger<DingConnectClient> logger)
    {
        _client = client;
        _options = options.Value;
        _oauthService = oauthService;
        _logger = logger;

        if (_client.BaseAddress is null && Uri.TryCreate(_options.BaseUrl, UriKind.Absolute, out var baseUri))
        {
            _client.BaseAddress = baseUri;
        }
    }

    public Task<IReadOnlyList<AccountLookupMatch>> GetAccountLookupAsync(string accountNumber, CancellationToken cancellationToken = default)
    {
        return FetchListAsync<AccountLookupMatch>(
            "GetAccountLookup",
            new Dictionary<string, string?> { { "accountNumber", accountNumber } },
            ["items", "Items", "accounts", "results"],
            cancellationToken,
            root => ParseAccountLookup(root, accountNumber));
    }

    public Task<IReadOnlyList<DingProduct>> GetProductsAsync(
        string accountNumber,
        CancellationToken cancellationToken = default)
    {
        return FetchListAsync<DingProduct>(
            "GetProducts",
            new Dictionary<string, string?>
            {
                { "accountNumber", accountNumber }
            },
            ["Items", "items", "products", "results"],
            cancellationToken);
    }

    public Task<IReadOnlyList<DingProduct>> GetProductsBySkuCodesAsync(
        IEnumerable<string> skuCodes,
        CancellationToken cancellationToken = default)
    {
        var skuList = (skuCodes ?? Array.Empty<string>())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (skuList.Length == 0)
        {
            return Task.FromResult<IReadOnlyList<DingProduct>>(Array.Empty<DingProduct>());
        }

        return FetchListAsync<DingProduct>(
            "GetProducts",
            new Dictionary<string, string?>
            {
                { "skuCodes", string.Join(',', skuList) }
            },
            ["Items", "items", "products", "results"],
            cancellationToken);
    }

    public Task<IReadOnlyList<DingProductDescription>> GetProductDescriptionsAsync(
        IEnumerable<string>? languageCodes,
        IEnumerable<string>? skuCodes,
        CancellationToken cancellationToken = default)
    {
        var languages = (languageCodes ?? new[] { "en" }).Where(l => !string.IsNullOrWhiteSpace(l)).ToArray();
        var skus = (skuCodes ?? Array.Empty<string>()).Where(s => !string.IsNullOrWhiteSpace(s)).ToArray();

        if (languages.Length == 0)
        {
            languages = new[] { "en" };
        }

        if (skus.Length == 0)
        {
            return Task.FromResult<IReadOnlyList<DingProductDescription>>(Array.Empty<DingProductDescription>());
        }

        return FetchListAsync<DingProductDescription>(
            "GetProductDescriptions",
            new Dictionary<string, string?>
            {
                { "languageCodes", string.Join(',', languages) },
                { "skuCodes", string.Join(',', skus) }
            },
            ["productDescriptions", "descriptions", "items", "results"],
            cancellationToken);
    }

    public Task<IReadOnlyList<DingProvider>> GetProvidersAsync(
        IEnumerable<string>? providerCodes,
        IEnumerable<string>? countryIsos,
        IEnumerable<string>? regionCodes,
        CancellationToken cancellationToken = default)
    {
        var providerList = (providerCodes ?? Array.Empty<string>()).Where(p => !string.IsNullOrWhiteSpace(p)).ToArray();
        var countryList = (countryIsos ?? Array.Empty<string>()).Where(c => !string.IsNullOrWhiteSpace(c)).ToArray();
        var regionList = (regionCodes ?? Array.Empty<string>()).Where(r => !string.IsNullOrWhiteSpace(r)).ToArray();

        return FetchListAsync<DingProvider>(
            "GetProviders",
            new Dictionary<string, string?>
            {
                { "providerCodes", providerList.Length > 0 ? string.Join(',', providerList) : null },
                { "countryIsos", countryList.Length > 0 ? string.Join(',', countryList) : null },
                { "regionCodes", regionList.Length > 0 ? string.Join(',', regionList) : null }
            },
            ["providers", "items", "results"],
            cancellationToken);
    }

    public Task<IReadOnlyList<DingCountry>> GetCountriesAsync(CancellationToken cancellationToken = default)
    {
        return FetchListAsync<DingCountry>(
            "GetCountries",
            new Dictionary<string, string?>(),
            ["countries", "items", "results"],
            cancellationToken);
    }

    public async Task<bool> SendTransferAsync(SendTransferRequest request, CancellationToken cancellationToken = default)
    {
        var token = await _oauthService.GetAccessTokenAsync(cancellationToken).ConfigureAwait(false);

        var payload = new
        {
            request.SkuCode,
            request.SendValue,
            request.AccountNumber,
            request.DistributorRef,
            ValidateOnly = false
        };

        var jsonPayload = JsonSerializer.Serialize(payload);
        var payloadBytes = System.Text.Encoding.UTF8.GetBytes(jsonPayload);
        var requestContent = new ByteArrayContent(payloadBytes);
        requestContent.Headers.ContentType = new MediaTypeHeaderValue("application/json");

        using var httpRequest = new HttpRequestMessage(HttpMethod.Post, "SendTransfer")
        {
            Content = requestContent
        };

        httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        httpRequest.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        _logger.LogInformation(
            "SendTransfer request Content-Type={ContentType}, Payload={Payload}",
            httpRequest.Content?.Headers.ContentType?.ToString() ?? "none",
            jsonPayload);

        using var response = await _client.SendAsync(httpRequest, cancellationToken).ConfigureAwait(false);

        var responseBody = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("SendTransfer failed ({StatusCode}): {Body}", response.StatusCode, responseBody);
            throw new InvalidOperationException($"SendTransfer failed ({response.StatusCode}).");
        }

        try
        {
            using var document = JsonDocument.Parse(responseBody);
            if (document.RootElement.TryGetProperty("ResultCode", out var resultCode) &&
                resultCode.ValueKind == JsonValueKind.Number &&
                resultCode.TryGetInt32(out var code))
            {
                return code == 1;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to parse SendTransfer response: {Body}", responseBody);
        }

        return false;
    }

    private async Task<IReadOnlyList<T>> FetchListAsync<T>(
        string relativePath,
        IDictionary<string, string?> query,
        IReadOnlyList<string> wrapperKeys,
        CancellationToken cancellationToken,
        Func<JsonElement, IReadOnlyList<T>>? parser = null)
    {
        var token = await _oauthService.GetAccessTokenAsync(cancellationToken).ConfigureAwait(false);
        var url = BuildUrl(relativePath, query);

        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        using var response = await _client.SendAsync(request, cancellationToken).ConfigureAwait(false);
        var payload = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("DingConnect GET {Path} failed ({StatusCode}): {Body}", relativePath, response.StatusCode, payload);
            throw new InvalidOperationException($"DingConnect request to {relativePath} failed ({(int)response.StatusCode}).");
        }

        using var document = JsonDocument.Parse(payload);

        if (parser is not null)
        {
            try
            {
                return parser(document.RootElement);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to parse response for {Path}: {Body}", relativePath, payload);
                return Array.Empty<T>();
            }
        }

        var arrayElement = ExtractArray(document.RootElement, wrapperKeys);
        if (arrayElement is null)
        {
            return Array.Empty<T>();
        }

        return JsonSerializer.Deserialize<List<T>>(arrayElement.Value.GetRawText(), SerializerOptions) ?? [];
    }

    private static JsonElement? ExtractArray(JsonElement root, IReadOnlyList<string> propertyNames)
    {
        if (root.ValueKind == JsonValueKind.Array)
        {
            return root;
        }

        if (root.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        foreach (var name in propertyNames)
        {
            foreach (var property in root.EnumerateObject())
            {
                if (string.Equals(property.Name, name, StringComparison.OrdinalIgnoreCase) &&
                    property.Value.ValueKind == JsonValueKind.Array)
                {
                    return property.Value;
                }
            }
        }

        foreach (var property in root.EnumerateObject())
        {
            if (property.Value.ValueKind == JsonValueKind.Array)
            {
                return property.Value;
            }
        }

        return null;
    }

    private static IReadOnlyList<AccountLookupMatch> ParseAccountLookup(JsonElement root, string requestedAccountNumber)
    {
        var normalizedAccount = GetStringProperty(root, "AccountNumberNormalized") ?? requestedAccountNumber;
        var countryIso = GetStringProperty(root, "CountryIso") ?? string.Empty;
        var matches = new List<AccountLookupMatch>();

        var itemsElement = ExtractArray(root, new[] { "items", "accounts", "results" });
        if (itemsElement is null || itemsElement.Value.ValueKind != JsonValueKind.Array)
        {
            return matches;
        }

        foreach (var item in itemsElement.Value.EnumerateArray())
        {
            var providerCode = GetStringProperty(item, "ProviderCode");
            if (string.IsNullOrWhiteSpace(providerCode))
            {
                continue;
            }

            matches.Add(new AccountLookupMatch(
                normalizedAccount,
                providerCode,
                GetStringProperty(item, "CountryIso") ?? countryIso,
                GetStringProperty(item, "RegionCode"),
                GetStringProperty(item, "ProviderName"),
                GetStringProperty(item, "ProviderLogoUrl")));
        }

        return matches;
    }

    private static string? GetStringProperty(JsonElement element, string propertyName)
    {
        if (element.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        if (element.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.String)
        {
            return property.GetString();
        }

        return null;
    }

    private static string BuildUrl(string relativePath, IDictionary<string, string?> query)
    {
        var filtered = query
            .Where(kvp => !string.IsNullOrWhiteSpace(kvp.Value))
            .ToDictionary(kvp => kvp.Key, kvp => kvp.Value, StringComparer.OrdinalIgnoreCase);

        return QueryHelpers.AddQueryString(relativePath, filtered);
    }
}
