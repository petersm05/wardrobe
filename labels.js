// What the vision model can recognise. `slot` decides where a piece sits in an outfit,
// warm: 0 light, 1 any season, 2 warm. form: 0 casual, 1 smart, 2 dressy.
const t = (id, label, slot, warm, form, ...say) => ({ id, label, slot, warm, form, say: say.length ? say : [label.toLowerCase()] });
export const TYPES = [
  t('tshirt', 'T-shirt', 'top', 0, 0), t('tank', 'Tank top', 'top', 0, 0, 'tank top', 'camisole'),
  t('shirt', 'Shirt', 'top', 1, 1, 'button-up shirt', 'collared shirt'), t('blouse', 'Blouse', 'top', 1, 1),
  t('jumper', 'Jumper', 'top', 2, 0, 'knitted sweater', 'jumper'), t('turtleneck', 'Turtleneck', 'top', 2, 1, 'turtleneck sweater'),
  t('hoodie', 'Hoodie', 'top', 2, 0, 'hoodie', 'sweatshirt'), t('bodysuit', 'Bodysuit', 'top', 1, 1),
  t('jeans', 'Jeans', 'bottom', 1, 0, 'denim jeans'), t('trousers', 'Trousers', 'bottom', 1, 1, 'tailored trousers', 'dress pants'),
  t('widepants', 'Wide-leg trousers', 'bottom', 1, 1, 'wide-leg trousers'), t('leggings', 'Leggings', 'bottom', 1, 0),
  t('joggers', 'Joggers', 'bottom', 1, 0, 'jogging sweatpants'), t('shorts', 'Shorts', 'bottom', 0, 0),
  t('miniskirt', 'Mini skirt', 'bottom', 0, 1, 'mini skirt'), t('midiskirt', 'Midi skirt', 'bottom', 1, 1, 'midi skirt', 'long skirt'),
  t('dress', 'Dress', 'dress', 1, 1, 'dress', 'midi dress'), t('sundress', 'Summer dress', 'dress', 0, 0, 'light summer dress'),
  t('gown', 'Evening dress', 'dress', 1, 2, 'evening gown', 'cocktail dress'), t('jumpsuit', 'Jumpsuit', 'dress', 1, 1, 'jumpsuit', 'overalls'),
  t('cardigan', 'Cardigan', 'layer', 1, 0, 'cardigan'), t('blazer', 'Blazer', 'layer', 1, 1, 'blazer'),
  t('denimjacket', 'Denim jacket', 'layer', 1, 0, 'denim jacket'), t('leatherjacket', 'Leather jacket', 'layer', 1, 0, 'leather jacket'),
  t('jacket', 'Jacket', 'layer', 1, 0, 'jacket', 'bomber jacket'), t('coat', 'Coat', 'layer', 2, 1, 'wool coat', 'long overcoat'),
  t('trench', 'Trench coat', 'layer', 1, 1, 'trench coat'), t('puffer', 'Puffer jacket', 'layer', 2, 0, 'puffer jacket', 'down jacket'),
  t('sneakers', 'Sneakers', 'shoes', 1, 0, 'sneakers', 'running shoes'), t('heels', 'Heels', 'shoes', 1, 2, 'high heel shoes', 'pumps'),
  t('boots', 'Boots', 'shoes', 2, 1, 'ankle boots', 'knee-high boots'), t('sandals', 'Sandals', 'shoes', 0, 0, 'sandals'),
  t('loafers', 'Loafers', 'shoes', 1, 1, 'loafers'), t('flats', 'Flats', 'shoes', 1, 1, 'ballet flats'),
  t('handbag', 'Handbag', 'bag', 1, 1, 'handbag', 'leather shoulder bag'), t('tote', 'Tote bag', 'bag', 1, 0, 'canvas tote bag'),
  t('backpack', 'Backpack', 'bag', 1, 0), t('clutch', 'Clutch', 'bag', 1, 2, 'evening clutch bag'),
  t('scarf', 'Scarf', 'extra', 2, 1), t('belt', 'Belt', 'extra', 1, 1), t('hat', 'Hat', 'extra', 1, 0, 'hat', 'beanie', 'baseball cap'),
  t('jewellery', 'Jewellery', 'extra', 1, 1, 'necklace', 'earrings', 'bracelet'), t('sunglasses', 'Sunglasses', 'extra', 0, 0),
];
export const PATTERNS = [
  ['plain', 'Plain', 'plain solid colour clothing'], ['striped', 'Striped', 'striped clothing'], ['floral', 'Floral', 'floral print clothing'],
  ['checked', 'Checked', 'checked plaid tartan clothing'], ['dotted', 'Polka dot', 'polka dot clothing'],
  ['animal', 'Animal print', 'leopard or zebra animal print clothing'], ['print', 'Printed', 'clothing with an abstract print', 'clothing with a graphic print or logo'],
].map(([id, label, ...say]) => ({ id, label, say }));
export const WORN = [{ id: 'worn', say: ['a woman wearing clothes', 'a fashion model posing in an outfit', 'legs of a person wearing clothes'] }, { id: 'flat', say: ['a garment laid flat without a person', 'clothing on a hanger', 'a pair of shoes or a bag on a plain background'] }];
export const SLOTS = [['top', 'Tops'], ['bottom', 'Bottoms'], ['dress', 'Dresses'], ['layer', 'Layers'], ['shoes', 'Shoes'], ['bag', 'Bags'], ['extra', 'Extras']];
export const typeOf = id => TYPES.find(x => x.id === id) || TYPES[0];
