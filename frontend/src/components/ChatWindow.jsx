import React, { useState, useEffect, useRef } from 'react';
import { Send, X, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const API = 'http://localhost:8000';

export default function ChatWindow({ conversation, onClose }) {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputMsg, setInputMsg] = useState('');
  const ws = useRef(null);
  const messagesEndRef = useRef(null);

  const otherUser = conversation.other_user;

  useEffect(() => {
    // Fetch initial messages
    fetchMessages();

    // Connect WebSocket
    const wsUrl = `ws://localhost:8000/api/ws/chat?token=${token}`;
    ws.current = new WebSocket(wsUrl);

    ws.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'chat' && data.conversation_id === conversation.id) {
        setMessages(prev => [...prev, data]);
        // Send read receipt if we received it
        if (data.sender_id !== user.id) {
          ws.current.send(JSON.stringify({ type: 'read', message_id: data.message_id }));
        }
      } else if (data.type === 'read_receipt') {
        setMessages(prev => prev.map(m => m.id === data.message_id ? { ...m, read_status: 'Read' } : m));
      }
    };

    return () => {
      if (ws.current) ws.current.close();
    };
  }, [conversation.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchMessages = async () => {
    try {
      const res = await axios.get(`${API}/api/networking/conversations/${conversation.id}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessages(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({
        type: 'chat',
        conversation_id: conversation.id,
        receiver_id: otherUser.id,
        message: inputMsg
      }));
      setInputMsg('');
    }
  };

  return (
    <div className="flex flex-col h-[500px] w-[400px] bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="h-10 w-10 bg-slate-800 rounded-full flex items-center justify-center overflow-hidden">
            {otherUser?.profile_photo ? (
              <img src={otherUser.profile_photo} alt="" className="h-full w-full object-cover" />
            ) : (
              <User className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">{otherUser?.full_name}</h3>
            <span className="text-[10px] text-cyan-400 font-bold">Online</span>
          </div>
        </div>
        <button onClick={onClose} className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-lg transition">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, i) => {
          const isMe = m.sender_id === user.id;
          return (
            <div key={i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl p-3 text-sm ${isMe ? 'bg-cyan-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-200 rounded-bl-none'}`}>
                {m.message}
                <div className={`text-[9px] mt-1 text-right ${isMe ? 'text-cyan-200' : 'text-slate-400'}`}>
                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {isMe && <span className="ml-2">{m.read_status === 'Read' ? '✓✓' : '✓'}</span>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-slate-900 border-t border-slate-800">
        <form onSubmit={sendMessage} className="flex space-x-2">
          <input
            type="text"
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
          />
          <button type="submit" className="p-2.5 bg-cyan-500 text-white rounded-xl hover:bg-cyan-400 transition">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
