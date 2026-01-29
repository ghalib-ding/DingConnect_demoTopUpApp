using System.Collections.Generic;

namespace DingConnect.Api.Models;

public record Currency(string Code, string Name);

public record Country(string IsoCode, string Name);

public record Region(string CountryIso, string Code, string Name);

public record Provider(string Code, string Name, string CountryIso, string? RegionCode, string? AccountNumberPattern);

public record Product(
    string SkuCode,
    string ProviderCode,
    string CountryIso,
    string? RegionCode,
    string CurrencyCode,
    decimal Price,
    IReadOnlyList<string> Benefits,
    string Name);

public record ProductDescription(string SkuCode, string LanguageCode, string Description);

public record ProviderStatus(string ProviderCode, string Status, string Message);

public record Balance(decimal Amount, string CurrencyCode);

public record SendTransferRequest(
    string SkuCode,
    decimal SendValue,
    string AccountNumber,
    string DistributorRef);

public record TransferSetting(string Name, string Value);

public record SendTransferResponse(
    string TransactionId,
    string Status,
    string SkuCode,
    string AccountNumber,
    decimal SendValue,
    string SendCurrencyIso,
    string? DistributorRef,
    string? BillRef,
    DateTimeOffset RequestedAt,
    IEnumerable<TransferSetting> Settings,
    string Message);
