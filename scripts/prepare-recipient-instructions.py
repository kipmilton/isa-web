from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
app = Path('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01')
folder = root / 'artifacts/recipient-instructions-20261018'

def edit(repo, rel, transform):
    source = (root if repo == 'web' else app) / rel
    backup = folder / 'before' / repo / rel
    backup.parent.mkdir(parents=True, exist_ok=True)
    if not backup.exists(): backup.write_bytes(source.read_bytes())
    text = transform(backup.read_text(encoding='utf-8-sig'))
    target = source if repo == 'web' else folder / 'app' / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding='utf-8')

def checkout(s):
    s = 'import { accountRecipientName, validateRecipientName, courierInstructions } from "@/lib/orderRecipient";\nimport { RecipientNameInput, PackagingInstructionsInput } from "@/components/checkout/OrderRecipientFields";\n' + s
    s = s.replace('const [customInstructions, setCustomInstructions] = useState("");', 'const [customInstructions, setCustomInstructions] = useState("");\n  const [recipientName, setRecipientName] = useState(accountRecipientName(user));\n  const [packagingInstructions, setPackagingInstructions] = useState("");')
    s = s.replace('setCustomInstructions("");', 'setCustomInstructions("");\n      setRecipientName(accountRecipientName(user));\n      setPackagingInstructions("");')
    s = s.replace('    setPaying(true);', '''    try { validateRecipientName(recipientName); } catch (error) {
      toast({ title: "Recipient name required", description: (error as Error).message, variant: "destructive" });
      return;
    }
    setPaying(true);''', 1)
    s = re.sub(r'const fullNotes = \[.*?\.join\(" \| "\);', 'const fullNotes = courierInstructions(activeNotes, customInstructions);', s, count=1, flags=re.S)
    s = s.replace('notes: fullNotes,', 'notes: fullNotes,\n        recipient_name: validateRecipientName(recipientName),\n        delivery_instructions: fullNotes,\n        packaging_instructions: packagingInstructions.trim(),')
    s = s.replace('<InstructionsStep\n', '<InstructionsStep\n              recipientName={recipientName}\n              setRecipientName={setRecipientName}\n              packagingInstructions={packagingInstructions}\n              setPackagingInstructions={setPackagingInstructions}\n', 1)
    start = s.index('function InstructionsStep({')
    a, b = s[:start], s[start:]
    b = b.replace('  isGift,', '  recipientName, setRecipientName, packagingInstructions, setPackagingInstructions,\n  isGift,', 1)
    b = b.replace('  isGift: boolean;', '  recipientName: string;\n  setRecipientName: (value: string) => void;\n  packagingInstructions: string;\n  setPackagingInstructions: (value: string) => void;\n  isGift: boolean;', 1)
    b = b.replace('      <label', '      <RecipientNameInput value={recipientName} onChange={setRecipientName} />\n\n      <label', 1)
    b = b.replace('value={instructions}', 'maxLength={800}\n          value={instructions}', 1)
    b = b.replace('      <button\n        type="button"\n        onClick={onNext}', '      <PackagingInstructionsInput value={packagingInstructions} onChange={setPackagingInstructions} />\n\n      <button\n        type="button"\n        onClick={onNext}', 1)
    assert 'RecipientNameInput value=' in b and 'PackagingInstructionsInput value=' in b
    result = a+b
    if '// @ts-nocheck\n' in result:
        result = '// @ts-nocheck\n' + result.replace('// @ts-nocheck\n', '')
    return result

for repo, rel in [('web','src/components/CheckoutModal.tsx'), ('app','src/components/EnhancedCheckoutModal.tsx')]: edit(repo,rel,checkout)

def service(s):
    pattern = r'(\s+customer_phone: (?:orderData|request)\.customer_phone[^\n]*\n)'
    m = re.search(pattern,s)
    assert m, 'Customer phone insertion not found'
    obj = 'orderData' if 'orderData.' in m[0] else 'request'
    return s[:m.end()] + f'          recipient_name: {obj}.recipient_name,\n          delivery_instructions: {obj}.delivery_instructions,\n          packaging_instructions: {obj}.packaging_instructions,\n' + s[m.end():]

for repo in ['web','app']:
    edit(repo,'src/services/orderService.ts',service)
    def types(s):
        s = s.replace('  customer_phone?: string;', '  customer_phone?: string;\n  recipient_name?: string;\n  customer_name?: string;\n  delivery_instructions?: string;\n  packaging_instructions?: string;')
        s = s.replace('  pickup_location?: string;', '  pickup_location?: string | { address?: string; latitude?: number; longitude?: number };')
        if repo == 'app':
            s = s.replace('export interface Order {', 'export interface Order {\n  pickup_location?: string | { address?: string; latitude?: number; longitude?: number };\n  packaging_guidelines?: string;')
        return s
    edit(repo,'src/types/order.ts',types)

def web_detail(s):
    s = s.replace("import { useVendorAcceptance }", "import { VendorRecipientSummary } from '@/components/vendor/VendorRecipientSummary';\nimport { useVendorAcceptance }",1)
    s = re.sub(r'// Fetch vendor location.*?\n    } catch', "const pickup = await DeliveryService.getVendorPickupLocation(user.id);\n      if (pickup) setVendorPickupLocation(pickup);\n    } catch",s,count=1,flags=re.S)
    s = s.replace('useState<{ county?: string; constituency?: string; ward?: string }>({})','useState<{ address?: string; county?: string; constituency?: string; ward?: string }>({})')
    start=s.index('          {/* Customer Info - Limited for vendor privacy */}')
    end=s.index('          {/* Order Items */}',start)
    s=s[:start]+'          <VendorRecipientSummary order={order} fallbackPickup={vendorPickupLocation} />\n\n'+s[end:]
    start=s.index('          {/* Packaging Guidelines */}')
    end=s.index('          {/* Actions - Only Accept, no Decline */}',start)
    s=s[:start]+s[end:]
    s=s.replace('deliveryFee: order.shipping_amount || 0,','deliveryFee: 0,').replace('customerRequests: order.customer_additional_requests,','').replace('pickupLocation: vendorPickupLocation,','pickupLocation: order.pickup_location || vendorPickupLocation,').replace("customerName: order.customer_email?.split('@')[0] || 'Customer'", "customerName: order.recipient_name || order.customer_name || 'Customer'")
    s=s.replace('[vendorPickupLocation.county, vendorPickupLocation.constituency, vendorPickupLocation.ward].filter(Boolean).join(\', \')', "vendorPickupLocation.address || [vendorPickupLocation.county, vendorPickupLocation.constituency, vendorPickupLocation.ward].filter(Boolean).join(', ')")
    s=s.replace('formatPrice(order.shipping_amount || 0)','formatPrice(0)')
    return s
edit('web','src/components/vendor/sections/VendorOrderDetail.tsx',web_detail)

def web_orders(s):
    s=re.sub(r"      const \{ data: profile \} = await supabase.*?\n    } catch", '      const pickup = await DeliveryService.getVendorPickupLocation(vendorId);\n      if (pickup) setVendorPickupLocation(pickup);\n    } catch',s,count=1,flags=re.S)
    s=s.replace('useState<{ county?: string; constituency?: string; ward?: string }>({})','useState<{ address?: string; county?: string; constituency?: string; ward?: string }>({})')
    s=s.replace('deliveryFee: order.shipping_amount || 0,','deliveryFee: 0,').replace('customerRequests: order.customer_additional_requests,','').replace('pickupLocation: vendorPickupLocation,','pickupLocation: order.pickup_location || vendorPickupLocation,').replace("customerName: order.customer_email?.split('@')[0] || 'Customer'", "customerName: order.recipient_name || order.customer_name || 'Customer'")
    s=s.replace('[vendorPickupLocation.county, vendorPickupLocation.constituency, vendorPickupLocation.ward].filter(Boolean).join(\', \')', "vendorPickupLocation.address || [vendorPickupLocation.county, vendorPickupLocation.constituency, vendorPickupLocation.ward].filter(Boolean).join(', ')")
    return s
edit('web','src/components/vendor/sections/VendorOrders.tsx',web_orders)

def app_detail(s):
    s='import { VendorRecipientSummary } from "@/components/vendor/VendorRecipientSummary";\n'+s
    assert '{/* Action Bar */}' in s
    return s.replace('{/* Action Bar */}', '<VendorRecipientSummary order={order} />\n\n      {/* Action Bar */}',1)
edit('app','src/components/vendor/VendorOrderDetail.tsx',app_detail)

def app_download(s):
    return s.replace('    `Status: ${order.status.replace', '''    `Recipient: ${order.recipient_name || order.customer_name || 'Customer'}`,
    `Your pickup location: ${typeof order.pickup_location === 'object' ? order.pickup_location?.address || 'Location not set' : 'Location not set'}`,
    `Delivery fee: ${money(0)}`,
    ...(order.packaging_instructions ? [`Packaging instructions: ${order.packaging_instructions}`] : []),
    `Status: ${order.status.replace''')
edit('app','src/services/vendorOrderDownload.ts',app_download)

for rel in ['src/lib/orderRecipient.ts','src/components/checkout/OrderRecipientFields.tsx','src/components/vendor/VendorRecipientSummary.tsx','supabase/functions/_shared/littleCab/recipient.ts','supabase/functions/_shared/littleCab/automation.ts','supabase/migrations/20261018130000_recipient_and_private_order_instructions.sql']:
    target=folder/'app'/rel
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes((root/rel).read_bytes())
print('Prepared website edits and app staging files.')
