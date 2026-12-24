import { useState } from 'react';
import { Send, Bot } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { AiUnavailableBanner } from '../../components/StateBlock';
import { customerService } from '../../services/customerService';
import { getErrorMessage, isAiUnavailableError } from '../../utils/validation';

export function ChatbotPage() {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'system',
      text: 'Connected to GearBeacon AI Support endpoint (/api/v1/customer/chatbot/query). Ask about service intervals, bookings, or insurance claims.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [aiOffline, setAiOffline] = useState('');

  const handleSend = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || sending) return;

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: q }]);
    setInput('');
    setSending(true);
    setAiOffline('');

    try {
      const res = await customerService.sendChatbotQuery({ query: q });
      const reply = res.data?.reply || res.data?.answer || res.message || 'Response received.';
      setMessages((prev) => [...prev, { id: `b-${Date.now()}`, sender: 'bot', text: reply }]);
    } catch (err) {
      const msg = getErrorMessage(err);
      if (isAiUnavailableError(err)) {
        setAiOffline(msg);
      }
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, sender: 'system', text: `Unable to get AI response: ${msg}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Customer Support Chatbot"
        subtitle="AI-powered service assistant backed by the GearBeacon Python AI/ML service."
        breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'Support Chatbot' }]}
      />

      {aiOffline && (
        <div className="mb-4">
          <AiUnavailableBanner message={aiOffline} />
        </div>
      )}

      <div className="chat-layout">
        <div className="card-header">
          <div className="flex items-center gap-2">
            <Bot size={20} className="text-purple" />
            <div>
              <div className="card-title">GearBeacon Assistant</div>
              <div className="card-subtitle">Live API integration (no fabricated offline answers)</div>
            </div>
          </div>
        </div>

        <div className="chat-messages">
          {messages.map((m) => (
            <div key={m.id} className={`chat-bubble ${m.sender}`}>
              {m.text}
            </div>
          ))}
          {sending && <div className="chat-bubble system">Waiting for AI service response...</div>}
        </div>

        <form className="chat-input-bar" onSubmit={handleSend}>
          <input
            className="form-control"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about periodic service, roadside help, or claims..."
            disabled={sending}
          />
          <button type="submit" className="btn btn-primary" disabled={sending || !input.trim()}>
            <Send size={16} /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
