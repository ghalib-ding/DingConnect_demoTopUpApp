namespace DingConnect.Api.Models;

public record AccountLookupMatch(
    string AccountNumber,
    string ProviderCode,
    string CountryIso,
    string? RegionCode,
    string? ProviderName,
    string? ProviderLogoUrl);

public record DingProvider(
    string Code,
    string Name,
    string CountryIso,
    string? RegionCode,
    string? LogoUrl);

public record DingProduct(
    string ProviderCode,
    string SkuCode,
    string? LocalizationKey,
    IReadOnlyList<DingProductSettingDefinition>? SettingDefinitions,
    DingProductAmount? Maximum,
    DingProductAmount? Minimum,
    decimal? CommissionRate,
    string? ProcessingMode,
    string? RedemptionMechanism,
    IReadOnlyList<string>? Benefits,
    string? ValidityPeriodIso,
    string? UatNumber,
    string? AdditionalInformation,
    string? DefaultDisplayText,
    string? RegionCode,
    IReadOnlyList<string>? PaymentTypes,
    bool? LookupBillsRequired);

public record DingProductAmount(
    decimal CustomerFee,
    decimal DistributorFee,
    decimal ReceiveValue,
    string? ReceiveCurrencyIso,
    decimal ReceiveValueExcludingTax,
    decimal TaxRate,
    string? TaxName,
    string? TaxCalculation,
    decimal SendValue,
    string? SendCurrencyIso);

public record DingProductSettingDefinition(
    string Name,
    string? Description,
    bool IsMandatory);

public record DingProductDescription(
    string? SkuCode,
    string? DisplayText,
    string? DescriptionMarkdown,
    string? ReadMoreMarkdown,
    string? LocalizationKey,
    string? LanguageCode);

public record TopupLookupRequest(string AccountNumber, string? LanguageCode);

public record TopupLookupSelectRequest(string AccountNumber, string ProviderCode, string CountryIso, string? RegionCode, string? LanguageCode);

public record DetectedOperator(string ProviderCode, string CountryIso, string? RegionCode);

public record TopupLookupResponse(
    string Status,
    DetectedOperator? Detected,
    DingProvider? Provider,
    IEnumerable<DingProduct>? Products,
    IEnumerable<DingProductDescription>? Descriptions,
    IEnumerable<AccountLookupMatch>? Lookup);

public record TopupTransferRequest(
    string AccountNumber,
    string SkuCode,
    decimal SendValue);

public record DingCountryDialing(string Prefix, int MinimumLength, int MaximumLength);

public record DingCountry(
    string CountryIso,
    string CountryName,
    IReadOnlyList<DingCountryDialing> InternationalDialingInformation,
    IReadOnlyList<string> RegionCodes);
