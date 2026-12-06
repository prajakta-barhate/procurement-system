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

// Typical office purchases at realistic Indian prices; 6 categories, 2 inactive items.
const ROWS: readonly ItemRow[] = [
  [
    'Laptop, 14-inch, 16 GB RAM',
    'Standard staff laptop, 512 GB SSD',
    'IT_HARDWARE',
    'NOS',
    '68500.00',
  ],
  ['24-inch LED monitor', 'Full HD, HDMI and DisplayPort', 'IT_HARDWARE', 'NOS', '11800.00'],
  ['Wireless keyboard and mouse set', '', 'IT_HARDWARE', 'SET', '1650.00'],
  ['USB-C docking station', 'Dual display, 100 W charging', 'IT_HARDWARE', 'NOS', '9400.00'],
  ['Cat 6 network cable', 'Sold by the metre', 'IT_HARDWARE', 'METRE', '38.50'],
  ['A4 copier paper, 75 gsm', '500 sheets per ream', 'STATIONERY', 'REAM', '285.00'],
  ['Ball pens, blue', 'Box of 50', 'STATIONERY', 'BOX', '450.00'],
  ['Spiral notebook, A5', '200 pages, ruled', 'STATIONERY', 'NOS', '95.00'],
  ['Whiteboard markers, assorted', 'Pack of 10', 'STATIONERY', 'PACK', '320.00'],
  ['Box files, lever arch', '', 'STATIONERY', 'NOS', '140.00'],
  ['Ergonomic office chair', 'Mesh back, adjustable arms', 'FURNITURE', 'NOS', '14500.00'],
  ['Workstation desk, 1200 mm', 'Laminated top with cable tray', 'FURNITURE', 'NOS', '18900.00'],
  ['Steel filing cabinet, 4 drawer', '', 'FURNITURE', 'NOS', '16200.00'],
  ['Meeting table, 8 seater', 'Seats eight', 'FURNITURE', 'NOS', '42000.00'],
  ['Visitor chair', 'Cushioned, without arms', 'FURNITURE', 'NOS', '3800.00'],
  ['LED panel light, 36 W', '2 x 2 ft ceiling panel', 'ELECTRICAL', 'NOS', '1450.00'],
  ['Extension board, 6 socket', 'With surge protection', 'ELECTRICAL', 'NOS', '890.00'],
  ['Copper wire, 2.5 sq mm', 'Sold by the metre', 'ELECTRICAL', 'METRE', '42.00'],
  ['Ceiling fan, 1200 mm', 'BEE 5-star', 'ELECTRICAL', 'NOS', '3650.00'],
  ['UPS, 1 kVA', 'Line interactive', 'ELECTRICAL', 'NOS', '7200.00'],
  ['Floor cleaner, liquid', '5 litre can', 'HOUSEKEEPING', 'LITRE', '68.00'],
  ['Hand wash refill', '', 'HOUSEKEEPING', 'LITRE', '145.00'],
  ['Garbage bags, large', 'Pack of 30', 'HOUSEKEEPING', 'PACK', '210.00'],
  ['Tissue rolls', 'Pack of 12', 'HOUSEKEEPING', 'PACK', '480.00'],
  ['Mop with bucket set', '', 'HOUSEKEEPING', 'SET', '1250.00'],
  ['Tea leaves, premium', 'Assam CTC', 'PANTRY', 'KG', '520.00'],
  ['Coffee powder, filter', '', 'PANTRY', 'KG', '780.00'],
  ['Sugar', '', 'PANTRY', 'KG', '46.00'],
  ['Paper cups, 150 ml', 'Pack of 100', 'PANTRY', 'PACK', '160.00', 'INACTIVE'],
  ['CRT monitor, 17-inch', 'Discontinued model', 'IT_HARDWARE', 'NOS', '4500.00', 'INACTIVE'],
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
