from pathlib import Path
import subprocess
root=Path(__file__).resolve().parents[1]
for name in ['VendorOrders','VendorOrderDetail']:
    path=f'src/components/vendor/sections/{name}.tsx'
    s=subprocess.check_output(['git','show',f'HEAD:{path}'],cwd=root).decode('utf-8')
    s=s.replace('// @ts-nocheck', '// @ts-nocheck\nimport { useVendorAcceptance } from "@/hooks/useVendorAcceptance";',1)
    s=s.replace('  const { toast } = useToast();','  const { toast } = useToast();\n  const acceptance = useVendorAcceptance();',1)
    s=s.replace('disabled={true}', 'disabled={!acceptance.canAccept}')
    s=s.replace('title="Order acceptance is temporarily paused until testing resumes on Monday"','title={acceptance.reason}')
    s=s.replace('Order acceptance is temporarily paused for testing and will resume on Monday.','{acceptance.reason}')
    s=s.replace('opacity-60 cursor-not-allowed','disabled:opacity-60 disabled:cursor-not-allowed')
    if name=='VendorOrders':
        s=s.replace('disabled={!acceptance.canAccept}\n                                title=', 'disabled={!acceptance.canAccept || dispatchingId === order.id}\n                                title=')
    (root/path).write_text(s,encoding='utf-8')
path='src/components/CheckoutModal.tsx'
s=subprocess.check_output(['git','show',f'HEAD:{path}'],cwd=root).decode('utf-8')
s=s.replace('// @ts-nocheck','// @ts-nocheck\nimport DeliveryHoursNotice from "@/components/checkout/DeliveryHoursNotice";',1)
s=s.replace('{/* Close Header */}', '<DeliveryHoursNotice />\n          {/* Close Header */}',1)
(root/path).write_text(s,encoding='utf-8')
