// @ts-nocheck
import { analytics } from "@/services/analyticsService";
import { clearConfirmedCheckoutCart } from "@/lib/checkoutCartSnapshot";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/components/ui/use-toast";

/**
 * PesaPal callback landing page (web only).
 * PesaPal redirects the user back here with query params after they complete checkout.
 * We re-verify the transaction status from our backend before declaring success.
 */
export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [status, setStatus] = useState<"checking" | "success" | "failed" | "pending">("checking");
  const [message, setMessage] = useState("Verifying your payment...");

  // PesaPal returns: OrderTrackingId, OrderMerchantReference, OrderNotificationType
  const orderTrackingId = params.get("OrderTrackingId");
  const merchantRef = params.get("OrderMerchantReference");

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!merchantRef) {
        setStatus("failed");
        setMessage("Missing payment reference.");
        return;
      }
      try {
        // Poll up to ~30s for webhook to land
        for (let i = 0; i < 10; i++) {
          const { data, error } = await supabase.functions.invoke("myplug-pay/status", {
            body: { transaction_id: merchantRef },
          });
          if (!active) return;
          if (error) { await new Promise(resolve => setTimeout(resolve, 3000)); continue; }

          if (data?.status === "success") {
            try {
              const { data: auth } = await supabase.auth.getSession();
              if (data.order_id && auth.session?.user.id) await clearConfirmedCheckoutCart(data.order_id, auth.session.user.id);
            } catch { /* Payment remains confirmed even if the cart needs a refresh. */ }
            if (!active) return;
            if (data.order_id) analytics.trackPurchaseCompleted(data.order_id);
            setStatus("success");
            setMessage("Payment confirmed. Your order is ready to view.");
            toast({ title: "Payment successful", description: "Thanks — your order is confirmed." });
            return;
          }
          if (data?.status === "failed") {
            setStatus("failed");
            setMessage("Payment was not successful.");
            return;
          }
          await new Promise((r) => setTimeout(r, 3000));
        }
        // Still pending after polling window
        setStatus("pending");
        setMessage("Payment is still being processed. We'll update your order once confirmed.");
      } catch (e: any) {
        console.error("Verification error:", e);
        if (!active) return;
        setStatus("pending");
        setMessage("We could not verify payment yet. Check My Orders before trying another payment.");
      }
    };
    verify();
    return () => { active = false; };
  }, [merchantRef, orderTrackingId, navigate, toast]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            {status === "checking" && <Loader2 className="h-16 w-16 text-primary animate-spin" />}
            {status === "success" && <CheckCircle2 className="h-16 w-16 text-green-600" />}
            {status === "failed" && <XCircle className="h-16 w-16 text-destructive" />}
            {status === "pending" && <Loader2 className="h-16 w-16 text-amber-500 animate-spin" />}
          </div>
          <CardTitle>
            {status === "checking" && "Verifying Payment"}
            {status === "success" && "Payment Successful"}
            {status === "failed" && "Payment Failed"}
            {status === "pending" && "Payment Pending"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-muted-foreground">{message}</p>
          {merchantRef && (
            <p className="text-xs text-muted-foreground">Reference: {merchantRef}</p>
          )}
          {status === "success" && (
            <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-3">
              <Button variant="outline" onClick={() => navigate("/shop")}>Close</Button>
              <Button onClick={() => navigate("/my-orders")}>View Orders</Button>
              <Button variant="outline" onClick={() => navigate("/shipping")}>Track Shipping</Button>
            </div>
          )}
          {status !== "checking" && status !== "success" && (
            <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
              <Button variant="outline" onClick={() => navigate("/my-orders")}>My Orders</Button>
              <Button onClick={() => navigate("/shop")}>Continue Shopping</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
