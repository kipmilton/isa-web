import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Check, Package, MapPin, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface TrackingCodeDisplayProps {
  orderId: string;
  onTrackingCodeGenerated?: (trackingCode: string) => void;
}

const TrackingCodeDisplay: React.FC<TrackingCodeDisplayProps> = ({
  orderId,
  onTrackingCodeGenerated
}) => {
  const [trackingCode, setTrackingCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const callbackRef=useRef(onTrackingCodeGenerated);
  useEffect(()=>{callbackRef.current=onTrackingCodeGenerated;},[onTrackingCodeGenerated]);
  const lastNotified=useRef('');
  useEffect(()=>{
    let active=true,pending=false;
    setTrackingCode(null);setLoading(true);
    const load=async()=>{
      if(pending)return;pending=true;
      try {
        const {data,error}=await (supabase as any).from('customer_deliveries_safe')
          .select('courier_reference,status').eq('order_id',orderId)
          .in('courier_provider',['dhl','fargo']).in('status',['in_transit','out_for_delivery','dispatched','delivered'])
          .order('created_at',{ascending:true}).limit(1).maybeSingle();
        if(error)throw error;
        if(!active)return;
        const reference=data?.courier_reference || null;
        setTrackingCode(reference);
        if(reference && lastNotified.current!==orderId+':'+reference){lastNotified.current=orderId+':'+reference;callbackRef.current?.(reference);}
      }catch{if(active)setTrackingCode(null);}finally{pending=false;if(active)setLoading(false);}
    };
    void load();const timer=window.setInterval(()=>void load(),15000);
    return()=>{active=false;window.clearInterval(timer);};
  },[orderId]);

  const copyToClipboard = async () => {
    if (trackingCode) {
      try {
        await navigator.clipboard.writeText(trackingCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (error) {
        console.error('Failed to copy tracking code:', error);
      }
    }
  };

  if (loading) {
    return (
      <Card className="w-full">
        <CardContent className="p-4">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm text-gray-600">Loading tracking code...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!trackingCode) {
    return (
      <Card className="w-full">
        <CardContent className="p-4">
          <div className="text-center text-gray-500">
            <Package className="w-8 h-8 mx-auto mb-2 text-gray-400" />
            <p className="text-sm">Your courier tracking reference will appear here after collection.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full border-green-200 bg-green-50">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Package className="w-5 h-5 text-green-600" />
          Courier Tracking Reference
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-white p-4 rounded-lg border-2 border-dashed border-green-300">
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-2">Your courier reference is:</p>
            <div className="flex items-center justify-center gap-2 mb-3">
              <code className="text-2xl font-mono font-bold text-green-700 bg-green-100 px-4 py-2 rounded">
                {trackingCode}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={copyToClipboard}
                className="text-green-600 border-green-300 hover:bg-green-50"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            {copied && (
              <p className="text-xs text-green-600">Copied to clipboard!</p>
            )}
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <Clock className="w-4 h-4 text-amber-600 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-800">Important Instructions:</p>
              <ul className="text-amber-700 mt-1 space-y-1">
                <li>Use this reference on your courier's official tracking page.</li>
                <li>This is a tracking reference, not your delivery handover code.</li>
                <li>Use Get rider code only after checking your order on arrival.</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <MapPin className="w-4 h-4" />
          <span>Track your delivery on our website using this code</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default TrackingCodeDisplay;
