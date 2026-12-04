using System.Text.Json;
using System.Text.Json.Serialization;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Persistence;

/// <summary>
/// DEVELOPMENT ONLY: fills an empty local database with one shop and one household from demo-seed.json,
/// through the same services the app uses, so the data obeys every ledger and tenancy rule. Runs once:
/// skipped when the shop's phone already has an account.
/// </summary>
public static class DemoSeeder
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) },
    };

    public static async Task RunAsync(IServiceProvider services, string contentRoot, ILogger logger)
    {
        var path = Path.Combine(contentRoot, "demo-seed.json");
        if (!File.Exists(path))
        {
            logger.LogWarning("Demo seed skipped: {Path} not found", path);
            return;
        }

        var seed = JsonSerializer.Deserialize<DemoSeed>(await File.ReadAllTextAsync(path), Json)!;
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        if (!await db.Users.AnyAsync(u => u.Phone == PhoneNumber.Normalize(seed.Shop.Phone)))
        {
            await SeedMainShopAsync(sp, seed);
        }

        // The rest of the common catalogue in the main shop, and the other shops nearby with their own prices, so
        // a household can compare shops. Each step is skipped when already done, so it also tops up an older seed.
        await StockCatalogueAsync(services, seed.Shop.Phone, seed.Shop.ShopName, 1m);
        await SeedKhataBillsAsync(services, seed.Shop.Phone);
        await SeedHouseholdKhataAsync(services, seed.Shop.Phone, seed.Household.FullName, seed.Household.Phone);
        await SeedOptionsAsync(services, seed.Shop.Phone);
        await SeedBuyingAsync(services, seed.Shop.Phone);
        if (seed.Staff is { } staff)
        {
            await SeedStaffAsync(services, seed.Shop.Phone, staff);
        }
        foreach (var other in seed.OtherShops)
        {
            if (!await db.Users.AnyAsync(u => u.Phone == PhoneNumber.Normalize(other.Phone)))
            {
                await using var signUp = services.CreateAsyncScope();
                await signUp.ServiceProvider.GetRequiredService<AuthService>().SignUpAsync(
                    new SignUpRequest(other.ShopName, other.OwnerName, other.Phone, other.Password, "hi", other.Area), CancellationToken.None);
            }

            await StockCatalogueAsync(services, other.Phone, other.ShopName, other.PriceFactor);
        }

        if (seed.AgriShop is { } agri)
        {
            await SeedKrishiKendraAsync(services, agri);
        }

        logger.LogWarning("DEVELOPMENT demo data ready: logins are in demo-seed.json");
    }

    /// <summary>
    /// Adds every common-catalogue item the shop doesn't sell yet, at the typical price times the shop's factor
    /// (one shop a little cheaper, one dearer), with some stock. Import skips names the shop already has.
    /// </summary>
    private static async Task StockCatalogueAsync(IServiceProvider services, string phone, string shopName, decimal priceFactor)
    {
        // A scope of its own: a scope works as one shop only.
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var normalized = PhoneNumber.Normalize(phone);
        var shopId = await db.Memberships.AsNoTracking()
            .Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == normalized) && db.Shops.Any(s => s.Id == m.ShopId && s.Name == shopName))
            .Select(m => new { m.ShopId, m.UserId }).FirstOrDefaultAsync();
        if (shopId is null)
        {
            return;
        }

        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(shopId.ShopId);
        tenant.SetUser(shopId.UserId);
        var sold = (await db.Products.AsNoTracking().Select(p => p.Name).ToListAsync())
            .Select(CommonCatalogue.Match).OfType<int>().ToHashSet();
        var rows = CommonCatalogue.Items.Where(i => !sold.Contains(i.Id)).Select((i, n) => new ImportRow(
            i.Name, i.Unit, decimal.Round(i.TypicalPrice * priceFactor, i.TypicalPrice < 5 ? 2 : 0), null, i.Category,
            i.Unit is Unit.G ? 500 : 10 + n % 7 * 5, i.Unit is Unit.G ? 100 : 5)).ToList();
        if (rows.Count > 0)
        {
            await sp.GetRequiredService<StockService>().ImportAsync(new ImportRequest(rows), shopId.UserId, CancellationToken.None);
        }
    }

    /// <summary>
    /// The buying side, so its screens show something: two suppliers who both sell one item, an order already late, a
    /// draft order, stock kept aside at the counter, a godown holding some goods, and empty bags. Each piece is added only
    /// when the shop has none of it yet, so it tops up a shop that was already tried out by hand.
    /// </summary>
    private static async Task SeedBuyingAsync(IServiceProvider services, string phone)
    {
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var normalized = PhoneNumber.Normalize(phone);
        var owner = await db.Memberships.AsNoTracking().Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == normalized))
            .OrderBy(m => m.CreatedAt).Select(m => new { m.ShopId, m.UserId }).FirstOrDefaultAsync();
        if (owner is null)
        {
            return;
        }

        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(owner.ShopId);
        tenant.SetUser(owner.UserId);
        var items = await db.Products.AsNoTracking().Where(p => p.IsActive && !p.IsService && p.SellingPrice > 0 && p.Stock > 5).OrderBy(p => p.CreatedAt).Take(4).ToListAsync();
        if (items.Count < 4)
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;
        var today = IndiaTime.Today(TimeProvider.System);
        var suppliers = await db.Suppliers.OrderBy(x => x.CreatedAt).Take(2).ToListAsync();
        foreach (var name in new[] { "Agarwal Wholesale", "Gupta Distributors" }.Skip(suppliers.Count))
        {
            var supplier = new Supplier { Name = name, Phone = name.StartsWith('A') ? "9000000101" : "9000000102", PaymentDays = 15 };
            db.Suppliers.Add(supplier);
            suppliers.Add(supplier);
        }

        var number = await db.PurchaseOrders.MaxAsync(o => (int?)o.Number) ?? 0;
        var late = await db.PurchaseOrders.AnyAsync(o => o.Status == PurchaseOrderStatus.Open && o.ExpectedOn < today);
        var drafted = await db.PurchaseOrders.AnyAsync(o => o.Status == PurchaseOrderStatus.Draft);
        PurchaseOrder Order(Supplier supplier, PurchaseOrderStatus status, DateOnly? expected, string? note, params (Product Item, decimal Quantity)[] lines) => new()
        {
            Number = ++number, SupplierId = supplier.Id, Status = status, ExpectedOn = expected, Note = note, CreatedByUserId = owner.UserId,
            Lines = lines.Select(l => new PurchaseOrderLine { ProductId = l.Item.Id, Quantity = l.Quantity, Rate = decimal.Round(l.Item.SellingPrice * 0.8m, 0) }).ToList(),
        };
        // Both suppliers have the first item on order: the order is split, and one of them is three days late.
        if (!late)
        {
            db.PurchaseOrders.AddRange(
                Order(suppliers[0], PurchaseOrderStatus.Open, today.AddDays(-3), null, (items[0], 10), (items[1], 6)),
                Order(suppliers[1], PurchaseOrderStatus.Open, today.AddDays(2), null, (items[0], 6)));
        }

        if (!drafted)
        {
            db.PurchaseOrders.Add(Order(suppliers[0], PurchaseOrderStatus.Draft, null, "Festival stock", (items[2], 20)));
        }

        if (!await db.StockHolds.AnyAsync(h => h.Status == HoldStatus.Active))
        {
            db.StockHolds.Add(new StockHold
            {
                ProductId = items[3].Id, Quantity = 2, PartyName = "Mohan Lal", Until = today.AddDays(1), Note = "Will collect tomorrow", Status = HoldStatus.Active,
                CreatedByUserId = owner.UserId,
            });
        }

        if (await db.Godowns.AnyAsync())
        {
            await db.SaveChangesAsync();
            return;
        }

        var godown = new Godown { Name = "Back room" };
        db.Godowns.Add(godown);
        db.StockTransfers.Add(new StockTransfer
        {
            Number = (await db.StockTransfers.MaxAsync(t => (int?)t.Number) ?? 0) + 1, ToGodownId = godown.Id, Note = "Extra stock kept at the back", OccurredAt = now, CreatedByUserId = owner.UserId,
            Lines = items.Take(2).Select(i => new StockTransferLine { ProductId = i.Id, Quantity = Math.Floor(i.Stock / 2) }).ToList(),
        });

        var jute = new BagType { Name = "Jute 50 kg", SaleRate = 12, FromGoods = true };
        db.BagTypes.Add(jute);
        db.BagMoves.AddRange(
            new BagMove { BagTypeId = jute.Id, Kind = BagMoveKind.CameWithGoods, Quantity = 40, SupplierId = suppliers[0].Id, OccurredAt = now.AddDays(-6), CreatedByUserId = owner.UserId },
            new BagMove { BagTypeId = jute.Id, Kind = BagMoveKind.ReturnedToSupplier, Quantity = -10, SupplierId = suppliers[0].Id, OccurredAt = now.AddDays(-2), CreatedByUserId = owner.UserId });
        await db.SaveChangesAsync();
    }

    /// <summary>
    /// Itemised bills on khata for the customers who owe most, so a customer's page shows what they took, when and
    /// at what price. Skipped once three customers have khata bills.
    /// </summary>
    private static async Task SeedKhataBillsAsync(IServiceProvider services, string phone)
    {
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var normalized = PhoneNumber.Normalize(phone);
        var owner = await db.Memberships.AsNoTracking().Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == normalized))
            .OrderBy(m => m.CreatedAt).Select(m => new { m.ShopId, m.UserId }).FirstOrDefaultAsync();
        if (owner is null)
        {
            return;
        }

        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(owner.ShopId);
        tenant.SetUser(owner.UserId);
        if (await db.Bills.Where(b => b.CustomerId != null).Select(b => b.CustomerId).Distinct().CountAsync() >= 3)
        {
            return;
        }

        var products = await db.Products.AsNoTracking().Where(p => p.SellingPrice > 0 && p.Unit != Unit.G).OrderBy(p => p.CreatedAt).ToListAsync();
        var customers = await db.Customers.AsNoTracking().OrderByDescending(c => c.Balance).Take(3).ToListAsync();
        var ledger = sp.GetRequiredService<LedgerService>();
        var n = 0;
        foreach (var customer in customers)
        {
            for (var bill = 0; bill < 2; bill++)
            {
                var lines = Enumerable.Range(0, 3).Select(i => products[(n * 3 + i) % products.Count])
                    .Select((p, i) => new BillLineRequest(p.Id, null, 1 + (n + i) % 3, null, p.SellingPrice)).ToList();
                n++;
                await ledger.CreateBillAsync(new BillRequest(Guid.CreateVersion7(), customer.Id, lines, 0, null, null), owner.UserId, CancellationToken.None);
            }
        }
    }

    /// <summary>
    /// The demo household is also a khata customer at the main shop (same phone), so its app shows "My khata"
    /// with a bill and a part payment. Skipped once that customer exists.
    /// </summary>
    private static async Task SeedHouseholdKhataAsync(IServiceProvider services, string shopPhone, string name, string phone)
    {
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var owner = PhoneNumber.Normalize(shopPhone);
        var shop = await db.Memberships.AsNoTracking().Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == owner))
            .OrderBy(m => m.CreatedAt).Select(m => new { m.ShopId, m.UserId }).FirstOrDefaultAsync();
        if (shop is null)
        {
            return;
        }

        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(shop.ShopId);
        tenant.SetUser(shop.UserId);
        var normalized = PhoneNumber.Normalize(phone);
        if (await db.Customers.AnyAsync(c => c.Phone == normalized))
        {
            return;
        }

        var ledger = sp.GetRequiredService<LedgerService>();
        var customer = (await ledger.CreateCustomerAsync(new CustomerRequest(Guid.CreateVersion7(), name, phone), CancellationToken.None)).Value!;
        var products = await db.Products.AsNoTracking().Where(p => p.SellingPrice > 0 && p.Unit != Unit.G).OrderBy(p => p.CreatedAt).Take(4).ToListAsync();
        await ledger.CreateBillAsync(new BillRequest(Guid.CreateVersion7(), customer.Id,
            products.Select((p, i) => new BillLineRequest(p.Id, null, 1 + i % 2, null, p.SellingPrice)).ToList(), 0, null, null), shop.UserId, CancellationToken.None);
        await ledger.AddKhataEntryAsync(new KhataEntryRequest(Guid.CreateVersion7(), customer.Id, KhataEntryType.Payment, 200, PaymentMode.Upi, null, null), shop.UserId, CancellationToken.None);
    }

    /// <summary>
    /// Brands and pack sizes for a few items at the main shop, so a household can pick an exact option or leave it
    /// to the shop. Skipped once the shop has any packed option.
    /// </summary>
    private static async Task SeedOptionsAsync(IServiceProvider services, string phone)
    {
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var normalized = PhoneNumber.Normalize(phone);
        var owner = await db.Memberships.AsNoTracking().Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == normalized))
            .OrderBy(m => m.CreatedAt).Select(m => new { m.ShopId, m.UserId }).FirstOrDefaultAsync();
        if (owner is null)
        {
            return;
        }

        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(owner.ShopId);
        tenant.SetUser(owner.UserId);
        if (await db.Products.AnyAsync(p => p.PackSize != null))
        {
            return;
        }

        int Item(string en) => CommonCatalogue.Items.Single(i => i.NameEn == en).Id;
        ImportRow Pack(string name, string en, decimal price, decimal size, Unit packUnit, decimal stock) =>
            new(name, Unit.Packet, price, null, CommonCatalogue.Items.Single(i => i.Id == Item(en)).Category, stock, 2, Item(en), size, packUnit);
        await sp.GetRequiredService<StockService>().ImportAsync(new ImportRequest(
        [
            Pack("Aashirvaad atta 5 kg", "Atta", 265, 5, Unit.Kg, 12),
            Pack("Pillsbury atta 5 kg", "Atta", 249, 5, Unit.Kg, 8),
            Pack("Aashirvaad atta 10 kg", "Atta", 499, 10, Unit.Kg, 4),
            Pack("Fortune mustard oil 1 L", "Mustard oil", 165, 1, Unit.Litre, 20),
            Pack("Dhara mustard oil 1 L", "Mustard oil", 172, 1, Unit.Litre, 10),
            Pack("Tata salt 1 kg", "Salt", 28, 1, Unit.Kg, 30),
            Pack("Tata Tea Premium 500 g", "Tea", 285, 500, Unit.G, 10),
            Pack("Red Label 250 g", "Tea", 140, 250, Unit.G, 12),
        ]), owner.UserId, CancellationToken.None);
    }

    /// <summary>A helper at the main shop who signs in with phone + PIN. Skipped once that phone has an account.</summary>
    private static async Task SeedStaffAsync(IServiceProvider services, string shopPhone, SeedStaff staff)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var phone = PhoneNumber.Normalize(staff.Phone);
        var owner = PhoneNumber.Normalize(shopPhone);
        var shopId = await db.Memberships.Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == owner)).OrderBy(m => m.CreatedAt).Select(m => (Guid?)m.ShopId).FirstOrDefaultAsync();
        if (shopId is null || await db.Users.AnyAsync(u => u.Phone == phone))
        {
            return;
        }

        var user = new User { Phone = phone!, FullName = staff.FullName };
        db.Users.Add(user);
        db.Memberships.Add(new Membership
        {
            UserId = user.Id,
            ShopId = shopId.Value,
            Role = ShopRole.Staff,
            PinHash = scope.ServiceProvider.GetRequiredService<Microsoft.AspNetCore.Identity.IPasswordHasher<User>>().HashPassword(user, staff.Pin),
        });
        await db.SaveChangesAsync();
    }

    private static async Task SeedMainShopAsync(IServiceProvider sp, DemoSeed seed)
    {
        var db = sp.GetRequiredService<AppDbContext>();

        var auth = sp.GetRequiredService<AuthService>();
        var shop = (await auth.SignUpAsync(
            new SignUpRequest(seed.Shop.ShopName, seed.Shop.OwnerName, seed.Shop.Phone, seed.Shop.Password, "hi", seed.Shop.Area),
            CancellationToken.None)).Value!;
        var home = (await auth.RegisterAsync(
            new RegisterRequest(seed.Household.FullName, seed.Household.Phone, seed.Household.Password, "hi"),
            CancellationToken.None)).Value!;

        // Shop data: work as the shop, like a signed-in owner would.
        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(shop.ShopId!.Value);
        tenant.SetUser(shop.User.Id);
        var ledger = sp.GetRequiredService<LedgerService>();
        var ownerId = shop.User.Id;

        // Through the import path, so opening stock is recorded as movements like any real shop's.
        await sp.GetRequiredService<StockService>().ImportAsync(
            new ImportRequest(seed.Products.Select(p => new ImportRow(p.Name, p.Unit, p.Price, null, p.Category, p.Stock, p.ReorderLevel)).ToList()),
            ownerId, CancellationToken.None);
        var products = await db.Products.AsNoTracking().OrderBy(p => p.CreatedAt).ToListAsync();

        foreach (var c in seed.Customers)
        {
            var customer = (await ledger.CreateCustomerAsync(new CustomerRequest(Guid.CreateVersion7(), c.Name, c.Phone), CancellationToken.None)).Value!;
            foreach (var amount in c.Udhaar)
            {
                await ledger.AddKhataEntryAsync(new KhataEntryRequest(Guid.CreateVersion7(), customer.Id, KhataEntryType.Credit, amount, null, null, null), ownerId, CancellationToken.None);
            }

            foreach (var amount in c.Paid)
            {
                await ledger.AddKhataEntryAsync(new KhataEntryRequest(Guid.CreateVersion7(), customer.Id, KhataEntryType.Payment, amount, PaymentMode.Cash, null, null), ownerId, CancellationToken.None);
            }
        }

        // Two of today's walk-in sales, so the home screen has numbers.
        var atta = products.Single(p => p.Name == seed.Products[0].Name);
        var biscuits = products.Single(p => p.Unit == Unit.Packet && p.SellingPrice == 10);
        await ledger.CreateBillAsync(new BillRequest(Guid.CreateVersion7(), null,
            [new BillLineRequest(atta.Id, null, 5, null, atta.SellingPrice), new BillLineRequest(biscuits.Id, null, 4, null, biscuits.SellingPrice)],
            260, PaymentMode.Cash, null), ownerId, CancellationToken.None);
        await ledger.CreateBillAsync(new BillRequest(Guid.CreateVersion7(), null,
            [new BillLineRequest(atta.Id, null, 10, null, atta.SellingPrice)], 440, PaymentMode.Upi, null), ownerId, CancellationToken.None);

        // The household's standing lists.
        foreach (var (kind, items) in new[] { (ListKind.Monthly, seed.Lists.Monthly), (ListKind.Weekly, seed.Lists.Weekly) })
        {
            db.ShoppingLists.Add(new ShoppingList
            {
                UserId = home.User.Id,
                Kind = kind,
                Items = items.Select(i => new ShoppingListItem { Name = i.Name, CatalogueItemId = CommonCatalogue.Match(i.Name), Quantity = i.Quantity, Unit = i.Unit }).ToList(),
            });
        }

        // And the weekly list already sent to the shop, waiting in its inbox.
        var lineNo = 0;
        db.Orders.Add(new Order
        {
            PlacedByUserId = home.User.Id,
            CustomerName = seed.Household.FullName,
            CustomerPhone = PhoneNumber.Normalize(seed.Household.Phone)!,
            ListKind = ListKind.Weekly,
            Fulfilment = Fulfilment.Pickup,
            Slot = "आज शाम 7 बजे",
            Payment = OrderPayment.Upi,
            Lines = seed.Lists.Weekly.Select(i => new OrderLine
            {
                PlacedByUserId = home.User.Id,
                LineNo = ++lineNo,
                Name = i.Name,
                Quantity = i.Quantity,
                Unit = i.Unit,
            }).ToList(),
        });
        await db.SaveChangesAsync();
    }

    /// <summary>
    /// A krishi kendra to try the farm trade on: its starter items priced and stocked, three licences on its bills,
    /// pesticide and seed batches (one expiring soon), and farmers with land, crops, khata bills and a harvest pay-by day.
    /// Made once, when its owner's number isn't there yet.
    /// </summary>
    private static async Task SeedKrishiKendraAsync(IServiceProvider services, SeedShop agri)
    {
        await using var scope = services.CreateAsyncScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        if (await db.Users.AnyAsync(u => u.Phone == PhoneNumber.Normalize(agri.Phone)))
        {
            return;
        }

        var signedUp = await sp.GetRequiredService<AuthService>().SignUpAsync(
            new SignUpRequest(agri.ShopName, agri.OwnerName, agri.Phone, agri.Password, "hi", agri.Area, Shops.ShopType.Agriculture), CancellationToken.None);
        if (signedUp.Value is null)
        {
            return;
        }

        var owner = await db.Memberships.AsNoTracking().Where(m => db.Users.Any(u => u.Id == m.UserId && u.Phone == PhoneNumber.Normalize(agri.Phone)))
            .Select(m => new { m.ShopId, m.UserId }).FirstAsync();
        var tenant = sp.GetRequiredService<TenantContext>();
        tenant.SetShop(owner.ShopId);
        tenant.SetUser(owner.UserId);

        // Today's rates, roughly: (selling, cost, stock).
        var prices = new Dictionary<string, (decimal Sell, decimal Cost, decimal Stock)>
        {
            ["Urea (45 kg bag)"] = (267, 255, 80), ["DAP (50 kg bag)"] = (1350, 1300, 60), ["NPK 12:32:16 (50 kg bag)"] = (1470, 1400, 30),
            ["MOP potash (50 kg bag)"] = (1700, 1620, 20), ["Wheat seed (40 kg bag)"] = (1800, 1550, 25), ["Mustard seed (1 kg)"] = (450, 360, 40),
            ["Tomato seed (10 g)"] = (220, 160, 50), ["Insecticide (chlorpyriphos 1 L)"] = (540, 410, 24), ["Fungicide (mancozeb 1 kg)"] = (420, 320, 30),
            ["Herbicide (glyphosate 1 L)"] = (480, 370, 20), ["Knapsack sprayer manual (16 L)"] = (1250, 980, 8), ["Battery sprayer (16 L)"] = (3200, 2600, 5),
            ["Spade (phawda)"] = (350, 260, 15), ["Khurpi"] = (120, 80, 30), ["Monoblock pump 1 HP"] = (6800, 5900, 3),
            ["HDPE pipe 63 mm (per metre)"] = (95, 72, 300), ["Cattle feed (50 kg)"] = (1450, 1320, 20),
        };
        var rows = Catalogue.StarterItems.For(Shops.ShopType.Agriculture)
            .Select(r => prices.TryGetValue(r.Name!, out var p) ? r with { SellingPrice = p.Sell, CostPrice = p.Cost, OpeningStock = p.Stock, ReorderLevel = Math.Max(2, p.Stock / 5) } : r).ToList();
        await sp.GetRequiredService<StockService>().ImportAsync(new ImportRequest(rows), owner.UserId, CancellationToken.None);
        var products = await db.Products.AsNoTracking().ToDictionaryAsync(p => p.Name, p => p);

        // Batches for the packs that carry them: one insecticide lot runs out next month, so the home card shows it.
        var today = IndiaTime.Today(TimeProvider.System);
        DateOnly EndOf(int months) { var m = today.AddMonths(months); return new DateOnly(m.Year, m.Month, DateTime.DaysInMonth(m.Year, m.Month)); }
        foreach (var (name, batchNo, months, qty) in new[] { ("Insecticide (chlorpyriphos 1 L)", "CP2611", 1, 6m), ("Insecticide (chlorpyriphos 1 L)", "CP2705", 14, 18m),
            ("Fungicide (mancozeb 1 kg)", "MZ2702", 9, 30m), ("Herbicide (glyphosate 1 L)", "GL2612", 2, 20m), ("Tomato seed (10 g)", "TS2704", 5, 50m) })
        {
            var p = products[name];
            db.ProductBatches.Add(new ProductBatch { ProductId = p.Id, BatchNo = batchNo, Expiry = EndOf(months), Mrp = p.SellingPrice, CostPrice = p.CostPrice, Quantity = qty, ReceivedAt = DateTimeOffset.UtcNow });
        }

        db.PrintLooks.Add(new Shops.PrintLook
        {
            Licences = JsonSerializer.Serialize(new[]
            {
                new Shops.ShopLicence("Insecticide licence", "INS/JPR/2024/118", today.AddDays(20)),
                new Shops.ShopLicence("Fertiliser licence", "FCO/JPR/0457", today.AddYears(2)),
                new Shops.ShopLicence("Seed licence", "SL/RJ/2209", today.AddYears(1)),
            }, new JsonSerializerOptions(JsonSerializerDefaults.Web)),
        });
        await db.SaveChangesAsync();

        // Farmers: land, crops, a khata bill each, and when they said they'd pay.
        var ledger = sp.GetRequiredService<LedgerService>();
        var farmers = new (string Name, string Phone, decimal Acres, string[] Crops, (string Item, decimal Qty)[] Bought, int? PayInDays, string? Note)[]
        {
            ("Ramesh Choudhary", "9000000021", 12, ["wheat", "mustard"], [("DAP (50 kg bag)", 6), ("Wheat seed (40 kg bag)", 4)], -3, "After rabi harvest"),
            ("Suresh Meena", "9000000022", 5, ["wheat", "gram"], [("Urea (45 kg bag)", 8), ("Herbicide (glyphosate 1 L)", 2)], 4, "After wheat sale"),
            ("Kamla Devi", "9000000023", 3, ["vegetables"], [("Tomato seed (10 g)", 5), ("Fungicide (mancozeb 1 kg)", 2)], 30, null),
            ("Bhanwar Lal", "9000000024", 20, ["mustard", "bajra", "fodder"], [("NPK 12:32:16 (50 kg bag)", 10), ("Battery sprayer (16 L)", 1)], null, null),
        };
        foreach (var f in farmers)
        {
            var id = Guid.CreateVersion7();
            await ledger.CreateCustomerAsync(new CustomerRequest(id, f.Name, f.Phone), CancellationToken.None);
            var lines = f.Bought.Select(b => new BillLineRequest(products[b.Item].Id, null, b.Qty, null, products[b.Item].SellingPrice)).ToList();
            await ledger.CreateBillAsync(new BillRequest(Guid.CreateVersion7(), id, lines, 0, null, null), owner.UserId, CancellationToken.None);
            var customer = await db.Customers.SingleAsync(c => c.Id == id);
            (customer.Acres, customer.Crops) = (f.Acres, f.Crops);
            (customer.PayBy, customer.PayByNote) = (f.PayInDays is { } d ? today.AddDays(d) : null, f.Note);
            await db.SaveChangesAsync();
        }
    }

    private sealed record DemoSeed(
        SeedShop Shop, SeedHousehold Household, List<SeedProduct> Products, List<SeedCustomer> Customers, SeedLists Lists, List<SeedOtherShop> OtherShops, SeedStaff? Staff = null, SeedShop? AgriShop = null);

    private sealed record SeedStaff(string FullName, string Phone, string Pin);

    private sealed record SeedOtherShop(string ShopName, string Area, string OwnerName, string Phone, string Password, decimal PriceFactor);

    private sealed record SeedShop(string ShopName, string Area, string OwnerName, string Phone, string Password);

    private sealed record SeedHousehold(string FullName, string Phone, string Password);

    private sealed record SeedProduct(string Name, Unit Unit, decimal Price, string? Category, decimal? Stock, decimal? ReorderLevel);

    private sealed record SeedCustomer(string Name, string? Phone, List<decimal> Udhaar, List<decimal> Paid);

    private sealed record SeedItem(string Name, decimal Quantity, Unit Unit);

    private sealed record SeedLists(List<SeedItem> Monthly, List<SeedItem> Weekly);
}
