/** An item list's name. A hardware and paint shop has two, so there the first is only "Hardware". */
export const listName = (t: (key: string) => string, trade: string) => t(trade === 'hardware' ? 'hardwareList' : `shopType.${trade}`)
