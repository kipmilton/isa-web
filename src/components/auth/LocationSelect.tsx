
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface LocationSelectProps {
  // Callback retained as (county, constituency, ward) for backward compatibility.
  // Constituency and ward are now always emitted as empty strings.
  onLocationChange: (county: string, constituency: string, ward?: string) => void;
  required?: boolean;
  initialLocation?: {
    county: string;
    constituency?: string;
    ward?: string;
  };
}

const COUNTIES = [
  "Baringo County","Bomet County","Bungoma County","Busia County","Elgeyo-Marakwet County",
  "Embu County","Garissa County","Homa Bay County","Isiolo County","Kajiado County",
  "Kakamega County","Kericho County","Kiambu County","Kilifi County","Kirinyaga County",
  "Kisii County","Kisumu County","Kitui County","Kwale County","Laikipia County",
  "Lamu County","Machakos County","Makueni County","Mandera County","Marsabit County",
  "Meru County","Migori County","Mombasa County","Murang'a County","Nairobi County",
  "Nakuru County","Nandi County","Narok County","Nyamira County","Nyandarua County",
  "Nyeri County","Samburu County","Siaya County","Taita-Taveta County","Tana River County",
  "Tharaka-Nithi County","Trans Nzoia County","Turkana County","Uasin Gishu County",
  "Vihiga County","Wajir County","West Pokot County"
];

const LocationSelect = ({ onLocationChange, required = false, initialLocation }: LocationSelectProps) => {
  const [selectedCounty, setSelectedCounty] = useState<string>(initialLocation?.county || "");

  const handleCountyChange = (county: string) => {
    setSelectedCounty(county);
    // Emit empty constituency/ward to keep existing call sites working unchanged.
    onLocationChange(county, "", "");
  };

  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="county">County</Label>
        <Select value={selectedCounty} onValueChange={handleCountyChange} required={required}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select County" />
          </SelectTrigger>
          <SelectContent>
            {COUNTIES.map((county) => (
              <SelectItem key={county} value={county}>
                {county}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default LocationSelect;
