import React, { useState, useRef, useEffect } from 'react';
import { User, Report } from '../types';
import { createAssistantChat, getInitialAnalysis, sendMessageToAssistant } from '../services/gemini';
import { Content } from '@google/generative-ai';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [reports, setReports] = useState<Report[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [userMessage, setUserMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  
  const chatInstances = useRef<{ [key: string]: any }>({});
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Carregar histórico
  useEffect(() => {
    const saved = localStorage.getItem(`neuroflow_history_${user.username}`);
    if (saved) {
      try {
        setReports(JSON.parse(saved));
      } catch (e) {
        console.error("Erro ao carregar histórico", e);
      }
    }
  }, [user.username]);

  // Salvar histórico
  useEffect(() => {
    if (reports.length > 0) {
      localStorage.setItem(`neuroflow_history_${user.username}`, JSON.stringify(reports));
    }
  }, [reports, user.username]);

  const scrollToBottom = () => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ 
        behavior: "smooth", 
        block: "end" 
      });
    }
  };

  useEffect(() => {
    if (activeReportId) {
      const timer = setTimeout(scrollToBottom, 100);
      return () => clearTimeout(timer);
    }
  }, [reports, isTyping, isSubmitting, activeReportId]);

  const getChatInstance = (report: Report) => {
    if (!chatInstances.current[report.id]) {
      const initialPrompt = `
    Contexto do cliente
    Cliente: ${report.title}
    
    Laudo/queixas/rotina (texto bruto):
    ---
    ${report.content}
    ---
  `;

      const history: Content[] = [
        {
          role: 'user',
          parts: [{ text: initialPrompt }]
        }
      ];

      report.messages.forEach(msg => {
        history.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.text }]
        });
      });

      chatInstances.current[report.id] = createAssistantChat(history);
    }
    return chatInstances.current[report.id];
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content || isSubmitting) return;

    setChatError(null);
    setIsSubmitting(true);
    const reportId = Math.random().toString(36).substr(2, 9);
    
    const newReport: Report = {
      id: reportId,
      title,
      content,
      timestamp: new Date().toISOString(),
      status: 'pending',
      messages: []
    };

    setReports(prev => {
      const updated = [newReport, ...prev];
      localStorage.setItem(`neuroflow_history_${user.username}`, JSON.stringify(updated));
      return updated;
    });
    setActiveReportId(reportId);
    
    try {
      const chatInstance = createAssistantChat();
      chatInstances.current[reportId] = chatInstance;

      const analysisText = await getInitialAnalysis(chatInstance, title, content);
      
      setReports(prev => {
        const updated = prev.map(r => 
          r.id === reportId 
            ? { 
                ...r, 
                status: 'analyzed' as const, 
                messages: [{ role: 'assistant' as const, text: analysisText || '' }] 
              } 
            : r
        );
        localStorage.setItem(`neuroflow_history_${user.username}`, JSON.stringify(updated));
        return updated;
      });
      setTitle('');
      setContent('');
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : 'Falha ao gerar análise inicial';
      setChatError(message);
      setIsSubmitting(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userMessage.trim() || !activeReportId || isTyping) return;

    const currentReport = reports.find(r => r.id === activeReportId);
    if (!currentReport) return;

    const msg = userMessage;
    setUserMessage('');
    setChatError(null);
    setIsTyping(true);

    setReports(prev => prev.map(r => 
      r.id === activeReportId 
        ? { ...r, messages: [...r.messages, { role: 'user' as const, text: msg }] } 
        : r
    ));

    try {
      const chatInstance = getChatInstance(currentReport);
      const response = await sendMessageToAssistant(chatInstance, msg);
      
      setReports(prev => {
        const updated = prev.map(r => 
          r.id === activeReportId 
            ? { ...r, messages: [...r.messages, { role: 'assistant' as const, text: response || '' }] } 
          : r
        );
        localStorage.setItem(`neuroflow_history_${user.username}`, JSON.stringify(updated));
        return updated;
      });
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : 'Falha ao processar mensagem';
      setChatError(message);
    } finally {
      setIsTyping(false);
    }
  };

  const handleDeleteReport = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (window.confirm('Tem certeza que deseja apagar este histórico permanentemente?')) {
      setReports(currentReports => {
        const updatedReports = currentReports.filter(r => r.id !== id);
        localStorage.setItem(`neuroflow_history_${user.username}`, JSON.stringify(updatedReports));
        return updatedReports;
      });

      if (activeReportId === id) {
        setActiveReportId(null);
      }
      
      if (chatInstances.current[id]) {
        delete chatInstances.current[id];
      }
    }
  };

  const activeReport = reports.find(r => r.id === activeReportId);

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFCFB] text-slate-900 overflow-hidden">
      {/* Header Fixo */}
      <header className="bg-white border-b border-stone-100 px-8 py-4 flex justify-between items-center shrink-0 z-30 shadow-sm">
        <div className="flex items-center gap-8">
          <div className="text-left select-none">
            <div className="text-lg font-light tracking-[0.2em] text-stone-900 leading-none mb-1">
              FEEL ALIVE
            </div>
            <div className="text-[6px] tracking-[0.4em] text-stone-400 font-bold uppercase">
              WELLNESS CLUB
            </div>
          </div>
          <div className="h-6 w-[1px] bg-stone-100 hidden md:block"></div>
          <p className="hidden md:block text-[9px] font-black text-stone-300 uppercase tracking-widest">
            {activeReportId ? `Roadmap: ${activeReport?.title}` : 'Nova Análise Neuromap'}
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-[10px] font-bold text-stone-800 leading-none">{user.username}</p>
              <p className="text-[8px] text-stone-400 font-bold uppercase tracking-tighter mt-1">{user.role}</p>
            </div>
            <button onClick={onLogout} className="p-2 text-stone-300 hover:text-red-400 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {!activeReportId ? (
          <div className="flex-1 flex items-center justify-center p-6 lg:p-12 overflow-y-auto bg-stone-50/30">
            <div className="max-w-md w-full bg-white p-10 rounded-[2.5rem] shadow-xl shadow-stone-200/40 border border-stone-100">
              <div className="text-center mb-8">
                <div className="bg-stone-50 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 transform rotate-3 border border-stone-100">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-stone-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">Novo Neuromap</h2>
                <p className="text-stone-400 mt-2 text-sm">Cole o laudo VFC para iniciar o roadmap.</p>
              </div>

              <form onSubmit={handleSubmitReport} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-black text-stone-300 uppercase tracking-widest mb-2 ml-1">Paciente / Cliente</label>
                  <input 
                    type="text" 
                    className="w-full px-6 py-4 rounded-2xl bg-stone-50 border border-stone-200 focus:ring-1 focus:ring-stone-400 focus:bg-white outline-none transition-all font-medium text-sm text-stone-800"
                    placeholder="Nome completo"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-stone-300 uppercase tracking-widest mb-2 ml-1">Dados Neuromap</label>
                  <textarea 
                    rows={4}
                    className="w-full px-6 py-4 rounded-2xl bg-stone-50 border border-stone-200 focus:ring-1 focus:ring-stone-400 focus:bg-white outline-none resize-none transition-all font-medium text-sm text-stone-800"
                    placeholder="Dados da Variabilidade da Frequência Cardíaca..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    required
                  ></textarea>
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-5 bg-stone-900 text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-black transition-all shadow-xl shadow-stone-200 flex items-center justify-center gap-3 active:scale-[0.98]"
                >
                  {isSubmitting ? 'Processando...' : 'Gerar Análise'}
                </button>
              </form>
            </div>
          </div>
        ) : activeReport && (
          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            <div className="flex-1 overflow-y-auto p-5 lg:p-10 space-y-8 bg-[#FDFCFB] relative">
              <div className="max-w-4xl mx-auto flex justify-center mb-4">
                <button 
                  onClick={() => setActiveReportId(null)}
                  className="text-[9px] font-black text-stone-400 uppercase tracking-[0.3em] hover:text-stone-900 transition-colors flex items-center gap-2"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />
                  </svg>
                  Iniciar Novo Laudo
                </button>
              </div>

              {isSubmitting && activeReport.messages.length === 0 && (
                <div className="flex justify-start">
                  <div className="max-w-[95%] lg:max-w-[80%] p-8 rounded-[2.5rem] bg-white text-stone-800 border border-stone-100 rounded-tl-none shadow-sm">
                    <div className="flex items-center gap-2 mb-6 text-stone-400 font-black text-[9px] uppercase tracking-[0.2em] border-b border-stone-50 pb-2">
                      Feel Alive Expert AI
                    </div>
                    <div className="flex gap-1.5 items-center">
                      <span className="w-1 h-1 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></span>
                      <span className="w-1 h-1 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                      <span className="w-1 h-1 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                    </div>
                  </div>
                </div>
              )}

              {activeReport.messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[95%] lg:max-w-[80%] p-8 rounded-[2.5rem] ${
                    msg.role === 'user' 
                    ? 'bg-stone-900 text-stone-50 rounded-tr-none' 
                    : 'bg-white text-stone-800 border border-stone-100 rounded-tl-none shadow-sm'
                  }`}>
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-2 mb-6 text-stone-400 font-black text-[9px] uppercase tracking-[0.2em] border-b border-stone-50 pb-2">
                        Feel Alive Expert AI
                      </div>
                    )}
                    <div className="prose prose-sm max-w-none whitespace-pre-wrap leading-relaxed font-medium text-sm">
                      {msg.text}
                    </div>
                  </div>
                </div>
              ))}
              
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-white px-8 py-4 rounded-[1.5rem] border border-stone-50 rounded-tl-none flex gap-1.5 items-center">
                    <span className="w-1 h-1 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></span>
                    <span className="w-1 h-1 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                    <span className="w-1 h-1 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} className="h-4 w-full" />
            </div>

            <footer className="px-8 py-6 bg-white border-t border-stone-100 shrink-0 z-20">
              <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto flex gap-4">
                {chatError && (
                  <div className="absolute left-1/2 -translate-x-1/2 bottom-[92px] max-w-4xl w-[calc(100%-4rem)] bg-red-50 border border-red-100 text-red-700 text-sm rounded-2xl px-5 py-4">
                    {chatError}
                  </div>
                )}
                <input 
                  type="text" 
                  className="flex-1 bg-stone-50 border border-stone-100 px-6 py-4 rounded-2xl focus:ring-1 focus:ring-stone-300 focus:bg-white outline-none transition-all font-medium text-sm text-stone-800"
                  placeholder={`Mande sua dúvida sobre o roadmap de ${activeReport.title.split(' ')[0]}...`}
                  value={userMessage}
                  onChange={(e) => setUserMessage(e.target.value)}
                  disabled={isTyping}
                />
                <button 
                  type="submit"
                  disabled={isTyping || !userMessage.trim()}
                  className={`p-4 rounded-2xl transition-all flex items-center justify-center shrink-0 ${
                    isTyping || !userMessage.trim() 
                    ? 'bg-stone-50 text-stone-200' 
                    : 'bg-stone-900 text-white hover:bg-black active:scale-95'
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9-2-9-18-9 18 9 2zm0 0v-8" />
                  </svg>
                </button>
              </form>
            </footer>
          </div>
        )}
      </main>

      {/* Histórico Section */}
      <section className="h-48 md:h-56 bg-white border-t border-stone-100 flex flex-col shrink-0 z-30">
        <div className="px-8 py-3 flex justify-between items-center bg-stone-50/50">
          <span className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em]">Histórico de Neuromaps</span>
          <span className="bg-white border border-stone-100 text-stone-500 text-[10px] px-3 py-1 rounded-full font-bold shadow-sm">{reports.length} registros</span>
        </div>
        
        <div className="flex-1 overflow-x-auto overflow-y-hidden px-8 py-4 flex items-center gap-4 scrollbar-hide">
          {reports.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-stone-300 gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
              <p className="text-[9px] font-bold uppercase tracking-widest">Aguardando primeira análise</p>
            </div>
          ) : (
            reports.map(r => (
              <div key={r.id} className="relative group flex-none w-56">
                <div
                  onClick={() => setActiveReportId(r.id)}
                  className={`w-full text-left p-5 rounded-3xl transition-all border cursor-pointer ${
                    activeReportId === r.id 
                    ? 'bg-stone-900 border-stone-900 shadow-xl' 
                    : 'bg-white border-stone-100 hover:border-stone-200'
                  }`}
                  role="button"
                  tabIndex={0}
                >
                  <div className="flex justify-between items-start mb-2">
                    <p className={`font-bold text-xs truncate pr-4 ${activeReportId === r.id ? 'text-white' : 'text-stone-800'}`}>
                      {r.title}
                    </p>
                    {r.status === 'analyzed' && (
                      <span className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${activeReportId === r.id ? 'bg-emerald-400' : 'bg-emerald-500'}`}></span>
                    )}
                  </div>
                  <div className="flex justify-between items-end">
                    <div>
                      <p className={`text-[8px] font-medium ${activeReportId === r.id ? 'text-stone-400' : 'text-stone-400'}`}>
                        {new Date(r.timestamp).toLocaleDateString('pt-BR')}
                      </p>
                      <p className={`text-[8px] font-black uppercase tracking-tighter mt-1 ${activeReportId === r.id ? 'text-stone-500' : 'text-stone-300'}`}>
                        ID: {r.id}
                      </p>
                    </div>
                    <div className={`text-[9px] font-black px-2 py-1 rounded-lg ${activeReportId === r.id ? 'bg-stone-800 text-stone-400' : 'bg-stone-50 text-stone-400'}`}>
                      {r.messages.length} MSGS
                    </div>
                  </div>
                </div>
                
                <button
                  type="button"
                  onClick={(e) => handleDeleteReport(e, r.id)}
                  className={`absolute top-2 right-2 p-2 rounded-full shadow-sm z-50 transition-all ${
                    activeReportId === r.id 
                      ? 'bg-red-500 text-white opacity-100' 
                      : 'bg-stone-100 text-stone-400 opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white'
                  }`}
                  title="Apagar este laudo"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
