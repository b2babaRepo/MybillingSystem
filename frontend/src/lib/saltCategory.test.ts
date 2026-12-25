import { describe, expect, it } from 'vitest'
import { categoryOfSalt } from './saltCategory'
import { MEDICAL } from './tradeMenus'

const at = (name: string, salt: string | null) => categoryOfSalt({ name, salt })

describe('a medicine with no category', () => {
  it('goes by its salt', () => {
    expect(at('Dolo 650', 'Paracetamol 650 mg')).toBe('Fever & pain')
    expect(at('Augmentin 625', 'Amoxicillin + Clavulanic acid')).toBe('Antibiotics & infections')
    expect(at('Zifi 200', 'Cefixime')).toBe('Antibiotics & infections')
    expect(at('Glycomet GP 2', 'Glimepiride + Metformin')).toBe('Diabetes')
    expect(at('Telma 40', 'Telmisartan')).toBe('Heart & BP')
    expect(at('Atorva 10', 'Atorvastatin')).toBe('Heart & BP')
    expect(at('Thyronorm 50', 'Thyroxine')).toBe('Thyroid, hormones & steroids')
    expect(at('Pan 40', 'Pantoprazole')).toBe('Stomach & digestion')
    expect(at('Shelcal 500', 'Calcium + Vitamin D3')).toBe('Vitamins & supplements')
  })
  it('puts a mix where a chemist looks for it', () => {
    expect(at('Sinarest', 'Paracetamol + Phenylephrine')).toBe('Cold, cough & allergy')
    expect(at('Montair LC', 'Montelukast + Levocetirizine')).toBe('Cold, cough & allergy')
    expect(at('Ecosprin 75', 'Aspirin 75 mg')).toBe('Heart & BP')
    expect(at('Zerodol SP', 'Aceclofenac + Paracetamol + Serratiopeptidase')).toBe('Fever & pain')
  })
  it('goes by its form first', () => {
    expect(at('Volini gel', 'Diclofenac')).toBe('Fever & pain')
    expect(at('Candid cream', 'Clotrimazole')).toBe('Skin care & creams')
    expect(at('Moxiflox eye drops', 'Moxifloxacin')).toBe('Eye, ear & mouth')
    expect(at('Foracort 200 inhaler', 'Budesonide + Formoterol')).toBe('Breathing & respiratory')
  })
  it('is not guessed without a salt, or from one it does not know', () => {
    expect(at('Test tablet', null)).toBeNull()
    expect(at('Test tablet', 'Something new')).toBeNull()
  })
  it('names only categories the medicine menu has', () => {
    const has = new Set(MEDICAL.flatMap((d) => d.categories.flatMap((c) => c.cats ?? [])))
    for (const salt of ['Paracetamol', 'Cefixime', 'Pantoprazole', 'Cetirizine', 'Salbutamol', 'Carboxymethylcellulose', 'Clotrimazole', 'Pregabalin', 'Tamsulosin', 'Metformin', 'Telmisartan', 'Thyroxine', 'Vitamin C', 'Povidone iodine', 'Tranexamic acid']) expect(has, salt).toContain(at('x', salt))
  })
})
