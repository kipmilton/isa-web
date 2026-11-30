import { useState, useEffect } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Download, Eye, Loader } from 'lucide-react';
import { toast } from 'sonner';
import {
  exportChatForTraining,
  exportAsJSONL,
  exportAsCSV,
  exportAsTXT,
  downloadFile,
  getAllConversationsForAdmin,
} from '@/utils/exportConversations';
import ConversationDetailModal from '@/components/admin/ConversationDetailModal';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AdminGiftConversations from '@/components/admin/sections/AdminGiftConversations';

interface ConversationRow {
  id: string;
  user_profiles: {
    full_name: string;
    gender?: string;
    email: string;
  };
  platform: string;
  language: string;
  started_at: string;
  ended_at?: string;
  is_active: boolean;
  message_count: number;
  chat_messages?: Array<any>;
}

interface Conversation extends ConversationRow {
  gpt_model_count?: { [key: string]: number };
  sql_query_count?: number;
  total_tokens?: number;
}

export default function AdminConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'all'>('all');

  // Pagination
  const [page, setPage] = useState(0);
  const [pageSize] = useState(20);
  const [totalCount, setTotalCount] = useState(0);

  // Fetch conversations
  useEffect(() => {
    const fetchConversations = async () => {
      setLoading(true);
      try {
        // Calculate date filter
        const startDate = getStartDate(dateRange);
        const filters = {
          platform: platformFilter || undefined,
          language: languageFilter || undefined,
          startDate: startDate || undefined,
          searchTerm: searchTerm || undefined,
        };

        const { data, count } = await getAllConversationsForAdmin(pageSize, page * pageSize, filters);
        setConversations(data as Conversation[]);
        setTotalCount(count);
        const { data: outcomeRows, error: outcomeError } = await (supabase.from('conversation_outcomes' as any)
          .select('conversation_id, outcome') as any);
        if (outcomeError) throw outcomeError;
        setOutcomes(Object.fromEntries((outcomeRows || []).map((row: any) => [row.conversation_id, row.outcome])));
      } catch (error) {
        console.error('Error fetching conversations:', error);
        toast.error('Failed to load conversations');
      } finally {
        setLoading(false);
      }
    };

    fetchConversations();
  }, [searchTerm, platformFilter, languageFilter, dateRange, page]);

  const getStartDate = (range: string): string | null => {
    const now = new Date();
    switch (range) {
      case 'today':
        return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return weekAgo.toISOString();
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        return monthAgo.toISOString();
      default:
        return null;
    }
  };

  const handleExport = async (conversationId: string, format: 'json' | 'jsonl' | 'csv' | 'txt') => {
    setExportingId(conversationId);
    try {
      const conversation = conversations.find((c) => c.id === conversationId);
      if (!conversation) return;

      let content: string;
      let filename: string;
      let mimeType: string;

      switch (format) {
        case 'json':
          const jsonData = await exportChatForTraining(conversationId);
          content = JSON.stringify(jsonData, null, 2);
          filename = `training_${conversationId}.json`;
          mimeType = 'application/json';
          break;
        case 'jsonl':
          content = await exportAsJSONL(conversationId);
          filename = `training_${conversationId}.jsonl`;
          mimeType = 'application/jsonl';
          break;
        case 'csv':
          content = await exportAsCSV(conversationId);
          filename = `training_${conversationId}.csv`;
          mimeType = 'text/csv';
          break;
        case 'txt':
          content = await exportAsTXT(conversationId);
          filename = `training_${conversationId}.txt`;
          mimeType = 'text/plain';
          break;
      }

      downloadFile(content, filename, mimeType);
      toast.success(`Exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error('Error exporting conversation:', error);
      toast.error('Failed to export conversation');
    } finally {
      setExportingId(null);
    }
  };

  const saveOutcome = async (conversationId: string, outcome: string) => {
    if (!outcome) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await (supabase.from('conversation_outcomes' as any).upsert({
        conversation_id: conversationId,
        admin_id: user.id,
        outcome,
        updated_at: new Date().toISOString(),
      }) as any);
      if (error) throw error;
      setOutcomes((current) => ({ ...current, [conversationId]: outcome }));
      toast.success('Conversation outcome saved');
    } catch (error) {
      console.error('Could not save conversation outcome:', error);
      toast.error('Could not save outcome. Apply the latest database migration first.');
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">AI Conversations</h1>
        <p className="text-gray-600 mt-2">Search by customer to review every chat, open the full message history, and record whether they found what they needed.</p>
      </div>

      <Tabs defaultValue="chats" className="space-y-5">
        <TabsList className="grid h-auto w-full max-w-md grid-cols-2 rounded-xl p-1">
          <TabsTrigger value="chats" className="rounded-lg py-2.5">Chats</TabsTrigger>
          <TabsTrigger value="gifts" className="rounded-lg py-2.5">Gifts</TabsTrigger>
        </TabsList>
        <TabsContent value="chats" className="mt-0 space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Conversations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {conversations.filter((c) => c.is_active).length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Messages</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {conversations.reduce((sum, c) => sum + (c.message_count || 0), 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Tokens</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {conversations.reduce((sum, c) => sum + (c.total_tokens || 0), 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">Search (Name/Email)</label>
              <Input
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(0);
                }}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">Platform</label>
              <Select value={platformFilter || 'all'} onValueChange={(value) => {
                setPlatformFilter(value === 'all' ? '' : value);
                setPage(0);
              }}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All platforms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All platforms</SelectItem>
                  <SelectItem value="website">Website</SelectItem>
                  <SelectItem value="mobile_app">Mobile App</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">Language</label>
              <Select value={languageFilter || 'all'} onValueChange={(value) => {
                setLanguageFilter(value === 'all' ? '' : value);
                setPage(0);
              }}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="All languages" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All languages</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="sw">Swahili</SelectItem>
                  <SelectItem value="es">Spanish</SelectItem>
                  <SelectItem value="fr">French</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">Date Range</label>
              <Select value={dateRange} onValueChange={(value: any) => {
                setDateRange(value);
                setPage(0);
              }}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">Last 7 days</SelectItem>
                  <SelectItem value="month">Last 30 days</SelectItem>
                  <SelectItem value="all">All time</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Conversations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Conversations</CardTitle>
          <CardDescription>showing {conversations.length} of {totalCount} conversations</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Gender</TableHead>
                      <TableHead>Platform</TableHead>
                      <TableHead>Language</TableHead>
                      <TableHead>Messages</TableHead>
                      <TableHead>SQL Queries</TableHead>
                      <TableHead>Tokens</TableHead>
                      <TableHead>Started</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Customer outcome</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {conversations.length === 0 ? (
                      <TableRow>
                          <TableCell colSpan={11} className="text-center py-8 text-gray-500">
                          No conversations found
                        </TableCell>
                      </TableRow>
                    ) : (
                      conversations.map((conv) => (
                        <TableRow key={conv.id} className="hover:bg-gray-50">
                          <TableCell className="font-medium">
                            {conv.user_profiles?.full_name || 'Unknown'}
                          </TableCell>
                          <TableCell>{conv.user_profiles?.gender || '-'}</TableCell>
                          <TableCell className="capitalize">{conv.platform}</TableCell>
                          <TableCell>{(conv.language || 'en').toUpperCase()}</TableCell>
                          <TableCell>{conv.message_count || 0}</TableCell>
                          <TableCell>{conv.sql_query_count || 0}</TableCell>
                          <TableCell>{(conv.total_tokens || 0).toLocaleString()}</TableCell>
                          <TableCell>
                            {new Date(conv.started_at).toLocaleDateString()} 
                            <br />
                            <span className="text-xs text-gray-500">
                              {new Date(conv.started_at).toLocaleTimeString()}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                conv.is_active
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {conv.is_active ? 'Active' : 'Ended'}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Select value={outcomes[conv.id] || 'unreviewed'} onValueChange={(value) => saveOutcome(conv.id, value)}>
                              <SelectTrigger className="min-w-44"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="unreviewed">Unreviewed</SelectItem>
                                <SelectItem value="got_what_they_wanted">Got what they wanted</SelectItem>
                                <SelectItem value="still_looking">Still looking</SelectItem>
                                <SelectItem value="unclear">Unclear</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedConversation(conv.id);
                                  setShowDetailModal(true);
                                }}
                                title="View details"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>

                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleExport(conv.id, 'json')}
                                  disabled={exportingId === conv.id}
                                  title="Export as JSON"
                                >
                                  {exportingId === conv.id ? (
                                    <Loader className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Download className="w-4 h-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleExport(conv.id, 'csv')}
                                  disabled={exportingId === conv.id}
                                  title="Export as CSV"
                                >
                                  CSV
                                </Button>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex justify-between items-center mt-6">
                <div className="text-sm text-gray-600">
                  Page {page + 1} of {totalPages || 1}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setPage(Math.max(0, page - 1))}
                    disabled={page === 0}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setPage(page + 1)}
                    disabled={page >= totalPages - 1}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail Modal */}
      {selectedConversation && (
        <ConversationDetailModal
          conversationId={selectedConversation}
          isOpen={showDetailModal}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedConversation(null);
          }}
        />
      )}
        </TabsContent>
        <TabsContent value="gifts" className="mt-0">
          <AdminGiftConversations />
        </TabsContent>
      </Tabs>
    </div>
  );
}
