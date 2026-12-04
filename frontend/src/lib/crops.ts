/** The crops a krishi kendra's farmers grow most, as tap-to-pick chips; a farmer can also have any other crop typed in. */
export const CROPS = ['wheat', 'paddy', 'mustard', 'gram', 'maize', 'soybean', 'cotton', 'groundnut', 'sugarcane', 'vegetables', 'bajra', 'fodder'] as const

/** A crop's label in the shop's language, or the typed name for one not on the list. */
export const cropLabel = (t: (key: string, opts?: { defaultValue: string }) => string, crop: string) => t(`crops.${crop}`, { defaultValue: crop })
