// @ts-nocheck
import { useNavigate, useSearchParams } from "react-router-dom";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PaymentFailed() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ref = params.get("OrderMerchantReference") || params.get("ref");

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <XCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
          <CardTitle>Payment Failed</CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-muted-foreground">
            Your payment didn't go through. No money has been charged.
          </p>
          {ref && <p className="text-xs text-muted-foreground">Reference: {ref}</p>}
          <div className="flex gap-2 justify-center pt-2">
            <Button variant="outline" onClick={() => navigate("/shop")}>Continue Shopping</Button>
            <Button onClick={() => navigate(-1)}>Try Again</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
