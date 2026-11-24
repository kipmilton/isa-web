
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

// Kenya's 47 counties ordered by population (most populated downwards, KNBS census)
const COUNTIES = [
  "Nairobi County", "Kiambu County", "Nakuru County", "Kakamega County", "Bungoma County",
  "Meru County", "Kilifi County", "Machakos County", "Kisii County", "Mombasa County",
  "Uasin Gishu County", "Narok County", "Kisumu County", "Kitui County", "Kajiado County",
  "Migori County", "Homa Bay County", "Murang'a County", "Siaya County", "Trans Nzoia County",
  "Makueni County", "Turkana County", "Kericho County", "Busia County", "Nandi County",
  "Bomet County", "Kwale County", "Mandera County", "Garissa County", "Wajir County",
  "Nyeri County", "Baringo County", "Nyandarua County", "West Pokot County", "Kirinyaga County",
  "Embu County", "Nyamira County", "Vihiga County", "Laikipia County", "Marsabit County",
  "Elgeyo-Marakwet County", "Tharaka-Nithi County", "Taita-Taveta County", "Tana River County",
  "Samburu County", "Isiolo County", "Lamu County"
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
