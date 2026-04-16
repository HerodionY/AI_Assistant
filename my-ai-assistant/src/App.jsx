import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Bot, 
  User, 
  Settings, 
  Terminal, 
  Database, 
  Cpu, 
  ChevronRight, 
  Plus, 
  Activity,
  Zap,
  ShieldCheck,
  Globe,
  AlertCircle
} from 'lucide-react';

const MODEL_NAME = "gemini-1.5-flash";

const App = () => {
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'System initialized. OpenClaw Gateway connected. How can I assist your orchestration today?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [logs, setLogs] = useState([
    { time: '12:44:01', msg: 'Core Engine Bootstrapped', type: 'info' },
    { time: '12:44:02', msg: 'FTS5 Module: Enabled (Virtual)', type: 'success' },
    { time: '12:44:05', msg: 'WebSocket Gateway established @ port 8000', type: 'success' }
  ]);
  
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, logs, isTyping]);

  const addLog = (msg, type = 'info') => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setLogs(prev => [...prev, { time, msg, type }]);
  };

  const callBackend = async (userQuery) => {
    setIsTyping(true);
    addLog(`Transmitting payload to FastAPI Gateway...`, 'info');

    try {
      // Prepare history for backend (converting frontend message format to backend's expected {role, text})
      const history = messages.map(m => ({
        role: m.role,
        text: m.text
      }));

      const response = await fetch(`http://localhost:8000/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userQuery,
          history: history
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || `Server Error ${response.status}`);
      }

      const result = await response.json();
      
      // FIX: Your backend returns { "response": "text" }
      const aiText = result.response || "No response text found.";
      
      setMessages(prev => [...prev, { role: 'assistant', text: aiText }]);
      addLog(`Stream received from ${MODEL_NAME}`, 'success');
    } catch (error) {
      addLog(`API Connection Error: ${error.message}`, 'error');
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        text: `Error: ${error.message}. Please ensure the FastAPI server is running at localhost:8000.` 
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSend = () => {
    if (!input.trim() || isTyping) return;
    const query = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: query }]);
    setInput('');
    callBackend(query);
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans overflow-hidden">
      {/* Sidebar */}
      <div className="w-16 md:w-64 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-6 gap-8">
        <div className="flex items-center gap-3 px-4 w-full justify-center md:justify-start">
          <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/20">
            <Cpu size={24} className="text-white" />
          </div>
          <span className="hidden md:block font-bold text-xl tracking-tight">OpenClaw <span className="text-indigo-400">OS</span></span>
        </div>

        <nav className="flex-1 w-full px-3 space-y-2">
          {[
            { id: 'chat', icon: <Bot size={20} />, label: 'Agent Chat' },
            { id: 'logs', icon: <Terminal size={20} />, label: 'System Logs' },
            { id: 'tools', icon: <Zap size={20} />, label: 'Active Skills' },
            { id: 'memory', icon: <Database size={20} />, label: 'Vector Store' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-center md:justify-start gap-3 p-3 rounded-xl transition-all ${
                activeTab === item.id ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30' : 'hover:bg-slate-800 text-slate-400'
              }`}
            >
              {item.icon}
              <span className="hidden md:block font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="px-4 w-full">
          <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700 hidden md:block">
            <div className="flex items-center gap-2 mb-2">
              <Activity size={14} className="text-emerald-400" />
              <span className="text-xs font-semibold text-slate-400 uppercase">Gateway Status</span>
            </div>
            <p className="text-[10px] text-slate-500 mb-1">http://localhost:8000</p>
            <div className="h-1 w-full bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 w-full animate-pulse"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950">
        
        {/* Header */}
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-8 bg-slate-950/50 backdrop-blur-md z-10">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest">
              {activeTab === 'chat' && 'Autonomous Conversation'}
              {activeTab === 'logs' && 'Kernel Telemetry'}
              {activeTab === 'tools' && 'Plugin Management'}
              {activeTab === 'memory' && 'RAG Context Explorer'}
            </h2>
            <div className="flex items-center gap-2 bg-slate-800/50 px-3 py-1 rounded-full border border-slate-700">
              <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
              <span className="text-[10px] font-bold text-slate-300">ONLINE</span>
            </div>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <Globe size={18} className="cursor-pointer hover:text-indigo-400" />
            <ShieldCheck size={18} className="cursor-pointer hover:text-indigo-400" />
            <Settings size={18} className="cursor-pointer hover:text-indigo-400" />
          </div>
        </header>

        {/* Tab Content */}
        <div className="flex-1 overflow-hidden relative">
          
          {/* Chat Tab */}
          {activeTab === 'chat' && (
            <div className="h-full flex flex-col max-w-4xl mx-auto w-full px-4 pt-4">
              <div className="flex-1 overflow-y-auto pr-2 space-y-6 custom-scrollbar" ref={scrollRef}>
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/20">
                        <Bot size={18} className="text-white" />
                      </div>
                    )}
                    <div className={`max-w-[80%] p-4 rounded-2xl shadow-sm leading-relaxed ${
                      msg.role === 'user' 
                      ? 'bg-indigo-600 text-white rounded-tr-none' 
                      : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-tl-none'
                    }`}>
                      <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    {msg.role === 'user' && (
                      <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center shrink-0 border border-slate-600">
                        <User size={18} className="text-slate-200" />
                      </div>
                    )}
                  </div>
                ))}
                {isTyping && (
                  <div className="flex gap-4 justify-start">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0">
                      <Bot size={18} className="text-white" />
                    </div>
                    <div className="bg-slate-800 p-4 rounded-2xl rounded-tl-none border border-slate-700 flex gap-1">
                      <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce"></div>
                      <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:-.3s]"></div>
                      <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:-.5s]"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Input Area */}
              <div className="py-6 mt-auto">
                <div className="relative group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl blur opacity-20 group-focus-within:opacity-40 transition duration-500"></div>
                  <div className="relative flex items-center bg-slate-900 border border-slate-700 rounded-2xl p-2 pl-4">
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                      placeholder="Ask your assistant anything..."
                      className="flex-1 bg-transparent border-none outline-none text-slate-200 placeholder-slate-500 text-sm"
                    />
                    <button 
                      onClick={handleSend}
                      disabled={isTyping || !input.trim()}
                      className="p-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl transition-all shadow-lg"
                    >
                      <Send size={18} />
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-center mt-3 text-slate-600 uppercase font-bold tracking-widest">
                  Powered by {MODEL_NAME} & FastAPI Backend
                </p>
              </div>
            </div>
          )}

          {/* Logs Tab */}
          {activeTab === 'logs' && (
            <div className="h-full p-6 font-mono text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl h-full flex flex-col shadow-inner overflow-hidden">
                <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex items-center gap-2">
                  <Terminal size={14} className="text-slate-500" />
                  <span className="text-slate-400 font-bold uppercase">Terminal Stream</span>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar" ref={scrollRef}>
                  {logs.map((log, i) => (
                    <div key={i} className="flex gap-4 hover:bg-slate-900/50 py-0.5 rounded px-2 transition-colors">
                      <span className="text-slate-600 shrink-0">[{log.time}]</span>
                      <span className={
                        log.type === 'error' ? 'text-rose-400' :
                        log.type === 'success' ? 'text-emerald-400' :
                        'text-indigo-400'
                      }>
                        {log.type.toUpperCase()}:
                      </span>
                      <span className="text-slate-300">{log.msg}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tools Tab */}
          {activeTab === 'tools' && (
            <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-y-auto h-full custom-scrollbar">
              {[
                { name: 'Google Search', desc: 'Real-time web retrieval via Gemini v1beta.', status: 'Active', icon: <Globe className="text-indigo-400" /> },
                { name: 'System Shell', desc: 'Secure execution of terminal routines.', status: 'Restricted', icon: <Terminal className="text-rose-400" /> },
                { name: 'Health Sync', desc: 'Monitoring backend connectivity status.', status: 'Active', icon: <Activity className="text-emerald-400" /> },
              ].map((tool, i) => (
                <div key={i} className="bg-slate-900/50 border border-slate-800 p-5 rounded-2xl hover:border-indigo-500/50 transition-all group">
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-3 bg-slate-800 rounded-xl group-hover:scale-110 transition-transform">
                      {tool.icon}
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-md ${
                      tool.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                    }`}>
                      {tool.status}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-100 mb-1">{tool.name}</h3>
                  <p className="text-xs text-slate-400 mb-4 leading-relaxed">{tool.desc}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'memory' && (
             <div className="h-full flex flex-col items-center justify-center text-center p-12">
               <div className="p-6 bg-slate-900 rounded-full mb-6">
                 <Database size={48} className="text-indigo-500" />
               </div>
               <h2 className="text-2xl font-bold mb-2">Knowledge Base</h2>
               <p className="text-slate-400 max-w-md mb-8">
                 The local database is currently indexed on disk. Semantic retrieval will be available in the next core update.
               </p>
             </div>
          )}
        </div>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #334155; }
      `}</style>
    </div>
  );
};

export default App;