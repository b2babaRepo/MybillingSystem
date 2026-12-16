/**
 * Ready-made group trees per trade, so a shop starts with Category › Item › Type › Sub-type filled in rather than an
 * empty list (reports/Shop product category hierarchy.md). Names are English, as items are; the shop renames any of
 * them. Brands are not here: they are a list of their own. These are starting guesses to try with real shops.
 */
export interface TemplateNode { name: string; kind?: string; children?: TemplateNode[] }
/** trades: the shop types (lib/reports ShopType) this set is made for; others see it only under "other trades". */
export interface GroupTemplate { key: string; title: string; icon: string; trades: string[]; tree: TemplateNode[] }

const leaves = (kind: string, ...names: string[]): TemplateNode[] => names.map((name) => ({ name, kind }))

export const GROUP_TEMPLATES: GroupTemplate[] = [
  {
    key: 'kirana', title: 'Kirana', icon: '🛒', trades: ['kirana', 'dairy', 'sweets'], tree: [
      { name: 'Atta, rice & dal', kind: 'Category', children: [
        { name: 'Atta', kind: 'Item', children: leaves('Type', 'Whole wheat', 'Multigrain', 'Chakki fresh') },
        { name: 'Rice', kind: 'Item', children: leaves('Type', 'Basmati', 'Sona masoori', 'Kolam') },
        { name: 'Dal', kind: 'Item', children: leaves('Type', 'Toor', 'Moong', 'Chana', 'Urad', 'Masoor') },
      ] },
      { name: 'Oil & ghee', kind: 'Category', children: [
        { name: 'Oil', kind: 'Item', children: leaves('Type', 'Mustard', 'Sunflower', 'Groundnut', 'Soyabean') },
        { name: 'Ghee', kind: 'Item', children: leaves('Type', 'Cow', 'Buffalo') },
      ] },
      { name: 'Masale', kind: 'Category', children: leaves('Item', 'Whole spices', 'Powders', 'Blended masala') },
      { name: 'Snacks & biscuits', kind: 'Category', children: leaves('Item', 'Biscuits', 'Namkeen', 'Chips') },
    ],
  },
  {
    key: 'clothing', title: 'Clothing', icon: '👕', trades: ['clothes'], tree: [
      { name: "Men's wear", kind: 'Category', children: [
        { name: 'Shirt', kind: 'Item', children: [
          { name: 'Formal', kind: 'Type', children: leaves('Sub-type', 'Full sleeve', 'Half sleeve', 'Slim fit') },
          { name: 'Casual', kind: 'Type', children: leaves('Sub-type', 'Check', 'Printed', 'Denim') },
        ] },
        { name: 'Trouser', kind: 'Item', children: [
          { name: 'Formal', kind: 'Type', children: leaves('Sub-type', 'Flat front', 'Pleated') },
          { name: 'Jeans', kind: 'Type', children: leaves('Sub-type', 'Regular', 'Slim', 'Stretch') },
        ] },
        { name: 'Kurta', kind: 'Item', children: leaves('Type', 'Cotton', 'Silk', 'Festive') },
      ] },
      { name: "Women's wear", kind: 'Category', children: [
        { name: 'Saree', kind: 'Item', children: leaves('Type', 'Cotton', 'Silk', 'Georgette', 'Banarasi') },
        { name: 'Suit', kind: 'Item', children: leaves('Type', 'Anarkali', 'Straight', 'Unstitched') },
        { name: 'Kurti', kind: 'Item', children: leaves('Type', 'Short', 'Long', 'Printed') },
      ] },
      { name: 'Kids', kind: 'Category', children: leaves('Item', 'Boys', 'Girls', 'Baby') },
    ],
  },
  {
    key: 'hardware', title: 'Hardware & paint', icon: '🎨', trades: ['hardware', 'paint', 'building_materials', 'electrical'], tree: [
      { name: 'Paint', kind: 'Category', children: [
        { name: 'Emulsion', kind: 'Item', children: [
          { name: 'Interior', kind: 'Type', children: leaves('Sub-type', 'Matt', 'Sheen', 'Luxury') },
          { name: 'Exterior', kind: 'Type', children: leaves('Sub-type', 'Smooth', 'Textured') },
        ] },
        { name: 'Enamel', kind: 'Item', children: leaves('Type', 'Gloss', 'Satin') },
        { name: 'Primer & putty', kind: 'Item', children: leaves('Type', 'Wall primer', 'Wood primer', 'Putty') },
      ] },
      { name: 'Plumbing', kind: 'Category', children: [
        { name: 'Pipes', kind: 'Item', children: leaves('Type', 'PVC', 'CPVC', 'GI') },
        { name: 'Fittings', kind: 'Item', children: leaves('Type', 'Elbow', 'Tee', 'Coupler', 'Valve') },
      ] },
      { name: 'Tools', kind: 'Category', children: leaves('Item', 'Hand tools', 'Power tools', 'Measuring') },
    ],
  },
  {
    key: 'medical', title: 'Medical', icon: '💊', trades: ['medical', 'hygiene'], tree: [
      { name: 'Medicines', kind: 'Category', children: [
        { name: 'Tablets', kind: 'Item', children: leaves('Type', 'Pain & fever', 'Antibiotic', 'Diabetes', 'BP & heart') },
        { name: 'Syrups', kind: 'Item', children: leaves('Type', 'Cough', 'Digestive', 'Vitamins') },
        { name: 'Ointments', kind: 'Item' },
      ] },
      { name: 'Personal care', kind: 'Category', children: leaves('Item', 'Skin care', 'Baby care', 'Oral care') },
      { name: 'Devices', kind: 'Category', children: leaves('Item', 'BP machine', 'Glucometer', 'Thermometer') },
    ],
  },
  {
    key: 'jewellery', title: 'Jewellery', icon: '💍', trades: ['jewellery'], tree: [
      { name: 'Gold', kind: 'Category', children: [
        { name: 'Chain', kind: 'Item', children: leaves('Type', 'Rope', 'Box', 'Fancy') },
        { name: 'Ring', kind: 'Item', children: leaves('Type', 'Gents', 'Ladies', 'Couple') },
        { name: 'Earrings', kind: 'Item', children: leaves('Type', 'Studs', 'Jhumka', 'Hoops') },
        { name: 'Bangles', kind: 'Item', children: leaves('Type', 'Plain', 'Kada', 'Fancy') },
      ] },
      { name: 'Silver', kind: 'Category', children: leaves('Item', 'Payal', 'Coins', 'Utensils') },
      { name: 'Diamond', kind: 'Category', children: leaves('Item', 'Ring', 'Pendant', 'Earrings') },
    ],
  },
]

/** How many groups a template adds, for the button. */
export const templateSize = (tree: TemplateNode[]): number => tree.reduce((n, x) => n + 1 + templateSize(x.children ?? []), 0)

/** The sets for this shop's trade first; the rest are for other trades. */
export function templatesFor(shopType: string | undefined) {
  const mine = GROUP_TEMPLATES.filter((x) => !!shopType && x.trades.includes(shopType))
  return { mine, others: GROUP_TEMPLATES.filter((x) => !mine.includes(x)) }
}
