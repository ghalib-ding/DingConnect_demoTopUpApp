using DingConnect.Api.Models;

namespace DingConnect.Api.Data;

public static class CatalogStore
{
    public static readonly IReadOnlyList<Currency> Currencies =
    [
        new("USD", "US Dollar"),
        new("CAD", "Canadian Dollar"),
        new("BDT", "Bangladeshi Taka")
    ];

    public static readonly IReadOnlyList<Country> Countries =
    [
        new("BD", "Bangladesh"),
        new("CA", "Canada")
    ];

    public static readonly IReadOnlyList<Region> Regions =
    [
        new("BD", "BD-DHK", "Dhaka"),
        new("BD", "BD-CTG", "Chattogram"),
        new("CA", "CA-ON", "Ontario"),
        new("CA", "CA-BC", "British Columbia")
    ];

    public static readonly IReadOnlyList<Provider> Providers =
    [
        new("CA015ABD", "Ding Connect AirTime", "BD", null, "8801"),
        new("BD002MFS", "Bangla Mobile Money", "BD", "BD-DHK", "88017"),
        new("CA001TOP", "Maple Topup", "CA", "CA-ON", "1647"),
        new("CA002DATA", "Maple Data", "CA", "CA-BC", "1604")
    ];

    public static readonly IReadOnlyList<Product> Products =
    [
        new("BD-DATA-1GB", "CA015ABD", "BD", null, "BDT", 120m, ["data"], "1GB Data Pack"),
        new("BD-TOPUP-REG", "BD002MFS", "BD", "BD-DHK", "BDT", 50m, ["airtime"], "Regular Topup"),
        new("CA-DATA-5GB", "CA002DATA", "CA", "CA-BC", "CAD", 25m, ["data"], "5GB Data Bundle"),
        new("CA-TOPUP-20", "CA001TOP", "CA", "CA-ON", "CAD", 20m, ["airtime"], "Topup 20 CAD")
    ];

    public static readonly IReadOnlyList<ProductDescription> ProductDescriptions =
    [
        new("BD-DATA-1GB", "en", "1GB mobile data valid for 7 days."),
        new("BD-DATA-1GB", "bn", "১ জিবি ডাটা, ৭ দিনের জন্য।"),
        new("BD-TOPUP-REG", "en", "Regular prepaid airtime top-up."),
        new("CA-DATA-5GB", "en", "5GB data bundle valid for 30 days."),
        new("CA-TOPUP-20", "en", "20 CAD top-up for prepaid accounts.")
    ];

    public static readonly IReadOnlyList<ProviderStatus> ProviderStatuses =
    [
        new("CA015ABD", "Online", "Operating normally"),
        new("BD002MFS", "Degraded", "Intermittent delays in Dhaka"),
        new("CA001TOP", "Online", "Operating normally"),
        new("CA002DATA", "Maintenance", "Scheduled maintenance window")
    ];

    public static readonly Balance Balance = new(1250.75m, "USD");
}
