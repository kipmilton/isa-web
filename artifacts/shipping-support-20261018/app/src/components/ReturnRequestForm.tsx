import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { OrderWithDetails } from '@/types/order';
import ReturnRequestPanel from './ReturnRequestPanel';
export const ReturnRequestForm = ({ order, onSuccess }: { order: OrderWithDetails; onSuccess: () => void }) => {
  const navigate = useNavigate();
  return <ReturnRequestPanel orderId={order.id} onSuccess={onSuccess} supportButton={<Button variant="outline" onClick={() => navigate(`/support?new=1&order=${encodeURIComponent(order.order_number || order.id)}`)}>Contact support</Button>} />;
};
