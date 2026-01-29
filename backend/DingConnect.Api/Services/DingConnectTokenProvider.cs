using System.Net.Http.Headers;
using System.Text.Json;
using DingConnect.Api.Options;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace DingConnect.Api.Services;

public interface IDingOAuthService
{
    Task<string> GetAccessTokenAsync(CancellationToken cancellationToken = default);
}

public class DingConnectTokenProvider : IDingOAuthService
{
    private readonly HttpClient _client;
    private readonly DingConnectOptions _options;
    private readonly ILogger<DingConnectTokenProvider> _logger;
    private readonly SemaphoreSlim _lock = new(1, 1);
    private string? _token;
    private DateTimeOffset _expiresAt;

    public DingConnectTokenProvider(HttpClient client, IOptions<DingConnectOptions> options, ILogger<DingConnectTokenProvider> logger)
    {
        _client = client;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<string> GetAccessTokenAsync(CancellationToken cancellationToken = default)
    {
        if (_token is not null && _expiresAt > DateTimeOffset.UtcNow.AddMinutes(1))
        {
            return _token;
        }

        await _lock.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            if (_token is not null && _expiresAt > DateTimeOffset.UtcNow.AddMinutes(1))
            {
                return _token;
            }

            var tokenFields = new Dictionary<string, string>
            {
                { "grant_type", string.IsNullOrWhiteSpace(_options.GrantType) ? "client_credentials" : _options.GrantType },
                { "client_id", _options.ClientId },
                { "client_secret", _options.ClientSecret }
            };

            var request = new HttpRequestMessage(HttpMethod.Post, _options.TokenUrl)
            {
                Content = new FormUrlEncodedContent(tokenFields)
            };

            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            if (!string.IsNullOrWhiteSpace(_options.TokenAuthorization))
            {
                request.Headers.Authorization = AuthenticationHeaderValue.Parse(_options.TokenAuthorization);
            }

            using var response = await _client.SendAsync(request, cancellationToken).ConfigureAwait(false);
            var payload = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Failed to fetch DingConnect token: {StatusCode} {Body}", response.StatusCode, payload);
                throw new InvalidOperationException($"Token request failed ({(int)response.StatusCode}).");
            }

            var auth = JsonSerializer.Deserialize<TokenResponse>(payload, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            }) ?? throw new InvalidOperationException("Unable to parse token response.");

            _token = auth.AccessToken ?? throw new InvalidOperationException("Token response missing access_token.");
            _expiresAt = DateTimeOffset.UtcNow.AddSeconds(auth.ExpiresIn > 0 ? auth.ExpiresIn : 300);

            return _token;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to obtain DingConnect access token.");
            throw;
        }
        finally
        {
            _lock.Release();
        }
    }

    private sealed record TokenResponse(
        [property: JsonPropertyName("access_token")] string? AccessToken,
        [property: JsonPropertyName("expires_in")] int ExpiresIn);
}
