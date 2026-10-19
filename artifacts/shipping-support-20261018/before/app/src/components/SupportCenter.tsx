import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Home, MessageCircle, Plus, RotateCcw } from 'lucide-react';
import { SupportService } from '@/services/supportService';
import { SupportTicket } from '@/types/support';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLocation, useNavigate } from 'react-router-dom';

const SupportCenter = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [showNewTicket, setShowNewTicket] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    category: 'other',
    priority: 'medium' as 'low' | 'medium' | 'high'
  });

  useEffect(() => {
    loadTickets();
  }, []);

  useEffect(() => {
    if (new URLSearchParams(location.search).get('new') === '1') {
      setShowNewTicket(true);
    }
  }, [location.search]);

  const loadTickets = async () => {
    const { data, error } = await SupportService.getMyTickets();
    if (!error) {
      setTickets(data);
    } else {
      console.error('Failed to load support tickets:', error);
      toast.error('Failed to load support tickets');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await SupportService.createTicket(formData);
    
    if (error) {
      console.error('Failed to create support ticket:', error);
      toast.error(error?.message || 'Failed to create ticket');
    } else {
      toast.success('Support ticket created successfully');
      setShowNewTicket(false);
      setFormData({ subject: '', message: '', category: 'other', priority: 'medium' });
      loadTickets();
    }
    
    setLoading(false);
  };

  const handleLiveChat = async () => {
    setLoading(true);
    const { error } = await SupportService.requestLiveChat();
    
    if (error) {
      toast.error('Failed to start chat');
    } else {
      toast.success('Connecting you with an agent...');
      setShowChat(true);
    }
    
    setLoading(false);
  };

  const getTicketTitle = (ticket: SupportTicket) => ticket.title || ticket.subject || 'Support ticket';
  const getTicketDescription = (ticket: SupportTicket) => ticket.description || ticket.message || '';
  const formatStatus = (status: string) => status.replace(/_/g, ' ');

  return (
    <div className="space-y-6 p-4 pb-28 md:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Support Center</h1>
          <p className="text-sm text-muted-foreground">View your ticket history and replies from the support team.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => navigate('/dashboard')} variant="outline">
            <Home className="mr-2 h-4 w-4" />
            Home
          </Button>
          <Button onClick={handleLiveChat} variant="outline">
            <MessageCircle className="mr-2 h-4 w-4" />
            Chat with Agent
          </Button>
          <Button onClick={() => setShowNewTicket(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Ticket
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Ticket History</h2>
          <Button variant="ghost" size="sm" onClick={loadTickets}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>

        {tickets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <MessageCircle className="h-10 w-10 text-muted-foreground" />
              <div>
                <p className="font-medium">No support tickets yet</p>
                <p className="text-sm text-muted-foreground">Create a ticket and responses will appear here.</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setShowNewTicket(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  New Ticket
                </Button>
                <Button onClick={() => navigate('/dashboard')} variant="outline">
                  <Home className="mr-2 h-4 w-4" />
                  Return Home
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : tickets.map((ticket) => (
          <Card key={ticket.id}>
            <CardHeader>
              <CardTitle className="flex flex-col gap-2 text-base sm:flex-row sm:items-start sm:justify-between md:text-lg">
                <span>{getTicketTitle(ticket)}</span>
                <Badge
                  variant="outline"
                  className={
                    ticket.status === 'open' ? 'border-blue-200 bg-blue-50 text-blue-700' :
                    ticket.status === 'in_progress' ? 'border-yellow-200 bg-yellow-50 text-yellow-700' :
                    ticket.status === 'resolved' ? 'border-green-200 bg-green-50 text-green-700' :
                    'border-gray-200 bg-gray-50 text-gray-700'
                  }
                >
                  {formatStatus(ticket.status)}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Your message</p>
                <p className="mt-1 text-muted-foreground">{getTicketDescription(ticket)}</p>
              </div>
              {ticket.response ? (
                <div className="rounded-md border border-orange-200 bg-orange-50 p-3">
                  <p className="text-sm font-medium text-orange-900">Support response</p>
                  <p className="mt-1 text-sm text-orange-900">{ticket.response}</p>
                  {ticket.responded_at && (
                    <p className="mt-2 text-xs text-orange-700">
                      Responded {new Date(ticket.responded_at).toLocaleString()}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
                  No response yet. You will see the support team reply here.
                </div>
              )}
              <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                <span>Category: {ticket.category}</span>
                <span>Priority: {ticket.priority}</span>
                <span>Created: {new Date(ticket.created_at).toLocaleString()}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showNewTicket} onOpenChange={setShowNewTicket}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Support Ticket</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Input
                placeholder="Subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
              />
            </div>
            
            <div>
              <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="order">Order Issue</SelectItem>
                  <SelectItem value="product">Product Question</SelectItem>
                  <SelectItem value="payment">Payment Issue</SelectItem>
                  <SelectItem value="account">Account Issue</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Select value={formData.priority} onValueChange={(value: any) => setFormData({ ...formData, priority: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Textarea
                placeholder="Describe your issue..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                rows={6}
                required
              />
            </div>

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setShowNewTicket(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Creating...' : 'Create Ticket'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SupportCenter;
