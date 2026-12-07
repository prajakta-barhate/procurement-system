import type { ItemCategory, RecordStatus, UnitOfMeasure } from '@procurement/shared';

interface SeedItem {
  id: string;
  code: string;
  name: string;
  description: string;
  category: ItemCategory;
  unitOfMeasure: UnitOfMeasure;
  /** Rupees, as a string (money is never a float). */
  estimatedUnitPrice: string;
  status: RecordStatus;
}

type ItemRow = [
  name: string,
  description: string,
  category: ItemCategory,
  unitOfMeasure: UnitOfMeasure,
  estimatedUnitPrice: string,
  status?: RecordStatus,
];

// What a cosmetics manufacturer buys, at realistic Indian prices; 6 categories, 2 inactive
// items. Positions, units and prices stay fixed: the seed requisitions refer to them.
const ROWS: readonly ItemRow[] = [
  ['Benchtop pH meter', 'Lab grade, with electrode and buffers', 'LAB_SUPPLIES', 'NOS', '68500.00'],
  ['Precision balance, 0.01 g', 'For weighing actives in R&D', 'LAB_SUPPLIES', 'NOS', '11800.00'],
  ['Glass beaker set', '50 to 1000 ml, borosilicate', 'LAB_SUPPLIES', 'SET', '1650.00'],
  ['Magnetic stirrer with hot plate', 'Up to 5 litres', 'LAB_SUPPLIES', 'NOS', '9400.00'],
  ['Shrink sleeve film', 'Printed, sold by the metre', 'PACKAGING', 'METRE', '38.50'],
  ['Product label sheets, A4', '500 sheets per ream, gloss', 'PACKAGING', 'REAM', '285.00'],
  ['Nitrile gloves', 'Box of 100, powder free', 'PRODUCTION_CONSUMABLES', 'BOX', '450.00'],
  ['Amber glass dropper bottle, 30 ml', 'For face serums', 'PACKAGING', 'NOS', '95.00'],
  ['Hair nets, disposable', 'Pack of 100', 'PRODUCTION_CONSUMABLES', 'PACK', '320.00'],
  ['Glass cream jar, 100 g', 'With white lid and liner', 'PACKAGING', 'NOS', '140.00'],
  ['Counter display stand', 'Acrylic, holds 24 units', 'MARKETING_MATERIALS', 'NOS', '14500.00'],
  [
    'Gondola end-cap unit',
    'Branded shelf for retail stores',
    'MARKETING_MATERIALS',
    'NOS',
    '18900.00',
  ],
  [
    'Stainless steel storage drum, 200 L',
    'For finished bulk',
    'PRODUCTION_CONSUMABLES',
    'NOS',
    '16200.00',
  ],
  [
    'Shop-in-shop brand fixture',
    'Wall unit with lighting',
    'MARKETING_MATERIALS',
    'NOS',
    '42000.00',
  ],
  ['Tester tray', 'Acrylic, 12 testers', 'MARKETING_MATERIALS', 'NOS', '3800.00'],
  ['Lip balm mould, silicone', '50 cavities', 'PRODUCTION_CONSUMABLES', 'NOS', '1450.00'],
  [
    'Filling nozzle, stainless steel',
    'Fits the piston filler',
    'PRODUCTION_CONSUMABLES',
    'NOS',
    '890.00',
  ],
  ['Satin ribbon for gift packs', 'Sold by the metre', 'PACKAGING', 'METRE', '42.00'],
  [
    'Window poster frame, A1',
    'Snap frame for store launches',
    'MARKETING_MATERIALS',
    'NOS',
    '3650.00',
  ],
  ['Infrared thermometer', 'For batch temperature checks', 'LAB_SUPPLIES', 'NOS', '7200.00'],
  ['Isopropyl alcohol, 70%', 'For sanitising lines', 'PRODUCTION_CONSUMABLES', 'LITRE', '68.00'],
  ['Glycerin, cosmetic grade', 'Vegetable, 99.5%', 'RAW_MATERIALS', 'LITRE', '145.00'],
  ['Sample sachets, 5 ml', 'Pack of 100, foil', 'PACKAGING', 'PACK', '210.00'],
  ['Lint-free wipes', 'Pack of 200', 'PRODUCTION_CONSUMABLES', 'PACK', '480.00'],
  ['Perfume tester kit', 'Blotters and 2 ml vials', 'FRAGRANCES', 'SET', '1250.00'],
  ['Shea butter, refined', 'Unscented, Ghana origin', 'RAW_MATERIALS', 'KG', '520.00'],
  ['Beeswax, white', 'Pellets', 'RAW_MATERIALS', 'KG', '780.00'],
  ['Kaolin clay, cosmetic grade', 'For face masks', 'RAW_MATERIALS', 'KG', '46.00'],
  [
    'Rose fragrance sample vials',
    'Pack of 20, discontinued line',
    'FRAGRANCES',
    'PACK',
    '160.00',
    'INACTIVE',
  ],
  [
    'Analog weighing scale',
    'Replaced by the precision balance',
    'LAB_SUPPLIES',
    'NOS',
    '4500.00',
    'INACTIVE',
  ],
];

const id = (n: number) => `0a5e4f0e-0004-4000-8000-${String(n).padStart(12, '0')}`;
const code = (n: number) => `ITM-${String(n).padStart(3, '0')}`;

export const ITEMS: readonly SeedItem[] = ROWS.map(
  ([name, description, category, unitOfMeasure, estimatedUnitPrice, status = 'ACTIVE'], index) => ({
    id: id(index + 1),
    code: code(index + 1),
    name,
    description,
    category,
    unitOfMeasure,
    estimatedUnitPrice,
    status,
  }),
);
