using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// The usual items of each trade, so a new cement or paint shop doesn't start from an empty list. Prices start at 0
/// and are filled in on the "today's rates" screen. GST rates are those in force from 22 Sep 2025 (cement and paint
/// 18%, sand and aggregate 5%); bricks are left for the shop to set, as sources disagree on their current rate.
/// </summary>
public static class StarterItems
{
    public static IReadOnlyList<ImportRow> For(ShopType type) => type switch
    {
        ShopType.BuildingMaterials => BuildingMaterials,
        ShopType.Paint => Paint,
        ShopType.WaterSupply => Water,
        ShopType.Beauty => Beauty,
        ShopType.Sweets => Sweets,
        ShopType.Toys => Toys,
        ShopType.Clothes => Clothes,
        ShopType.Hardware => Hardware,
        ShopType.Electrical => Electrical,
        ShopType.Woodwork => Woodwork,
        ShopType.Banquet => Banquet,
        ShopType.Restaurant => Restaurant,
        ShopType.Lodge => Lodge,
        ShopType.Medical => Medical,
        ShopType.SalesService => SalesService,
        ShopType.AgriEquipment => AgriEquipment,
        ShopType.Hygiene => Hygiene,
        _ => [],
    };

    /// <summary>A unit sold by serial number, with the warranty most companies give on it (the shop changes it per brand).</summary>
    private static ImportRow Unit1(string name, string category, decimal? gst, string hsn, int warrantyMonths = 12) =>
        new(name, Unit.Piece, 0, null, category, null, null, GstRate: gst, HsnCode: hsn, TracksSerials: true, WarrantyMonths: warrantyMonths);

    /// <summary>A farm machine: sold by serial, with the two free services most dealers give in the first months.</summary>
    private static ImportRow Machine(string name, string category, string hsn, int warrantyMonths = 12) =>
        Unit1(name, category, 5, hsn, warrantyMonths) with { FreeServices = 2, FreeServiceEveryDays = 90 };

    private static ImportRow Part(string name, decimal? gst, string hsn) =>
        new(name, Unit.Piece, 0, null, "Spare parts", null, null, GstRate: gst, HsnCode: hsn);

    private static ImportRow Labour(string name, string category) =>
        new(name, Unit.Piece, 0, null, category, null, null, GstRate: 18, HsnCode: "998719", IsService: true);

    // Units (sold by serial number), common spare parts, and labour. Rates from the Sept 2025 change where sources agreed;
    // ordinary pumps, fans and solar inverters are left empty: sources disagree and a CA should set them.
    // Machines (sold by serial number, 12 months' warranty by default), fast-moving spares, oil and workshop labour. Farm machinery
    // and its parts are 5% since 22 Sept 2025 (HSN 8432/8433/8424); labour 18% until a CA says otherwise.
    private static readonly ImportRow[] AgriEquipment =
    [
        Machine("Rotavator 6 ft", "Rotavators", "8432"),
        Machine("Rotavator 7 ft", "Rotavators", "8432"),
        Machine("Cultivator 9 tyne", "Cultivators", "8432"),
        Machine("Cultivator 11 tyne", "Cultivators", "8432"),
        Machine("MB plough 2 bottom", "Ploughs", "8432"),
        Machine("Disc harrow 12 disc", "Harrows", "8432"),
        Machine("Laser land leveller", "Levellers", "8432"),
        Machine("Seed cum fertilizer drill 9 row", "Seed drills and planters", "8432"),
        Machine("Multi crop thresher", "Threshers and shellers", "8433"),
        Machine("Battery sprayer", "Sprayers", "8424", 6),
        new("Rotavator blade L type", Unit.Piece, 0, null, "Blades and tines", null, null, GstRate: 5, HsnCode: "8432"),
        new("Cultivator tyne", Unit.Piece, 0, null, "Blades and tines", null, null, GstRate: 5, HsnCode: "8432"),
        new("Harrow disc 20 inch", Unit.Piece, 0, null, "Discs and shares", null, null, GstRate: 5, HsnCode: "8432"),
        new("Ball bearing 6208", Unit.Piece, 0, null, "Gearbox and bearings", null, null, GstRate: 5, HsnCode: "8432"),
        new("Oil seal", Unit.Piece, 0, null, "Gearbox and bearings", null, null, GstRate: 5, HsnCode: "8432"),
        new("Gear oil EP 90 (1 L)", Unit.Piece, 0, null, "Oils and lubricants", null, null, GstRate: 18, HsnCode: "2710"),
        Labour("Rotavator service", "Service and repair"),
        Labour("Blade fitting labour (per set)", "Service and repair"),
        Labour("Welding / fabrication (per hour)", "Service and repair"),
        Labour("Field visit charge", "Service and repair"),
    ];

    // Cleaning chemicals by can (5 L) or litre, dispensers, small tools, and machines sold by serial number with warranty.
    // Cleaning preparations 18% (HSN 3402), machines 18% (8479 scrubbers, 8508 vacuums, 8424 pressure washers); a CA should check.
    private static ImportRow Chem(string name, string category, string hsn = "3402") =>
        new(name, Unit.Piece, 0, null, category, null, null, GstRate: 18, HsnCode: hsn);

    private static readonly ImportRow[] Hygiene =
    [
        Chem("Floor cleaner 5 L", "Floor care"),
        Chem("Hard surface cleaner 5 L", "Floor care"),
        Chem("Toilet bowl cleaner 5 L", "Washroom care"),
        Chem("Glass cleaner 5 L", "Surface and glass"),
        Chem("Dishwash liquid 5 L", "Kitchen care"),
        Chem("Degreaser 5 L", "Kitchen care"),
        Chem("Liquid hand wash 5 L", "Hand care"),
        Chem("Hand sanitizer 5 L", "Hand care", "3808"),
        Chem("Laundry detergent 20 kg", "Laundry"),
        Chem("Disinfectant 5 L", "Disinfectants", "3808"),
        Chem("Room freshener 5 L", "Air care", "3307"),
        Chem("Hand wash dispenser", "Dispensers", "3924"),
        Chem("Chemical dilution dispenser", "Dispensers", "8424"),
        Chem("Mop set with bucket", "Cleaning tools", "9603"),
        Chem("Microfibre cloth", "Cleaning tools", "6307"),
        Unit1("Floor scrubber dryer", "Machines", 18, "8479"),
        Unit1("Wet and dry vacuum cleaner", "Machines", 18, "8508"),
        Unit1("High pressure washer", "Machines", 18, "8424"),
        Unit1("Single disc floor machine", "Machines", 18, "8479"),
        Labour("Machine service", "Service and repair"),
        Labour("Staff cleaning training (per visit)", "Service and repair"),
    ];

    private static readonly ImportRow[] SalesService =
    [
        Unit1("Submersible pump 1 HP", "Pumps", null, "8413"),
        Unit1("Monoblock pump 1 HP", "Pumps", null, "8413"),
        Unit1("Openwell submersible 1 HP", "Pumps", null, "8413"),
        Unit1("Induction motor 3 HP", "Motors", 18, "8501"),
        Unit1("Inverter 900 VA", "Inverters & batteries", 18, "8504"),
        Unit1("Inverter battery 150 Ah (tubular)", "Inverters & batteries", 18, "8507", 36),
        Unit1("Voltage stabiliser 4 kVA", "Inverters & batteries", 18, "8504"),
        Unit1("Ceiling fan 1200 mm", "Fans", null, "8414"),
        Unit1("Split AC 1.5 ton", "ACs", 18, "8415"),
        Unit1("Solar panel 540 W", "Solar", 5, "8541", 120),
        Unit1("Solar inverter 3 kW", "Solar", null, "8504"),
        Part("Capacitor 36 mfd", 18, "8532"),
        Part("Ball bearing 6203", 18, "8482"),
        Part("Mechanical seal", 18, "8484"),
        Part("Winding copper wire (per kg)", 18, "7408"),
        Part("Starter / DOL", 18, "8536"),
        Part("Distilled water 5 L", 18, "2851"),
        Labour("Installation charge", "Service"),
        Labour("Repair labour", "Service"),
        Labour("Motor rewinding", "Service"),
        Labour("Service visit charge", "Service"),
    ];

    // Most medicines (3003/3004) and devices are 5% from 22 Sep 2025; a few life-saving drugs are nil and some toiletries
    // differ, so the shop checks each rate with its CA. Sold by the strip or bottle; prices are the MRP, filled in later.
    private static readonly ImportRow[] Medical =
    [
        Medicine("Paracetamol 500 mg (strip of 10)", "Fever & pain", null),
        Medicine("Paracetamol 650 mg (strip of 15)", "Fever & pain", null),
        Medicine("Ibuprofen 400 mg (strip of 10)", "Fever & pain", DrugSchedule.H),
        Medicine("Cetirizine 10 mg (strip of 10)", "Cold, cough & allergy", null),
        Item("Cough syrup 100 ml", "Cold, cough & allergy", Unit.Piece, 5, "3004"),
        Item("Antacid gel 170 ml", "Stomach & digestion", Unit.Piece, 5, "3004"),
        Medicine("Pantoprazole 40 mg (strip of 15)", "Stomach & digestion", DrugSchedule.H),
        Item("ORS sachet", "Stomach & digestion", Unit.Packet, 5, "3004"),
        Medicine("Amoxicillin 500 mg (strip of 10)", "Antibiotics & infections", DrugSchedule.H),
        Medicine("Azithromycin 500 mg (strip of 3)", "Antibiotics & infections", DrugSchedule.H),
        Medicine("Metformin 500 mg (strip of 10)", "Diabetes", DrugSchedule.H),
        Medicine("Amlodipine 5 mg (strip of 10)", "Heart & BP", DrugSchedule.H),
        Medicine("Cefixime 200 mg (strip of 10)", "Antibiotics & infections", DrugSchedule.H1),
        Medicine("Vitamin D3 60K (strip of 4)", "Vitamins & supplements", null),
        Medicine("Multivitamin (strip of 15)", "Vitamins & supplements", null),
        Item("Glucometer strips (50)", "Diagnostic devices", Unit.Packet, 5, "3822"),
        Item("Digital thermometer", "Diagnostic devices", Unit.Piece, 5, "9025"),
        Item("Bandage roll", "First aid & wound care", Unit.Piece, 5, "3005"),
        Item("Antiseptic liquid 100 ml", "First aid & wound care", Unit.Piece, 5, "3004"),
        Item("Surgical gloves (pair)", "First aid & wound care", Unit.Piece, 5, "4015"),
        Item("Baby diapers (pack)", "Baby & mother care", Unit.Packet, 5, "9619"),
    ];

    private static ImportRow Item(string name, string category, Unit unit, decimal? gst, string? hsn) =>
        new(name, unit, 0, null, category, null, null, GstRate: gst, HsnCode: hsn);

    /// <summary>Made to order, or a service the shop sells by the piece (a dish, an extra bed, DJ hire): not counted as stock, so a
    /// sale never takes it below zero or puts it on the order list.</summary>
    private static ImportRow Made(string name, string category, Unit unit) =>
        new(name, unit, 0, null, category, null, null, Uncounted: true);

    private static ImportRow Medicine(string name, string category, DrugSchedule? schedule) =>
        new(name, Unit.Strip, 0, null, category, null, null, GstRate: 5, HsnCode: "3004", Schedule: schedule, UnitsPerPack: PerStrip(name));

    /// <summary>"Paracetamol 650 mg (strip of 15)" → 15, so a strip can be sold loose.</summary>
    private static int? PerStrip(string name) =>
        System.Text.RegularExpressions.Regex.Match(name, @"strip of (\d+)") is { Success: true } m ? int.Parse(m.Groups[1].Value) : null;

    private static ImportRow Service(string name, string category, int minutes, string sac) =>
        new(name, Unit.Piece, 0, null, category, null, null, GstRate: 5, HsnCode: sac, IsService: true, DurationMinutes: minutes);

    private static readonly ImportRow[] BuildingMaterials =
    [
        Item("Cement OPC 53 (50 kg)", "Cement", Unit.Bag, 18, "2523"),
        Item("Cement PPC (50 kg)", "Cement", Unit.Bag, 18, "2523"),
        Item("White cement", "Cement", Unit.Kg, 18, "2523"),
        Item("River sand", "Sand & aggregate", Unit.Brass, 5, "2505"),
        Item("M-sand", "Sand & aggregate", Unit.Brass, 5, "2505"),
        Item("Aggregate 20 mm (gitti)", "Sand & aggregate", Unit.Brass, 5, "2517"),
        Item("Aggregate 10 mm (gitti)", "Sand & aggregate", Unit.Brass, 5, "2517"),
        Item("Red bricks", "Bricks", Unit.Piece, null, "6901"),
        Item("Fly ash bricks", "Bricks", Unit.Piece, null, "6810"),
        Item("TMT bar 8 mm", "Steel", Unit.Kg, 18, "7214"),
        Item("TMT bar 10 mm", "Steel", Unit.Kg, 18, "7214"),
        Item("TMT bar 12 mm", "Steel", Unit.Kg, 18, "7214"),
        Item("TMT bar 16 mm", "Steel", Unit.Kg, 18, "7214"),
        Item("Binding wire", "Steel", Unit.Kg, 18, "7217"),
    ];

    // Rates from the September 2025 change where sources agreed; null where they didn't (the shop sets it). A CA should check them.
    private static readonly ImportRow[] Kirana =
    [
        Item("Atta 5 kg", "Atta & rice", Unit.Packet, null, "1101"),
        Item("Rice (loose)", "Atta & rice", Unit.Kg, null, "1006"),
        Item("Toor dal", "Dal", Unit.Kg, null, "0713"),
        Item("Sugar", "Basics", Unit.Kg, null, "1701"),
        Item("Salt 1 kg", "Basics", Unit.Packet, null, "2501"),
        Item("Mustard oil 1 L", "Oil & ghee", Unit.Piece, null, "1514"),
        Item("Tea 250 g", "Tea & coffee", Unit.Packet, null, "0902"),
        Item("Biscuits", "Snacks", Unit.Packet, null, "1905"),
        Item("Soap", "Personal care", Unit.Piece, null, "3401"),
        Item("Detergent 1 kg", "Cleaning", Unit.Packet, null, "3402"),
    ];

    private static readonly ImportRow[] Water =
    [
        Item("Water jar 20 L (refill)", "Water", Unit.Jar, 5, "2201"),
        Item("Water jar 20 L (new jar)", "Jars", Unit.Jar, null, "3923"),
        Item("Jar deposit", "Deposit", Unit.Jar, null, null),
        Item("Water bottle 1 L", "Bottles", Unit.Piece, 5, "2201"),
        Item("Water bottle 500 ml", "Bottles", Unit.Piece, 5, "2201"),
        Item("Dispenser pump", "Accessories", Unit.Piece, null, null),
    ];

    private static readonly ImportRow[] Beauty =
    [
        // Services move no stock; minutes are a usual time to book. Services are 5% (no input credit) from 22 Sep 2025.
        Service("Haircut (men)", "Hair", 30, "999721"),
        Service("Haircut (women)", "Hair", 45, "999721"),
        Service("Shave / beard trim", "Hair", 20, "999721"),
        Service("Hair colour", "Hair", 90, "999721"),
        Service("Hair spa", "Hair", 60, "999721"),
        Service("Threading (eyebrows)", "Face", 15, "999722"),
        Service("Facial", "Face", 60, "999722"),
        Service("Clean-up", "Face", 40, "999722"),
        Service("Waxing (full arms)", "Body", 30, "999729"),
        Service("Manicure", "Hands & feet", 40, "999722"),
        Service("Pedicure", "Hands & feet", 45, "999722"),
        Service("Party makeup", "Makeup", 60, "999722"),
        Service("Bridal makeup", "Makeup", 180, "999722"),
        Service("Mehndi (both hands)", "Makeup", 60, "999729"),
        // Products sold over the counter keep their own goods rate: shampoo and hair oil 5%, creams and make-up 18%.
        Item("Shampoo", "Products", Unit.Piece, 5, "3305"),
        Item("Hair oil", "Products", Unit.Piece, 5, "3305"),
        Item("Face cream", "Products", Unit.Piece, 18, "3304"),
        Item("Hair serum", "Products", Unit.Piece, 18, "3305"),
    ];

    private static readonly ImportRow[] Sweets =
    [
        Item("Kaju katli", "Mithai", Unit.Kg, 5, "2106"),
        Item("Rasgulla", "Mithai", Unit.Kg, 5, "2106"),
        Item("Gulab jamun", "Mithai", Unit.Kg, 5, "2106"),
        Item("Laddu", "Mithai", Unit.Kg, 5, "2106"),
        Item("Barfi", "Mithai", Unit.Kg, 5, "2106"),
        Item("Namkeen (bhujia)", "Namkeen", Unit.Kg, 5, "2106"),
        Item("Mixture", "Namkeen", Unit.Kg, 5, "2106"),
        Item("Samosa", "Snacks", Unit.Piece, null, null),
        Item("Sweet box (1 kg)", "Packing", Unit.Box, null, null),
    ];

    private static readonly ImportRow[] Toys =
    [
        Item("Soft toy", "Soft toys", Unit.Piece, 5, "9503"),
        Item("Wooden puzzle", "Puzzles", Unit.Piece, 5, "9503"),
        Item("Toy car", "Vehicles", Unit.Piece, null, "9503"),
        Item("Doll", "Dolls", Unit.Piece, null, "9503"),
        Item("Building blocks", "Blocks", Unit.Box, null, "9503"),
        Item("Board game", "Games", Unit.Box, null, "9504"),
        Item("Ball", "Sports", Unit.Piece, null, "9506"),
    ];

    // Garments: 5% when sold at up to ₹2,500 a piece, 18% above (set per item by its price).
    // Names match the clothes master list (Data/clothes-master.csv), so these show as its popular starter bundle.
    private static readonly ImportRow[] Clothes =
    [
        Item("Kurti", "Women · Ethnic wear", Unit.Piece, 5, "6204"),
        Item("Cotton saree", "Women · Sarees", Unit.Piece, 5, "5407"),
        Item("Leggings", "Women · Bottoms", Unit.Piece, 5, "6204"),
        Item("Women top", "Women · Western wear", Unit.Piece, 5, "6206"),
        Item("Bra (regular)", "Women · Innerwear", Unit.Piece, 5, "6212"),
        Item("Panty (hipster)", "Women · Innerwear", Unit.Piece, 5, "6108"),
        Item("Nighty", "Women · Nightwear", Unit.Piece, 5, "6108"),
        Item("Formal shirt", "Men · Shirts and T-shirts", Unit.Piece, 5, "6205"),
        Item("Round neck T-shirt", "Men · Shirts and T-shirts", Unit.Piece, 5, "6109"),
        Item("Men jeans", "Men · Bottoms", Unit.Piece, 5, "6203"),
        Item("Men brief", "Men · Innerwear", Unit.Piece, 5, "6107"),
        Item("Men vest (banian)", "Men · Innerwear", Unit.Piece, 5, "6109"),
        Item("Baby romper", "Kids · Baby (0–2 years)", Unit.Piece, 5, "6111"),
        Item("Girls frock", "Kids · Girls", Unit.Piece, 5, "6204"),
        Item("Boys T-shirt", "Kids · Boys", Unit.Piece, 5, "6203"),
        Item("Sweater (men)", "Winter wear", Unit.Piece, 5, "6110"),
        Item("Socks (men)", "Accessories", Unit.Piece, 5, "6115"),
        Item("Handkerchief", "Accessories", Unit.Piece, 5, "6213"),
    ];

    // Most hardware and electrical goods are 18%; HSN codes are the usual ones. A CA should check both.
    private static readonly ImportRow[] Hardware =
    [
        Item("Door hinge 4 inch", "Hinges", Unit.Pair, 18, "8302"),
        Item("Tower bolt 6 inch", "Bolts", Unit.Piece, 18, "8302"),
        Item("Padlock", "Locks", Unit.Piece, 18, "8301"),
        Item("Door handle", "Fittings", Unit.Piece, 18, "8302"),
        Item("Wood screw 1 inch", "Screws & nails", Unit.Box, 18, "7318"),
        Item("Wire nails 2 inch", "Screws & nails", Unit.Kg, 18, "7317"),
        Item("PVC pipe 1 inch", "Plumbing", Unit.Metre, 18, "3917"),
        Item("CPVC elbow 1 inch", "Plumbing", Unit.Piece, 18, "3917"),
        Item("Ball valve 1/2 inch", "Plumbing", Unit.Piece, 18, "8481"),
        Item("Water tap", "Plumbing", Unit.Piece, 18, "8481"),
        Item("Hacksaw blade", "Tools", Unit.Piece, 18, "8202"),
        Item("Hammer", "Tools", Unit.Piece, 18, "8205"),
        Item("Fevicol 1 kg", "Adhesives", Unit.Piece, 18, "3506"),
        Item("M-seal", "Adhesives", Unit.Piece, 18, "3214"),
    ];

    // Plywood, boards and timber are 18% since 22 Sep 2025; HSN codes are the usual ones. A CA should check both.
    private static readonly ImportRow[] Woodwork =
    [
        Item("Plywood 6 mm 8x4", "Plywood & boards", Unit.Piece, 18, "4412"),
        Item("Plywood 12 mm 8x4", "Plywood & boards", Unit.Piece, 18, "4412"),
        Item("Plywood 18 mm 8x4", "Plywood & boards", Unit.Piece, 18, "4412"),
        Item("Block board 19 mm 8x4", "Plywood & boards", Unit.Piece, 18, "4412"),
        Item("MDF 12 mm 8x4", "Plywood & boards", Unit.Piece, 18, "4411"),
        Item("Particle board 18 mm 8x4", "Plywood & boards", Unit.Piece, 18, "4410"),
        Item("Laminate 1 mm 8x4", "Laminates & veneer", Unit.Piece, 18, "4823"),
        Item("Veneer", "Laminates & veneer", Unit.SqFt, 18, "4408"),
        Item("Teak (sagwan) wood", "Timber", Unit.Cft, 18, "4407"),
        Item("Sal wood", "Timber", Unit.Cft, 18, "4407"),
        Item("Pine wood", "Timber", Unit.Cft, 18, "4407"),
        Item("Sheesham wood", "Timber", Unit.Cft, 18, "4407"),
        Item("Beading (patti)", "Beading & edging", Unit.RunningFt, 18, "4409"),
        Item("Edge band tape", "Beading & edging", Unit.RunningFt, 18, "3920"),
        Item("Fevicol SH 1 kg", "Adhesives & polish", Unit.Piece, 18, "3506"),
        Item("Wood polish 1 L", "Adhesives & polish", Unit.Piece, 18, "3208"),
        Item("Sofa foam 4 inch", "Upholstery", Unit.Piece, 18, "3921"),
        Item("Sofa fabric", "Upholstery", Unit.Metre, 5, "5407"),
        Item("Hinge 4 inch", "Fittings", Unit.Pair, 18, "8302"),
        Item("Drawer channel 18 inch", "Fittings", Unit.Pair, 18, "8302"),
        Item("Cabinet handle", "Fittings", Unit.Piece, 18, "8302"),
        Item("Wood screw 1 inch (box)", "Fittings", Unit.Box, 18, "7318"),
    ];

    // Extras a hall adds to a function's final bill. GST on hall packages is unsettled (5% or 18%): left for the shop and its CA to set.
    private static readonly ImportRow[] Banquet =
    [
        Made("Decoration package", "Decoration", Unit.Piece),
        Made("Stage and flower decoration", "Decoration", Unit.Piece),
        Made("DJ and sound", "Music", Unit.Piece),
        Made("Generator (per hour)", "Power", Unit.Piece),
        Made("Room for baraat (per night)", "Rooms", Unit.Piece),
        Made("Extra plate", "Food", Unit.Piece),
        Made("Birthday cake (per kg)", "Food", Unit.Kg),
        Made("Balloon decoration", "Decoration", Unit.Piece),
        Made("Valet parking", "Services", Unit.Piece),
        Item("Mineral water 1 L", "Food", Unit.Piece, null, null),
    ];

    // A starting menu. Restaurant GST (usually 5% without input credit) is set by the shop with its CA, so it is left empty here.
    private static readonly ImportRow[] Restaurant =
    [
        Made("Paneer butter masala", "Main course", Unit.Piece),
        Made("Dal makhani", "Main course", Unit.Piece),
        Made("Veg biryani", "Rice", Unit.Piece),
        Made("Jeera rice", "Rice", Unit.Piece),
        Made("Tandoori roti", "Breads", Unit.Piece),
        Made("Butter naan", "Breads", Unit.Piece),
        Made("Masala dosa", "South Indian", Unit.Piece),
        Made("Veg thali", "Thali", Unit.Piece),
        Made("Masala chai", "Drinks", Unit.Piece),
        Item("Cold drink", "Drinks", Unit.Piece, null, null),
        Made("Gulab jamun (2 pc)", "Sweets", Unit.Piece),
        Made("Birthday cake (per kg)", "Party", Unit.Kg),
        Made("Party decoration", "Party", Unit.Piece),
    ];

    // Extras a lodge adds to a room bill. Room GST depends on the night's rate (a CA sets it), so rates are left empty.
    private static readonly ImportRow[] Lodge =
    [
        Made("Extra bed (per night)", "Room extras", Unit.Piece),
        Made("Early check-in", "Room extras", Unit.Piece),
        Made("Late check-out", "Room extras", Unit.Piece),
        Made("Laundry (per piece)", "Services", Unit.Piece),
        Made("Breakfast", "Food", Unit.Piece),
        Made("Lunch / dinner thali", "Food", Unit.Piece),
        Made("Tea / coffee", "Food", Unit.Piece),
        Item("Mineral water 1 L", "Food", Unit.Piece, null, null),
        Made("Airport / station pickup", "Services", Unit.Piece),
    ];

    private static readonly ImportRow[] Electrical =
    [
        Item("Wire 1.0 sq mm (90 m coil)", "House wire", Unit.Coil, 18, "8544"),
        Item("Wire 1.5 sq mm (90 m coil)", "House wire", Unit.Coil, 18, "8544"),
        Item("Wire 2.5 sq mm (90 m coil)", "House wire", Unit.Coil, 18, "8544"),
        Item("Wire 1.5 sq mm (per metre)", "House wire", Unit.Metre, 18, "8544"),
        Item("Switch 6 A", "Switches", Unit.Piece, 18, "8536"),
        Item("Socket 6 A", "Sockets, plugs and extensions", Unit.Piece, 18, "8536"),
        Item("Switch board 4 module", "Modular plates, boxes and regulators", Unit.Piece, 18, "8538"),
        Item("MCB 16 A", "MCB, RCCB and isolators", Unit.Piece, 18, "8536"),
        Item("LED bulb 9 W", "LED bulbs and tubes", Unit.Piece, 18, "8539"),
        Item("LED tube light 20 W", "LED bulbs and tubes", Unit.Piece, 18, "8539"),
        Item("Ceiling fan", "Fans", Unit.Piece, 18, "8414"),
        Item("Exhaust fan", "Fans", Unit.Piece, 18, "8414"),
        Item("PVC conduit pipe 20 mm", "Conduit and casing", Unit.Metre, 18, "3917"),
        Item("Insulation tape", "Tapes, sleeves and ties", Unit.Piece, 18, "3919"),
    ];

    private static readonly ImportRow[] Paint =
    [
        Item("Interior emulsion 1 L", "Interior", Unit.Piece, 18, "3209"),
        Item("Interior emulsion 4 L", "Interior", Unit.Piece, 18, "3209"),
        Item("Interior emulsion 10 L", "Interior", Unit.Piece, 18, "3209"),
        Item("Interior emulsion 20 L", "Interior", Unit.Piece, 18, "3209"),
        Item("Exterior emulsion 4 L", "Exterior", Unit.Piece, 18, "3209"),
        Item("Exterior emulsion 20 L", "Exterior", Unit.Piece, 18, "3209"),
        Item("Primer 4 L", "Primer & putty", Unit.Piece, 18, "3209"),
        Item("Wall putty (40 kg)", "Primer & putty", Unit.Bag, 18, "3214"),
        Item("Enamel 1 L", "Enamel", Unit.Piece, 18, "3208"),
        Item("Distemper 10 kg", "Interior", Unit.Piece, 18, "3210"),
    ];
}
