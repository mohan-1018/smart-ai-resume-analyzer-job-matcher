
import React, { useState, useEffect, useRef } from 'react';
import { createCareerChat } from '../services/geminiService';
import { GenerateContentResponse } from "@google/genai";

interface Message {
  role: 'user' | 'model';
  text: string;
}

const AIChatBox: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: 'Hi! I’m your SmartAI Career Assistant. How can I help you land your dream job today?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !chatRef.current) {
      chatRef.current = createCareerChat();
    }
    scrollToBottom();
  }, [isOpen, messages]);

  const handleSend = async (e?: React.FormEvent, customText?: string) => {
    e?.preventDefault();
    const textToSend = customText || input.trim();
    if (!textToSend || isTyping) return;

    const userMessage: Message = { role: 'user', text: textToSend };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      if (!chatRef.current) chatRef.current = createCareerChat();
      
      const streamResponse = await chatRef.current.sendMessageStream({ message: textToSend });
      let fullResponse = "";
      
      // Add a placeholder message for the AI that we will update
      setMessages(prev => [...prev, { role: 'model', text: '' }]);

      for await (const chunk of streamResponse) {
        const c = chunk as GenerateContentResponse;
        fullResponse += c.text;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1] = { role: 'model', text: fullResponse };
          return newMessages;
        });
      }
    } catch (error) {
      setMessages(prev => [...prev, { role: 'model', text: 'Sorry, I encountered an error. Please check your connection and try again.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  const quickPrompts = [
    "How do I improve my ATS score?",
    "What are top tech skills in 2026?",
    "Review my formatting tips"
  ];

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-6 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all z-40 animate-bounce hover:animate-none"
      >
        <i className="fas fa-comment-dots text-xl"></i>
      </button>
    );
  }

  return (
    <div className="fixed bottom-24 right-6 w-80 md:w-96 h-[500px] bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl border border-gray-100 dark:border-slate-800 flex flex-col overflow-hidden z-[60] animate-fadeIn">
      {/* Header */}
      <div className="bg-indigo-600 p-6 text-white flex justify-between items-center shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <i className="fas fa-robot"></i>
          </div>
          <div>
            <h4 className="font-bold text-sm">Career Assistant</h4>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
              <span className="text-[10px] opacity-80 uppercase tracking-widest font-bold">Online</span>
            </div>
          </div>
        </div>
        <button onClick={() => setIsOpen(false)} className="text-white/60 hover:text-white transition-colors">
          <i className="fas fa-times text-lg"></i>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-grow overflow-y-auto p-4 space-y-4 scroll-smooth bg-gray-50/30 dark:bg-slate-950/20">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed ${
              msg.role === 'user' 
                ? 'bg-indigo-600 text-white rounded-br-none' 
                : 'bg-white dark:bg-slate-800 text-gray-800 dark:text-slate-200 shadow-sm border border-gray-100 dark:border-slate-700 rounded-bl-none'
            }`}>
              {msg.text || (isTyping && msg.role === 'model' && idx === messages.length - 1 ? (
                <div className="flex gap-1 py-1">
                  <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                  <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                </div>
              ) : msg.text)}
            </div>
          </div>
        ))}
        {messages.length < 3 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {quickPrompts.map((p, i) => (
              <button 
                key={i} 
                onClick={() => handleSend(undefined, p)}
                className="text-[10px] font-bold px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors border border-indigo-100 dark:border-indigo-800"
              >
                {p}
              </button>
            ))}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-4 bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-slate-800 shrink-0">
        <div className="relative">
          <input 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isTyping}
            placeholder="Ask anything..."
            className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl py-3 pl-4 pr-12 text-sm outline-none focus:border-indigo-500 dark:focus:border-indigo-400 dark:text-white transition-colors"
          />
          <button 
            type="submit"
            disabled={!input.trim() || isTyping}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center disabled:opacity-30 transition-opacity"
          >
            <i className={`fas ${isTyping ? 'fa-circle-notch animate-spin' : 'fa-paper-plane'} text-xs`}></i>
          </button>
        </div>
        <p className="text-[9px] text-gray-400 dark:text-slate-500 mt-2 text-center uppercase tracking-widest font-bold">
          Powered by SmartAI Reasoning
        </p>
      </form>
    </div>
  );
};

export default AIChatBox;
