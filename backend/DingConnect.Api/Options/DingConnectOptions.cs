namespace DingConnect.Api.Options;

public class DingConnectOptions
{
    public const string SectionName = "DingConnect";
    public string BaseUrl { get; set; } = string.Empty;
    public string TokenUrl { get; set; } = string.Empty;
    public string GrantType { get; set; } = "client_credentials";
    public string ClientId { get; set; } = string.Empty;
    public string ClientSecret { get; set; } = string.Empty;
    // Optional: if Ding requires an Authorization header on token requests, set a bearer value here.
    public string TokenAuthorization { get; set; } = string.Empty;
    public string SenderId { get; set; } = string.Empty;
    public bool UseMockData { get; set; } = false;
}
