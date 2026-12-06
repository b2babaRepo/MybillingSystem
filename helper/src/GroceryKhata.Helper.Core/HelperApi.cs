using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace GroceryKhata.Helper.Core;

public sealed record PairedReply(string Key, string Shop, string Device, bool CanReport, IReadOnlyList<CompanyReply> Companies);

public sealed record CompanyReply(Guid Id, string Name, PortalReply Portal);

public sealed record PortalReply(string? Url, string? Kind, string? SalesPerson, string? Terms);

public sealed record SaleLine(int LineNo, string? ItemCode, string ItemName, string? Hsn, decimal? GstRate, string TaxSet, string? Uom, decimal Quantity, decimal Rate,
    decimal Taxable, decimal Gst, decimal Total, string? Batch);

/// <summary>One invoice from the portal feed (see the server's PortalSaleDto).</summary>
public sealed record Sale(
    Guid BillId, string BillNo, DateOnly BillDate, string SalesType, string? PortalParty, string? PortalPartyCode, string? PartyGstin, string? PoNo, string? PoDate,
    string? DispatchMode, string? DispatchThrough, string? LrNo, DateOnly? LrDate, string? VehicleNo, string? SalesPerson, string? Terms, string? Remarks,
    decimal Taxable, decimal Gst, decimal CompanyTotal, string Status, string? PortalTrnNo, IReadOnlyList<string> Problems, IReadOnlyList<SaleLine> Lines);

public sealed record SalesReply(IReadOnlyList<Sale> Ready, IReadOnlyList<Sale> Blocked);

/// <summary>One invoice's result in a run: reported, alreadyInPortal, skipped, failed or filled (test mode).</summary>
public sealed record RunItem(Guid BillId, string Result, string? PortalTrnNo = null, string? Stop = null);

/// <summary>A finished run as the app keeps it: no names, amounts, screenshots or traces.</summary>
public sealed record RunReport(Guid Id, DateTimeOffset StartedAt, DateTimeOffset EndedAt, bool TestMode, string? HelperVersion, string? StoppedBecause, IReadOnlyList<RunItem> Items);

/// <summary>The server said this helper is no longer linked (switched off, or the key is wrong).</summary>
/// <summary>A bill in the claim the portal doesn't have yet: the portal won't count it.</summary>
public sealed record UnreportedBill(Guid BillId, string BillNo, DateOnly BillDate, string? Customer);

/// <summary>A draft claim, for the portal's claim header.</summary>
public sealed record PortalClaim(Guid Id, string RefNo, DateOnly RefDate, DateOnly From, DateOnly To, decimal Amount, string? Remarks, IReadOnlyList<UnreportedBill> Unreported);

/// <summary>One order line in the portal's unit (10 pieces = 2.5 cases); <see cref="Rate"/>: the company's price for that unit, if known.</summary>
public sealed record PortalOrderLine(Guid ProductId, string Code, string ItemName, string Uom, decimal Quantity, decimal? Rate);

/// <summary>An order the owner asked to send, for the portal's Place Order screen.</summary>
public sealed record PortalOrder(Guid Id, string PoNo, DateOnly PoDate, string? OrderTo, string? OrderType, string? OrderPlType, string? Remarks,
    IReadOnlyList<PortalOrderLine> Lines, decimal? Total);

/// <summary>An order placed in the portal whose status is due a look.</summary>
public sealed record PortalStatusDue(Guid Id, string PoNo, DateOnly PoDate, string PortalOrderNo);

public sealed class HelperUnlinkedException() : Exception("This helper is not linked any more. Link it again from the app.");

/// <summary>
/// Talks to our server, and only to it: pairing, then the portal feed and the bill marks, with the helper's own key.
/// The portal password never passes through here.
/// </summary>
public sealed class HelperApi(HttpClient http)
{
    public const string KeyHeader = "X-Helper-Key";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<PairedReply> PairAsync(string code, CancellationToken ct)
    {
        using var response = await http.PostAsJsonAsync("/api/helper/v1/pair", new { code }, Json, ct);
        if (response.StatusCode == HttpStatusCode.BadRequest)
        {
            throw new InvalidOperationException("This code is wrong or has run out. Make a new one in the app.");
        }

        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<PairedReply>(Json, ct))!;
    }

    public async Task<SalesReply> SalesAsync(string key, Guid companyId, DateOnly from, DateOnly to, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get,
            $"/api/helper/v1/suppliers/{companyId}/portal-sales?from={Day(from)}&to={Day(to)}&status=pending");
        return await SendAsync<SalesReply>(request, key, ct);
    }

    /// <summary>Marks a bill: filled (typed in, not submitted), reported (with the portal's number and total), or failed.</summary>
    public async Task MarkAsync(string key, Guid companyId, Guid billId, string status, string? portalTrnNo, decimal? portalAmount, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/helper/v1/suppliers/{companyId}/portal-sales/{billId}")
        {
            Content = JsonContent.Create(new { status, portalTrnNo, portalAmount }, options: Json),
        };
        using var response = await SendRawAsync(request, key, ct);
    }

    /// <summary>Sends a finished run's results (sent again after a failure, it is kept once).</summary>
    public async Task ReportRunAsync(string key, Guid companyId, RunReport report, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/helper/v1/suppliers/{companyId}/portal-runs") { Content = JsonContent.Create(report, options: Json) };
        using var response = await SendRawAsync(request, key, ct);
    }

    /// <summary>The company's draft claims, with the bills in each that the portal doesn't have yet.</summary>
    public async Task<IReadOnlyList<PortalClaim>> ClaimsAsync(string key, Guid companyId, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/helper/v1/suppliers/{companyId}/claims");
        return await SendAsync<List<PortalClaim>>(request, key, ct);
    }

    /// <summary>The dealer sent the claim in the portal: our claim becomes Raised with the portal's DC number.</summary>
    public async Task ClaimSentAsync(string key, Guid companyId, Guid claimId, string dcNo, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/helper/v1/suppliers/{companyId}/claims/{claimId}/sent")
        {
            Content = JsonContent.Create(new { dcNo }, options: Json),
        };
        using var response = await SendRawAsync(request, key, ct);
    }

    /// <summary>The company's orders the owner asked to send to its portal.</summary>
    public async Task<IReadOnlyList<PortalOrder>> OrdersAsync(string key, Guid companyId, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/helper/v1/suppliers/{companyId}/portal-orders");
        return await SendAsync<List<PortalOrder>>(request, key, ct);
    }

    /// <summary>The order is in the portal (the dealer submitted it, or it was found there): its order number goes on ours.</summary>
    public async Task OrderPlacedAsync(string key, Guid companyId, Guid orderId, string orderNo, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/helper/v1/suppliers/{companyId}/portal-orders/{orderId}/placed")
        {
            Content = JsonContent.Create(new { orderNo }, options: Json),
        };
        using var response = await SendRawAsync(request, key, ct);
    }

    /// <summary>Orders placed in the portal whose status wasn't read in the last day.</summary>
    public async Task<IReadOnlyList<PortalStatusDue>> StatusDueAsync(string key, Guid companyId, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/helper/v1/suppliers/{companyId}/portal-orders/status-due");
        return await SendAsync<List<PortalStatusDue>>(request, key, ct);
    }

    /// <summary>The status read in the portal, with the transport if it showed one.</summary>
    public async Task OrderStatusAsync(string key, Guid companyId, Guid orderId, string status, string? transporter, string? lrNo, string? vehicleNo, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/helper/v1/suppliers/{companyId}/portal-orders/{orderId}/status")
        {
            Content = JsonContent.Create(new { status, transporter, lrNo, vehicleNo }, options: Json),
        };
        using var response = await SendRawAsync(request, key, ct);
    }

    private async Task<T> SendAsync<T>(HttpRequestMessage request, string key, CancellationToken ct)
    {
        using var response = await SendRawAsync(request, key, ct);
        return (await response.Content.ReadFromJsonAsync<T>(Json, ct))!;
    }

    private async Task<HttpResponseMessage> SendRawAsync(HttpRequestMessage request, string key, CancellationToken ct)
    {
        request.Headers.Add(KeyHeader, key);
        var response = await http.SendAsync(request, ct);
        if (response.StatusCode == HttpStatusCode.Unauthorized)
        {
            response.Dispose();
            throw new HelperUnlinkedException();
        }

        response.EnsureSuccessStatusCode();
        return response;
    }

    private static string Day(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
