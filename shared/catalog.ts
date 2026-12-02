export const CATEGORY_CATALOG = `
Electronics > Mobile Phones & Tablets > (Smartphones, Feature Phones, Tablets, Phone Accessories: Chargers/Cases & Covers/Screen Protectors/Power Banks)
Electronics > Computers & Laptops > (Laptops, Desktop Computers, Computer Accessories)
Electronics > Audio & Video > (Headphones, Speakers, TVs & Monitors)
Electronics > Gaming > (Gaming Consoles, Gaming Accessories)
Fashion > Men's Clothing > (T-Shirts, Shirts, Jeans, Pants, Jackets, Suits)
Fashion > Women's Clothing > (Dresses, Tops, Skirts, Jeans, Pants, Jackets)
Fashion > Shoes > (Men's Shoes, Women's Shoes, Sports Shoes)
Fashion > Accessories > (Bags, Watches, Jewelry, Belts)
Swimwear > Women's Swimwear > (One-Piece Swimsuits, Bikinis, Tankinis, Swim Dresses, Cover-ups & Sarongs, Plus Size Swimwear, Maternity Swimwear)
Swimwear > Men's Swimwear > (Swim Trunks, Board Shorts, Briefs, Jammers)
Swimwear > Kids' Swimwear > (Girls' Swimsuits: One-Piece/Two-Piece, Boys' Swimsuits: Swim Shorts/Rash Guards/Swim Diapers)
Swimwear > Accessories > (Swimming Goggles, Swim Caps, Beach Towels, Flip-Flops, Swim Bags, UV Protection Swimwear)
Home & Garden > Furniture > (Living Room, Bedroom, Kitchen & Dining, Office)
Home & Garden > Decor > (Wall Art, Cushions & Throws, Vases & Planters)
Home & Garden > Kitchen > (Cookware, Small Appliances, Kitchen Accessories)
Home & Garden > Garden > (Plants, Garden Tools, Outdoor Furniture)
Sports & Outdoors > Fitness > (Gym Equipment, Yoga & Pilates, Running)
Sports & Outdoors > Team Sports > (Football, Basketball, Cricket)
Sports & Outdoors > Outdoor Activities > (Camping, Hiking, Cycling)
Sports & Outdoors > Water Sports > (Swimming, Fishing)
Baby & Kids > Baby Clothing > (Newborn 0-3 months, 3-6 months, 6-12 months, 12-24 months)
Baby & Kids > Kids Clothing > (Boys 2-8 years, Girls 2-8 years, Boys 8-16 years, Girls 8-16 years)
Baby & Kids > Baby Care > (Diapers & Wipes, Baby Food, Baby Bath & Skincare)
Baby & Kids > Baby Gear > (Strollers, Car Seats, High Chairs)
Baby & Kids > Toys > (Baby Toys, Educational Toys, Outdoor Toys)
Pet Supplies > Dogs > (Food, Toys, Grooming, Health & Care)
Pet Supplies > Cats > (Food, Toys, Grooming, Health & Care)
Beauty & Personal Care > Skincare > (Face Care, Body Care, Sun Care)
Beauty & Personal Care > Makeup > (Face Makeup, Eye Makeup, Lip Makeup)
Beauty & Personal Care > Hair Care > (Shampoo & Conditioner, Hair Styling, Hair Accessories)
Beauty & Personal Care > Fragrances > (Men's Fragrances, Women's Fragrances)
Beauty & Personal Care > Personal Care > (Oral Care, Bath & Body)
Tools & Home Improvement > (Power Tools, Hand Tools, Plumbing Supplies, Electrical Fixtures, Paint & Wall Treatments)
Automotive > Car Parts > (Engine Parts, Brake System, Suspension, Electrical)
Automotive > Car Accessories > (Interior, Exterior, Audio & Video)
Automotive > Motorcycle Parts > (Engine Parts, Body Parts, Accessories)
Automotive > Tools & Equipment > (Hand Tools, Power Tools, Diagnostic Tools)
Travel & Luggage > (Suitcases, Travel Backpacks, Duffel Bags, Travel Accessories)
Groceries > Beverages > (Water, Juice, Soft Drinks)
Groceries > Dry Foods > (Rice, Pasta, Cereals, Snacks)
Groceries > Spices & Condiments > (Household Essentials, Tissue Paper, Detergents, Cleaning Products)
Office & Industrial > (Office Furniture, Printers & Toners, Office Electronics, Packaging Materials, Safety & Security Equipment)
Alcoholic Beverages > Beer > (Lager, Stout, Ale, Craft Beer, Non-Alcoholic Beer)
Alcoholic Beverages > Wine > (Red Wine, Merlot, Cabernet Sauvignon, Shiraz, White Wine, Chardonnay, Sauvignon Blanc, Rosé Wine, Sparkling Wine, Champagne, Prosecco, Fortified Wine, Port, Sherry)
Alcoholic Beverages > Spirits > (Whisky, Scotch Whisky, Bourbon, Irish Whiskey, Vodka, Gin)
Alcoholic Beverages > Alcohol Gift Sets & Accessories > (Gift Packs (Assorted), Wine Openers, Hip Flasks, Whiskey Stones, Bar Sets & Glassware)
`;

export const FASHION_ATTRIBUTES = `
Fashion attributes stored in product_attributes:
- Size (XS, S, M, L, XL, XXL, XXXL)
- Color
- Material
- Style
- Gender (Men, Women, Unisex, Boys, Girls, Baby)
- Age Group (Infant, Toddler, Kids, Teen, Adult)
- Shoe Size (3-13 with halves)
- Clothing Type (T-Shirt, Shirt, Dress, Pants, Jeans, Skirt, Jacket, Coat, Sweater, Hoodie)
`;

export const MAIN_CATEGORIES = [
  "Electronics",
  "Fashion",
  "Swimwear",
  "Home & Garden",
  "Sports & Outdoors",
  "Books",
  "Books & Media",
  "Toys & Games",
  "Health & Wellness",
  "Baby & Kids",
  "Pet Supplies",
  "Beauty & Personal Care",
  "Tools & Home Improvement",
  "Automotive",
  "Travel & Luggage",
  "Groceries",
  "Office & Industrial",
  "Alcoholic Beverages"
] as const;

export const CATEGORY_ALIAS_MAP: Record<string, (typeof MAIN_CATEGORIES)[number]> = {
  Home: "Home & Garden",
  Beauty: "Beauty & Personal Care",
  Sports: "Sports & Outdoors",
  Book: "Books"
};
