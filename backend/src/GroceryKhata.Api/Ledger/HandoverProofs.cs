using System.Security.Cryptography;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>How the customer confirmed they got the goods (or their repaired machine): a code sent to their phone, or a signature.</summary>
public enum ProofKind
{
    Otp,
    Signature,
}

/// <summary>
/// Proof that goods (a bill or challan's delivery) or a repaired machine (a service job) reached the customer: they read
/// back a code sent to their phone, or signed on the screen. One per document; a later proof replaces it.
/// </summary>
public sealed class HandoverProof : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>"bill", "challan" or "job".</summary>
    public required string Kind { get; set; }

    public Guid RefId { get; set; }

    /// <summary>The number the code went to (E.164).</summary>
    public string? Phone { get; set; }

    public string? CodeHash { get; set; }

    public DateTimeOffset? CodeExpiresAt { get; set; }

    public DateTimeOffset? CodeSentAt { get; set; }

    /// <summary>Codes sent for this document today, to keep SMS costs and abuse down.</summary>
    public int Sends { get; set; }

    /// <summary>Wrong codes typed since the last one was sent.</summary>
    public int Tries { get; set; }

    public ProofKind? Proof { get; set; }

    public DateTimeOffset? ProvedAt { get; set; }

    /// <summary>The name written beside a signature, or the receiver's name.</summary>
    public string? SignedBy { get; set; }

    /// <summary>The signature drawn on the screen (PNG or WebP), under 100 KB.</summary>
    public byte[]? Signature { get; set; }

    public string? SignatureType { get; set; }

    public Guid? ProvedByUserId { get; set; }
}

public sealed record HandoverCodeRequest(string? Phone);

public sealed record HandoverConfirmRequest(string? Code, string? SignatureDataUrl, string? SignedBy);

/// <param name="CodeSentTo">The number the last code went to, masked (98•••••345).</param>
/// <param name="SignatureDataUrl">The signature, to show on the screen and the printed bill.</param>
public sealed record HandoverProofDto(ProofKind? Proof, DateTimeOffset? ProvedAt, string? SignedBy, string? CodeSentTo, DateTimeOffset? CodeExpiresAt, string? SignatureDataUrl);

public static class HandoverProofEndpoints
{
    public const int CodeMinutes = 15;
    public const int MaxTries = 5;
    public const int MaxSendsPerDay = 5;
    private const int MaxSignatureBytes = 100_000;

    public static IEndpointRouteBuilder MapHandoverProofs(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/handover/{kind}/{id:guid}").WithTags("Ledger").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", GetAsync);
        group.MapPost("/code", SendCodeAsync);
        group.MapPost("/confirm", ConfirmAsync);
        return app;
    }

    private static string Hash(Guid refId, string code) => Secrets.Sha256Hex($"handover:{refId:N}:{code}");

    private static string Mask(string phone) => phone.Length > 8 ? $"{phone[^10..^8]}•••••{phone[^3..]}" : "•••";

    /// <summary>The number the document points at: the delivery's receiver, else the customer. Null: no such document.</summary>
    private static async Task<(bool Found, string? Phone)> DocumentAsync(string kind, Guid id, AppDbContext db, CancellationToken ct)
    {
        Guid? customerId;
        string? receiver = null;
        switch (kind)
        {
            case "bill":
                var bill = await db.Bills.AsNoTracking().Where(b => b.Id == id && b.CancelledAt == null).Select(b => new { b.CustomerId }).SingleOrDefaultAsync(ct);
                if (bill is null) return (false, null);
                customerId = bill.CustomerId;
                receiver = await db.SaleDispatches.AsNoTracking().Where(d => d.Doc == DispatchDoc.Bill && d.DocId == id).Select(d => d.RecipientPhone).SingleOrDefaultAsync(ct);
                break;
            case "challan":
                var challan = await db.Challans.AsNoTracking().Where(c => c.Id == id).Select(c => new { c.CustomerId }).SingleOrDefaultAsync(ct);
                if (challan is null) return (false, null);
                customerId = challan.CustomerId;
                receiver = await db.SaleDispatches.AsNoTracking().Where(d => d.Doc == DispatchDoc.Challan && d.DocId == id).Select(d => d.RecipientPhone).SingleOrDefaultAsync(ct);
                break;
            case "job":
                var job = await db.Jobs.AsNoTracking().Where(j => j.Id == id).Select(j => new { j.CustomerId }).SingleOrDefaultAsync(ct);
                if (job is null) return (false, null);
                customerId = job.CustomerId;
                break;
            default:
                return (false, null);
        }

        var customerPhone = customerId is { } c ? await db.Customers.AsNoTracking().Where(x => x.Id == c).Select(x => x.Phone).SingleOrDefaultAsync(ct) : null;
        return (true, PhoneNumber.Normalize(receiver) ?? PhoneNumber.Normalize(customerPhone));
    }

    private static HandoverProofDto Dto(HandoverProof? p) => p is null
        ? new(null, null, null, null, null, null)
        : new(p.Proof, p.ProvedAt, p.SignedBy, p.Phone is { } ph && p.CodeSentAt != null ? Mask(ph) : null, p.Proof == null ? p.CodeExpiresAt : null,
            p.Signature is { } s ? $"data:{p.SignatureType};base64,{Convert.ToBase64String(s)}" : null);

    private static async Task<IResult> GetAsync(string kind, Guid id, AppDbContext db, CancellationToken ct)
    {
        if (!(await DocumentAsync(kind, id, db, ct)).Found) return TypedResults.NotFound();
        return TypedResults.Ok(Dto(await db.HandoverProofs.AsNoTracking().SingleOrDefaultAsync(p => p.Kind == kind && p.RefId == id, ct)));
    }

    /// <summary>Sends a 6-digit code to the receiver's (or customer's) phone, or the number given; the customer reads it back to confirm.</summary>
    private static async Task<IResult> SendCodeAsync(string kind, Guid id, HandoverCodeRequest request, AppDbContext db, ISmsSender sms, TimeProvider clock, ILoggerFactory logs, CancellationToken ct)
    {
        var (found, docPhone) = await DocumentAsync(kind, id, db, ct);
        if (!found) return TypedResults.NotFound();
        var phone = string.IsNullOrWhiteSpace(request.Phone) ? docPhone : PhoneNumber.Normalize(request.Phone);
        if (phone is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Phone"] = ["Write the customer's 10-digit mobile number."] });
        }

        var now = clock.GetUtcNow();
        var proof = await db.HandoverProofs.SingleOrDefaultAsync(p => p.Kind == kind && p.RefId == id, ct);
        if (proof is null) db.HandoverProofs.Add(proof = new HandoverProof { Kind = kind, RefId = id });
        if (proof.CodeSentAt is { } last && now - last < TimeSpan.FromDays(1) && proof.Sends >= MaxSendsPerDay)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many codes for this one today. Ask the customer to sign instead.");
        }

        if (proof.CodeSentAt is { } previous && now - previous < TimeSpan.FromSeconds(30))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "A code was just sent. Wait half a minute before sending again.");
        }

        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        proof.Sends = proof.CodeSentAt is { } sent && now - sent < TimeSpan.FromDays(1) ? proof.Sends + 1 : 1;
        (proof.Phone, proof.CodeHash, proof.CodeSentAt, proof.CodeExpiresAt, proof.Tries) = (phone, Hash(id, code), now, now.AddMinutes(CodeMinutes), 0);
        await db.SaveChangesAsync(ct);
        try
        {
            await sms.SendOtpAsync(phone, code, ct);
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException)
        {
            logs.CreateLogger("Handover").LogError(exception, "SMS provider refused a handover code: {Reason}", exception.Message);
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "The code could not be sent. Ask the customer to sign instead.");
        }

        return TypedResults.Ok(Dto(proof));
    }

    /// <summary>
    /// The customer's code, or their signature (with their name), proves the handover. A bill or challan's delivery is
    /// then marked delivered.
    /// </summary>
    private static async Task<IResult> ConfirmAsync(string kind, Guid id, HandoverConfirmRequest request, AppDbContext db, HttpContext http, TimeProvider clock, CancellationToken ct)
    {
        if (!(await DocumentAsync(kind, id, db, ct)).Found) return TypedResults.NotFound();
        var now = clock.GetUtcNow();
        var proof = await db.HandoverProofs.SingleOrDefaultAsync(p => p.Kind == kind && p.RefId == id, ct);
        var signedBy = string.IsNullOrWhiteSpace(request.SignedBy) ? null : request.SignedBy.Trim()[..Math.Min(request.SignedBy.Trim().Length, 80)];

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            if (proof?.CodeHash is null || proof.CodeExpiresAt < now)
            {
                return Refused("Code", "The code has run out. Send a new one.");
            }

            if (proof.Tries >= MaxTries)
            {
                return Refused("Code", "Too many wrong codes. Send a new one, or ask the customer to sign.");
            }

            if (!CryptographicOperations.FixedTimeEquals(System.Text.Encoding.ASCII.GetBytes(Hash(id, request.Code.Trim())), System.Text.Encoding.ASCII.GetBytes(proof.CodeHash)))
            {
                proof.Tries++;
                await db.SaveChangesAsync(ct);
                return Refused("Code", "That code is not right.");
            }

            (proof.Proof, proof.CodeHash, proof.Signature, proof.SignatureType) = (ProofKind.Otp, null, null, null);
        }
        else if (Photos.Decode(request.SignatureDataUrl, MaxSignatureBytes) is { } signature)
        {
            if (signedBy is null)
            {
                return Refused("SignedBy", "Write the name of the person signing.");
            }

            if (proof is null) db.HandoverProofs.Add(proof = new HandoverProof { Kind = kind, RefId = id });
            (proof.Proof, proof.Signature, proof.SignatureType, proof.CodeHash) = (ProofKind.Signature, signature.Data, signature.ContentType, null);
        }
        else
        {
            return Refused("Code", "Type the code from the customer's phone, or have them sign.");
        }

        (proof.ProvedAt, proof.SignedBy, proof.ProvedByUserId) = (now, signedBy ?? proof.SignedBy, http.User.UserId());

        // The goods are with the customer: the delivery is done.
        if (kind is "bill" or "challan")
        {
            var doc = kind == "bill" ? DispatchDoc.Bill : DispatchDoc.Challan;
            var dispatch = await db.SaleDispatches.SingleOrDefaultAsync(d => d.Doc == doc && d.DocId == id, ct);
            if (dispatch is null) db.SaleDispatches.Add(dispatch = new SaleDispatch { Doc = doc, DocId = id, Mode = DispatchMode.Pickup });
            dispatch.DispatchedAt ??= now;
            dispatch.DeliveredAt ??= now;
            dispatch.Status = DispatchStatus.Delivered;
            dispatch.RecipientName ??= signedBy;
            dispatch.UpdatedByUserId = http.User.UserId() ?? Guid.Empty;
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(Dto(proof));
    }

    private static IResult Refused(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}
