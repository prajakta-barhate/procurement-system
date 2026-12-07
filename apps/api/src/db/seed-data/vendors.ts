import { type PaymentTerms, type RecordStatus, gstinCheckCharacter } from '@procurement/shared';

/** Builds a GSTIN with a correct check character: state code + PAN + entity number 1 + Z. */
function gstin(stateCode: string, pan: string): string {
  const first14 = `${stateCode}${pan}1Z`;
  return first14 + gstinCheckCharacter(first14);
}

interface SeedVendor {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  gstin: string;
  address: string;
  paymentTerms: PaymentTerms;
  status: RecordStatus;
}

const id = (n: number) => `0a5e4f0e-0003-4000-8000-${String(n).padStart(12, '0')}`;
const phone = (n: number) => `+91 98765 430${String(n).padStart(2, '0')}`;

type VendorRow = [
  name: string,
  contactPerson: string,
  stateCode: string,
  pan: string,
  address: string,
  paymentTerms: PaymentTerms,
  status: RecordStatus,
];

// Fictional suppliers to a cosmetics manufacturer, with made-up PANs; names borrow Indian
// rivers and regions.
const ROWS: readonly VendorRow[] = [
  [
    'Sahyadri Botanicals Pvt Ltd',
    'Meera Kulkarni',
    '27',
    'AAMCS4821K',
    'Plot 12, MIDC Bhosari, Pune, Maharashtra 411026',
    'NET_30',
    'ACTIVE',
  ],
  [
    'Deccan Lab Instruments Pvt Ltd',
    'Srinivas Reddy',
    '36',
    'AAHCD7314Q',
    '4th Floor, Cyber Towers, Madhapur, Hyderabad, Telangana 500081',
    'NET_45',
    'ACTIVE',
  ],
  [
    'Kaveri Retail Fixtures',
    'Lakshmi Narayan',
    '29',
    'AARFK2210M',
    '88 Industrial Suburb, Yeshwanthpur, Bengaluru, Karnataka 560022',
    'NET_30',
    'ACTIVE',
  ],
  [
    'Ganga Label Works',
    'Alok Srivastava',
    '09',
    'AAPFG5532L',
    '17 Aminabad Market, Lucknow, Uttar Pradesh 226018',
    'ADVANCE',
    'ACTIVE',
  ],
  [
    'Marina Process Equipment Pvt Ltd',
    'Karthik Subramanian',
    '33',
    'AAKCM8841P',
    '22 Mount Road, Guindy, Chennai, Tamil Nadu 600032',
    'NET_30',
    'ACTIVE',
  ],
  [
    'Sabarmati Packaging Industries',
    'Hetal Patel',
    '24',
    'AAQFS3307R',
    'Shed 5, GIDC Vatva, Ahmedabad, Gujarat 382445',
    'NET_60',
    'ACTIVE',
  ],
  [
    'Howrah Steel Containers Pvt Ltd',
    'Subrata Ghosh',
    '19',
    'AAJCH6625B',
    '9 Foreshore Road, Howrah, West Bengal 711102',
    'NET_45',
    'ACTIVE',
  ],
  [
    'Indraprastha Aromatics Pvt Ltd',
    'Ritu Malhotra',
    '07',
    'AAFCI9012D',
    'B-14 Okhla Industrial Area Phase II, New Delhi 110020',
    'NET_30',
    'ACTIVE',
  ],
  [
    'Konkan Hygiene Supplies',
    'Prakash Sawant',
    '27',
    'AAEFK4410T',
    'Unit 3, Wagle Estate, Thane, Maharashtra 400604',
    'NET_15',
    'ACTIVE',
  ],
  [
    'Malabar Solvents and Chemicals',
    'Anjali Menon',
    '32',
    'AAGFM1983H',
    'Door 41/220, Edappally, Kochi, Kerala 682024',
    'NET_15',
    'ACTIVE',
  ],
  [
    'Narmada Printing Press',
    'Vivek Joshi',
    '23',
    'AASFN7719C',
    '61 Sanwer Road Industrial Area, Indore, Madhya Pradesh 452015',
    'NET_30',
    'ACTIVE',
  ],
  [
    'Thar Glass Containers Pvt Ltd',
    'Mahendra Rathore',
    '08',
    'AALCT3064E',
    'Plot F-7, Sitapura Industrial Area, Jaipur, Rajasthan 302022',
    'NET_45',
    'ACTIVE',
  ],
  [
    'Chambal Cosmetic Ingredients',
    'Sunil Yadav',
    '06',
    'AAWFC6639N',
    'SCO 32, Sector 14 Market, Gurugram, Haryana 122001',
    'NET_30',
    'ACTIVE',
  ],
  [
    'Brahmaputra Tea Extracts',
    'Pranjal Bora',
    '18',
    'AAUFB5548G',
    'GS Road, Christian Basti, Guwahati, Assam 781005',
    'ADVANCE',
    'INACTIVE',
  ],
  [
    'Godavari Coconut Oils',
    'Ravi Teja',
    '37',
    'AAVFG2876J',
    '12-3-45 Eluru Road, Vijayawada, Andhra Pradesh 520002',
    'NET_15',
    'INACTIVE',
  ],
];

function emailFor(contactPerson: string): string {
  return `${contactPerson.toLowerCase().replace(/\s+/g, '.')}@example.com`;
}

export const VENDORS: readonly SeedVendor[] = ROWS.map(
  ([name, contactPerson, stateCode, pan, address, paymentTerms, status], index) => ({
    id: id(index + 1),
    code: `VEN-${String(index + 1).padStart(3, '0')}`,
    name,
    contactPerson,
    email: emailFor(contactPerson),
    phone: phone(index + 1),
    gstin: gstin(stateCode, pan),
    address,
    paymentTerms,
    status,
  }),
);
