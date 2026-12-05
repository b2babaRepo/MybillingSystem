import type { Category, Department, Kind } from './categoryTree'
import type { ShopType } from './reports'

/**
 * The category menu of every trade that has a master list (reports/Category menu for all shop types.md): one shared
 * menu screen, a tree per trade. Each tree takes items by their master-list category (`cats`) and, inside a tile,
 * splits them into kind chips by words in the name. Kirana's tree lives in categoryTree.ts.
 */

const k = (key: string, hi: string, en: string, gu: string, kw: RegExp): Kind => ({ key, hi, en, gu, kw })
type C = Omit<Category, 'tint' | 'ink'>
const PALETTE: [string, string][] = [['#fdf0e1', '#9a5300'], ['#e6f4ea', '#2f6b3a'], ['#e8eefc', '#2b4a9a'], ['#fde4e1', '#a1261b'], ['#f3ecdf', '#6b4f1f'], ['#f1e4f3', '#6b2a74'], ['#e3f1f6', '#1f5a6b'], ['#fff5d9', '#8a6400']]
const dept = (key: string, hi: string, en: string, gu: string, icon: string, cats: C[]): Department =>
  ({ key, hi, en, gu, icon, categories: cats.map((c, i) => ({ ...c, tint: PALETTE[i % PALETTE.length][0], ink: PALETTE[i % PALETTE.length][1] })) })

// Clothes: the master list already writes "Women · Sarees", so the rail is the part before " · ".
const jeansFits = [k('slim', 'स्लिम', 'Slim', 'સ્લિમ', /slim/i), k('skinny', 'स्किनी', 'Skinny', 'સ્કિની', /skinny/i), k('straight', 'स्ट्रेट', 'Straight', 'સ્ટ્રેટ', /straight|regular/i),
  k('bootcut', 'बूटकट', 'Bootcut', 'બૂટકટ', /boot ?cut|wide/i), k('stretch', 'स्ट्रेच', 'Stretch', 'સ્ટ્રેચ', /stretch|lycra/i)]
const bottomKinds = [k('jeans', 'जींस', 'Jeans', 'જીન્સ', /jeans|जींस|denim/i), k('legging', 'लेगिंग', 'Leggings', 'લેગિંગ', /legging|jegging|churidar/i),
  k('trouser', 'पैंट', 'Trousers', 'પેન્ટ', /trouser|pant|chino|cargo/i), k('palazzo', 'प्लाज़ो, स्कर्ट', 'Palazzo & skirts', 'પલાઝો, સ્કર્ટ', /palazzo|skirt|sharara/i),
  k('shorts', 'शॉर्ट्स, ट्रैक', 'Shorts & track', 'શોર્ટ્સ, ટ્રેક', /short|track|capri|bermuda/i)]
export const CLOTHES: Department[] = [
  dept('women', 'महिला', 'Women (ladies)', 'મહિલા', 'dress', [
    { key: 'saree', hi: 'साड़ी', en: 'Sarees', gu: 'સાડી', icon: 'dress', cats: ['Women · Sarees'],
      kinds: [k('cotton', 'कॉटन', 'Cotton', 'કોટન', /cotton/i), k('silk', 'सिल्क', 'Silk', 'સિલ્ક', /silk|banaras|kanjeev|paithani/i), k('georgette', 'जॉर्जेट', 'Georgette', 'જ્યોર્જેટ', /georgette|chiffon/i), k('printed', 'प्रिंटेड', 'Printed', 'પ્રિન્ટેડ', /print/i)] },
    { key: 'w-ethnic', hi: 'कुर्ती, सूट', en: 'Ethnic wear', gu: 'કુર્તી, સૂટ', icon: 'dress', cats: ['Women · Ethnic wear'],
      kinds: [k('kurti', 'कुर्ती', 'Kurti', 'કુર્તી', /kurti|kurta/i), k('suit', 'सलवार सूट', 'Salwar suit', 'સલવાર સૂટ', /suit|salwar|dress material/i),
        k('lehenga', 'लहंगा', 'Lehenga', 'લહેંગા', /lehenga|choli/i), k('dupatta', 'दुपट्टा', 'Dupatta', 'દુપટ્ટા', /dupatta|chunni|odhni|stole/i), k('blouse', 'ब्लाउज़', 'Blouse', 'બ્લાઉઝ', /blouse|petticoat/i)] },
    { key: 'w-western', hi: 'वेस्टर्न', en: 'Western wear', gu: 'વેસ્ટર્ન', icon: 'shirt', cats: ['Women · Western wear'],
      kinds: [k('top', 'टॉप', 'Tops', 'ટોપ', /top|tunic/i), k('tshirt', 'टी-शर्ट', 'T-shirts', 'ટી-શર્ટ', /t-?shirt|tee/i), k('dress', 'ड्रेस', 'Dresses', 'ડ્રેસ', /dress|gown|frock/i)] },
    { key: 'w-bottoms', hi: 'जींस, लेगिंग', en: 'Bottoms', gu: 'જીન્સ, લેગિંગ', icon: 'trousers', cats: ['Women · Bottoms'], kinds: [...bottomKinds, ...jeansFits] },
    { key: 'w-inner', hi: 'इनरवियर', en: 'Innerwear', gu: 'ઇનરવેર', icon: 'shirt', cats: ['Women · Innerwear'],
      kinds: [k('bra', 'ब्रा', 'Bra', 'બ્રા', /bra\b|bralette/i), k('panty', 'पैंटी', 'Panty', 'પેન્ટી', /pant(y|ies)|brief|hipster/i), k('slip', 'स्लिप, कैमी', 'Slip & camisole', 'સ્લિપ', /slip|camisole|shapewear|vest/i)] },
    { key: 'w-night', hi: 'नाइटवियर', en: 'Nightwear', gu: 'નાઇટવેર', icon: 'moon', cats: ['Women · Nightwear'],
      kinds: [k('nighty', 'नाइटी', 'Nighty', 'નાઇટી', /nighty|nightie|gown/i), k('nightsuit', 'नाइट सूट', 'Night suit', 'નાઇટ સૂટ', /suit|pyjama|set/i)] },
  ]),
  dept('men', 'पुरुष', 'Men', 'પુરુષ', 'shirt', [
    { key: 'm-top', hi: 'शर्ट, टी-शर्ट', en: 'Shirts & T-shirts', gu: 'શર્ટ, ટી-શર્ટ', icon: 'shirt', cats: ['Men · Shirts and T-shirts'],
      kinds: [k('formal', 'फ़ॉर्मल', 'Formal', 'ફોર્મલ', /formal/i), k('casual', 'कैज़ुअल', 'Casual', 'કેઝ્યુઅલ', /casual|check|print/i), k('tshirt', 'टी-शर्ट', 'T-shirts', 'ટી-શર્ટ', /t-?shirt|tee|round neck/i), k('polo', 'पोलो', 'Polo', 'પોલો', /polo|collar/i)] },
    { key: 'm-bottoms', hi: 'जींस, पैंट', en: 'Bottoms', gu: 'જીન્સ, પેન્ટ', icon: 'trousers', cats: ['Men · Bottoms'], kinds: [...bottomKinds.filter((x) => x.key !== 'legging' && x.key !== 'palazzo'), ...jeansFits] },
    { key: 'm-ethnic', hi: 'कुर्ता, शेरवानी', en: 'Ethnic wear', gu: 'કુર્તા, શેરવાની', icon: 'shirt', cats: ['Men · Ethnic wear'],
      kinds: [k('kurta', 'कुर्ता पायजामा', 'Kurta pyjama', 'કુર્તા પાયજામા', /kurta|pyjama/i), k('sherwani', 'शेरवानी', 'Sherwani', 'શેરવાની', /sherwani|nehru|jacket/i), k('dhoti', 'धोती, लुंगी', 'Dhoti & lungi', 'ધોતી, લુંગી', /dhoti|lungi|veshti/i)] },
    { key: 'm-formal', hi: 'सूट, ब्लेज़र', en: 'Suits & party wear', gu: 'સૂટ, બ્લેઝર', icon: 'shirt', cats: ['Men · Formal and party wear'] },
    { key: 'm-inner', hi: 'बनियान, अंडरवियर', en: 'Innerwear', gu: 'બનિયાન, અન્ડરવેર', icon: 'shirt', cats: ['Men · Innerwear'],
      kinds: [k('vest', 'बनियान', 'Vest', 'બનિયાન', /vest|baniyan|banian/i), k('brief', 'ब्रीफ़', 'Brief', 'બ્રીફ', /brief/i), k('trunk', 'ट्रंक, बॉक्सर', 'Trunk & boxer', 'ટ્રંક, બોક્સર', /trunk|boxer/i)] },
    { key: 'm-night', hi: 'नाइटवियर', en: 'Nightwear', gu: 'નાઇટવેર', icon: 'moon', cats: ['Men · Nightwear'] },
  ]),
  dept('kids', 'बच्चे', 'Kids & baby', 'બાળકો', 'baby', [
    { key: 'baby', hi: 'शिशु (0–2 साल)', en: 'Baby (0–2 yrs)', gu: 'શિશુ (0–2 વર્ષ)', icon: 'baby', cats: ['Kids · Baby (0–2 years)', 'Kids · Baby (0-2 years)'],
      kinds: [k('jhabla', 'झबला, बॉडीसूट', 'Jhabla & bodysuit', 'ઝબલા', /jhabla|bodysuit|romper|onesie/i), k('set', 'सेट', 'Sets', 'સેટ', /set/i), k('bwinter', 'टोपी, मोज़े', 'Caps & booties', 'ટોપી, મોજાં', /cap|mitten|bootie|sweater/i), k('nappy', 'नैपी, बिब', 'Nappies & bibs', 'નેપી, બિબ', /nappy|nappies|bib|langot/i)] },
    { key: 'girls', hi: 'लड़कियाँ', en: 'Girls', gu: 'છોકરીઓ', icon: 'dress', cats: ['Kids · Girls'],
      kinds: [k('frock', 'फ़्रॉक', 'Frocks & dresses', 'ફ્રોક', /frock|dress|gown/i), k('gtop', 'टॉप', 'Tops', 'ટોપ', /top|t-?shirt/i), k('gjeans', 'जींस, लेगिंग', 'Jeans & leggings', 'જીન્સ', /jeans|legging|skirt/i), k('gethnic', 'लहंगा, कुर्ती', 'Ethnic', 'એથનિક', /lehenga|kurti|sharara|ethnic/i)] },
    { key: 'boys', hi: 'लड़के', en: 'Boys', gu: 'છોકરાઓ', icon: 'shirt', cats: ['Kids · Boys'],
      kinds: [k('bshirt', 'शर्ट, टी-शर्ट', 'Shirts & T-shirts', 'શર્ટ', /shirt|tee/i), k('bjeans', 'जींस, शॉर्ट्स', 'Jeans & shorts', 'જીન્સ', /jeans|short|trouser|pant/i), k('bethnic', 'कुर्ता पायजामा', 'Ethnic', 'એથનિક', /kurta|sherwani|ethnic/i)] },
    { key: 'uniform', hi: 'स्कूल यूनिफ़ॉर्म', en: 'School uniform', gu: 'સ્કૂલ યુનિફોર્મ', icon: 'shirt', cats: ['Kids · School uniform'] },
  ]),
  dept('more', 'सर्दी, एक्सेसरीज़', 'Winter & more', 'શિયાળો, વધુ', 'cap', [
    { key: 'winter', hi: 'सर्दी के कपड़े', en: 'Winter wear', gu: 'શિયાળાનાં કપડાં', icon: 'cap', cats: ['Winter wear'],
      kinds: [k('sweater', 'स्वेटर', 'Sweaters', 'સ્વેટર', /sweater|cardigan|pullover/i), k('jacket', 'जैकेट', 'Jackets', 'જેકેટ', /jacket|hoodie|coat/i), k('shawl', 'शॉल', 'Shawls & stoles', 'શાલ', /shawl|stole/i), k('thermal', 'थर्मल', 'Thermals', 'થર્મલ', /thermal|warmer/i), k('cap', 'टोपी, मफ़लर', 'Caps & mufflers', 'ટોપી, મફલર', /cap|muffler|glove/i)] },
    { key: 'accessories', hi: 'एक्सेसरीज़', en: 'Accessories', gu: 'એક્સેસરીઝ', icon: 'cap', cats: ['Accessories'],
      kinds: [k('belt', 'बेल्ट', 'Belts', 'બેલ્ટ', /belt/i), k('socks', 'मोज़े', 'Socks', 'મોજાં', /sock/i), k('hanky', 'रूमाल', 'Handkerchiefs', 'રૂમાલ', /hanky|handkerchief|rumal/i), k('acap', 'टोपी', 'Caps', 'ટોપી', /cap|hat/i)] },
    { key: 'sports', hi: 'स्पोर्ट्सवियर', en: 'Sportswear', gu: 'સ્પોર્ટ્સવેર', icon: 'shirt', cats: ['Sportswear'] },
    { key: 'fabric', hi: 'कपड़ा (मीटर)', en: 'Fabric by metre', gu: 'કાપડ (મીટર)', icon: 'box', cats: ['Fabric (by metre)'] },
  ]),
]

export const MEDICAL: Department[] = [
  dept('medicines', 'दवाइयाँ', 'Medicines', 'દવાઓ', 'pill', [
    { key: 'fever', hi: 'बुखार, दर्द', en: 'Fever & pain', gu: 'તાવ, દુખાવો', icon: 'pill', cats: ['Fever & pain'], kw: /bukhar|बुखार|dard|दर्द/i },
    { key: 'antibiotic', hi: 'एंटीबायोटिक', en: 'Antibiotics', gu: 'એન્ટિબાયોટિક', icon: 'pill', cats: ['Antibiotics & infections'] },
    { key: 'stomach', hi: 'पेट, पाचन', en: 'Stomach & digestion', gu: 'પેટ, પાચન', icon: 'pill', cats: ['Stomach & digestion'] },
    { key: 'cold', hi: 'सर्दी, खांसी', en: 'Cold, cough & allergy', gu: 'શરદી, ખાંસી', icon: 'pill', cats: ['Cold, cough & allergy'], kw: /khansi|खांसी/i },
    { key: 'breathing', hi: 'साँस', en: 'Breathing', gu: 'શ્વાસ', icon: 'pill', cats: ['Breathing & respiratory'] },
    { key: 'eye', hi: 'आँख, कान, मुँह', en: 'Eye, ear & mouth', gu: 'આંખ, કાન, મોં', icon: 'drop', cats: ['Eye, ear & mouth'] },
    { key: 'skin', hi: 'त्वचा की क्रीम', en: 'Skin creams', gu: 'ત્વચાની ક્રીમ', icon: 'jar', cats: ['Skin care & creams'] },
    { key: 'brain', hi: 'दिमाग, नसें', en: 'Brain & nerves', gu: 'મગજ, નસો', icon: 'pill', cats: ['Brain & nerves'] },
    { key: 'kidney', hi: 'किडनी, मूत्र', en: 'Kidney & urology', gu: 'કિડની', icon: 'pill', cats: ['Kidney & urology'] },
  ]),
  dept('chronic', 'लंबी बीमारी', 'Chronic care', 'લાંબી બીમારી', 'heart', [
    { key: 'diabetes', hi: 'डायबिटीज़', en: 'Diabetes', gu: 'ડાયાબિટીસ', icon: 'drop', cats: ['Diabetes'], kw: /\bsugar\b/i,
      kinds: [k('strips', 'स्ट्रिप, लैंसेट', 'Strips & lancets', 'સ્ટ્રિપ', /strip|lancet/i), k('sugarfree', 'शुगर-फ़्री', 'Sugar-free', 'શુગર-ફ્રી', /sugar ?free|stevia/i)] },
    { key: 'heart', hi: 'दिल, BP', en: 'Heart & BP', gu: 'હૃદય, BP', icon: 'heart', cats: ['Heart & BP'] },
    { key: 'thyroid', hi: 'थायरॉइड, हार्मोन', en: 'Thyroid & hormones', gu: 'થાઇરોઇડ', icon: 'pill', cats: ['Thyroid, hormones & steroids'] },
  ]),
  dept('ayurveda', 'आयुर्वेद', 'Ayurveda & Unani', 'આયુર્વેદ', 'leaf', [
    { key: 'ayurvedic', hi: 'आयुर्वेदिक, यूनानी', en: 'Ayurvedic & Unani', gu: 'આયુર્વેદિક', icon: 'leaf', cats: ['Ayurvedic & Unani'] },
  ]),
  dept('vitamins', 'विटामिन', 'Vitamins & nutrition', 'વિટામિન', 'bottle', [
    { key: 'vitamin', hi: 'विटामिन, सप्लीमेंट', en: 'Vitamins & supplements', gu: 'વિટામિન', icon: 'pill', cats: ['Vitamins & supplements'],
      kinds: [k('calcium', 'कैल्शियम', 'Calcium', 'કેલ્શિયમ', /calcium|shelcal/i), k('vitd', 'विटामिन D', 'Vitamin D', 'વિટામિન D', /vitamin d|d3/i), k('vitb', 'विटामिन B', 'Vitamin B', 'વિટામિન B', /b12|b-complex|b complex|becosules|neurobion/i), k('vitc', 'विटामिन C', 'Vitamin C', 'વિટામિન C', /vitamin c|limcee|celin/i), k('omega', 'ओमेगा', 'Omega', 'ઓમેગા', /omega|fish oil/i)] },
    { key: 'nutrition', hi: 'हेल्थ ड्रिंक', en: 'Nutrition & health drinks', gu: 'હેલ્થ ડ્રિંક', icon: 'milk', cats: ['Nutrition & health drinks'] },
  ]),
  dept('devices', 'उपकरण, सर्जिकल', 'Devices & surgical', 'સાધનો, સર્જિકલ', 'box', [
    { key: 'diagnostic', hi: 'जाँच के उपकरण', en: 'Diagnostic devices', gu: 'તપાસનાં સાધનો', icon: 'heart', cats: ['Diagnostic devices'] },
    { key: 'surgical', hi: 'सर्जिकल, नर्सिंग', en: 'Surgical & nursing', gu: 'સર્જિકલ', icon: 'box', cats: ['Surgical & nursing care'] },
    { key: 'supports', hi: 'बेल्ट, सपोर्ट', en: 'Supports & mobility', gu: 'સપોર્ટ', icon: 'box', cats: ['Supports & mobility'],
      kinds: [k('knee', 'घुटना', 'Knee', 'ઘૂંટણ', /knee/i), k('back', 'कमर', 'Back', 'કમર', /back|lumbar|lumbo/i), k('neck', 'गर्दन', 'Neck', 'ગરદન', /neck|cervical/i), k('wrist', 'कलाई', 'Wrist', 'કાંડું', /wrist|hand/i), k('ankle', 'टखना', 'Ankle', 'ઘૂંટી', /ankle|foot/i)] },
    { key: 'therapy', hi: 'गरम-ठंडी सिकाई', en: 'Hot & cold therapy', gu: 'શેક', icon: 'drop', cats: ['Hot, cold & water therapy'] },
  ]),
  dept('firstaid', 'फ़र्स्ट एड', 'First aid', 'ફર્સ્ટ એડ', 'plus', [
    { key: 'firstaid', hi: 'फ़र्स्ट एड, पट्टी', en: 'First aid & wound care', gu: 'ફર્સ્ટ એડ', icon: 'plus', cats: ['First aid & wound care'] },
  ]),
  dept('mother', 'माँ, बच्चा', 'Mother, baby & women', 'માતા, બાળક', 'baby', [
    { key: 'babymother', hi: 'माँ और बच्चा', en: 'Baby & mother care', gu: 'માતા અને બાળક', icon: 'baby', cats: ['Baby & mother care'] },
    { key: 'women', hi: 'महिला स्वास्थ्य', en: "Women's health", gu: 'મહિલા સ્વાસ્થ્ય', icon: 'heart', cats: ["Women's health"] },
  ]),
  dept('personal', 'पर्सनल केयर', 'Personal care', 'પર્સનલ કેર', 'soap', [
    { key: 'hygiene', hi: 'पर्सनल केयर', en: 'Personal care & hygiene', gu: 'પર્સનલ કેર', icon: 'soap', cats: ['Personal care & hygiene'] },
    { key: 'sexual', hi: 'सेक्सुअल वेलनेस', en: 'Sexual wellness', gu: 'સેક્સ્યુઅલ વેલનેસ', icon: 'box', cats: ['Sexual wellness & condoms'] },
  ]),
]

export const BEAUTY: Department[] = [
  dept('makeup', 'मेकअप', 'Makeup', 'મેકઅપ', 'lipstick', [
    { key: 'makeup', hi: 'मेकअप', en: 'Makeup', gu: 'મેકઅપ', icon: 'lipstick', cats: ['Makeup'],
      kinds: [k('face', 'चेहरा', 'Face', 'ચહેરો', /foundation|compact|concealer|primer|blush|powder|bb cream|highlighter/i), k('eyes', 'आँखें', 'Eyes', 'આંખ', /kajal|काजल|eyeliner|mascara|eyeshadow|eye ?brow/i),
        k('lips', 'होंठ', 'Lips', 'હોઠ', /lip|gloss|balm/i), k('bridal', 'बिंदी, सिंदूर', 'Bindi & sindoor', 'બિંદી, સિંદૂર', /bindi|बिंदी|sindoor|सिंदूर|alta/i)] },
    { key: 'nails', hi: 'नेल्स, मैनी-पेडी', en: 'Nails & mani-pedi', gu: 'નખ', icon: 'lipstick', cats: ['Nails and mani-pedi', 'Hands & feet'] },
  ]),
  // A ladies' cosmetics and shringar shop: bangles, artificial jewellery and hair accessories sit next to the makeup.
  dept('shringar', 'चूड़ी, श्रृंगार', 'Bangles & shringar', 'બંગડી, શૃંગાર', 'ring', [
    { key: 'bangles', hi: 'चूड़ियाँ, कड़े', en: 'Bangles & kada', gu: 'બંગડી', icon: 'ring', cats: ['Bangles and bracelets'],
      kinds: [k('glass', 'काँच', 'Glass', 'કાચ', /glass|काँच|kanch/i), k('lac', 'लाख', 'Lac', 'લાખ', /lac|lakh|लाख/i), k('metal', 'मेटल, कड़ा', 'Metal & kada', 'મેટલ', /metal|kada|कड़ा|bracelet/i)] },
    { key: 'jewellery', hi: 'आर्टिफ़िशियल ज्वेलरी', en: 'Artificial jewellery', gu: 'આર્ટિફિશિયલ જ્વેલરી', icon: 'ring', cats: ['Artificial jewellery'],
      kinds: [k('earrings', 'झुमके, बाली', 'Earrings', 'બુટ્ટી', /earring|jhumk|झुमक|bali/i), k('necklace', 'हार, मंगलसूत्र', 'Necklace & mangalsutra', 'હાર', /necklace|haar|हार|mangalsutra|chain/i), k('anklet', 'पायल, बिछिया', 'Payal & bichhiya', 'પાયલ', /payal|पायल|anklet|bichh|toe ring/i), k('nose', 'नथ, अंगूठी', 'Nose & finger rings', 'નથ, વીંટી', /nath|nose|ring|अंगूठी/i)] },
    { key: 'hairacc', hi: 'बालों की सजावट', en: 'Hair accessories', gu: 'વાળની સજાવટ', icon: 'ring', cats: ['Hair accessories'] },
    { key: 'bags', hi: 'पर्स, बैग', en: 'Purses & bags', gu: 'પર્સ, બેગ', icon: 'box', cats: ['Purses and bags'] },
  ]),
  dept('skin', 'त्वचा', 'Skin', 'ત્વચા', 'jar', [
    { key: 'skincare', hi: 'स्किन केयर', en: 'Skin care', gu: 'સ્કિન કેર', icon: 'jar', cats: ['Skin care', 'Face'],
      kinds: [k('facewash', 'फ़ेस वॉश', 'Face wash', 'ફેસ વૉશ', /face ?wash|cleanser/i), k('serum', 'सीरम', 'Serum', 'સીરમ', /serum/i), k('moist', 'मॉइस्चराइज़र', 'Moisturiser', 'મોઇશ્ચરાઇઝર', /moistur|cream|lotion/i), k('sunscreen', 'सनस्क्रीन', 'Sunscreen', 'સનસ્ક્રીન', /sunscreen|spf|sun ?block/i)] },
    { key: 'facial', hi: 'फ़ेशियल, ब्लीच', en: 'Facial, bleach & clean-up', gu: 'ફેશિયલ, બ્લીચ', icon: 'jar', cats: ['Facial, bleach and clean-up'] },
  ]),
  dept('hair', 'बाल', 'Hair', 'વાળ', 'drop', [
    { key: 'haircare', hi: 'हेयर केयर', en: 'Hair care', gu: 'હેર કેર', icon: 'drop', cats: ['Hair care', 'Hair'],
      kinds: [k('shampoo', 'शैम्पू', 'Shampoo', 'શેમ્પૂ', /shampoo/i), k('conditioner', 'कंडीशनर', 'Conditioner', 'કન્ડિશનર', /condition|mask/i), k('hoil', 'बालों का तेल', 'Hair oil', 'વાળનું તેલ', /oil/i), k('styling', 'स्टाइलिंग', 'Styling', 'સ્ટાઇલિંગ', /gel|wax|spray|serum/i)] },
    { key: 'colour', hi: 'हेयर कलर, मेहंदी', en: 'Hair colour & henna', gu: 'હેર કલર, મહેંદી', icon: 'drop', cats: ['Hair colour and henna'] },
  ]),
  dept('body', 'बॉडी, खुशबू', 'Bath, body & fragrance', 'બોડી, સુગંધ', 'soap', [
    { key: 'bath', hi: 'बाथ, बॉडी', en: 'Bath, body & personal care', gu: 'બાથ, બોડી', icon: 'soap', cats: ['Bath, body and personal care', 'Body'] },
    { key: 'fragrance', hi: 'परफ़्यूम, टैल्क', en: 'Fragrance & talc', gu: 'પરફ્યુમ, ટેલ્ક', icon: 'spray', cats: ['Fragrance and talc'] },
    { key: 'bkids', hi: 'बच्चों की देखभाल', en: 'Baby & kids care', gu: 'બાળ સંભાળ', icon: 'baby', cats: ['Baby and kids care'] },
  ]),
  dept('men', 'पुरुष', "Men's grooming", 'પુરુષ', 'razor', [
    { key: 'grooming', hi: 'शेविंग, ग्रूमिंग', en: "Men's grooming", gu: 'શેવિંગ', icon: 'razor', cats: ["Men's grooming"] },
  ]),
  dept('salon', 'सैलून के लिए', 'Salon use', 'સલૂન માટે', 'scissors', [
    { key: 'prohair', hi: 'प्रोफ़ेशनल हेयर', en: 'Professional hair', gu: 'પ્રોફેશનલ હેર', icon: 'scissors', cats: ['Salon professional hair'] },
    { key: 'consumables', hi: 'सैलून सामान, ब्राइडल', en: 'Consumables, bridal & tools', gu: 'સલૂન સામાન', icon: 'scissors', cats: ['Salon consumables, bridal and tools'],
      kinds: [k('wax', 'वैक्स', 'Wax', 'વેક્સ', /wax/i), k('kit', 'फ़ेशियल किट', 'Facial kits', 'ફેશિયલ કિટ', /kit|facial/i), k('tools', 'औज़ार', 'Tools', 'સાધનો', /brush|comb|scissor|dryer|straightener|tool/i)] },
  ]),
]

export const HARDWARE: Department[] = [
  dept('fasteners', 'पेंच, कील', 'Fasteners', 'સ્ક્રૂ, ખીલી', 'screw', [
    { key: 'fasteners', hi: 'पेंच, कील, नट-बोल्ट', en: 'Fasteners', gu: 'સ્ક્રૂ, ખીલી', icon: 'screw', cats: ['Fasteners', 'Screws & nails', 'Bolts'],
      kinds: [k('screw', 'पेंच', 'Screws', 'સ્ક્રૂ', /screw|pench/i), k('nail', 'कील', 'Nails', 'ખીલી', /nail|keel/i), k('bolt', 'नट-बोल्ट', 'Nut & bolt', 'નટ-બોલ્ટ', /bolt|nut/i), k('anchor', 'गिट्टी, फ़िशर', 'Anchors', 'એન્કર', /anchor|fischer|fisher|rawl|gitti/i), k('washer', 'वॉशर', 'Washers', 'વોશર', /washer/i)] },
  ]),
  dept('door', 'दरवाज़ा, ताले', 'Door fittings & locks', 'દરવાજા, તાળાં', 'lock', [
    { key: 'fittings', hi: 'कब्ज़ा, चटकनी', en: 'Door & furniture fittings', gu: 'મિજાગરા, સ્ટોપર', icon: 'lock', cats: ['Door and furniture fittings', 'Hinges', 'Fittings'], kw: /hinge|kabza|kabja|tower bolt|chatkani|handle|drawer channel/i },
    { key: 'locks', hi: 'ताले', en: 'Locks', gu: 'તાળાં', icon: 'lock', cats: ['Locks'] },
    { key: 'doors', hi: 'दरवाज़े, खिड़की', en: 'Doors & windows', gu: 'દરવાજા, બારી', icon: 'home', cats: ['Doors and windows'] },
  ]),
  dept('tools', 'औज़ार', 'Tools', 'સાધનો', 'wrench', [
    { key: 'handtools', hi: 'हाथ के औज़ार', en: 'Hand tools', gu: 'હાથનાં સાધનો', icon: 'wrench', cats: ['Hand tools', 'Tools'] },
    { key: 'powertools', hi: 'पावर टूल', en: 'Power tools', gu: 'પાવર ટૂલ', icon: 'bolt', cats: ['Power tools and accessories'] },
    { key: 'farm', hi: 'खेती के औज़ार', en: 'Farm tools', gu: 'ખેતીનાં સાધનો', icon: 'leaf', cats: ['Farm tools'] },
  ]),
  dept('plumbing', 'पाइप, नल', 'Plumbing & sanitary', 'પાઇપ, નળ', 'pipe', [
    { key: 'pipes', hi: 'पाइप, फ़िटिंग', en: 'Pipes & fittings', gu: 'પાઇપ, ફિટિંગ', icon: 'pipe', cats: ['Pipes and fittings', 'Plumbing'],
      kinds: [k('pvc', 'PVC', 'PVC', 'PVC', /\bpvc\b/i), k('cpvc', 'CPVC', 'CPVC', 'CPVC', /cpvc/i), k('upvc', 'UPVC', 'UPVC', 'UPVC', /upvc/i), k('gi', 'GI', 'GI', 'GI', /\bgi\b|galvani/i), k('tap', 'नल', 'Taps & cocks', 'નળ', /tap|cock|tooti|nal\b|faucet/i)] },
  ]),
  dept('building', 'सीमेंट, सरिया', 'Building material', 'સિમેન્ટ, સળિયા', 'sack', [
    { key: 'cement', hi: 'सीमेंट', en: 'Cement', gu: 'સિમેન્ટ', icon: 'sack', cats: ['Cement'] },
    { key: 'steel', hi: 'सरिया, स्टील', en: 'Sariya & steel', gu: 'સળિયા', icon: 'pipe', cats: ['Sariya and steel', 'Steel'] },
    { key: 'bricks', hi: 'ईंट, ब्लॉक', en: 'Bricks & blocks', gu: 'ઈંટ, બ્લોક', icon: 'box', cats: ['Bricks', 'Blocks'] },
    { key: 'sand', hi: 'रेत, गिट्टी', en: 'Sand & aggregate', gu: 'રેતી, કપચી', icon: 'sack', cats: ['Sand & aggregate'] },
    { key: 'roofing', hi: 'छत की चादर', en: 'Roofing sheets', gu: 'છતનાં પતરાં', icon: 'home', cats: ['Roofing sheets'] },
    { key: 'mesh', hi: 'तार, जाली, चेन', en: 'Wire, mesh & chain', gu: 'તાર, જાળી', icon: 'box', cats: ['Wire and mesh', 'Chain, rope and welding'] },
  ]),
]

export const PAINT: Department[] = [
  dept('interior', 'अंदर का पेंट', 'Interior', 'અંદરનો રંગ', 'brush', [
    { key: 'emulsion', hi: 'इमल्शन', en: 'Interior emulsion', gu: 'ઇમલ્શન', icon: 'bucket', cats: ['Interior emulsion', 'Interior'],
      kinds: [k('luxury', 'लग्ज़री', 'Luxury', 'લક્ઝરી', /royale|velvet|silk|luxury|dulux velvet/i), k('premium', 'प्रीमियम', 'Premium', 'પ્રીમિયમ', /premium|apcolite|easy clean|shine/i), k('economy', 'इकोनॉमी', 'Economy', 'ઇકોનોમી', /tractor|economy|bison|acrylic/i)] },
    { key: 'distemper', hi: 'डिस्टेंपर', en: 'Distemper', gu: 'ડિસ્ટેમ્પર', icon: 'bucket', cats: ['Distemper'] },
  ]),
  dept('exterior', 'बाहर का पेंट', 'Exterior', 'બહારનો રંગ', 'home', [
    { key: 'exterior', hi: 'एक्सटीरियर इमल्शन', en: 'Exterior emulsion', gu: 'એક્સટીરિયર', icon: 'bucket', cats: ['Exterior emulsion', 'Exterior'] },
  ]),
  dept('enamel', 'इनेमल, लकड़ी', 'Enamel & wood', 'ઇનેમલ, લાકડું', 'bucket', [
    { key: 'enamel', hi: 'इनेमल, मेटल', en: 'Enamel & metal paint', gu: 'ઇનેમલ', icon: 'bucket', cats: ['Enamel and metal paint', 'Enamel'] },
    { key: 'wood', hi: 'वुड फ़िनिश, पॉलिश', en: 'Wood finish & polish', gu: 'વુડ ફિનિશ', icon: 'brush', cats: ['Wood finish and polish', 'Wood'] },
  ]),
  dept('prep', 'प्राइमर, पुट्टी', 'Primer & putty', 'પ્રાઇમર, પુટ્ટી', 'jar', [
    { key: 'primer', hi: 'प्राइमर', en: 'Primer', gu: 'પ્રાઇમર', icon: 'bucket', cats: ['Primer', 'Primer & putty'] },
    { key: 'putty', hi: 'पुट्टी, टेक्सचर', en: 'Putty & texture', gu: 'પુટ્ટી', icon: 'sack', cats: ['Putty and texture', 'Putty'] },
    { key: 'whitecement', hi: 'व्हाइट सीमेंट', en: 'White cement', gu: 'વ્હાઇટ સિમેન્ટ', icon: 'sack', cats: ['White cement'] },
  ]),
  dept('waterproof', 'वॉटरप्रूफ़िंग', 'Waterproofing', 'વોટરપ્રૂફિંગ', 'drop', [
    { key: 'waterproofing', hi: 'वॉटरप्रूफ़िंग', en: 'Waterproofing', gu: 'વોટરપ્રૂફિંગ', icon: 'drop', cats: ['Waterproofing'] },
  ]),
  dept('sundries', 'ब्रश, रोलर', 'Tools & sundries', 'બ્રશ, રોલર', 'brush', [
    { key: 'brushes', hi: 'ब्रश, रोलर', en: 'Brushes, rollers & tools', gu: 'બ્રશ, રોલર', icon: 'brush', cats: ['Brushes, rollers and tools', 'Tools'],
      kinds: [k('brush', 'ब्रश', 'Brushes', 'બ્રશ', /brush/i), k('roller', 'रोलर', 'Rollers', 'રોલર', /roller/i), k('tape', 'टेप', 'Tape', 'ટેપ', /tape/i), k('sandpaper', 'रेगमाल', 'Sandpaper', 'રેગમાલ', /sand ?paper|emery|regmal/i)] },
    { key: 'stainer', hi: 'स्टेनर, थिनर', en: 'Stainer & thinner', gu: 'સ્ટેનર, થિનર', icon: 'bottle', cats: ['Stainer and thinner'] },
    { key: 'adhesive', hi: 'फ़ेविकोल, सीलेंट', en: 'Adhesive & sealant', gu: 'ગુંદર, સીલન્ટ', icon: 'jar', cats: ['Adhesive and sealant', 'Adhesives', 'Adhesives & polish'] },
  ]),
]

const sqmm = [k('0.75', '0.75 mm²', '0.75 sq mm', '0.75 mm²', /0\.75 ?sq/i), k('1', '1 mm²', '1 sq mm', '1 mm²', /(^|[^.\d])1(\.0)? ?sq/i), k('1.5', '1.5 mm²', '1.5 sq mm', '1.5 mm²', /1\.5 ?sq/i),
  k('2.5', '2.5 mm²', '2.5 sq mm', '2.5 mm²', /2\.5 ?sq/i), k('4', '4 mm²', '4 sq mm', '4 mm²', /(^|[^.\d])4 ?sq/i), k('6', '6 mm²', '6 sq mm', '6 mm²', /(^|[^.\d])6 ?sq/i)]
export const ELECTRICAL: Department[] = [
  dept('wires', 'तार', 'Wires & cables', 'વાયર', 'bolt', [
    { key: 'housewire', hi: 'हाउस वायर', en: 'House wire', gu: 'હાઉસ વાયર', icon: 'bolt', cats: ['House wire', 'Wires'], kinds: sqmm },
    { key: 'flexible', hi: 'फ़्लेक्सिबल केबल', en: 'Flexible & multi-core', gu: 'ફ્લેક્સિબલ', icon: 'bolt', cats: ['Flexible and multi-core cable'] },
    { key: 'armoured', hi: 'आर्मर्ड केबल', en: 'Armoured & special cable', gu: 'આર્મર્ડ કેબલ', icon: 'bolt', cats: ['Armoured and special cable'] },
  ]),
  dept('switches', 'स्विच, सॉकेट', 'Switches & sockets', 'સ્વિચ, સોકેટ', 'switch', [
    { key: 'switch', hi: 'स्विच', en: 'Switches', gu: 'સ્વિચ', icon: 'switch', cats: ['Switches'], kinds: [k('6a', '6A', '6 A', '6A', /\b6 ?a\b/i), k('16a', '16A', '16 A', '16A', /\b16 ?a\b/i)] },
    { key: 'sockets', hi: 'सॉकेट, प्लग', en: 'Sockets, plugs & extensions', gu: 'સોકેટ, પ્લગ', icon: 'switch', cats: ['Sockets, plugs and extensions'] },
    { key: 'plates', hi: 'प्लेट, बॉक्स, रेगुलेटर', en: 'Plates, boxes & regulators', gu: 'પ્લેટ, બોક્સ', icon: 'box', cats: ['Modular plates, boxes and regulators'] },
  ]),
  dept('switchgear', 'MCB, DB', 'MCB, DB & switchgear', 'MCB, DB', 'shield', [
    { key: 'mcb', hi: 'MCB, RCCB', en: 'MCB, RCCB & isolators', gu: 'MCB, RCCB', icon: 'shield', cats: ['MCB, RCCB and isolators', 'Protection'],
      kinds: [k('sp', 'SP', 'SP', 'SP', /\bsp\b|single pole/i), k('dp', 'DP', 'DP', 'DP', /\bdp\b|double pole/i), k('tp', 'TP', 'TP', 'TP', /\btp\b|tpn|triple pole/i), k('rccb', 'RCCB', 'RCCB', 'RCCB', /rccb|elcb/i)] },
    { key: 'db', hi: 'डिस्ट्रीब्यूशन बोर्ड', en: 'Distribution boards', gu: 'DB', icon: 'box', cats: ['Distribution boards'] },
    { key: 'fuse', hi: 'फ़्यूज़, स्टेबलाइज़र', en: 'Fuses, stabilisers & surge', gu: 'ફ્યુઝ', icon: 'shield', cats: ['Fuses, stabilisers and surge'] },
    { key: 'meters', hi: 'मीटर, टेस्टर', en: 'Meters & testing tools', gu: 'મીટર, ટેસ્ટર', icon: 'wrench', cats: ['Meters and testing tools'] },
  ]),
  dept('lighting', 'लाइट', 'Lighting', 'લાઇટ', 'bulb', [
    { key: 'led', hi: 'LED बल्ब, ट्यूब', en: 'LED bulbs & tubes', gu: 'LED બલ્બ', icon: 'bulb', cats: ['LED bulbs and tubes', 'Lights'], kinds: [k('bulb', 'बल्ब', 'Bulbs', 'બલ્બ', /bulb|batti/i), k('tube', 'ट्यूब, बैटन', 'Tubes & battens', 'ટ્યુબ', /tube|batten/i)] },
    { key: 'panel', hi: 'सीलिंग, पैनल लाइट', en: 'Ceiling & panel lights', gu: 'પેનલ લાઇટ', icon: 'bulb', cats: ['Ceiling and panel lights'] },
    { key: 'outdoor', hi: 'बाहर की, सजावटी लाइट', en: 'Outdoor & decorative', gu: 'સજાવટી લાઇટ', icon: 'bulb', cats: ['Outdoor and decorative lights'] },
  ]),
  dept('fans', 'पंखे, गीज़र', 'Fans & appliances', 'પંખા, ગીઝર', 'fan', [
    { key: 'fans', hi: 'पंखे', en: 'Fans', gu: 'પંખા', icon: 'fan', cats: ['Fans'],
      kinds: [k('ceiling', 'सीलिंग', 'Ceiling', 'સીલિંગ', /ceiling/i), k('exhaust', 'एग्ज़ॉस्ट', 'Exhaust', 'એક્ઝોસ્ટ', /exhaust/i), k('wall', 'दीवार', 'Wall', 'દીવાલ', /wall/i), k('pedestal', 'पेडेस्टल, टेबल', 'Pedestal & table', 'ટેબલ', /pedestal|table/i)] },
    { key: 'geyser', hi: 'गीज़र, हीटर', en: 'Geysers & heaters', gu: 'ગીઝર, હીટર', icon: 'drop', cats: ['Geysers and heaters'] },
  ]),
  dept('accessories', 'पाइप, टेप, होल्डर', 'Conduits & accessories', 'પાઇપ, ટેપ', 'pipe', [
    { key: 'conduit', hi: 'कंड्यूट, केसिंग', en: 'Conduit & casing', gu: 'કન્ડ્યુઇટ', icon: 'pipe', cats: ['Conduit and casing', 'Fittings'] },
    { key: 'holders', hi: 'होल्डर, क्लिप, लग', en: 'Holders, clips & lugs', gu: 'હોલ્ડર', icon: 'box', cats: ['Holders, clips and lugs'] },
    { key: 'tapes', hi: 'टेप, स्लीव, टाई', en: 'Tapes, sleeves & ties', gu: 'ટેપ', icon: 'box', cats: ['Tapes, sleeves and ties'] },
  ]),
]

// The other trades (no master list yet): each tile takes items by the category the shop chose (`cats`) or, failing
// that, by words in the item's name (`kw`), so a shop that types its own items still gets them on the right tile.
export const SWEETS: Department[] = [
  dept('mithai', 'मिठाई', 'Sweets (mithai)', 'મીઠાઈ', 'candy', [
    { key: 'milk-sweets', hi: 'दूध की मिठाई', en: 'Milk sweets', gu: 'દૂધની મીઠાઈ', icon: 'candy', cats: ['Milk sweets'], kw: /barfi|burfi|peda|pedha|kalakand|rasgulla|rasmalai|gulab jamun|cham ?cham|sandesh|milk cake|बर्फी|पेड़ा|रसगुल्ला|रसमलाई|गुलाब जामुन/i },
    { key: 'dry-sweets', hi: 'सूखी मिठाई, लड्डू', en: 'Laddu & dry sweets', gu: 'લાડુ', icon: 'candy', cats: ['Laddu and dry sweets'], kw: /laddu|ladoo|soan|patisa|kaju katli|katli|mysore pak|chikki|gajak|लड्डू|काजू कतली|सोन पापड़ी|गजक/i },
    { key: 'fried-sweets', hi: 'जलेबी, घेवर', en: 'Jalebi, ghevar & halwa', gu: 'જલેબી', icon: 'candy', cats: ['Jalebi, ghevar and halwa'], kw: /jalebi|imarti|ghevar|halwa|malpua|balushahi|जलेबी|इमरती|घेवर|हलवा/i },
    { key: 'gift-box', hi: 'गिफ़्ट बॉक्स', en: 'Gift boxes', gu: 'ગિફ્ટ બોક્સ', icon: 'box', cats: ['Gift boxes'], kw: /gift|hamper|box/i },
  ]),
  dept('namkeen', 'नमकीन', 'Namkeen & snacks', 'નમકીન', 'chilli', [
    { key: 'namkeen', hi: 'नमकीन, मिक्सचर', en: 'Namkeen & mixture', gu: 'નમકીન', icon: 'chilli', cats: ['Namkeen'], kw: /namkeen|bhujia|sev|mixture|chivda|dalmoth|mathri|नमकीन|भुजिया|सेव/i },
    { key: 'fresh-snacks', hi: 'समोसा, कचौरी', en: 'Samosa, kachori & chaat', gu: 'સમોસા', icon: 'burger', cats: ['Fresh snacks'], kw: /samosa|kachori|dhokla|pakora|chaat|khaman|fafda|समोसा|कचौरी|ढोकला/i },
  ]),
  dept('bakery', 'बेकरी', 'Bakery & dry fruits', 'બેકરી', 'biscuit', [
    { key: 'cake', hi: 'केक, पेस्ट्री', en: 'Cakes & pastries', gu: 'કેક', icon: 'biscuit', cats: ['Cakes and pastries'], kw: /cake|pastry|muffin|brownie|केक/i },
    { key: 'cookies', hi: 'बिस्किट, रस्क', en: 'Cookies & rusk', gu: 'બિસ્કિટ', icon: 'biscuit', cats: ['Cookies and rusk'], kw: /cookie|biscuit|rusk|khari|toast|नानखटाई|nankhatai/i },
    { key: 'dryfruit', hi: 'ड्राई फ्रूट', en: 'Dry fruits', gu: 'ડ્રાય ફ્રૂટ', icon: 'nut', cats: ['Dry fruits'], kw: /kaju|badam|almond|cashew|pista|kishmish|raisin|walnut|akhrot|dry ?fruit|काजू|बादाम/i },
  ]),
  dept('drinks', 'ठंडा, शरबत', 'Drinks & ice cream', 'ઠંડા પીણાં', 'cup', [
    { key: 'lassi', hi: 'लस्सी, शरबत', en: 'Lassi, shake & sharbat', gu: 'લસ્સી', icon: 'cup', cats: ['Lassi and drinks'], kw: /lassi|shake|sharbat|thandai|chaas|लस्सी|शरबत/i },
    { key: 'icecream', hi: 'आइसक्रीम, कुल्फ़ी', en: 'Ice cream & kulfi', gu: 'આઇસક્રીમ', icon: 'cup', cats: ['Ice cream and kulfi'], kw: /ice ?cream|kulfi|falooda|कुल्फी/i },
  ]),
]

export const DAIRY: Department[] = [
  dept('milk', 'दूध', 'Milk', 'દૂધ', 'milk', [
    { key: 'loose-milk', hi: 'खुला दूध', en: 'Loose milk', gu: 'છૂટું દૂધ', icon: 'milk', cats: ['Loose milk'], kw: /loose|cow milk|buffalo|bhains|gay ?ka|खुला|भैंस|गाय/i },
    { key: 'packet-milk', hi: 'पैकेट दूध', en: 'Packet milk', gu: 'પેકેટ દૂધ', icon: 'milk', cats: ['Packet milk'], kw: /toned|full cream|double toned|amul|mother dairy|packet|pouch|tetra/i },
  ]),
  dept('curd', 'दही, छाछ', 'Curd, paneer & cream', 'દહીં, પનીર', 'bowl', [
    { key: 'curd', hi: 'दही, छाछ, लस्सी', en: 'Curd, chaas & lassi', gu: 'દહીં, છાશ', icon: 'bowl', cats: ['Curd and buttermilk'], kw: /curd|dahi|yogurt|chaas|chhach|buttermilk|lassi|shrikhand|दही|छाछ|लस्सी/i },
    { key: 'paneer', hi: 'पनीर, खोया', en: 'Paneer & khoya', gu: 'પનીર, માવો', icon: 'bowl', cats: ['Paneer and khoya'], kw: /paneer|khoya|khoa|mawa|chhena|पनीर|खोया|मावा/i },
    { key: 'cream', hi: 'मलाई, क्रीम', en: 'Malai & cream', gu: 'મલાઈ', icon: 'bowl', cats: ['Cream'], kw: /malai|cream|मलाई/i },
  ]),
  dept('ghee', 'घी, मक्खन', 'Ghee & butter', 'ઘી, માખણ', 'jar', [
    { key: 'ghee', hi: 'घी', en: 'Ghee', gu: 'ઘી', icon: 'jar', cats: ['Ghee'], kw: /ghee|घी/i },
    { key: 'butter', hi: 'मक्खन, चीज़', en: 'Butter & cheese', gu: 'માખણ, ચીઝ', icon: 'jar', cats: ['Butter and cheese'], kw: /butter|makhan|cheese|मक्खन|चीज़/i },
  ]),
  dept('dairy-more', 'और सामान', 'Sweets, eggs & more', 'બીજું', 'box', [
    { key: 'dairy-sweets', hi: 'मिठाई, आइसक्रीम', en: 'Sweets & ice cream', gu: 'મીઠાઈ', icon: 'candy', cats: ['Dairy sweets'], kw: /peda|kalakand|rabri|basundi|kulfi|ice ?cream|rasgulla|पेड़ा|रबड़ी/i },
    { key: 'eggs-bread', hi: 'अंडे, ब्रेड', en: 'Eggs & bread', gu: 'ઈંડા, બ્રેડ', icon: 'box', cats: ['Eggs and bread'], kw: /egg|anda|bread|pav|bun|अंडा|ब्रेड/i },
  ]),
]

export const TOYS: Department[] = [
  dept('toys', 'खिलौने', 'Toys', 'રમકડાં', 'baby', [
    { key: 'baby-toys', hi: 'छोटे बच्चों के', en: 'Baby & toddler toys', gu: 'નાના બાળકોના', icon: 'baby', cats: ['Baby toys'], kw: /rattle|teether|baby|toddler|soft toy|teddy|झुनझुना/i },
    { key: 'cars', hi: 'गाड़ी, रिमोट', en: 'Cars & remote toys', gu: 'ગાડી', icon: 'box', cats: ['Cars and remote toys'], kw: /car|truck|bike|train|remote|rc |helicopter|drone|गाड़ी/i },
    { key: 'dolls', hi: 'गुड़िया, किचन सेट', en: 'Dolls & play sets', gu: 'ઢીંગલી', icon: 'heart', cats: ['Dolls and play sets'], kw: /doll|barbie|kitchen set|doctor set|tea set|गुड़िया/i },
    { key: 'outdoor', hi: 'बैट, बॉल, साइकिल', en: 'Outdoor & sports', gu: 'રમતગમત', icon: 'star', cats: ['Outdoor and sports'], kw: /bat|ball|cycle|skate|badminton|racket|football|cricket|kite|पतंग|बैट/i },
  ]),
  dept('games', 'गेम, पज़ल', 'Games & learning', 'ગેમ', 'star', [
    { key: 'board', hi: 'बोर्ड गेम, पज़ल', en: 'Board games & puzzles', gu: 'બોર્ડ ગેમ', icon: 'box', cats: ['Board games and puzzles'], kw: /ludo|carrom|chess|puzzle|board game|monopoly|cards|uno|लूडो|कैरम|शतरंज/i },
    { key: 'learning', hi: 'सीखने वाले खिलौने', en: 'Learning & craft', gu: 'શીખવાના', icon: 'star', cats: ['Learning and craft'], kw: /learning|block|lego|clay|craft|colour|crayon|abacus|alphabet/i },
  ]),
  dept('school', 'स्टेशनरी, गिफ़्ट', 'Stationery & gifts', 'સ્ટેશનરી', 'brush', [
    { key: 'stationery', hi: 'स्टेशनरी, बैग', en: 'Stationery & school bags', gu: 'સ્ટેશનરી', icon: 'brush', cats: ['Stationery'], kw: /pen|pencil|notebook|copy|eraser|sharpener|geometry|school bag|tiffin|bottle|कॉपी|पेंसिल/i },
    { key: 'party', hi: 'पार्टी, गिफ़्ट', en: 'Party & gifts', gu: 'પાર્ટી', icon: 'star', cats: ['Party and gifts'], kw: /balloon|party|gift|wrap|candle|birthday|गुब्बारा/i },
  ]),
]

export const JEWELLERY: Department[] = [
  dept('gold', 'सोना', 'Gold', 'સોનું', 'ring', [
    { key: 'gold-ring', hi: 'अंगूठी, बाली', en: 'Rings & earrings', gu: 'વીંટી, બુટ્ટી', icon: 'ring', cats: ['Gold rings and earrings'], kw: /gold.*(ring|earring|bali|tops|jhumk)|(ring|earring|bali|tops|jhumk).*gold|सोने की अंगूठी/i },
    { key: 'gold-chain', hi: 'चेन, हार, मंगलसूत्र', en: 'Chains, necklaces & mangalsutra', gu: 'ચેન, હાર', icon: 'ring', cats: ['Gold chains and necklaces'], kw: /gold.*(chain|necklace|haar|mangalsutra|pendant)|(chain|necklace|haar|mangalsutra|pendant).*gold/i },
    { key: 'gold-bangle', hi: 'चूड़ी, कड़ा', en: 'Bangles & kada', gu: 'બંગડી', icon: 'ring', cats: ['Gold bangles'], kw: /gold.*(bangle|kada|bracelet)|(bangle|kada|bracelet).*gold/i },
    { key: 'coins', hi: 'सिक्के, बिस्किट', en: 'Coins & bars', gu: 'સિક્કા', icon: 'star', cats: ['Coins and bars'], kw: /coin|bar|biscuit|सिक्का/i },
  ]),
  dept('silver', 'चाँदी', 'Silver', 'ચાંદી', 'ring', [
    { key: 'silver-wear', hi: 'पायल, बिछिया', en: 'Payal, bichhiya & rings', gu: 'પાયલ', icon: 'ring', cats: ['Silver ornaments'], kw: /payal|anklet|bichh|toe ring|silver ring|चाँदी|पायल|बिछिया/i },
    { key: 'silver-ware', hi: 'बर्तन, पूजा', en: 'Utensils & pooja items', gu: 'વાસણ', icon: 'bowl', cats: ['Silver utensils and pooja'], kw: /glass|katori|plate|thali|spoon|diya|idol|murti|pooja|लोटा|दीया/i },
  ]),
  dept('stones', 'हीरा, रत्न', 'Diamond & gemstones', 'હીરા, રત્ન', 'star', [
    { key: 'diamond', hi: 'हीरे के गहने', en: 'Diamond jewellery', gu: 'હીરાના દાગીના', icon: 'star', cats: ['Diamond jewellery'], kw: /diamond|solitaire|हीरा/i },
    { key: 'gems', hi: 'रत्न, नग', en: 'Gemstones', gu: 'રત્ન', icon: 'star', cats: ['Gemstones'], kw: /ruby|emerald|sapphire|pukhraj|neelam|panna|moti|pearl|gem|रत्न|मोती/i },
  ]),
  dept('j-other', 'आर्टिफ़िशियल, सेवा', 'Artificial & services', 'આર્ટિફિશિયલ', 'box', [
    { key: 'artificial', hi: 'आर्टिफ़िशियल ज्वेलरी', en: 'Artificial jewellery', gu: 'આર્ટિફિશિયલ', icon: 'ring', cats: ['Artificial jewellery'], kw: /artificial|imitation|oxidised|one gram|fashion/i },
    { key: 'j-service', hi: 'रिपेयर, पॉलिश', en: 'Repair & polish', gu: 'રિપેર', icon: 'wrench', cats: ['Repair and polish'], kw: /repair|polish|making|resize|soldering|रिपेयर|पॉलिश/i },
  ]),
]

export const WATER: Department[] = [
  dept('water', 'पानी', 'Drinking water', 'પાણી', 'drop', [
    { key: 'jar', hi: '20 लीटर जार', en: '20 L jars & cans', gu: '20 લિટર જાર', icon: 'bucket', cats: ['Water jars'], kw: /20 ?l|jar|can|bubble|campa|जार|कैन/i },
    { key: 'bottle', hi: 'बोतल', en: 'Bottles', gu: 'બોટલ', icon: 'bottle', cats: ['Water bottles'], kw: /bottle|ml|1 ?l|2 ?l|बोतल/i },
    { key: 'pouch', hi: 'पाउच, गिलास', en: 'Pouches & cups', gu: 'પાઉચ', icon: 'cup', cats: ['Water pouches'], kw: /pouch|packet|glass|cup|पाउच/i },
  ]),
  dept('water-more', 'डिस्पेंसर, सेवा', 'Dispensers & service', 'ડિસ્પેન્સર', 'wrench', [
    { key: 'dispenser', hi: 'डिस्पेंसर, स्टैंड', en: 'Dispensers & stands', gu: 'ડિસ્પેન્સર', icon: 'box', cats: ['Dispensers'], kw: /dispenser|stand|pump|tap|डिस्पेंसर/i },
    { key: 'water-service', hi: 'डिलीवरी, जमा', en: 'Delivery & deposit', gu: 'ડિલિવરી', icon: 'home', cats: ['Water service'], kw: /delivery|deposit|security|refill|डिलीवरी|जमा/i },
  ]),
]

export const WOODWORK: Department[] = [
  dept('furniture', 'फ़र्नीचर', 'Furniture', 'ફર્નિચર', 'home', [
    { key: 'beds', hi: 'बेड, दीवान', en: 'Beds & diwan', gu: 'બેડ', icon: 'home', cats: ['Beds'], kw: /bed|diwan|cot|palang|बेड|पलंग|दीवान/i },
    { key: 'sofa', hi: 'सोफ़ा, कुर्सी', en: 'Sofas & chairs', gu: 'સોફા', icon: 'home', cats: ['Sofas and chairs'], kw: /sofa|chair|stool|kursi|सोफा|कुर्सी/i },
    { key: 'tables', hi: 'टेबल', en: 'Tables', gu: 'ટેબલ', icon: 'home', cats: ['Tables'], kw: /table|desk|टेबल|मेज़/i },
    { key: 'storage', hi: 'अलमारी, शेल्फ़', en: 'Almirah, wardrobe & shelves', gu: 'કબાટ', icon: 'box', cats: ['Storage'], kw: /almirah|wardrobe|cupboard|shelf|rack|cabinet|showcase|अलमारी/i },
  ]),
  dept('doors', 'दरवाज़े, खिड़की', 'Doors & windows', 'દરવાજા', 'lock', [
    { key: 'door', hi: 'दरवाज़े, चौखट', en: 'Doors & frames', gu: 'દરવાજા', icon: 'lock', cats: ['Doors'], kw: /door|chaukhat|frame|दरवाज़ा|चौखट/i },
    { key: 'window', hi: 'खिड़की, जाली', en: 'Windows & grills', gu: 'બારી', icon: 'home', cats: ['Windows'], kw: /window|khidki|jali|grill|खिड़की/i },
    { key: 'kitchen', hi: 'मॉड्यूलर किचन', en: 'Modular kitchen', gu: 'કિચન', icon: 'home', cats: ['Modular kitchen'], kw: /kitchen|modular|किचन/i },
  ]),
  dept('wood', 'लकड़ी, प्लाई', 'Wood, ply & board', 'લાકડું, પ્લાય', 'box', [
    { key: 'ply', hi: 'प्लाई, बोर्ड', en: 'Plywood & boards', gu: 'પ્લાય', icon: 'box', cats: ['Plywood and boards'], kw: /ply|mdf|hdf|particle|block ?board|board|प्लाई/i },
    { key: 'laminate', hi: 'लैमिनेट, विनियर', en: 'Laminate & veneer', gu: 'લેમિનેટ', icon: 'box', cats: ['Laminate and veneer'], kw: /laminate|sunmica|veneer|edge ?band|सनमाइका/i },
    { key: 'timber', hi: 'लकड़ी', en: 'Timber', gu: 'લાકડું', icon: 'box', cats: ['Timber'], kw: /teak|sagwan|sheesham|timber|wood|lakdi|लकड़ी|सागवान/i },
  ]),
  dept('wood-hardware', 'हार्डवेयर, पॉलिश', 'Fittings, polish & labour', 'ફિટિંગ', 'screw', [
    { key: 'fittings', hi: 'कब्ज़े, हैंडल', en: 'Hinges, handles & channels', gu: 'મિજાગરા', icon: 'screw', cats: ['Furniture fittings'], kw: /hinge|handle|channel|knob|lock|screw|nail|kabza|कब्ज़ा|हैंडल/i },
    { key: 'polish', hi: 'पॉलिश, फ़ेविकोल', en: 'Polish & adhesive', gu: 'પોલિશ', icon: 'brush', cats: ['Polish and adhesive'], kw: /polish|fevicol|adhesive|glue|varnish|melamine|pu |पॉलिश/i },
    { key: 'labour', hi: 'कारीगरी, फ़िटिंग', en: 'Labour & fitting', gu: 'મજૂરી', icon: 'wrench', cats: ['Labour'], kw: /labour|labor|fitting charge|making|majdoori|मज़दूरी|कारीगरी/i },
  ]),
]

export const RESTAURANT: Department[] = [
  dept('starters', 'स्टार्टर, चाट', 'Starters & snacks', 'સ્ટાર્ટર', 'burger', [
    { key: 'veg-starter', hi: 'वेज स्टार्टर', en: 'Veg starters', gu: 'વેજ સ્ટાર્ટર', icon: 'leaf', cats: ['Veg starters'], kw: /paneer tikka|manchurian|spring roll|crispy|veg.*starter|chilli paneer|hara bhara|soup/i },
    { key: 'nonveg-starter', hi: 'नॉन-वेज स्टार्टर', en: 'Non-veg starters', gu: 'નોન-વેજ', icon: 'chilli', cats: ['Non-veg starters'], kw: /chicken|mutton|fish|prawn|egg|kebab|tikka|tandoori|seekh/i },
    { key: 'fast', hi: 'फ़ास्ट फ़ूड', en: 'Fast food', gu: 'ફાસ્ટ ફૂડ', icon: 'burger', cats: ['Fast food'], kw: /burger|pizza|sandwich|fries|momo|noodle|chowmein|pasta|roll|frankie|pav bhaji|vada pav/i },
  ]),
  dept('main', 'मेन कोर्स', 'Main course', 'મેઈન કોર્સ', 'bowl', [
    { key: 'curry', hi: 'सब्ज़ी, दाल', en: 'Curries & dal', gu: 'શાક, દાળ', icon: 'bowl', cats: ['Curries and dal'], kw: /dal|paneer|sabzi|kofta|masala|curry|korma|butter|kadai|palak|दाल|सब्ज़ी/i },
    { key: 'rice', hi: 'चावल, बिरयानी', en: 'Rice & biryani', gu: 'ભાત, બિરયાની', icon: 'bowl', cats: ['Rice and biryani'], kw: /rice|biryani|pulao|khichdi|fried rice|jeera rice|चावल|बिरयानी/i },
    { key: 'breads', hi: 'रोटी, नान', en: 'Roti, naan & paratha', gu: 'રોટલી', icon: 'biscuit', cats: ['Breads'], kw: /roti|naan|paratha|kulcha|puri|chapati|bhatura|रोटी|नान|पराठा/i },
    { key: 'thali', hi: 'थाली, कॉम्बो', en: 'Thali & combos', gu: 'થાળી', icon: 'bowl', cats: ['Thali and combos'], kw: /thali|combo|meal|platter|थाली/i },
    { key: 'party', hi: 'पार्टी ऑर्डर', en: 'Party orders', gu: 'પાર્ટી ઓર્ડર', icon: 'star', cats: ['Party orders'], kw: /party|birthday|cake|decoration|catering/i },
    { key: 'south', hi: 'डोसा, इडली', en: 'South Indian', gu: 'ઢોસા', icon: 'bowl', cats: ['South Indian'], kw: /dosa|idli|vada|uttapam|sambar|डोसा|इडली/i },
  ]),
  dept('r-drinks', 'चाय, ठंडा, मीठा', 'Drinks & desserts', 'પીણાં, મીઠાઈ', 'cup', [
    { key: 'hot', hi: 'चाय, कॉफ़ी', en: 'Tea & coffee', gu: 'ચા, કોફી', icon: 'cup', cats: ['Tea and coffee'], kw: /tea|chai|coffee|चाय|कॉफी/i },
    { key: 'cold', hi: 'ठंडा, जूस', en: 'Cold drinks & juice', gu: 'ઠંડા પીણાં', icon: 'soda', cats: ['Cold drinks'], kw: /juice|cold drink|soda|lassi|shake|mojito|lemonade|water|cola|nimbu/i },
    { key: 'dessert', hi: 'मीठा', en: 'Desserts', gu: 'મીઠાઈ', icon: 'candy', cats: ['Desserts'], kw: /ice ?cream|gulab jamun|kheer|halwa|brownie|kulfi|rasmalai|dessert|खीर/i },
  ]),
]

export const BANQUET: Department[] = [
  dept('venue', 'हॉल, लॉन', 'Halls & lawns', 'હોલ', 'home', [
    { key: 'hall', hi: 'हॉल बुकिंग', en: 'Hall & lawn booking', gu: 'હોલ બુકિંગ', icon: 'home', cats: ['Hall booking'], kw: /hall|lawn|venue|garden|terrace|हॉल|लॉन/i },
    { key: 'rooms-b', hi: 'कमरे', en: 'Rooms for guests', gu: 'રૂમ', icon: 'moon', cats: ['Guest rooms'], kw: /room|suite|कमरा/i },
  ]),
  dept('catering', 'खाना', 'Catering', 'કેટરિંગ', 'bowl', [
    { key: 'plate', hi: 'प्लेट, मेन्यू', en: 'Per-plate menus', gu: 'પ્લેટ', icon: 'bowl', cats: ['Per-plate menu'], kw: /plate|menu|veg|non-veg|buffet|प्लेट/i },
    { key: 'snack-counter', hi: 'चाट, काउंटर', en: 'Counters & snacks', gu: 'કાઉન્ટર', icon: 'burger', cats: ['Food counters'], kw: /counter|chaat|live|snack|welcome drink|mocktail/i },
  ]),
  dept('decor', 'सजावट, साउंड', 'Decor, sound & light', 'સજાવટ', 'lamp', [
    { key: 'decoration', hi: 'सजावट, फूल', en: 'Decoration & flowers', gu: 'સજાવટ', icon: 'star', cats: ['Decoration'], kw: /decor|flower|stage|mandap|entry|सजावट|फूल/i },
    { key: 'dj', hi: 'DJ, लाइट', en: 'DJ, sound & lights', gu: 'DJ', icon: 'bulb', cats: ['DJ and lights'], kw: /dj|sound|light|band|music|लाइट/i },
  ]),
  dept('b-extra', 'और सेवाएँ', 'Packages & extras', 'પેકેજ', 'box', [
    { key: 'package', hi: 'पैकेज', en: 'Packages', gu: 'પેકેજ', icon: 'box', cats: ['Packages'], kw: /package|पैकेज/i },
    { key: 'b-charges', hi: 'बिजली, सफ़ाई, जमा', en: 'Power, cleaning & deposit', gu: 'ચાર્જ', icon: 'bolt', cats: ['Extra charges'], kw: /generator|electric|cleaning|deposit|security|extra hour|charge|जमा|सफाई/i },
  ]),
]

export const LODGE: Department[] = [
  dept('rooms', 'कमरे', 'Rooms', 'રૂમ', 'moon', [
    { key: 'ac', hi: 'AC कमरा', en: 'AC rooms', gu: 'AC રૂમ', icon: 'moon', cats: ['AC rooms'], kw: /\bac\b|a\.c|deluxe|suite/i },
    { key: 'non-ac', hi: 'नॉन-AC कमरा', en: 'Non-AC rooms', gu: 'નોન-AC', icon: 'moon', cats: ['Non-AC rooms'], kw: /non[- ]?ac|standard|single|double|room|कमरा/i },
    { key: 'dorm', hi: 'डॉरमेट्री, बेड', en: 'Dormitory & extra bed', gu: 'ડોરમેટરી', icon: 'home', cats: ['Dormitory and extra bed'], kw: /dorm|bed|mattress|बिस्तर/i },
  ]),
  dept('l-food', 'खाना, चाय', 'Food & drinks', 'ભોજન', 'cup', [
    { key: 'meals', hi: 'खाना, नाश्ता', en: 'Meals & breakfast', gu: 'ભોજન', icon: 'bowl', cats: ['Meals'], kw: /breakfast|lunch|dinner|meal|thali|नाश्ता|खाना/i },
    { key: 'l-drinks', hi: 'चाय, पानी', en: 'Tea, water & cold drinks', gu: 'ચા, પાણી', icon: 'cup', cats: ['Drinks'], kw: /tea|coffee|water|cold drink|chai|चाय|पानी/i },
  ]),
  dept('l-services', 'सेवाएँ', 'Services', 'સેવાઓ', 'wrench', [
    { key: 'laundry', hi: 'कपड़े धुलाई', en: 'Laundry', gu: 'લોન્ડ્રી', icon: 'soap', cats: ['Laundry'], kw: /laundry|wash|iron|press|धुलाई|प्रेस/i },
    { key: 'travel', hi: 'गाड़ी, पार्किंग', en: 'Taxi & parking', gu: 'ટેક્સી', icon: 'box', cats: ['Taxi and parking'], kw: /taxi|cab|parking|pickup|drop|गाड़ी|पार्किंग/i },
    { key: 'l-charges', hi: 'लेट चेकआउट, जमा', en: 'Late checkout & deposit', gu: 'ચાર્જ', icon: 'lock', cats: ['Room charges'], kw: /late|early|checkout|check-in|deposit|extra person|जमा/i },
  ]),
]

export const SALES_SERVICE: Department[] = [
  dept('products', 'सामान', 'Products', 'સામાન', 'box', [
    { key: 'mobile', hi: 'मोबाइल, एक्सेसरी', en: 'Mobiles & accessories', gu: 'મોબાઇલ', icon: 'switch', cats: ['Mobiles and accessories'], kw: /mobile|phone|charger|cable|earphone|headphone|cover|screen guard|tempered|power ?bank|मोबाइल/i },
    { key: 'appliance', hi: 'घरेलू उपकरण', en: 'Home appliances', gu: 'ઘર ઉપકરણ', icon: 'fan', cats: ['Home appliances'], kw: /tv|fridge|washing|cooler|mixer|iron|ac\b|inverter|battery|microwave|purifier|ro\b/i },
    { key: 'computer', hi: 'कंप्यूटर, प्रिंटर', en: 'Computers & printers', gu: 'કમ્પ્યુટર', icon: 'switch', cats: ['Computers and printers'], kw: /laptop|computer|printer|keyboard|mouse|monitor|pen ?drive|cartridge|toner|ssd|router/i },
    { key: 'pumps', hi: 'पंप, मोटर, सोलर', en: 'Pumps, motors & solar', gu: 'પંપ, મોટર, સોલર', icon: 'drop', cats: ['Pumps, motors and solar'], kw: /pump|submersible|monoblock|motor|solar|panel|starter/i },
    { key: 'vehicle', hi: 'गाड़ी के पुर्ज़े', en: 'Vehicle parts', gu: 'વાહન', icon: 'wrench', cats: ['Vehicle parts'], kw: /tyre|tube|engine oil|brake|clutch|chain|spark plug|helmet|bike|scooter|car/i },
  ]),
  dept('spares', 'पुर्ज़े', 'Spare parts', 'સ્પેર પાર્ટ', 'screw', [
    { key: 'spare', hi: 'स्पेयर पार्ट', en: 'Spare parts', gu: 'સ્પેર', icon: 'screw', cats: ['Spare parts'], kw: /spare|part|display|battery|motor|board|pcb|filter|compressor|gas|पुर्ज़ा/i },
    { key: 'consumable', hi: 'तेल, फ़िल्टर', en: 'Oils & consumables', gu: 'તેલ, ફિલ્ટર', icon: 'drop', cats: ['Consumables'], kw: /oil|grease|coolant|filter|gas|refill/i },
  ]),
  dept('service', 'रिपेयर, सर्विस', 'Repair & service', 'રિપેર', 'wrench', [
    { key: 'repair', hi: 'रिपेयर', en: 'Repair charges', gu: 'રિપેર', icon: 'wrench', cats: ['Repair charges'], kw: /repair|fix|replace|रिपेयर/i },
    { key: 'service-visit', hi: 'सर्विस, विज़िट', en: 'Service & visit', gu: 'સર્વિસ', icon: 'wrench', cats: ['Service charges'], kw: /service|visit|install|installation|labour|checking|सर्विस/i },
    { key: 'amc', hi: 'AMC, वारंटी', en: 'AMC & warranty', gu: 'AMC', icon: 'shield', cats: ['AMC and warranty'], kw: /amc|warranty|extended|contract|वारंटी/i },
  ]),
]

// Farm machinery dealer: implements by job (tillage, sowing, protection, irrigation, harvest), haulage and small machines,
// spares, oil, hand tools and workshop labour. Sizes split into kind chips by width, tynes or discs.
const widths = [k('4-5ft', '4–5 फ़ुट', '4–5 ft', '4–5 ફૂટ', /\b[45] ?ft/i), k('6ft', '6 फ़ुट', '6 ft', '6 ફૂટ', /\b6 ?ft/i), k('7-8ft', '7–8 फ़ुट', '7–8 ft', '7–8 ફૂટ', /\b[78] ?ft/i)]
export const AGRI: Department[] = [
  dept('tillage', 'जुताई', 'Tillage & soil', 'ખેડ', 'wrench', [
    { key: 'ploughs', hi: 'हल', en: 'Ploughs', gu: 'હળ', icon: 'wrench', cats: ['Ploughs'], kw: /plough|plow|subsoiler|ridger|हल/i,
      kinds: [k('mb', 'एमबी हल', 'MB plough', 'એમબી હળ', /\bmb\b|mould ?board/i), k('disc', 'डिस्क हल', 'Disc plough', 'ડિસ્ક હળ', /disc/i), k('deep', 'सबसॉयलर, चिज़ल', 'Subsoiler & chisel', 'સબસોઇલર', /subsoil|chisel/i)] },
    { key: 'rotavators', hi: 'रोटावेटर', en: 'Rotavators', gu: 'રોટાવેટર', icon: 'wrench', cats: ['Rotavators'], kw: /rotavator|rotary tiller|puddler|रोटावेटर/i, kinds: widths },
    { key: 'cultivators', hi: 'कल्टीवेटर', en: 'Cultivators', gu: 'કલ્ટીવેટર', icon: 'wrench', cats: ['Cultivators'], kw: /cultivator|कल्टीवेटर|tiller(?! blade)/i,
      kinds: [k('9', '9 फाली', '9 tyne', '9 ફાળ', /\b9 ?tyne/i), k('11', '11 फाली', '11 tyne', '11 ફાળ', /\b11 ?tyne/i), k('13', '13 फाली', '13 tyne', '13 ફાળ', /\b13 ?tyne/i)] },
    { key: 'harrows', hi: 'हैरो', en: 'Harrows', gu: 'હેરો', icon: 'wrench', cats: ['Harrows'], kw: /harrow|हैरो/i },
    { key: 'levellers', hi: 'पटेला, लेज़र लेवलर', en: 'Levellers & laser', gu: 'લેવલર', icon: 'wrench', cats: ['Levellers'], kw: /leveller|leveler|patela|पटेला|bund/i },
  ]),
  dept('sowing', 'बुवाई', 'Sowing & planting', 'વાવણી', 'leaf', [
    { key: 'drills', hi: 'सीड ड्रिल, प्लांटर', en: 'Seed drills & planters', gu: 'સીડ ડ્રિલ', icon: 'leaf', cats: ['Seed drills and planters'], kw: /seed ?drill|planter|happy seeder|super seeder|zero till/i },
    { key: 'transplanters', hi: 'धान रोपाई मशीन', en: 'Transplanters', gu: 'રોપણી મશીન', icon: 'leaf', cats: ['Transplanters'], kw: /transplanter|रोपाई/i },
  ]),
  dept('protect-water', 'स्प्रे, सिंचाई', 'Spraying & irrigation', 'છંટકાવ, સિંચાઈ', 'spray', [
    { key: 'sprayers', hi: 'स्प्रेयर', en: 'Sprayers', gu: 'સ્પ્રેયર', icon: 'spray', cats: ['Sprayers'], kw: /sprayer|mist blower|drone|स्प्रेयर/i },
    { key: 'pumps-engines', hi: 'पंप, डीज़ल इंजन', en: 'Pumps & engines', gu: 'પંપ, એન્જિન', icon: 'drop', cats: ['Pumps and engines'], kw: /engine|pump ?set|water pump/i },
    { key: 'drip', hi: 'ड्रिप, स्प्रिंकलर', en: 'Drip & sprinkler', gu: 'ડ્રિપ, સ્પ્રિંકલર', icon: 'drop', cats: ['Drip and sprinkler'], kw: /drip|sprinkler|rain gun|lay ?flat/i },
  ]),
  dept('harvest', 'कटाई, थ्रेशर', 'Harvest & post-harvest', 'કાપણી', 'sack', [
    { key: 'reapers', hi: 'रीपर, खुदाई मशीन', en: 'Reapers & diggers', gu: 'રીપર', icon: 'sack', cats: ['Reapers and harvesters'], kw: /reaper|harvester|digger/i },
    { key: 'threshers', hi: 'थ्रेशर, शेलर', en: 'Threshers & shellers', gu: 'થ્રેશર', icon: 'sack', cats: ['Threshers and shellers'], kw: /thresher|sheller|decorticator|थ्रेशर/i },
    { key: 'chaff', hi: 'कुट्टी, बेलर, मल्चर', en: 'Chaff cutters, balers & mulchers', gu: 'કુટ્ટી, બેલર', icon: 'sack', cats: ['Chaff cutters and balers'], kw: /chaff|kutti|कुट्टी|baler|mulcher|slasher|shrub/i },
  ]),
  dept('haulage', 'ट्रॉली, छोटी मशीनें', 'Trolleys & small machines', 'ટ્રોલી, નાના મશીન', 'box', [
    { key: 'trolleys', hi: 'ट्रॉली, टैंकर', en: 'Trolleys & tankers', gu: 'ટ્રોલી', icon: 'box', cats: ['Trolleys'], kw: /trolley|tanker|ट्रॉली/i },
    { key: 'power-tillers', hi: 'पावर टिलर, वीडर', en: 'Power tillers & weeders', gu: 'પાવર ટિલર', icon: 'wrench', cats: ['Power tillers and weeders'], kw: /power tiller|weeder|brush cutter|auger/i },
  ]),
  dept('spares', 'पुर्ज़े', 'Spare parts', 'સ્પેર પાર્ટ્સ', 'screw', [
    { key: 'blades', hi: 'ब्लेड, फाली', en: 'Blades & tines', gu: 'બ્લેડ', icon: 'screw', cats: ['Blades and tines'], kw: /blade|tyne|tine|shovel|फाली/i },
    { key: 'discs', hi: 'डिस्क, फाल', en: 'Discs & shares', gu: 'ડિસ્ક', icon: 'screw', cats: ['Discs and shares'], kw: /\bdisc\b(?!.*(plough|harrow) \d)|share|mould board/i },
    { key: 'gearbox', hi: 'गियरबॉक्स, बेयरिंग', en: 'Gearbox & bearings', gu: 'ગિયરબોક્સ', icon: 'screw', cats: ['Gearbox and bearings'], kw: /gear(box| set)|bearing|oil seal|बेयरिंग/i },
    { key: 'pto', hi: 'PTO, बेल्ट, चेन', en: 'PTO, belts & chains', gu: 'PTO, બેલ્ટ', icon: 'screw', cats: ['Belts, chains and PTO'], kw: /pto|belt|chain|sprocket|shear bolt|link pin/i },
  ]),
  dept('agri-service', 'तेल, औज़ार, सर्विस', 'Oil, tools & service', 'તેલ, સાધન, સર્વિસ', 'wrench', [
    { key: 'oils', hi: 'गियर ऑयल, ग्रीस', en: 'Oils & grease', gu: 'ઓઇલ, ગ્રીસ', icon: 'drop', cats: ['Oils and lubricants'], kw: /oil|grease|ग्रीस/i },
    { key: 'hand-tools', hi: 'फावड़ा, खुरपी, हँसिया', en: 'Hand tools', gu: 'હાથ સાધનો', icon: 'wrench', cats: ['Hand tools'], kw: /spade|phawda|sickle|khurpi|hoe|kudal|secateur|फावड़ा|खुरपी/i },
    { key: 'agri-repair', hi: 'सर्विस, रिपेयर', en: 'Service & repair', gu: 'સર્વિસ, રિપેર', icon: 'wrench', cats: ['Service and repair'], kw: /service|repair|labour|welding|calibration|visit/i },
  ]),
]

// Cleaning and hygiene distributor (Diversey and others): chemicals by use, dispensers and tools, machines, service.
export const HYGIENE: Department[] = [
  dept('chemicals', 'सफ़ाई केमिकल', 'Cleaning chemicals', 'સફાઈ કેમિકલ', 'spray', [
    { key: 'floor', hi: 'फ़र्श, सतह', en: 'Floor & surface', gu: 'ફ્લોર, સપાટી', icon: 'spray', cats: ['Floor care', 'Surface and glass'], kw: /floor|surface|glass|hard ?surface|फ़्लोर/i },
    { key: 'washroom', hi: 'टॉयलेट, वॉशरूम', en: 'Toilet & washroom', gu: 'ટોઇલેટ', icon: 'spray', cats: ['Washroom care'], kw: /toilet|washroom|urinal|bathroom|टॉयलेट/i },
    { key: 'kitchen', hi: 'किचन, बर्तन', en: 'Kitchen & dishwash', gu: 'રસોડું', icon: 'drop', cats: ['Kitchen care'], kw: /kitchen|dish|degreas|oven|बर्तन/i },
    { key: 'laundry', hi: 'लॉन्ड्री', en: 'Laundry', gu: 'લોન્ડ્રી', icon: 'drop', cats: ['Laundry'], kw: /laundry|detergent|softener|bleach|stain/i },
    { key: 'hand', hi: 'हैंड वॉश, सैनिटाइज़र', en: 'Hand wash & sanitizer', gu: 'હેન્ડ વોશ', icon: 'drop', cats: ['Hand care'], kw: /hand ?wash|sanitiz|soap/i },
    { key: 'disinfect', hi: 'कीटाणुनाशक, फ्रेशनर', en: 'Disinfectant & air care', gu: 'જંતુનાશક', icon: 'spray', cats: ['Disinfectants', 'Air care'], kw: /disinfect|freshener|air care|odou?r|phenyl/i },
  ]),
  dept('tools', 'डिस्पेंसर, औज़ार', 'Dispensers & tools', 'ડિસ્પેન્સર, સાધનો', 'box', [
    { key: 'dispensers', hi: 'डिस्पेंसर', en: 'Dispensers', gu: 'ડિસ્પેન્સર', icon: 'box', cats: ['Dispensers'], kw: /dispenser|dosing/i },
    { key: 'clean-tools', hi: 'पोछा, बाल्टी, कपड़ा', en: 'Mops, buckets & cloths', gu: 'પોતું, ડોલ', icon: 'box', cats: ['Cleaning tools'], kw: /mop|bucket|cloth|wiper|brush|trolley|pad/i },
  ]),
  dept('machines', 'मशीनें, सर्विस', 'Machines & service', 'મશીનો, સર્વિસ', 'wrench', [
    { key: 'machines', hi: 'स्क्रबर, वैक्यूम, प्रेशर वॉशर', en: 'Scrubbers, vacuums & washers', gu: 'મશીનો', icon: 'wrench', cats: ['Machines'], kw: /scrubber|vacuum|pressure washer|machine|polisher/i },
    { key: 'hygiene-service', hi: 'सर्विस, ट्रेनिंग', en: 'Service & training', gu: 'સર્વિસ', icon: 'wrench', cats: ['Service and repair'], kw: /service|repair|training|visit/i },
  ]),
]

/** Each trade's tree and the one-tap filter its counter asks about first, besides In stock and Offer. */
export interface TradeMenu { trade: ShopType; tree: Department[]; filter?: 'size' | 'schedule'; names: { hi: string; en: string; gu: string } }
export const TRADE_MENUS: Partial<Record<ShopType, Omit<TradeMenu, 'trade' | 'tree'> & { tree: Department[] | null }>> = {
  // null: the kirana tree (with the platform admin's changes), filled in by the menu.
  kirana: { tree: null, names: { hi: 'किराना', en: 'Grocery', gu: 'કરિયાણું' } },
  clothes: { tree: CLOTHES, filter: 'size', names: { hi: 'कपड़े', en: 'Clothes', gu: 'કપડાં' } },
  medical: { tree: MEDICAL, filter: 'schedule', names: { hi: 'दवाइयाँ', en: 'Medical', gu: 'દવાઓ' } },
  beauty: { tree: BEAUTY, names: { hi: 'ब्यूटी', en: 'Beauty', gu: 'બ્યુટી' } },
  hardware: { tree: HARDWARE, names: { hi: 'हार्डवेयर', en: 'Hardware', gu: 'હાર્ડવેર' } },
  building_materials: { tree: HARDWARE, names: { hi: 'बिल्डिंग मटीरियल', en: 'Building material', gu: 'બિલ્ડિંગ મટીરિયલ' } },
  paint: { tree: PAINT, names: { hi: 'पेंट', en: 'Paint', gu: 'રંગ' } },
  electrical: { tree: ELECTRICAL, names: { hi: 'इलेक्ट्रिकल', en: 'Electrical', gu: 'ઇલેક્ટ્રિકલ' } },
  sweets: { tree: SWEETS, names: { hi: 'मिठाई', en: 'Sweets', gu: 'મીઠાઈ' } },
  dairy: { tree: DAIRY, names: { hi: 'डेयरी', en: 'Dairy', gu: 'ડેરી' } },
  toys: { tree: TOYS, names: { hi: 'खिलौने', en: 'Toys', gu: 'રમકડાં' } },
  jewellery: { tree: JEWELLERY, names: { hi: 'ज्वेलरी', en: 'Jewellery', gu: 'જ્વેલરી' } },
  water_supply: { tree: WATER, names: { hi: 'पानी', en: 'Water', gu: 'પાણી' } },
  woodwork: { tree: WOODWORK, names: { hi: 'फ़र्नीचर', en: 'Furniture', gu: 'ફર્નિચર' } },
  restaurant: { tree: RESTAURANT, names: { hi: 'रेस्टोरेंट', en: 'Restaurant', gu: 'રેસ્ટોરન્ટ' } },
  banquet: { tree: BANQUET, names: { hi: 'बैंक्वेट', en: 'Banquet', gu: 'બેન્ક્વેટ' } },
  lodge: { tree: LODGE, names: { hi: 'लॉज', en: 'Lodge', gu: 'લોજ' } },
  sales_service: { tree: SALES_SERVICE, names: { hi: 'सेल्स, सर्विस', en: 'Sales & service', gu: 'સેલ્સ, સર્વિસ' } },
  agri_equipment: { tree: AGRI, names: { hi: 'कृषि यंत्र', en: 'Farm machinery', gu: 'ખેતીના સાધનો' } },
  hygiene: { tree: HYGIENE, names: { hi: 'सफ़ाई केमिकल', en: 'Cleaning & hygiene', gu: 'સફાઈ કેમિકલ' } },
}

/** The shop's trades that have a menu, main trade first, each tree once (hardware and building material share one). */
export function tradeMenusFor(types: ShopType[], kirana: Department[], applied: Partial<Record<string, Department[]>> = {}): TradeMenu[] {
  const out: TradeMenu[] = []
  const seen = new Set<Department[]>()
  for (const trade of types) {
    const m = TRADE_MENUS[trade]
    if (!m) continue
    const tree = m.tree ?? kirana
    if (seen.has(tree)) continue
    seen.add(tree)
    // The platform admin's changes to this trade's menu, when loaded; the built-in tree otherwise.
    out.push({ trade, tree: (m.tree && applied[trade]) || tree, filter: m.filter, names: m.names })
  }
  return out
}
