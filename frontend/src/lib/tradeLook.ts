/**
 * Each kind of shop has its own signboard colour and sign, the way bazaar shops paint their boards: haldi yellow for
 * kirana, indigo for clothes, iron grey for hardware. The customer app uses it for the shop-type picker on Home and
 * for the chosen department inside a shop, so a hardware shop never looks like a grocery one. Actions stay teal.
 */
export interface TradeLook {
  /** Text, border and icon colour: dark enough for 4.5:1 on white and on `soft`. */
  ink: string
  /** The board's light fill behind icons and the chosen department. */
  soft: string
  /** A drawn sign from ICONS in categoryTree. */
  icon: string
  /** A short name for a picker tile. */
  names?: { hi: string; en: string; gu: string }
}

const LOOKS: Record<string, TradeLook> = {
  kirana: { ink: '#8a5a00', soft: '#fff1cc', icon: 'sack', names: { hi: 'किराना', en: 'Grocery', gu: 'કરિયાણું' } },
  clothes: { ink: '#33409a', soft: '#e6e9fa', icon: 'shirt', names: { hi: 'कपड़े', en: 'Clothes', gu: 'કપડાં' } },
  hardware: { ink: '#3a5468', soft: '#e3ebf1', icon: 'wrench', names: { hi: 'हार्डवेयर, पेंट', en: 'Hardware & paint', gu: 'હાર્ડવેર, રંગ' } },
  building_materials: { ink: '#4f4a40', soft: '#ece8e0', icon: 'screw', names: { hi: 'बिल्डिंग मटीरियल', en: 'Building material', gu: 'બિલ્ડિંગ મટીરિયલ' } },
  paint: { ink: '#a1285f', soft: '#fbe3ee', icon: 'brush', names: { hi: 'पेंट', en: 'Paint', gu: 'રંગ' } },
  electrical: { ink: '#9a4d00', soft: '#ffe9d1', icon: 'bulb', names: { hi: 'इलेक्ट्रिकल', en: 'Electrical', gu: 'ઇલેક્ટ્રિકલ' } },
  medical: { ink: '#16704a', soft: '#ddf2e6', icon: 'pill', names: { hi: 'दवाइयाँ', en: 'Medical', gu: 'દવાઓ' } },
  beauty: { ink: '#93306f', soft: '#f7e2ef', icon: 'lipstick', names: { hi: 'ब्यूटी', en: 'Beauty', gu: 'બ્યુટી' } },
  sweets: { ink: '#9a2b2b', soft: '#fbe3e3', icon: 'candy', names: { hi: 'मिठाई', en: 'Sweets', gu: 'મીઠાઈ' } },
  dairy: { ink: '#245f92', soft: '#e1edf8', icon: 'milk', names: { hi: 'डेयरी', en: 'Dairy', gu: 'ડેરી' } },
  jewellery: { ink: '#7a5c0c', soft: '#f6eed5', icon: 'ring', names: { hi: 'ज्वेलरी', en: 'Jewellery', gu: 'જ્વેલરી' } },
  toys: { ink: '#5f3796', soft: '#ece3f7', icon: 'star', names: { hi: 'खिलौने', en: 'Toys', gu: 'રમકડાં' } },
  restaurant: { ink: '#7a431b', soft: '#f3e8dc', icon: 'bowl', names: { hi: 'रेस्टोरेंट', en: 'Restaurant', gu: 'રેસ્ટોરન્ટ' } },
  banquet: { ink: '#7a3b62', soft: '#f3e3ec', icon: 'star', names: { hi: 'बैंक्वेट', en: 'Banquet', gu: 'બેન્ક્વેટ' } },
  lodge: { ink: '#3e4f7a', soft: '#e5e9f4', icon: 'home', names: { hi: 'लॉज', en: 'Lodge', gu: 'લોજ' } },
  water_supply: { ink: '#1d6a80', soft: '#dff1f6', icon: 'drop', names: { hi: 'पानी', en: 'Water', gu: 'પાણી' } },
  woodwork: { ink: '#6b4a22', soft: '#f1e7da', icon: 'home', names: { hi: 'फ़र्नीचर', en: 'Furniture', gu: 'ફર્નિચર' } },
  sales_service: { ink: '#36566b', soft: '#e2ecf2', icon: 'switch', names: { hi: 'सेल्स, सर्विस', en: 'Sales & service', gu: 'સેલ્સ, સર્વિસ' } },
  agri_equipment: { ink: '#4d6a17', soft: '#ebf3d9', icon: 'leaf', names: { hi: 'कृषि यंत्र', en: 'Farm machinery', gu: 'ખેતીના સાધનો' } },
  hygiene: { ink: '#1f6b5e', soft: '#dff2ee', icon: 'spray', names: { hi: 'सफ़ाई केमिकल', en: 'Cleaning', gu: 'સફાઈ કેમિકલ' } },
}

/**
 * The platform admin's picture for each kind of shop on Home lives in the menu-picture store under this name, one
 * node per kind ("shopkinds" / "kirana"), so it needs no table of its own.
 */
export const KINDS_MENU = 'shopkinds'

/** The admin's picture of a kind of shop, from the menu nodes of KINDS_MENU. */
export const kindPicture = (nodes: { key: string; pictureAt: string | null }[] | undefined, kind: string) => {
  const node = nodes?.find((n) => n.key === kind && n.pictureAt)
  return node ? `/api/v1/menu-pictures/${KINDS_MENU}/${kind}?v=${Date.parse(node.pictureAt!)}` : undefined
}

const PLAIN: TradeLook = { ink: '#0f6b5c', soft: '#e3f3ef', icon: 'box' }

export const lookOf = (type: string | null | undefined): TradeLook => (type && LOOKS[type]) || PLAIN

/** The kinds of shop a customer picks from on Home, most-visited first. */
export const SHOP_KINDS = ['kirana', 'clothes', 'hardware', 'medical', 'electrical', 'dairy', 'sweets', 'beauty', 'jewellery', 'toys',
  'restaurant', 'building_materials', 'woodwork', 'water_supply', 'sales_service', 'agri_equipment', 'hygiene'] as const
