import CustomerShipments from '@/components/delivery/CustomerShipments';
export default function MyShipping({ user }: { user: any }) {
  return <CustomerShipments userId={user?.id} />;
}
