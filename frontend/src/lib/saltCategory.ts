/**
 * Which tile of the medicine menu an item belongs on, from its salt, for one the shop typed in or that came with a distributor's
 * bill: those carry no category. Only for showing them; nothing is saved. The values are the medical tree's own (tradeMenus.ts).
 */
const FORMS: [RegExp, string][] = [
  [/\b(eye|ear|ophthalmic|mouth ?wash|mouth ulcer|e\/e)\b|carboxymethyl|olopatadine|latanoprost|timolol|chlorhexidine/i, 'Eye, ear & mouth'],
  [/\b(inhaler|rotacaps?|respules?|respicaps?|nebuli[sz]\w*)\b/i, 'Breathing & respiratory'],
  // A pain gel is for pain, any other cream is for the skin.
  [/diclofenac|ketoprofen|methyl salicylate/i, 'Fever & pain'],
  [/\b(povidone|bandage|gauze|cotton)\b/i, 'First aid & wound care'],
  [/\b(cream|ointment|lotion|soap)\b/i, 'Skin care & creams'],
]
/** Read from the top: in a mix the stronger reason comes first (a cold tablet holds paracetamol too). */
const SALTS: [RegExp, string][] = [
  [/clotrimazole|ketoconazole|terbinafine|itraconazole|luliconazole|mometasone|clobetasol|adapalene|permethrin|isotretinoin|framycetin|mupirocin|calamine/i, 'Skin care & creams'],
  [/cillin|clavulan|\bcef\w+|mycin\b|floxacin|cycline|penem\b|metronidazole|ornidazole|tinidazole|linezolid|nitrofurantoin|sulfamethoxazole|fluconazole|acyclovir|aciclovir|valacyclovir|ivermectin|albendazole|artemether|artesunate|chloroquine|rifaximin|isoniazid/i, 'Antibiotics & infections'],
  [/gliptin|gliflozin|metformin|glimepiride|gliclazide|glibenclamide|glipizide|pioglitazone|voglibose|acarbose|insulin/i, 'Diabetes'],
  [/sartan\b|\w+dipine|olol\b|\w{2,}pril\b|statin\b|clopidogrel|ticagrelor|hydrochlorothiazide|chlorthalidone|torsemide|furosemide|spironolactone|fenofibrate|nitroglycerin|isosorbide|warfarin|apixaban|rivaroxaban|digoxin|ivabradine|ranolazine|^\W*aspirin[\s\d.mg]*$/i, 'Heart & BP'],
  [/thyrox|carbimazole|methimazole|prednisolone|dexamethasone|methylprednisolone|deflazacort|betamethasone|hydrocortisone/i, 'Thyroid, hormones & steroids'],
  [/cetirizine|fexofenadine|loratadine|chlorphen|phenylephrine|dextromethorphan|diphenhydramine|ambroxol|bromhexine|guaif|montelukast|bilastine|codeine|xylometazoline|oxymetazoline|hydroxyzine/i, 'Cold, cough & allergy'],
  [/salbutamol|albuterol|formoterol|salmeterol|budesonide|theophylline|doxofylline|acebrophylline|tiotropium|ipratropium|fluticasone|terbutaline|acetylcysteine/i, 'Breathing & respiratory'],
  [/prazole|tidine\b|domperidone|ondansetron|metoclopramide|loperamide|racecadotril|dicyclomine|hyoscine|drotaverine|antacid|magaldrate|simethicone|sucralfate|lactulose|bisacodyl|isabgol|ispaghula|picosulphate|lactobacillus|saccharomyces|oral rehydration|\bors\b|pancreatin|ursodeoxycholic|mebeverine/i, 'Stomach & digestion'],
  [/pregabalin|gabapentin|amitriptyline|nortriptyline|escitalopram|sertraline|fluoxetine|paroxetine|clonazepam|alprazolam|diazepam|lorazepam|etizolam|zolpidem|levetiracetam|valpro|phenytoin|carbamazepine|oxcarbazepine|levodopa|donepezil|betahistine|cinnarizine|risperidone|olanzapine|quetiapine|flunarizine/i, 'Brain & nerves'],
  [/tamsulosin|silodosin|finasteride|dutasteride|sildenafil|tadalafil|solifenacin|flavoxate|disodium hydrogen citrate|sevelamer|febuxostat|allopurinol/i, 'Kidney & urology'],
  [/tranexamic|norethisterone|progesterone|medroxyprogesterone|levonorgestrel|clomifene|letrozole|estradiol|ethinyl/i, "Women's health"],
  [/paracetamol|acetaminophen|ibuprofen|aceclofenac|nimesulide|mefenamic|naproxen|etoricoxib|tramadol|ketorolac|piroxicam|thiocolchicoside|chlorzoxazone|tizanidine|baclofen|serratiopeptidase|aspirin/i, 'Fever & pain'],
  [/vitamin|calcium|cholecalciferol|cobalamin|folic|ferrous|iron\b|zinc|b[ -]?complex|omega|biotin|magnesium|protein|ascorbic/i, 'Vitamins & supplements'],
]

export function categoryOfSalt(p: { name: string; nameEn?: string | null; salt?: string | null }): string | null {
  const salt = p.salt?.trim()
  if (!salt) return null
  const all = `${p.name} ${p.nameEn ?? ''} ${salt}`
  const cream = /\b(cream|ointment|lotion|soap|gel|spray)\b/i.test(all)
  const form = FORMS.find(([words, to]) => words.test(all) && (to !== 'Fever & pain' || cream))
  return (form ?? SALTS.find(([words]) => words.test(salt)))?.[1] ?? null
}
