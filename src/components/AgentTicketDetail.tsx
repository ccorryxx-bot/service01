import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase, Ticket, Message } from '../lib/supabase';
import { ArrowLeft, Send, User as UserIcon, AlertCircle, Lock, Unlock, Clock, CheckCircle } from 'lucide-react';

interface AgentTicketDetailProps {
  ticket: Ticket;
  onBack: () => void;
}

export function AgentTicketDetail({ ticket, onBack }: AgentTicketDetailProps) {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(ticket.status);
  const [priority, setPriority] = useState(ticket.priority);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchMessages();

    const channel = supabase
      .channel(`ticket:${ticket.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ticket_messages',
          filter: `ticket_id=eq.${ticket.id}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          fetchMessages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [ticket.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('ticket_messages')
      .select('*, sender:profiles(*)')
      .eq('ticket_id', ticket.id)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setMessages(data);
    }
    setLoading(false);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;

    setSending(true);
    const { error } = await supabase.from('ticket_messages').insert({
      ticket_id: ticket.id,
      sender_id: user?.id,
      message: newMessage.trim(),
      is_internal: isInternalNote,
    });

    if (!error) {
      setNewMessage('');
    }
    setSending(false);
  };

  const handleAssignToMe = async () => {
    const { error } = await supabase
      .from('support_tickets')
      .update({
        agent_id: user?.id,
        status: 'in_progress',
        updated_at: new Date().toISOString(),
      })
      .eq('id', ticket.id);

    if (!error) {
      onBack();
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    const updateData: any = {
      status: newStatus,
      updated_at: new Date().toISOString(),
    };

    if (newStatus === 'closed' || newStatus === 'resolved') {
      updateData.closed_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('support_tickets')
      .update(updateData)
      .eq('id', ticket.id);

    if (!error) {
      setStatus(newStatus as any);
    }
  };

  const handlePriorityChange = async (newPriority: string) => {
    const { error } = await supabase
      .from('support_tickets')
      .update({
        priority: newPriority,
        updated_at: new Date().toISOString(),
      })
      .eq('id', ticket.id);

    if (!error) {
      setPriority(newPriority as any);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex">
      <div className="w-80 bg-slate-800/50 border-r border-slate-700/50 flex flex-col">
        <div className="p-4 border-b border-slate-700/50">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to dashboard
          </button>
        </div>

        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-2">Status</label>
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900/50 border border-slate-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_customer">Waiting for Customer</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-400 mb-2">Priority</label>
            <select
              value={priority}
              onChange={(e) => handlePriorityChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900/50 border border-slate-600/50 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          {!ticket.agent_id && (
            <button
              onClick={handleAssignToMe}
              className="w-full py-2 px-4 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-medium rounded-lg shadow-lg hover:shadow-xl transition-all"
            >
              Assign to Me
            </button>
          )}

          {ticket.agent_id && (
            <div className="p-3 bg-slate-900/50 border border-slate-600/50 rounded-lg">
              <p className="text-sm text-slate-400">Assigned to</p>
              <p className="text-white font-medium">{ticket.agent?.full_name || profile?.full_name}</p>
            </div>
          )}

          <div className="p-3 bg-slate-900/50 border border-slate-600/50 rounded-lg">
            <p className="text-sm text-slate-400 mb-1">Customer</p>
            <p className="text-white font-medium">{ticket.customer?.full_name}</p>
            <p className="text-xs text-slate-500">{ticket.customer?.email}</p>
          </div>

          <div className="p-3 bg-slate-900/50 border border-slate-600/50 rounded-lg">
            <p className="text-sm text-slate-400 mb-1">Category</p>
            <p className="text-white">{ticket.category || 'Not specified'}</p>
          </div>

          <div className="p-3 bg-slate-900/50 border border-slate-600/50 rounded-lg">
            <p className="text-sm text-slate-400">Created</p>
            <p className="text-white text-sm">{new Date(ticket.created_at).toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <header className="bg-slate-800/50 backdrop-blur border-b border-slate-700/50 px-6 py-4">
          <h1 className="text-xl font-bold text-white">{ticket.subject}</h1>
          <p className="text-sm text-slate-400">#{ticket.id.slice(0, 8)}</p>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-6 bg-slate-800/30 border border-slate-700/50 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full flex items-center justify-center flex-shrink-0">
                <UserIcon className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-white">{ticket.customer?.full_name}</span>
                  <span className="text-xs text-slate-500">{new Date(ticket.created_at).toLocaleString()}</span>
                </div>
                <p className="text-slate-300 whitespace-pre-wrap">{ticket.description}</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {messages.map((message) => {
              const isMine = message.sender_id === user?.id;
              return (
                <div
                  key={message.id}
                  className={`${message.is_internal ? 'bg-orange-500/10 border-orange-500/30' : isMine ? 'bg-blue-500/10 border-blue-500/30' : 'bg-slate-800/50 border-slate-700/50'} border rounded-xl p-4`}
                >
                  {message.is_internal && (
                    <div className="flex items-center gap-1 text-orange-400 text-xs mb-2">
                      <Lock className="w-3 h-3" />
                      <span>Internal Note</span>
                    </div>
                  )}
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      isMine ? 'bg-gradient-to-r from-blue-500 to-cyan-500' : 'bg-slate-700'
                    }`}>
                      <UserIcon className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-white">{message.sender?.full_name || 'Unknown'}</span>
                        <span className="text-xs text-slate-500">
                          {new Date(message.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-300 whitespace-pre-wrap">{message.message}</p>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="border-t border-slate-700/50 p-4 bg-slate-800/50">
          <form onSubmit={handleSendMessage} className="space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsInternalNote(!isInternalNote)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isInternalNote
                    ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                    : 'bg-slate-700/50 text-slate-400 border border-slate-600/50 hover:text-white'
                }`}
              >
                {isInternalNote ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                {isInternalNote ? 'Internal Note' : 'Public Reply'}
              </button>
            </div>
            <div className="flex gap-3">
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={isInternalNote ? 'Add internal note (only visible to agents)...' : 'Type your reply...'}
                className="flex-1 px-4 py-3 bg-slate-900/50 border border-slate-600/50 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent transition-all resize-none"
                rows={2}
              />
              <button
                type="submit"
                disabled={sending || !newMessage.trim()}
                className="px-6 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-medium rounded-lg shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
