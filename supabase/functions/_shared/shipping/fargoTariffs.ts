export interface FargoBranch {
  name: string;
  charge: number; // base charge up to 5kg ex-VAT & ex-fuel
  route: 'Rift Valley' | 'Lake' | 'Beach' | 'Mt Kenya' | 'Outer Nairobi' | 'Nairobi';
  county: string;
  isRemote?: boolean;
  excessRatePerKg?: number; // 50 default, 80 for Marsabit/Maralal, 150 for Lodwar/Lamu/Lokichogio etc.
}

export interface CountyFargoMapping {
  county: string;
  hasDirectBranches: boolean;
  branches: FargoBranch[];
  nearestBranches?: { branch: FargoBranch; description: string }[];
}

export const FARGO_FUEL_SURCHARGE_RATE = 0.22; // 22%
export const FARGO_VAT_RATE = 0.16; // 16%
// Total multiplier: 1.22 * 1.16 = 1.4152
export const FARGO_TOTAL_TAX_MULTIPLIER = (1 + FARGO_FUEL_SURCHARGE_RATE) * (1 + FARGO_VAT_RATE);

export const ALL_FARGO_BRANCHES: FargoBranch[] = [
  // Rift Valley
  { name: 'Baraton', charge: 693.97, route: 'Rift Valley', county: 'Nandi' },
  { name: 'Bungoma', charge: 594.83, route: 'Rift Valley', county: 'Bungoma' },
  { name: 'Burnt forest', charge: 642.24, route: 'Rift Valley', county: 'Uasin Gishu' },
  { name: 'Chwele', charge: 594.83, route: 'Rift Valley', county: 'Bungoma' },
  { name: 'Eldama Ravine', charge: 465.52, route: 'Rift Valley', county: 'Baringo' },
  { name: 'Eldoret', charge: 448.28, route: 'Rift Valley', county: 'Uasin Gishu' },
  { name: 'Engineer', charge: 396.55, route: 'Rift Valley', county: 'Nyandarua' },
  { name: 'Gilgil', charge: 344.83, route: 'Rift Valley', county: 'Nakuru' },
  { name: 'Iten', charge: 448.28, route: 'Rift Valley', county: 'Elgeyo-Marakwet' },
  { name: 'Kabarnet', charge: 573.28, route: 'Rift Valley', county: 'Baringo' },
  { name: 'Kapenguria', charge: 771.55, route: 'Rift Valley', county: 'West Pokot' },
  { name: 'Kapsabet', charge: 616.38, route: 'Rift Valley', county: 'Nandi' },
  { name: 'Kijabe', charge: 344.83, route: 'Rift Valley', county: 'Kiambu' },
  { name: 'Kimilili', charge: 594.83, route: 'Rift Valley', county: 'Bungoma' },
  { name: 'Kitale', charge: 517.24, route: 'Rift Valley', county: 'Trans-Nzoia' },
  { name: 'Limuru', charge: 344.83, route: 'Rift Valley', county: 'Kiambu' },
  { name: 'Lodwar', charge: 2034.48, route: 'Rift Valley', county: 'Turkana', isRemote: true, excessRatePerKg: 150 },
  { name: 'Lokichogio', charge: 2823.28, route: 'Rift Valley', county: 'Turkana', isRemote: true, excessRatePerKg: 150 },
  { name: 'Lugari', charge: 594.83, route: 'Rift Valley', county: 'Kakamega' },
  { name: 'Mai Mahiu', charge: 418.10, route: 'Rift Valley', county: 'Nakuru' },
  { name: 'Malaba', charge: 594.83, route: 'Rift Valley', county: 'Busia' },
  { name: 'Maralal', charge: 1090.52, route: 'Rift Valley', county: 'Samburu', isRemote: true, excessRatePerKg: 80 },
  { name: 'Moi\'s Bridge', charge: 525.86, route: 'Rift Valley', county: 'Uasin Gishu' },
  { name: 'Molo', charge: 474.14, route: 'Rift Valley', county: 'Nakuru' },
  { name: 'Mumias', charge: 594.83, route: 'Rift Valley', county: 'Kakamega' },
  { name: 'Nairetoi', charge: 943.97, route: 'Rift Valley', county: 'Narok' },
  { name: 'Naivasha', charge: 344.83, route: 'Rift Valley', county: 'Nakuru' },
  { name: 'Nakuru', charge: 357.76, route: 'Rift Valley', county: 'Nakuru' },
  { name: 'Nandi Hills', charge: 616.38, route: 'Rift Valley', county: 'Nandi' },
  { name: 'Narok', charge: 418.10, route: 'Rift Valley', county: 'Narok' },
  { name: 'Njoro', charge: 474.14, route: 'Rift Valley', county: 'Nakuru' },
  { name: 'Nyahururu', charge: 474.14, route: 'Rift Valley', county: 'Laikipia' },
  { name: 'Nzoia', charge: 702.59, route: 'Rift Valley', county: 'Bungoma' },
  { name: 'Olkalau', charge: 474.14, route: 'Rift Valley', county: 'Nyandarua' },
  { name: 'Rumuruti', charge: 495.69, route: 'Rift Valley', county: 'Laikipia' },
  { name: 'Talek', charge: 672.41, route: 'Rift Valley', county: 'Narok' },
  { name: 'Turbo', charge: 642.24, route: 'Rift Valley', county: 'Uasin Gishu' },
  { name: 'Webuye', charge: 594.83, route: 'Rift Valley', county: 'Bungoma' },

  // Lake Routes
  { name: 'Ahero', charge: 633.62, route: 'Lake', county: 'Kisumu' },
  { name: 'Awendo', charge: 594.83, route: 'Lake', county: 'Migori' },
  { name: 'Bomet', charge: 495.69, route: 'Lake', county: 'Bomet' },
  { name: 'Bondo', charge: 633.62, route: 'Lake', county: 'Siaya' },
  { name: 'Busia', charge: 655.17, route: 'Lake', county: 'Busia' },
  { name: 'Homabay', charge: 693.97, route: 'Lake', county: 'Homa Bay' },
  { name: 'Isebania', charge: 732.76, route: 'Lake', county: 'Migori' },
  { name: 'Kakamega', charge: 573.28, route: 'Lake', county: 'Kakamega' },
  { name: 'Kehancha', charge: 732.76, route: 'Lake', county: 'Migori' },
  { name: 'Kendubay', charge: 741.38, route: 'Lake', county: 'Homa Bay' },
  { name: 'Kericho', charge: 474.14, route: 'Lake', county: 'Kericho' },
  { name: 'Keroka', charge: 594.83, route: 'Lake', county: 'Kisii' },
  { name: 'Kilgoris', charge: 594.83, route: 'Lake', county: 'Narok' },
  { name: 'Kisii', charge: 495.69, route: 'Lake', county: 'Kisii' },
  { name: 'Kisumu', charge: 495.69, route: 'Lake', county: 'Kisumu' },
  { name: 'Litein', charge: 495.69, route: 'Lake', county: 'Kericho' },
  { name: 'Londiani', charge: 495.69, route: 'Lake', county: 'Kericho' },
  { name: 'Luanda', charge: 655.17, route: 'Lake', county: 'Vihiga' },
  { name: 'Maseno', charge: 495.69, route: 'Lake', county: 'Kisumu' },
  { name: 'Mbale', charge: 474.14, route: 'Lake', county: 'Vihiga' },
  { name: 'Mbita', charge: 715.52, route: 'Lake', county: 'Homa Bay' },
  { name: 'Migori', charge: 594.83, route: 'Lake', county: 'Migori' },
  { name: 'Muhoroni', charge: 655.17, route: 'Lake', county: 'Kisumu' },
  { name: 'Nambale', charge: 663.79, route: 'Lake', county: 'Busia' },
  { name: 'Nyamira', charge: 495.69, route: 'Lake', county: 'Nyamira' },
  { name: 'Ogembo', charge: 594.83, route: 'Lake', county: 'Kisii' },
  { name: 'Oyugis', charge: 594.83, route: 'Lake', county: 'Homa Bay' },
  { name: 'Rachuonyo', charge: 741.38, route: 'Lake', county: 'Homa Bay' },
  { name: 'Rongo', charge: 594.83, route: 'Lake', county: 'Migori' },
  { name: 'Sabatia', charge: 474.14, route: 'Lake', county: 'Vihiga' },
  { name: 'Siaya', charge: 642.24, route: 'Lake', county: 'Siaya' },
  { name: 'Sotik', charge: 495.69, route: 'Lake', county: 'Bomet' },
  { name: 'Ugunja', charge: 642.24, route: 'Lake', county: 'Siaya' },

  // Beach Routes
  { name: 'Diani', charge: 762.93, route: 'Beach', county: 'Kwale' },
  { name: 'Garsen', charge: 1387.93, route: 'Beach', county: 'Tana River', isRemote: true, excessRatePerKg: 150 },
  { name: 'Kilifi', charge: 793.10, route: 'Beach', county: 'Kilifi' },
  { name: 'Lamu', charge: 2034.48, route: 'Beach', county: 'Lamu', isRemote: true, excessRatePerKg: 150 },
  { name: 'Malindi', charge: 831.90, route: 'Beach', county: 'Kilifi' },
  { name: 'Mariakani', charge: 633.62, route: 'Beach', county: 'Kilifi' },
  { name: 'Mombasa', charge: 633.62, route: 'Beach', county: 'Mombasa' },
  { name: 'Mpeketoni', charge: 2034.48, route: 'Beach', county: 'Lamu', isRemote: true, excessRatePerKg: 150 },
  { name: 'Mtwapa', charge: 633.62, route: 'Beach', county: 'Kilifi' },
  { name: 'Mwatate', charge: 793.10, route: 'Beach', county: 'Taita-Taveta' },
  { name: 'Taveta', charge: 840.52, route: 'Beach', county: 'Taita-Taveta' },
  { name: 'Voi', charge: 594.83, route: 'Beach', county: 'Taita-Taveta' },
  { name: 'Watamu', charge: 840.52, route: 'Beach', county: 'Kilifi' },
  { name: 'Wundanyi', charge: 831.90, route: 'Beach', county: 'Taita-Taveta' },

  // Mt Kenya Routes
  { name: 'Chogoria', charge: 474.14, route: 'Mt Kenya', county: 'Tharaka-Nithi' },
  { name: 'Chuka', charge: 418.10, route: 'Mt Kenya', county: 'Tharaka-Nithi' },
  { name: 'Embu', charge: 418.10, route: 'Mt Kenya', county: 'Embu' },
  { name: 'Garissa', charge: 741.38, route: 'Mt Kenya', county: 'Garissa' },
  { name: 'Isiolo', charge: 642.24, route: 'Mt Kenya', county: 'Isiolo' },
  { name: 'Juja', charge: 344.83, route: 'Mt Kenya', county: 'Kiambu' },
  { name: 'Kagio', charge: 396.55, route: 'Mt Kenya', county: 'Kirinyaga' },
  { name: 'Kangari', charge: 344.83, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Kangema', charge: 418.10, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Karatina', charge: 396.55, route: 'Mt Kenya', county: 'Nyeri' },
  { name: 'Kenol', charge: 344.83, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Kerugoya', charge: 396.55, route: 'Mt Kenya', county: 'Kirinyaga' },
  { name: 'Kiganjo', charge: 405.17, route: 'Mt Kenya', county: 'Nyeri' },
  { name: 'Kutus', charge: 396.55, route: 'Mt Kenya', county: 'Kirinyaga' },
  { name: 'Makutano', charge: 456.90, route: 'Mt Kenya', county: 'Kirinyaga' },
  { name: 'Makuyu', charge: 357.76, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Marsabit', charge: 943.97, route: 'Mt Kenya', county: 'Marsabit', isRemote: true, excessRatePerKg: 80 },
  { name: 'Matuu', charge: 418.10, route: 'Mt Kenya', county: 'Machakos' },
  { name: 'Maua', charge: 642.24, route: 'Mt Kenya', county: 'Meru' },
  { name: 'Meru', charge: 474.14, route: 'Mt Kenya', county: 'Meru' },
  { name: 'Minjila', charge: 991.38, route: 'Mt Kenya', county: 'Tana River' },
  { name: 'Moyale', charge: 3021.55, route: 'Mt Kenya', county: 'Marsabit', isRemote: true, excessRatePerKg: 150 },
  { name: 'Mukurweini', charge: 405.17, route: 'Mt Kenya', county: 'Nyeri' },
  { name: 'Murang\'a', charge: 357.76, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Murarandia', charge: 418.10, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Mwea', charge: 405.17, route: 'Mt Kenya', county: 'Kirinyaga' },
  { name: 'Mwingi', charge: 547.41, route: 'Mt Kenya', county: 'Kitui' },
  { name: 'Nanyuki', charge: 517.24, route: 'Mt Kenya', county: 'Laikipia' },
  { name: 'Naromoru', charge: 517.24, route: 'Mt Kenya', county: 'Nyeri' },
  { name: 'Nkubu', charge: 456.90, route: 'Mt Kenya', county: 'Meru' },
  { name: 'Nyeri', charge: 418.10, route: 'Mt Kenya', county: 'Nyeri' },
  { name: 'Othaya', charge: 418.10, route: 'Mt Kenya', county: 'Nyeri' },
  { name: 'Ruiru', charge: 357.76, route: 'Mt Kenya', county: 'Kiambu' },
  { name: 'Runyenjes', charge: 418.10, route: 'Mt Kenya', county: 'Embu' },
  { name: 'Sabasaba', charge: 357.76, route: 'Mt Kenya', county: "Murang'a" },
  { name: 'Sagana', charge: 474.14, route: 'Mt Kenya', county: 'Kirinyaga' },
  { name: 'Thika', charge: 344.83, route: 'Mt Kenya', county: 'Kiambu' },
  { name: 'Timau', charge: 517.24, route: 'Mt Kenya', county: 'Meru' },

  // Outer Nairobi Routes
  { name: 'Athi River', charge: 357.76, route: 'Outer Nairobi', county: 'Machakos' },
  { name: 'Emali', charge: 573.28, route: 'Outer Nairobi', county: 'Makueni' },
  { name: 'Isinya', charge: 418.10, route: 'Outer Nairobi', county: 'Kajiado' },
  { name: 'Kajiado', charge: 418.10, route: 'Outer Nairobi', county: 'Kajiado' },
  { name: 'Kangundo', charge: 396.55, route: 'Outer Nairobi', county: 'Machakos' },
  { name: 'Kibwezi', charge: 573.28, route: 'Outer Nairobi', county: 'Makueni' },
  { name: 'Kitengela', charge: 357.76, route: 'Outer Nairobi', county: 'Kajiado' },
  { name: 'Kitui', charge: 448.28, route: 'Outer Nairobi', county: 'Kitui' },
  { name: 'Machakos', charge: 418.10, route: 'Outer Nairobi', county: 'Machakos' },
  { name: 'Makindu', charge: 573.28, route: 'Outer Nairobi', county: 'Makueni' },
  { name: 'Masii', charge: 495.69, route: 'Outer Nairobi', county: 'Machakos' },
  { name: 'Mtito Andei', charge: 594.83, route: 'Outer Nairobi', county: 'Makueni' },
  { name: 'Mutomo', charge: 594.83, route: 'Outer Nairobi', county: 'Kitui' },
  { name: 'Mwala', charge: 594.83, route: 'Outer Nairobi', county: 'Machakos' },
  { name: 'Namanga', charge: 663.79, route: 'Outer Nairobi', county: 'Kajiado' },
  { name: 'Oloitoktok', charge: 663.79, route: 'Outer Nairobi', county: 'Kajiado' },
  { name: 'Sultan hamud', charge: 573.28, route: 'Outer Nairobi', county: 'Makueni' },
  { name: 'Tala', charge: 418.10, route: 'Outer Nairobi', county: 'Machakos' },
  { name: 'Wote', charge: 448.28, route: 'Outer Nairobi', county: 'Makueni' },

  // Nairobi Routes
  { name: 'Gatundu', charge: 344.83, route: 'Nairobi', county: 'Kiambu' },
  { name: 'Githunguri', charge: 344.83, route: 'Nairobi', county: 'Kiambu' },
  { name: 'Kiambu', charge: 344.83, route: 'Nairobi', county: 'Kiambu' },
  { name: 'Kikuyu', charge: 344.83, route: 'Nairobi', county: 'Kiambu' },
  { name: 'Nairobi', charge: 297.41, route: 'Nairobi', county: 'Nairobi' },
  { name: 'Ngong', charge: 344.83, route: 'Nairobi', county: 'Kajiado' },
  { name: 'Ongata Rongai', charge: 344.83, route: 'Nairobi', county: 'Kajiado' },
];

// Fallback nearest hubs for counties without direct Fargo branch depots
export const COUNTY_NEAREST_HUBS: Record<string, { branchName: string; note: string }[]> = {
  'Mandera': [
    { branchName: 'Moyale', note: 'Northern transit depot. Collection from Moyale or forwarded via regional bus.' },
    { branchName: 'Garissa', note: 'Regional cargo depot connecting North Eastern region.' },
  ],
  'Wajir': [
    { branchName: 'Garissa', note: 'Primary logistics hub serving Wajir & North Eastern routes.' },
    { branchName: 'Isiolo', note: 'Northern corridor hub.' },
  ],
  'Nairobi': [
    { branchName: 'Nairobi', note: 'Central Nairobi hub.' },
  ]
};

// All 47 Kenya counties ranked by population (most populated downwards, KNBS)
export const KENYA_COUNTIES: string[] = [
  'Nairobi', 'Kiambu', 'Nakuru', 'Kakamega', 'Bungoma', 'Meru',
  'Kilifi', 'Machakos', 'Kisii', 'Mombasa', 'Uasin Gishu', 'Narok',
  'Kisumu', 'Kitui', 'Homa Bay', 'Kajiado', 'Migori', "Murang'a",
  'Siaya', 'Trans-Nzoia', 'Makueni', 'Turkana', 'Kericho', 'Busia',
  'Nandi', 'Bomet', 'Mandera', 'Kwale', 'Garissa', 'Wajir',
  'Nyeri', 'Baringo', 'Nyandarua', 'West Pokot', 'Kirinyaga', 'Embu',
  'Nyamira', 'Vihiga', 'Laikipia', 'Marsabit', 'Elgeyo-Marakwet',
  'Tharaka-Nithi', 'Taita-Taveta', 'Tana River', 'Samburu', 'Isiolo', 'Lamu'
];

/**
 * Returns branches or nearest hubs for a given county.
 */
export function getFargoOptionsForCounty(countyName: string): {
  hasDirect: boolean;
  branches: FargoBranch[];
  nearestNote?: string;
} {
  const norm = countyName.trim().toLowerCase();
  const direct = ALL_FARGO_BRANCHES.filter(
    (b) => b.county.toLowerCase() === norm
  );

  if (direct.length > 0) {
    return { hasDirect: true, branches: direct };
  }

  // Look up nearest hubs
  const nearestConfig = COUNTY_NEAREST_HUBS[countyName];
  if (nearestConfig && nearestConfig.length > 0) {
    const branches = nearestConfig
      .map((n) => ALL_FARGO_BRANCHES.find((b) => b.name === n.branchName))
      .filter((b): b is FargoBranch => Boolean(b));
    return {
      hasDirect: false,
      branches,
      nearestNote: `Fargo Courier does not have a physical branch directly inside ${countyName}. You can pick up or arrange collection from the nearest regional hubs listed below:`
    };
  }

  // Generic fallback: top regional hubs
  const defaultHubs = ['Nairobi', 'Nakuru', 'Eldoret', 'Kisumu', 'Mombasa', 'Nyeri', 'Garissa']
    .map((name) => ALL_FARGO_BRANCHES.find((b) => b.name === name))
    .filter((b): b is FargoBranch => Boolean(b));

  return {
    hasDirect: false,
    branches: defaultHubs,
    nearestNote: `Fargo operates through neighboring regional hubs for ${countyName}. Please select your preferred pickup hub:`
  };
}

/**
 * Calculate the exact Fargo delivery fee (inclusive of 22% fuel surcharge and 16% VAT).
 */
export function calculateFargoFee(branch: FargoBranch, weightKg: number = 1.0): {
  baseNet: number;
  excessWeightKg: number;
  excessRatePerKg: number;
  excessCost: number;
  subtotalNet: number;
  fuelSurcharge: number;
  vat: number;
  totalGross: number;
  roundedTotal: number;
} {
  const actualWeight = Math.max(weightKg, 1.0);
  const excessWeightKg = Math.max(0, actualWeight - 5.0);
  const excessRatePerKg = branch.excessRatePerKg ?? 50;
  const excessCost = excessWeightKg * excessRatePerKg;
  const subtotalNet = branch.charge + excessCost;
  const fuelSurcharge = subtotalNet * FARGO_FUEL_SURCHARGE_RATE;
  const taxableAmount = subtotalNet + fuelSurcharge;
  const vat = taxableAmount * FARGO_VAT_RATE;
  const totalGross = taxableAmount + vat;
  // Round to nearest 10 KES for clean customer UX
  const roundedTotal = Math.round(totalGross / 10) * 10;

  return {
    baseNet: branch.charge,
    excessWeightKg,
    excessRatePerKg,
    excessCost,
    subtotalNet,
    fuelSurcharge,
    vat,
    totalGross,
    roundedTotal
  };
}
