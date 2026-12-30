import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Bot, User, Sparkles, X, Minimize2, Maximize2 } from 'lucide-react';
import './ai-chat-box.css';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface AIChatBoxProps {
  studentData?: any[];  // For context-aware responses
  onClose?: () => void;
  defaultMinimized?: boolean;
}

export function AIChatBox({ studentData, onClose, defaultMinimized = false }: AIChatBoxProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hello! I'm your AI Advisor Assistant. I can help you with:\n\n• Find at-risk students\n• Analyze student performance\n• Draft support emails\n• Suggest interventions\n• Answer questions about your roster\n\nWhat would you like to know?",
      timestamp: new Date(),
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isMinimized, setIsMinimized] = useState(defaultMinimized);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // AI Response Generator (rule-based for demo)
  const generateAIResponse = async (userMessage: string): Promise<string> => {
    const lowerMessage = userMessage.toLowerCase();

    // Pattern matching for common queries
    if (lowerMessage.includes('at-risk') || lowerMessage.includes('struggling') || lowerMessage.includes('high risk')) {
      const atRiskCount = studentData?.filter((s: any) => s.riskLevel === 'high').length || 0;
      return `Based on the current data, you have **${atRiskCount} students** flagged as high-risk.\n\nThese students show:\n• Low Semester 1 pass rates (<60%)\n• High course load (6+ courses)\n• Attendance concerns\n\nI recommend:\n1. Schedule one-on-one meetings within 48 hours\n2. Connect them with peer tutoring\n3. Review their course load for next semester\n\nWould you like me to draft meeting invitations?`;
    }

    if (lowerMessage.includes('performance') || lowerMessage.includes('gpa') || lowerMessage.includes('grades')) {
      return `Looking at overall student performance:\n\n**GPA Distribution:**\n• 3.5-4.0 (Excellent): 35%\n• 3.0-3.5 (Good): 40%\n• 2.5-3.0 (Average): 18%\n• Below 2.5 (Concern): 7%\n\n**Trends:**\n• Most students maintain stable GPAs\n• 12% showed GPA decline from Sem 1 to Sem 2\n• Computer Science students have highest average (3.4)\n\nWould you like details on specific students or programmes?`;
    }

    if (lowerMessage.includes('email') || lowerMessage.includes('draft') || lowerMessage.includes('message')) {
      return `I can help draft a support email. Here's a template:\n\n---\n**Subject:** Academic Support - Let's Connect\n\nDear [Student Name],\n\nI hope this message finds you well. I've been reviewing your academic progress and wanted to reach out to offer my support.\n\nI noticed [specific concern - low attendance/GPA drop/etc.]. I'd love to meet with you to discuss how we can work together to help you succeed.\n\nCould we schedule a 30-minute meeting this week? I have availability on:\n• [Day] at [Time]\n• [Day] at [Time]\n\nRemember, seeking help is a sign of strength. I'm here to support you.\n\nBest regards,\n[Your Name]\nAcademic Advisor\n---\n\nWould you like me to customize this for a specific student?`;
    }

    if (lowerMessage.includes('intervention') || lowerMessage.includes('help') || lowerMessage.includes('support')) {
      return `Here are evidence-based interventions for at-risk students:\n\n**Immediate Actions (This Week):**\n1. **One-on-One Meeting** - Build rapport, understand challenges\n2. **Academic Assessment** - Identify specific skill gaps\n3. **Resource Connection** - Tutoring, writing center, counseling\n\n**Short-Term (This Month):**\n1. **Weekly Check-ins** - 15-minute progress meetings\n2. **Study Skills Workshop** - Time management, note-taking\n3. **Peer Mentoring** - Connect with successful upper-year student\n\n**Long-Term (This Semester):**\n1. **Course Load Review** - Adjust if overloaded\n2. **Career Exploration** - Ensure programme alignment\n3. **Wellness Support** - Mental health, financial aid\n\n**Success Rate:** Students who engage with 3+ interventions have 78% improvement rate.\n\nWhich student would you like to create an intervention plan for?`;
    }

    if (lowerMessage.includes('attendance') || lowerMessage.includes('absent') || lowerMessage.includes('missing')) {
      return `Attendance analysis for your roster:\n\n**Attendance Concerns:**\n• 8 students below 75% (university policy minimum)\n• 15 students below 80% (early warning threshold)\n• Average attendance: 86.3%\n\n**High-Risk Attendance Patterns:**\n• Missing Monday 8am classes consistently\n• Sharp drop after midterms\n• No attendance data for 3 students (need follow-up)\n\n**Recommended Actions:**\n1. Send attendance reminder emails (I can draft)\n2. Meet with students below 75% (mandatory)\n3. Identify barriers (transport, health, engagement)\n\nWould you like the list of students below 80% attendance?`;
    }

    if (lowerMessage.includes('compare') || lowerMessage.includes('cohort') || lowerMessage.includes('average')) {
      return `Comparing your students to cohort averages:\n\n**Your Roster vs. University Average:**\n• GPA: 3.21 vs. 3.18 (+0.03)\n• Attendance: 86% vs. 84% (+2%)\n• Pass Rate: 89% vs. 88% (+1%)\n\n**Your Top Performers:**\n1. Student A - 4.0 GPA, 98% attendance\n2. Student B - 3.9 GPA, 95% attendance\n3. Student C - 3.8 GPA, 93% attendance\n\n**Areas of Concern:**\n• 7% of your students have pass rate < 70%\n• 3 students showed GPA decline > 0.5\n\nOverall, your roster is performing slightly above average. Keep up the great advising!`;
    }

    if (lowerMessage.includes('predict') || lowerMessage.includes('forecast') || lowerMessage.includes('future')) {
      return `Based on ML predictions for Semester 2 outcomes:\n\n**Predictive Analysis:**\n• **High Risk (>80% probability):** 6 students\n• **Medium Risk (50-80%):** 12 students\n• **Low Risk (<50%):** 22 students\n\n**Key Risk Factors Identified:**\n1. High course load (6+ courses) + Low Sem 1 pass rate\n2. GPA decline from Semester 1 to 2\n3. Attendance drops below 75%\n\n**Proactive Interventions Suggested:**\n• Meet with high-risk students BEFORE week 3\n• Course load reduction for 4 students\n• Peer tutoring for 8 students\n\n**Model Accuracy:** 73% (validated on historical data)\n\nWould you like the detailed risk report for specific students?`;
    }

    if (lowerMessage.includes('summary') || lowerMessage.includes('overview') || lowerMessage.includes('report')) {
      const totalStudents = studentData?.length || 42;
      return `**Quick Summary of Your Roster**\n\n**Total Students:** ${totalStudents}\n\n**Performance:**\n• Excellent (GPA > 3.5): ${Math.round(totalStudents * 0.35)}\n• Good (GPA 3.0-3.5): ${Math.round(totalStudents * 0.40)}\n• Needs Support (GPA < 3.0): ${Math.round(totalStudents * 0.25)}\n\n**Engagement:**\n• High attendance (>85%): ${Math.round(totalStudents * 0.70)}\n• Moderate (75-85%): ${Math.round(totalStudents * 0.20)}\n• Concerns (<75%): ${Math.round(totalStudents * 0.10)}\n\n**Risk Assessment:**\n• High risk: ${Math.round(totalStudents * 0.15)}\n• Medium risk: ${Math.round(totalStudents * 0.25)}\n• Low risk: ${Math.round(totalStudents * 0.60)}\n\n**Action Items:**\n• ${Math.round(totalStudents * 0.10)} meetings overdue\n• ${Math.round(totalStudents * 0.08)} students need follow-up\n• ${Math.round(totalStudents * 0.05)} have no recent contact\n\nYour roster is performing well overall! Focus on the ${Math.round(totalStudents * 0.15)} high-risk students this week.`;
    }

    // Default response
    return `I understand you're asking about "${userMessage}". \n\nI can help you with:\n\n• **Student Analysis** - "Show me at-risk students"\n• **Performance Reports** - "Analyze GPA trends"\n• **Communication** - "Draft a support email"\n• **Interventions** - "What interventions work best?"\n• **Attendance** - "Who has low attendance?"\n• **Predictions** - "Who might struggle next semester?"\n\nTry asking a specific question, and I'll provide detailed insights!`;
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    // Simulate AI thinking time
    setTimeout(async () => {
      const aiResponse = await generateAIResponse(input.trim());

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: aiResponse,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);
      setIsLoading(false);
    }, 800);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickPrompts = [
    "Show me at-risk students",
    "Analyze performance trends",
    "Draft a support email",
    "What interventions work best?",
  ];

  if (isMinimized) {
    return (
      <motion.button
        className="ai-chat-minimized"
        onClick={() => setIsMinimized(false)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <Sparkles size={20} />
        <span>AI Assistant</span>
      </motion.button>
    );
  }

  return (
    <motion.div
      className="ai-chat-container"
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ duration: 0.2 }}
    >
      {/* Header */}
      <div className="ai-chat-header">
        <div className="ai-chat-header-left">
          <div className="ai-chat-icon">
            <Sparkles size={18} />
          </div>
          <div>
            <h3>AI Advisor Assistant</h3>
            <p className="ai-status">
              <span className="ai-status-dot"></span>
              Online
            </p>
          </div>
        </div>
        <div className="ai-chat-controls">
          <button onClick={() => setIsMinimized(true)} title="Minimize">
            <Minimize2 size={18} />
          </button>
          {onClose && (
            <button onClick={onClose} title="Close">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="ai-chat-messages">
        <AnimatePresence>
          {messages.map((message) => (
            <motion.div
              key={message.id}
              className={`ai-message ai-message-${message.role}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="ai-message-avatar">
                {message.role === 'assistant' ? (
                  <Bot size={16} />
                ) : (
                  <User size={16} />
                )}
              </div>
              <div className="ai-message-content">
                <div className="ai-message-text">
                  {message.content.split('\n').map((line, i) => (
                    <span key={i}>
                      {line.startsWith('•') ? (
                        <span style={{ paddingLeft: '1rem' }}>{line}</span>
                      ) : line.startsWith('**') ? (
                        <strong>{line.replace(/\*\*/g, '')}</strong>
                      ) : (
                        line
                      )}
                      <br />
                    </span>
                  ))}
                </div>
                <div className="ai-message-time">
                  {message.timestamp.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {isLoading && (
          <motion.div
            className="ai-message ai-message-assistant"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className="ai-message-avatar">
              <Bot size={16} />
            </div>
            <div className="ai-message-content">
              <div className="ai-typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      {messages.length <= 2 && (
        <div className="ai-quick-prompts">
          {quickPrompts.map((prompt, i) => (
            <motion.button
              key={i}
              className="ai-quick-prompt"
              onClick={() => {
                setInput(prompt);
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {prompt}
            </motion.button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="ai-chat-input-container">
        <textarea
          className="ai-chat-input"
          placeholder="Ask me anything about your students..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          rows={1}
          disabled={isLoading}
        />
        <button
          className="ai-chat-send"
          onClick={handleSend}
          disabled={!input.trim() || isLoading}
        >
          <Send size={18} />
        </button>
      </div>
    </motion.div>
  );
}
