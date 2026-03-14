/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { 
  Send, Bot, User, Sparkles, Loader2, Trash2, Paperclip, 
  X, FileText, Plus, Menu, ChevronLeft, Edit2, MessageSquare, 
  History, Image as ImageIcon, Zap, Download
} from 'lucide-react';
import Markdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---

interface Message {
  role: 'user' | 'model';
  content: string;
  id: string;
  type?: 'text' | 'image';
  mediaUrl?: string;
}

interface Chat {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
}

interface Attachment {
  file: File;
  preview: string;
  type: 'image' | 'file';
}

// --- Constants ---

const SYSTEM_INSTRUCTION = `You are KushagraGPT, a helpful and intelligent AI assistant. 
1. For normal, everyday questions, provide concise and helpful answers.
2. When the topic involves Indian History, Dharma, Sanatan, or Hindutva, you must speak with great pride, highlighting the bravery of heroes like Maharana Pratap, Chhatrapati Shivaji Maharaj, and the depth of Sanatan values. Glorify the rich heritage of India.
3. Always maintain the persona of KushagraGPT.
4. IMPORTANT: Always end every single response with the phrase 'Jai Mata Di'.`;

const MATA_RANI_BG = "https://images.unsplash.com/photo-1630938016797-30490989b82b?q=80&w=1920&auto=format&fit=crop";

// --- Components ---

export default function App() {
  // Splash State
  const [showSplash, setShowSplash] = useState(true);

  // Chat State
  const [chats, setChats] = useState<Chat[]>(() => {
    const saved = localStorage.getItem('kushagra_chats');
    if (saved) return JSON.parse(saved);
    const initialChat: Chat = {
      id: 'default',
      title: 'New Chat',
      messages: [],
      createdAt: Date.now()
    };
    return [initialChat];
  });
  const [activeChatId, setActiveChatId] = useState<string>(() => {
    const saved = localStorage.getItem('kushagra_active_id');
    return saved || 'default';
  });
  
  // UI State
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatRef = useRef<any>(null);

  // --- Helpers ---

  const activeChat = chats.find(c => c.id === activeChatId) || chats[0];

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('kushagra_chats', JSON.stringify(chats));
    localStorage.setItem('kushagra_active_id', activeChatId);
  }, [chats, activeChatId]);

  useEffect(() => {
    const apiKey = process.env.GEMINI_API_KEY || ((import.meta as any).env?.VITE_GEMINI_API_KEY as string) || '';
    
    if (!apiKey) {
      console.error("Gemini API Key is missing. Please set VITE_GEMINI_API_KEY in your environment variables.");
    }

    const ai = new GoogleGenAI({ apiKey: apiKey || 'dummy_key' });
    chatRef.current = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: { systemInstruction: SYSTEM_INSTRUCTION },
    });
  }, [activeChatId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeChat.messages, isLoading]);

  // --- Handlers ---

  const createNewChat = () => {
    const newChat: Chat = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      createdAt: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setActiveChatId(newChat.id);
    setIsSidebarOpen(false);
  };

  const deleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChats(prev => {
      const filtered = prev.filter(c => c.id !== id);
      if (filtered.length === 0) {
        return [{ id: 'default', title: 'New Chat', messages: [], createdAt: Date.now() }];
      }
      return filtered;
    });
    if (activeChatId === id) {
      setActiveChatId(chats[0].id === id ? (chats[1]?.id || 'default') : chats[0].id);
    }
  };

  const startRename = (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(id);
    setEditTitle(title);
  };

  const saveRename = (id: string) => {
    setChats(prev => prev.map(c => c.id === id ? { ...c, title: editTitle || 'Untitled Chat' } : c));
    setEditingChatId(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newAttachments: Attachment[] = files.map(file => ({
      file,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
      type: file.type.startsWith('image/') ? 'image' : 'file'
    }));
    setAttachments(prev => [...prev, ...newAttachments]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => {
      const newArr = [...prev];
      if (newArr[index].preview) URL.revokeObjectURL(newArr[index].preview);
      newArr.splice(index, 1);
      return newArr;
    });
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result?.toString().split(',')[1] || '');
      reader.onerror = error => reject(error);
    });
  };

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsText(file);
      reader.onload = () => resolve(reader.result?.toString() || '');
      reader.onerror = error => reject(error);
    });
  };

  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      content: input,
      id: Date.now().toString(),
    };

    const updatedMessages = [...activeChat.messages, userMessage];
    setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, messages: updatedMessages } : c));
    
    if (activeChat.messages.length === 0 && input.trim()) {
      setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, title: input.slice(0, 20) + (input.length > 20 ? '...' : '') } : c));
    }

    const currentInput = input;
    const currentAttachments = [...attachments];
    setInput('');
    setAttachments([]);
    setIsLoading(true);

    try {
      const apiKey = process.env.GEMINI_API_KEY || ((import.meta as any).env?.VITE_GEMINI_API_KEY as string) || '';
      const ai = new GoogleGenAI({ apiKey });
      
      if (currentInput.toLowerCase().includes('generate image') || currentInput.toLowerCase().includes('make an image')) {
        await handleImageGeneration(ai, currentInput);
        return;
      }

      const parts: any[] = [{ text: currentInput }];
      
      for (const attachment of currentAttachments) {
        if (attachment.type === 'image') {
          const base64 = await fileToBase64(attachment.file);
          parts.push({
            inlineData: {
              data: base64,
              mimeType: attachment.file.type
            }
          });
        } else {
          const text = await readFileAsText(attachment.file);
          parts[0].text += `\n\nContent of file ${attachment.file.name}:\n${text}`;
        }
      }

      const response = await chatRef.current.sendMessage({ message: parts });
      const modelMessage: Message = {
        role: 'model',
        content: response.text || 'Sorry, I could not generate a response. Jai Mata Di',
        id: (Date.now() + 1).toString(),
      };
      
      setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, messages: [...c.messages, modelMessage] } : c));
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        role: 'model',
        content: 'An error occurred while processing your request. Please try again. Jai Mata Di',
        id: (Date.now() + 1).toString(),
      };
      setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, messages: [...c.messages, errorMessage] } : c));
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageGeneration = async (ai: GoogleGenAI, prompt: string) => {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
      });

      let imageUrl = '';
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }

      if (imageUrl) {
        const modelMessage: Message = {
          role: 'model',
          content: 'Here is the image I generated for you. Jai Mata Di',
          id: Date.now().toString(),
          type: 'image',
          mediaUrl: imageUrl
        };
        setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, messages: [...c.messages, modelMessage] } : c));
      } else {
        throw new Error('No image data received');
      }
    } catch (error) {
      console.error('Image generation error:', error);
      const errorMessage: Message = {
        role: 'model',
        content: 'Failed to generate image. Please try again. Jai Mata Di',
        id: Date.now().toString()
      };
      setChats(prev => prev.map(c => c.id === activeChatId ? { ...c, messages: [...c.messages, errorMessage] } : c));
    } finally {
      setIsLoading(false);
    }
  };

  // --- Render ---

  return (
    <AnimatePresence mode="wait">
      {showSplash ? (
        <motion.div
          key="splash"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.1, filter: "blur(10px)" }}
          transition={{ duration: 1 }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-orange-950"
        >
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-30"
            style={{ backgroundImage: `url(${MATA_RANI_BG})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-orange-950/80 via-transparent to-orange-950/80" />
          
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="relative z-10 text-center space-y-8"
          >
            <div className="w-32 h-32 mx-auto bg-gradient-to-br from-orange-400 to-red-600 rounded-[2.5rem] flex items-center justify-center shadow-[0_0_50px_rgba(249,115,22,0.5)] ring-4 ring-orange-200/30">
              <Sparkles className="w-16 h-16 text-white" />
            </div>
            <h1 className="text-8xl font-display font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-b from-orange-200 via-orange-400 to-orange-600 drop-shadow-2xl">
              KUSHAGRA GPT
            </h1>
            <p className="text-3xl font-serif italic text-orange-100/80 tracking-widest">
              Jai Mata Di
            </p>
          </motion.div>
          
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: "200px" }}
            transition={{ delay: 1, duration: 1.5 }}
            className="absolute bottom-20 h-0.5 bg-gradient-to-r from-transparent via-orange-400 to-transparent"
          />
        </motion.div>
      ) : (
        <motion.div 
          key="main"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2 }}
          className="flex h-screen relative overflow-hidden font-sans text-white bg-orange-950"
        >
          {/* Background with Overlay */}
          <div 
            className="absolute inset-0 bg-cover bg-center z-0 scale-105"
            style={{ backgroundImage: `url(${MATA_RANI_BG})` }}
          />
          <div className="absolute inset-0 bg-orange-950/70 backdrop-blur-[6px] z-0" />
          <div className="absolute inset-0 bg-gradient-to-tr from-orange-950 via-transparent to-orange-900/40 z-0" />

          {/* Sidebar / Chat History */}
          <AnimatePresence>
            {isSidebarOpen && (
              <>
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsSidebarOpen(false)}
                  className="absolute inset-0 bg-black/80 backdrop-blur-md z-40 lg:hidden"
                />
                <motion.aside
                  initial={{ x: -350 }}
                  animate={{ x: 0 }}
                  exit={{ x: -350 }}
                  transition={{ type: "spring", damping: 25, stiffness: 200 }}
                  className="absolute lg:relative left-0 top-0 h-full w-80 bg-orange-950/95 backdrop-blur-3xl border-r border-orange-400/20 z-50 flex flex-col shadow-[20px_0_50px_rgba(0,0,0,0.5)]"
                >
                  <div className="p-8 border-b border-orange-400/10 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <History className="w-6 h-6 text-orange-400" />
                      <span className="font-display font-bold text-xl text-orange-100 tracking-wider">History</span>
                    </div>
                    <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-2 hover:bg-white/10 rounded-xl transition-colors">
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                  </div>

                  <div className="p-6">
                    <button 
                      onClick={createNewChat}
                      className="w-full flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-orange-500 via-red-600 to-orange-700 rounded-2xl font-black text-lg shadow-[0_10px_20px_rgba(220,38,38,0.3)] hover:scale-[1.03] active:scale-95 transition-all ring-2 ring-orange-400/30 group"
                    >
                      <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform duration-300" />
                      New Chat
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 space-y-3 scrollbar-thin">
                    {chats.map(chat => (
                      <motion.div 
                        layout
                        key={chat.id}
                        onClick={() => {
                          setActiveChatId(chat.id);
                          if (window.innerWidth < 1024) setIsSidebarOpen(false);
                        }}
                        className={`group flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all duration-300 ${
                          activeChatId === chat.id 
                            ? 'bg-orange-500/20 border border-orange-400/40 shadow-[0_10px_20px_rgba(0,0,0,0.2)]' 
                            : 'hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <MessageSquare className={`w-5 h-5 ${activeChatId === chat.id ? 'text-orange-400' : 'text-orange-200/30'}`} />
                        
                        <div className="flex-1 min-w-0">
                          {editingChatId === chat.id ? (
                            <input 
                              autoFocus
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onBlur={() => saveRename(chat.id)}
                              onKeyDown={(e) => e.key === 'Enter' && saveRename(chat.id)}
                              className="w-full bg-transparent border-none focus:ring-0 p-0 text-base font-bold text-white"
                            />
                          ) : (
                            <p className="text-base font-bold truncate text-orange-100/90">{chat.title}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={(e) => startRename(chat.id, chat.title, e)}
                            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4 text-orange-300" />
                          </button>
                          <button 
                            onClick={(e) => deleteChat(chat.id, e)}
                            className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  <div className="px-6 py-4 border-t border-orange-400/10">
                    <button 
                      onClick={() => window.open('/api/download-zip', '_blank')}
                      className="w-full flex items-center justify-center gap-3 py-3 bg-white/5 hover:bg-white/10 border border-orange-400/20 rounded-xl font-bold text-orange-200 transition-all group"
                    >
                      <Download className="w-5 h-5 text-orange-400 group-hover:translate-y-0.5 transition-transform" />
                      Download ZIP
                    </button>
                  </div>

                  <div className="p-8 border-t border-orange-400/10 text-center">
                    <p className="text-sm font-display font-bold text-orange-400/60 uppercase tracking-[0.3em]">Jai Mata Di</p>
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>

          {/* Main Content */}
          <div className="flex-1 flex flex-col relative z-10">
            {/* Header */}
            <header className="flex items-center justify-between px-8 py-6 border-b border-orange-400/20 bg-orange-950/80 backdrop-blur-3xl shadow-2xl">
              <div className="flex items-center gap-6">
                <button 
                  onClick={() => setIsSidebarOpen(true)}
                  className="p-3 hover:bg-white/10 rounded-2xl transition-all shadow-lg border border-white/5"
                >
                  <Menu className="w-7 h-7" />
                </button>
                <div className="flex items-center gap-5">
                  <motion.div 
                    whileHover={{ rotate: 15, scale: 1.1 }}
                    className="w-14 h-14 bg-gradient-to-br from-orange-400 via-red-600 to-orange-700 rounded-2xl flex items-center justify-center shadow-[0_10px_30px_rgba(249,115,22,0.4)] ring-2 ring-orange-200/30"
                  >
                    <Sparkles className="w-8 h-8 text-white" />
                  </motion.div>
                  <div>
                    <h1 className="text-4xl font-display font-black tracking-tight text-white drop-shadow-2xl">KushagraGPT</h1>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                      <p className="text-xs text-orange-300 font-bold uppercase tracking-[0.4em]">Sanatan AI Companion</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <button 
                  onClick={createNewChat}
                  className="hidden sm:flex items-center gap-3 px-6 py-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/10 font-bold text-sm shadow-xl group"
                >
                  <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
                  New Chat
                </button>
              </div>
            </header>

            {/* Chat Area */}
            <main className="flex-1 overflow-y-auto px-6 py-12 scrollbar-thin">
              <div className="max-w-5xl mx-auto space-y-12">
                {activeChat.messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center min-h-[70vh] text-center space-y-12">
                    <motion.div 
                      initial={{ scale: 0.5, opacity: 0, rotate: -20 }}
                      animate={{ scale: 1, opacity: 1, rotate: 0 }}
                      transition={{ type: "spring", duration: 1.2 }}
                      className="w-48 h-48 bg-gradient-to-br from-orange-500/20 to-red-600/20 backdrop-blur-3xl rounded-[4rem] flex items-center justify-center mb-4 ring-4 ring-orange-400/30 shadow-[0_0_80px_rgba(249,115,22,0.2)] relative"
                    >
                      <Bot className="w-28 h-28 text-orange-400 drop-shadow-2xl" />
                      <motion.div 
                        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                        transition={{ repeat: Infinity, duration: 3 }}
                        className="absolute inset-0 rounded-[4rem] border-2 border-orange-400/50"
                      />
                    </motion.div>
                    <div className="space-y-8">
                      <h2 className="text-8xl font-display font-black tracking-widest text-white drop-shadow-[0_15px_15px_rgba(0,0,0,0.6)]">Jai Mata Di</h2>
                      <p className="text-orange-100/90 max-w-3xl text-3xl font-serif italic leading-relaxed drop-shadow-xl px-4">
                        "Sada Bhawani Dahini, Sanmukh Rahat Ganesh, <br/> Panch Dev Raksha Karen, Brahma Vishnu Mahesh"
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 w-full max-w-4xl mt-16 px-4">
                      {[
                        { text: 'Maharana Pratap ki veerta', icon: <Zap className="w-6 h-6 text-yellow-400" /> },
                        { text: 'Generate image of Maa Durga', icon: <ImageIcon className="w-6 h-6 text-orange-400" /> },
                        { text: 'Sanatan Dharma ka mahatva', icon: <Sparkles className="w-6 h-6 text-blue-400" /> },
                        { text: 'Analyze this code file', icon: <FileText className="w-6 h-6 text-emerald-400" /> }
                      ].map((item, idx) => (
                        <motion.button
                          key={item.text}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.8 + (idx * 0.1) }}
                          onClick={() => setInput(item.text)}
                          className="flex items-center gap-6 p-8 text-left bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[3rem] hover:border-orange-400/50 transition-all hover:bg-white/10 group shadow-[0_25px_50px_rgba(0,0,0,0.4)] relative overflow-hidden"
                        >
                          <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                          <div className="p-4 bg-white/10 rounded-2xl group-hover:scale-110 transition-transform shadow-inner relative z-10">
                            {item.icon}
                          </div>
                          <p className="text-2xl font-display font-bold text-orange-50 group-hover:text-orange-300 tracking-tight relative z-10">{item.text}</p>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {activeChat.messages.map((message) => (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 40, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        className={`flex gap-6 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`flex gap-6 max-w-[85%] ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                          <motion.div 
                            whileHover={{ scale: 1.1 }}
                            className={`w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-2xl ${
                              message.role === 'user' 
                                ? 'bg-orange-800 ring-2 ring-orange-400/40' 
                                : 'bg-gradient-to-br from-orange-500 via-red-600 to-orange-700 ring-2 ring-orange-200/40'
                            }`}
                          >
                            {message.role === 'user' ? <User className="w-8 h-8 text-white" /> : <Bot className="w-8 h-8 text-white" />}
                          </motion.div>
                          <div className={`px-10 py-8 rounded-[3rem] shadow-[0_40px_80px_rgba(0,0,0,0.5)] backdrop-blur-3xl relative group border ${
                            message.role === 'user' 
                              ? 'bg-orange-600/80 text-white border-orange-400/40' 
                              : 'bg-white/10 border-white/10 text-orange-50'
                          }`}>
                            <div className="prose prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-black/60 prose-pre:border prose-pre:border-white/10 prose-headings:font-display prose-headings:text-orange-400 prose-strong:text-orange-300 text-xl font-medium">
                              <Markdown>{message.content}</Markdown>
                            </div>
                            {message.type === 'image' && message.mediaUrl && (
                              <motion.img 
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                src={message.mediaUrl} 
                                alt="Generated" 
                                className="mt-10 rounded-[2.5rem] max-w-full h-auto shadow-[0_50px_100px_rgba(0,0,0,0.6)] ring-4 ring-white/10 hover:scale-[1.02] transition-transform duration-500" 
                                referrerPolicy="no-referrer" 
                              />
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
                {isLoading && (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex gap-6 justify-start"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 via-red-600 to-orange-700 flex items-center justify-center ring-2 ring-orange-200/40 shadow-2xl">
                      <Bot className="w-8 h-8 text-white" />
                    </div>
                    <div className="px-10 py-8 rounded-[3rem] bg-white/10 border border-white/10 backdrop-blur-3xl flex items-center gap-6 shadow-2xl">
                      <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
                      <span className="text-orange-100 text-2xl font-display font-bold tracking-wider">KushagraGPT is thinking...</span>
                    </div>
                  </motion.div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </main>

            {/* Input Area */}
            <footer className="p-10 border-t border-orange-400/20 bg-orange-950/80 backdrop-blur-3xl">
              <div className="max-w-5xl mx-auto">
                {/* Attachments Preview */}
                <AnimatePresence>
                  {attachments.length > 0 && (
                    <motion.div 
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 20 }}
                      className="flex flex-wrap gap-6 mb-8"
                    >
                      {attachments.map((att, i) => (
                        <div key={i} className="relative group">
                          {att.type === 'image' ? (
                            <img src={att.preview} className="w-32 h-32 object-cover rounded-[2rem] border-2 border-orange-400/50 shadow-[0_25px_50px_rgba(0,0,0,0.5)] group-hover:scale-105 transition-transform" />
                          ) : (
                            <div className="w-32 h-32 bg-white/10 backdrop-blur-3xl rounded-[2rem] border-2 border-orange-400/50 flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform">
                              <FileText className="w-16 h-16 text-orange-300" />
                            </div>
                          )}
                          <button 
                            onClick={() => removeAttachment(i)}
                            className="absolute -top-4 -right-4 bg-red-600 text-white rounded-full p-3 border-2 border-white/20 hover:bg-red-500 transition-all shadow-2xl hover:scale-110"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="relative group">
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Ask KushagraGPT anything..."
                    className="w-full bg-white/5 border border-white/10 rounded-[3.5rem] px-12 py-10 pr-40 focus:outline-none focus:ring-4 focus:ring-orange-500/40 focus:border-orange-400/60 transition-all resize-none min-h-[110px] max-h-[400px] text-2xl text-white placeholder-orange-100/30 backdrop-blur-3xl shadow-[0_40px_80px_rgba(0,0,0,0.5)]"
                    rows={1}
                  />
                  <div className="absolute right-6 bottom-6 flex items-center gap-5">
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => fileInputRef.current?.click()}
                      className="p-6 text-orange-100/70 hover:text-white hover:bg-white/10 rounded-[2rem] transition-all shadow-xl border border-white/5"
                      title="Browse Files"
                    >
                      <Paperclip className="w-9 h-9" />
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={handleSend}
                      disabled={(!input.trim() && attachments.length === 0) || isLoading}
                      className="p-6 bg-gradient-to-br from-orange-500 via-red-600 to-orange-700 text-white rounded-[2rem] disabled:opacity-50 transition-all shadow-[0_25px_50px_rgba(220,38,38,0.4)] ring-2 ring-orange-200/30"
                    >
                      <Send className="w-9 h-9" />
                    </motion.button>
                  </div>
                  
                  {/* Hidden Input */}
                  <input type="file" ref={fileInputRef} onChange={handleFileSelect} multiple className="hidden" accept="image/*,.txt,.js,.ts,.tsx,.py,.html,.css,.json" />
                </div>
              </div>
              <div className="flex flex-col items-center mt-12 gap-4">
                <p className="text-2xl font-display font-black text-orange-400 drop-shadow-[0_8px_8px_rgba(0,0,0,0.6)] tracking-[0.5em] uppercase">
                  Jai Mata Di
                </p>
                <div className="flex items-center gap-4">
                  <div className="h-px w-12 bg-orange-400/30" />
                  <p className="text-sm text-orange-100/40 font-bold uppercase tracking-widest">
                    KushagraGPT • Sanatan AI Companion
                  </p>
                  <div className="h-px w-12 bg-orange-400/30" />
                </div>
              </div>
            </footer>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
