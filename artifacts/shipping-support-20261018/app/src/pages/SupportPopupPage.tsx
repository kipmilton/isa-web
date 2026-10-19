import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import SupportModal from '@/components/SupportModal';
export default function SupportPopupPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { ticketId } = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const order = params.get('order');
  return <SupportModal isOpen user={user} initialTicketId={ticketId} startWithNewTicket={params.get('new') === '1'} initialSubject={order ? `Order ${order}` : ''}
    onNavigateToChat={() => navigate('/chat')} onClose={() => { if (window.history.state?.idx > 0) navigate(-1); else navigate('/'); }} />;
}
