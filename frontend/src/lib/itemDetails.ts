/**
 * More about an item on a bill, asked for by what it is: a vehicle has an engine and chassis number, a mobile an IMEI,
 * a fan a serial number and warranty. Kept as plain lines ("Engine no.: 123") with English labels, so any app version
 * and any paper can show them; the labels are put in the bill's language when it is drawn.
 */
export const detailLabels = {
  model: 'Model', vehicleNo: 'Vehicle no.', engineNo: 'Engine no.', chassisNo: 'Chassis no.', colour: 'Colour',
  imei: 'IMEI', imei2: 'IMEI 2', storage: 'RAM / storage', serialNo: 'Serial no.', config: 'Configuration', warranty: 'Warranty',
  shadeCode: 'Shade code', size: 'Size', material: 'Material', designNo: 'Design no.', fitsVehicle: 'For vehicle',
  rightEye: 'Right eye', leftEye: 'Left eye', frame: 'Frame', lotNo: 'Lot no.',
} as const
export type DetailField = keyof typeof detailLabels

export const detailKinds = {
  vehicle: ['model', 'colour', 'engineNo', 'chassisNo', 'vehicleNo', 'warranty'],
  machine: ['model', 'colour', 'engineNo', 'chassisNo', 'serialNo', 'warranty'],
  mobile: ['imei', 'imei2', 'model', 'storage', 'colour', 'warranty'],
  computer: ['model', 'serialNo', 'config', 'warranty'],
  appliance: ['model', 'serialNo', 'warranty'],
  battery: ['model', 'serialNo', 'fitsVehicle', 'warranty'],
  tyre: ['size', 'serialNo', 'fitsVehicle', 'warranty'],
  paint: ['shadeCode', 'colour'],
  clothes: ['size', 'colour', 'designNo'],
  footwear: ['size', 'colour', 'designNo'],
  furniture: ['size', 'material', 'colour', 'warranty'],
  optical: ['rightEye', 'leftEye', 'frame'],
  seeds: ['lotNo'],
  other: ['size', 'colour', 'serialNo'],
} satisfies Record<string, DetailField[]>
export type DetailKind = keyof typeof detailKinds

export const maxDetails = 300

const byHsn: [string, DetailKind][] = [
  ['8701', 'vehicle'], ['8702', 'vehicle'], ['8703', 'vehicle'], ['8704', 'vehicle'], ['8711', 'vehicle'], ['8712', 'vehicle'],
  ['8432', 'machine'], ['8433', 'machine'], ['8436', 'machine'], ['8517', 'mobile'], ['8471', 'computer'], ['8443', 'computer'], ['8507', 'battery'],
  ['4011', 'tyre'], ['4012', 'tyre'], ['3208', 'paint'], ['3209', 'paint'], ['3210', 'paint'],
  ['8413', 'appliance'], ['8414', 'appliance'], ['8415', 'appliance'], ['8418', 'appliance'], ['8422', 'appliance'], ['8450', 'appliance'], ['8501', 'appliance'],
  ['8504', 'appliance'], ['8509', 'appliance'], ['8516', 'appliance'], ['8528', 'appliance'], ['9102', 'appliance'],
  ['61', 'clothes'], ['62', 'clothes'], ['64', 'footwear'], ['9401', 'furniture'], ['9403', 'furniture'], ['9001', 'optical'], ['9003', 'optical'], ['9004', 'optical'], ['1209', 'seeds'],
]

const byName: [RegExp, DetailKind][] = [
  [/tractor|motor ?cycle|motor ?bike|\bbike\b|scoot(er|y)|\bcar\b|e-?rickshaw|bicycle|\bcycle\b|ट्रैक्टर|मोटरसाइकिल|बाइक|स्कूटर|साइकिल|ट्रॅक्टर|ટ્રેક્ટર|સ્કૂટર|સાઇકલ/i, 'vehicle'],
  [/harvester|rotavator|cultivator|thresher|tiller|reaper|seed drill|हार्वेस्टर|रोटावेटर|थ्रेशर/i, 'machine'],
  [/mobile|smart ?phone|iphone|\bphone\b|मोबाइल|फ़ोन|મોબાઇલ/i, 'mobile'],
  [/laptop|computer|desktop|printer|\btablet pc\b|\bcpu\b|लैपटॉप|कंप्यूटर|લેપટોપ/i, 'computer'],
  [/battery|बैटरी|બેટરી/i, 'battery'],
  [/\btyres?\b|\btires?\b|टायर|ટાયર/i, 'tyre'],
  [/\bfan\b|cooler|fridge|refrigerator|washing machine|\btv\b|television|\bled tv\b|inverter|geyser|\bac\b|air conditioner|mixer|grinder|stabili[sz]er|water pump|\bmotor\b|chimney|oven|पंखा|कूलर|फ्रिज|वॉशिंग मशीन|टीवी|इन्वर्टर|गीज़र|मोटर|પંખો|કૂલર|ફ્રિજ|ટીવી/i, 'appliance'],
  [/spectacle|sunglass|\blens(es)?\b|चश्मा|ચશ્મા/i, 'optical'],
]
/** A mobile's cover, a bike's oil: named after the machine, but not one. */
const accessory = /cover|\bcase\b|charger|cable|wire|glass\b|stand|holder|\bbag\b|polish|\boil\b|grease|\btoy|pouch|sticker|adapt|earphone|headphone|bulb|capacitor|regulator|switch|recharge|\bspare|कवर|चार्जर|तेल|तार/i

const byShop: Partial<Record<string, DetailKind>> = {
  electrical: 'appliance', sales_service: 'appliance', hygiene: 'appliance', agri_equipment: 'machine', clothes: 'clothes', woodwork: 'furniture',
}

/** What to ask about an item: from its HSN code first, then its name, then what the shop mostly sells. */
export function detailKind(item: { name: string; hsnCode?: string | null }, shopTypes: readonly string[] = []): DetailKind {
  const hsn = byHsn.find(([code]) => item.hsnCode?.startsWith(code))?.[1]
  if (hsn && !(hsn === 'mobile' && accessory.test(item.name))) return hsn
  if (!item.hsnCode && !accessory.test(item.name) && shopTypes[0] !== 'toys') {
    const named = byName.find(([words]) => words.test(item.name))?.[1]
    if (named) return named
  }
  return byShop[shopTypes[0] ?? ''] ?? 'other'
}

const fieldOf = new Map(Object.entries(detailLabels).map(([id, label]) => [label.toLowerCase(), id as DetailField]))
const lineOf = (line: string): [DetailField, string] | null => {
  const at = line.indexOf(':')
  const id = at > 0 ? fieldOf.get(line.slice(0, at).trim().toLowerCase()) : undefined
  return id ? [id, line.slice(at + 1).trim()] : null
}

export type DetailValues = Partial<Record<DetailField, string>>

/** The labelled lines, and whatever else was typed. */
export function readDetails(text: string | null | undefined): { values: DetailValues; more: string } {
  const values: DetailValues = {}
  const more: string[] = []
  for (const line of (text ?? '').split('\n')) {
    const known = lineOf(line)
    if (known && values[known[0]] === undefined) values[known[0]] = known[1]
    else more.push(line)
  }
  return { values, more: more.join('\n') }
}

export function writeDetails(values: DetailValues, more: string): string {
  const lines = (Object.keys(detailLabels) as DetailField[]).filter((id) => values[id]?.trim()).map((id) => `${detailLabels[id]}: ${values[id]}`)
  return [...lines, ...(more ? [more] : [])].join('\n')
}

/** The lines as they print, with the labels in the bill's language. */
export const detailLines = (text: string | null | undefined, t: (key: string) => string): string[] =>
  (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const known = lineOf(line)
    return known ? `${t(`itemDetail.f.${known[0]}`)}: ${known[1]}` : line
  })

/** An IMEI is 15 digits: said while typing, never a reason to stop the sale. */
export const imeiLooksWrong = (value: string | undefined) => !!value?.trim() && value.split(/[,/]/).some((x) => x.replace(/\s/g, '').length > 0 && !/^\d{15}$/.test(x.replace(/\s/g, '')))

/** One number for each machine or phone. */
const perPiece: DetailField[] = ['engineNo', 'chassisNo', 'imei', 'serialNo']

/** Three machines on the line but one engine number typed: which number is short, and how many there are. Never stops a sale. */
export function missingNumbers(text: string | null | undefined, pieces: number): { field: DetailField; have: number } | null {
  if (!Number.isInteger(pieces) || pieces < 2) return null
  const { values } = readDetails(text)
  for (const field of perPiece) {
    const have = new Set((values[field] ?? '').split(/[,/;]/).map((x) => x.trim()).filter(Boolean)).size
    if (have > 0 && have < pieces) return { field, have }
  }
  return null
}

/** What a bill line prints by itself: the item's details, with those of the machines picked for it. Two machines: "E-1, E-2". */
export function autoDetails(item: string | null | undefined, units: (string | null | undefined)[] = []): string {
  const base = readDetails(item)
  const own = units.map(readDetails)
  const values: DetailValues = { ...base.values }
  for (const field of Object.keys(detailLabels) as DetailField[]) {
    const said = [...new Set(own.map((u) => u.values[field]?.trim()).filter(Boolean))]
    if (said.length > 0) values[field] = said.join(', ')
  }
  const more = [...new Set([base.more, ...own.map((u) => u.more)].map((x) => x.trim()).filter(Boolean))].join('\n')
  let text = writeDetails(values, more)
  // Too many machines for the space: whole lines go, never half a number.
  while (text.length > maxDetails) text = text.slice(0, Math.max(0, text.lastIndexOf('\n')))
  return text
}

const keys: DetailField[] = ['vehicleNo', 'imei', 'chassisNo', 'engineNo', 'serialNo']

/**
 * The one number that names what was sold (the IMEI, the chassis or serial number), for the box at the top of the bill.
 * With more than one such item, the first and how many more; the rest are under their items.
 */
export function keyDetail(lines: { name: string; description?: string | null; batch?: string | null; hsnCode?: string | null }[]): { field: DetailField; value: string; more: number } | null {
  const found = lines.flatMap((l): { field: DetailField; value: string }[] => {
    const { values } = readDetails(l.description)
    const field = keys.find((k) => values[k]?.trim())
    if (field) return [{ field, value: values[field]!.trim() }]
    const serial = l.batch?.match(/S\/N (.+)$/)?.[1]
    return serial ? [{ field: detailKind(l) === 'mobile' ? 'imei' : 'serialNo', value: serial }] : []
  })
  return found.length > 0 ? { ...found[0], more: found.length - 1 } : null
}

/** What a phone's bill grid asks for in columns of their own, for what the items on it are; the rest is under the item's name. */
const inGrid: Record<DetailKind, DetailField[]> = {
  vehicle: ['engineNo', 'chassisNo'], machine: ['engineNo', 'serialNo', 'warranty'], mobile: ['imei', 'warranty'], computer: ['serialNo', 'warranty'], appliance: ['serialNo', 'warranty'],
  battery: ['serialNo', 'warranty'], tyre: ['size', 'serialNo'], paint: ['shadeCode'], clothes: ['size', 'colour'], footwear: ['size', 'colour'], furniture: ['size', 'colour'], optical: ['rightEye', 'leftEye'], seeds: ['lotNo'], other: [],
}
export function gridFields(items: { name: string; hsnCode?: string | null }[], shopTypes: readonly string[]): DetailField[] {
  const paints = shopTypes.length === 1 && shopTypes[0] === 'paint'
  return [...new Set(items.flatMap((x) => { const kind = detailKind(x, shopTypes); return inGrid[kind === 'other' && paints ? 'paint' : kind] }))]
}
