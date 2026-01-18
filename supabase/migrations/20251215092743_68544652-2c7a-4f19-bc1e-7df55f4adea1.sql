-- Add delivery time and ward tracking to counties
ALTER TABLE counties ADD COLUMN IF NOT EXISTS has_ward_data boolean DEFAULT false;
ALTER TABLE counties ADD COLUMN IF NOT EXISTS delivery_time_hours integer DEFAULT 72;

-- Update the 4 hotspot counties
UPDATE counties SET has_ward_data = true, delivery_time_hours = 24 
WHERE name IN ('Nairobi', 'Kiambu', 'Machakos', 'Kajiado');

-- Create delivery costs configuration table
CREATE TABLE IF NOT EXISTS delivery_costs_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_cost numeric NOT NULL DEFAULT 200,
  county_cost numeric NOT NULL DEFAULT 100,
  constituency_cost numeric NOT NULL DEFAULT 50,
  ward_cost numeric NOT NULL DEFAULT 25,
  ward_applicable_counties text[] DEFAULT ARRAY['Nairobi', 'Kiambu', 'Machakos', 'Kajiado'],
  fast_delivery_counties text[] DEFAULT ARRAY['Nairobi', 'Kiambu', 'Machakos', 'Kajiado'],
  fast_delivery_hours integer DEFAULT 24,
  standard_delivery_hours integer DEFAULT 72,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Insert default config
INSERT INTO delivery_costs_config (base_cost, county_cost, constituency_cost, ward_cost)
VALUES (200, 100, 50, 25)
ON CONFLICT DO NOTHING;

-- Enable RLS
ALTER TABLE delivery_costs_config ENABLE ROW LEVEL SECURITY;

-- Everyone can read config
CREATE POLICY "Anyone can view delivery costs config" ON delivery_costs_config
  FOR SELECT USING (true);

-- Only admins can manage config
CREATE POLICY "Admins can manage delivery costs config" ON delivery_costs_config
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.user_type IN ('admin', 'order_admin')
    )
  );

-- Create customer addresses table for multiple saved addresses
CREATE TABLE IF NOT EXISTS customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  address_label text NOT NULL DEFAULT 'Home',
  county text NOT NULL,
  constituency text NOT NULL,
  ward text,
  additional_info text,
  whatsapp_number text,
  is_default boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on customer_addresses
ALTER TABLE customer_addresses ENABLE ROW LEVEL SECURITY;

-- Users can manage their own addresses
CREATE POLICY "Users can view their own addresses" ON customer_addresses
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own addresses" ON customer_addresses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own addresses" ON customer_addresses
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own addresses" ON customer_addresses
  FOR DELETE USING (auth.uid() = user_id);

-- Create function to ensure only one default address per user
CREATE OR REPLACE FUNCTION ensure_single_default_address()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE customer_addresses 
    SET is_default = false 
    WHERE user_id = NEW.user_id AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for default address
DROP TRIGGER IF EXISTS ensure_single_default_address_trigger ON customer_addresses;
CREATE TRIGGER ensure_single_default_address_trigger
  BEFORE INSERT OR UPDATE ON customer_addresses
  FOR EACH ROW
  EXECUTE FUNCTION ensure_single_default_address();