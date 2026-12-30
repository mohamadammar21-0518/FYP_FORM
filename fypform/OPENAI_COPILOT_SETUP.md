# OpenAI Copilot Assistant Setup Guide

## 🎯 What This Enables

An intelligent AI assistant that helps students and advisors with:

### For Students:
- Academic integrity policies
- Grade point calculations (GPA/CGPA)
- Attendance requirements
- Curriculum information
- Advising procedures

### For Advisors:
- Aggregate roster statistics
- Student performance trends
- Evidence-based intervention strategies
- Support recommendations

---

## 💰 Cost Analysis

### OpenAI Pricing (2024)

| Model | Input (per 1M tokens) | Output (per 1M tokens) | Speed | Quality |
|-------|----------------------|------------------------|-------|---------|
| **gpt-4o-mini** | $0.15 | $0.60 | Fast | Very Good |
| **gpt-4o** | $5.00 | $15.00 | Fast | Excellent |
| **gpt-3.5-turbo** | $0.50 | $1.50 | Very Fast | Good |

**Recommended for FYP**: **gpt-4o-mini** (best value)

### Cost Estimation for FYP Demo

**Scenario**: 100 test conversations
- Average conversation: 15 exchanges (30 messages)
- Average prompt: 500 tokens (context + sources)
- Average response: 300 tokens

**Calculation**:
```
100 conversations × 30 messages = 3,000 messages
3,000 messages × 500 tokens input = 1.5M input tokens
3,000 messages × 300 tokens output = 0.9M output tokens

Cost with gpt-4o-mini:
Input: 1.5M × $0.15 / 1M = $0.225
Output: 0.9M × $0.60 / 1M = $0.54
Total: ~$0.77
```

**For 500 conversations**: ~$3.85
**For 1,000 conversations**: ~$7.70

### Free Tier

- OpenAI gives $5 free credit on sign-up
- Expires after 3 months
- **Perfect for FYP testing!**

---

## ⏱️ Time Required

- **OpenAI Account Setup**: 5 minutes
- **Get API Key**: 2 minutes
- **Configure .env**: 1 minute
- **Test Copilot**: 2 minutes
- **Total**: 10 minutes

---

## 📋 Prerequisites

✅ Credit/debit card (for OpenAI account verification)
✅ Email address
✅ Project running (`pnpm dev`)

---

## Step 1: Create OpenAI Account (5 minutes)

### Sign Up

1. Go to: https://platform.openai.com/signup
2. Options:
   - **Continue with Google** (fastest)
   - **Continue with Microsoft**
   - **Email + Password**
3. Verify email (check inbox/spam)

### Add Payment Method

1. After sign-in, go to: https://platform.openai.com/account/billing/overview
2. Click **Add payment details**
3. Enter credit/debit card info
4. Click **Continue**

**Don't worry**: 
- You won't be charged unless you exceed free $5 credit
- You can set usage limits (see Step 3)

### Verify Account

1. Some accounts need phone verification
2. Enter phone number
3. Enter verification code from SMS

---

## Step 2: Get API Key (2 minutes)

### Create Secret Key

1. Go to: https://platform.openai.com/api-keys
2. Click **+ Create new secret key**
3. Modal appears:
   - **Name**: `FYP Student Portal` (or any name)
   - **Permissions**: All (default)
   - **Project**: Default project
4. Click **Create secret key**

### Save Key Securely

1. **IMPORTANT**: Copy the key immediately
   - Starts with `sk-proj-...`
   - You can only see it once
   - If you lose it, create a new one
2. Save to:
   - Password manager (recommended)
   - Secure note on your phone
   - Physical notebook (temporary)

**⚠️ NEVER:**
- Share it publicly
- Commit to GitHub
- Post in Discord/forums
- Email to anyone

---

## Step 3: Set Usage Limits (Optional but Recommended)

### Prevent Accidental Overspend

1. Go to: https://platform.openai.com/account/limits
2. Set **Hard limit**: $10 (or your budget)
3. Set **Soft limit**: $5 (email warning)
4. Click **Save**

**What This Does**:
- OpenAI stops API calls when hard limit reached
- You get email at soft limit
- Protects from unexpected costs

---

## Step 4: Configure Your Project (1 minute)

### Open .env File

1. Open: `C:\Users\User\OneDrive\Desktop\FYP\fypform\.env`
2. If file doesn't exist, create it (or copy from `.env.example`)

### Add OpenAI Settings

Add these two lines to your `.env` file:

```dotenv
# OpenAI Copilot Assistant
OPENAI_API_KEY=sk-proj-YOUR_API_KEY_HERE
OPENAI_STUDENT_CHAT_MODEL=gpt-4o-mini
```

**Replace `sk-proj-YOUR_API_KEY_HERE` with your actual key!**

### Model Options

Choose one:

| Model Value | Use Case | Cost |
|------------|----------|------|
| `gpt-4o-mini` | **Recommended** - Fast, cheap, good quality | ⭐ Cheapest |
| `gpt-4o` | Best quality, slower, expensive | 💰 Most expensive |
| `gpt-3.5-turbo` | Legacy, fast, decent quality | 💵 Medium |

**For FYP Demo**: Use `gpt-4o-mini`

### Complete .env Example

```dotenv
# Database
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/fypform
DATABASE_SSL=disable
PORT=3000

# Clerk Authentication
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_PORTAL_ORIGIN=http://localhost:3000
STUDENT_EMAIL_DOMAIN=student.aiu.edu.my
LECTURER_EMAILS=advisor1@aiu.edu.my,advisor2@aiu.edu.my
ADMIN_EMAIL=admin@aiu.edu.my

# OpenAI Copilot
OPENAI_API_KEY=sk-proj-abcd1234...
OPENAI_STUDENT_CHAT_MODEL=gpt-4o-mini
```

### Save File

1. Save `.env`
2. **Important**: Never commit this to Git!
3. Check `.gitignore` includes `.env`

---

## Step 5: Restart Your Server (1 minute)

The server reads `.env` on startup, so you must restart:

```powershell
# Stop current server (Ctrl+C in terminal)

# Start again
cd C:\Users\User\OneDrive\Desktop\FYP\fypform
pnpm dev
```

**Look for**: 
- No errors in terminal
- Server starts on port 3000
- No "OpenAI API key missing" warnings

---

## Step 6: Test the Copilot (2 minutes)

### As a Student

1. Open browser: http://localhost:3000
2. Sign in as student
3. Look for **copilot icon** (chat bubble, usually bottom-right or sidebar)
4. Click to open chat

**Test Questions:**

```
What are the attendance requirements?
```

Expected response: Explains 80% attendance policy, exemptions

```
How is GPA calculated?
```

Expected response: GPA formula, credit hours, grade points

```
What happens if I fail a course?
```

Expected response: Retake policy, effects on progression

### As an Advisor

1. Open: http://localhost:3000/advisor
2. Sign in as advisor
3. Click copilot icon
4. Enable "Include academic context" toggle (if available)

**Test Questions:**

```
Show me statistics for my roster
```

Expected response: Aggregate data (average GPA, at-risk count, etc.)

```
What interventions work for at-risk students?
```

Expected response: Evidence-based strategies (study groups, check-ins, etc.)

```
How do I identify students who need support?
```

Expected response: Red flags (attendance, GPA drop, missing submissions)

### Verify Features

✅ Chat opens/closes smoothly
✅ Responses stream in (word by word)
✅ Markdown formatting works (bold, lists, links)
✅ Source citations appear
✅ Conversation history saved (refresh page, history remains)
✅ "Clear history" button works

---

## 🔍 How It Works (Technical Overview)

### Architecture

```
┌─────────────────┐
│   Browser       │
│  (React Chat)   │
└────────┬────────┘
         │
         │ POST /api/assistant/chat
         │ (Streaming)
         ▼
┌─────────────────┐
│  Express Server │
│  (tRPC + AI)    │
└────────┬────────┘
         │
         │ 1. Retrieve sources
         │ 2. Add context
         │ 3. Call OpenAI
         │
         ▼
┌─────────────────┐
│  OpenAI API     │
│  (GPT-4o-mini)  │
└────────┬────────┘
         │
         │ Streaming response
         ▼
┌─────────────────┐
│  PostgreSQL     │
│  (Save history) │
└─────────────────┘
```

### Key Files

| File | Purpose |
|------|---------|
| `server/assistantKnowledge.ts` | AI knowledge base, rules, context |
| `shared/assistantSources.ts` | Source documents (policies, curriculum) |
| `server/routes/assistant.ts` | API endpoint (tRPC handler) |
| `client/src/components/Copilot.tsx` | Chat UI (React component) |
| `db/migrations/0011_portal_hardening.sql` | Conversation history table |

### Privacy & Security

✅ **Messages NOT stored by OpenAI** (`store: false` flag set)
✅ **Conversations stored in YOUR PostgreSQL only**
✅ **Students control context sharing** (opt-in checkbox)
✅ **Advisors see aggregate data only** (no individual PII)
✅ **Failed answers NOT saved** (only completed exchanges)
✅ **Last 30 exchanges kept** (older auto-deleted)

### Retrieval-Augmented Generation (RAG)

1. **User asks question**
2. **System retrieves relevant sources** from `assistantSources.ts`
3. **Sends to OpenAI** with:
   - User question
   - Retrieved sources
   - Conversation history (last 5 exchanges)
   - System instructions
4. **OpenAI generates answer** using provided sources
5. **System saves** question + answer to database
6. **User sees** streaming response with citations

**Not Fine-Tuning**: Sources are passed at runtime, not trained into the model

---

## 🐛 Troubleshooting

### "API key not configured"

**Problem**: `.env` not loaded or key missing

**Solution**:
```powershell
# Check .env file exists
ls .env

# Verify key is set
cat .env | Select-String "OPENAI_API_KEY"

# Restart server
pnpm dev
```

### "Invalid API key"

**Problem**: Key copied incorrectly or expired

**Solution**:
1. Go to https://platform.openai.com/api-keys
2. Create new key
3. Replace in `.env`
4. Restart server

### "Rate limit exceeded"

**Problem**: Too many requests too fast

**Solution**:
- Wait 60 seconds
- Upgrade to Tier 1 (requires $5 spend): https://platform.openai.com/account/limits

### "Quota exceeded"

**Problem**: Used all free credit or hit billing limit

**Solution**:
1. Check usage: https://platform.openai.com/account/usage
2. Add credits: https://platform.openai.com/account/billing/overview
3. Increase hard limit if needed

### "Cannot connect to OpenAI"

**Problem**: Network/firewall blocking

**Solution**:
- Check internet connection
- Try different network (mobile hotspot)
- Check corporate firewall rules
- Verify: `curl https://api.openai.com/v1/models` works

### "Copilot icon not appearing"

**Problem**: Environment variables not loaded

**Solution**:
1. Verify both keys set in `.env`:
   - `OPENAI_API_KEY=...`
   - `OPENAI_STUDENT_CHAT_MODEL=...`
2. Restart server: `pnpm dev`
3. Hard refresh browser: Ctrl+Shift+R
4. Check browser console for errors (F12)

### "Responses are slow"

**Problem**: Model latency or large context

**Solution**:
- Use `gpt-4o-mini` (fastest)
- Reduce conversation history (edit `assistantKnowledge.ts`)
- Wait for streaming (don't reload mid-response)

### "Database error saving conversation"

**Problem**: Migration not applied

**Solution**:
```powershell
# Run database migration
pnpm db:migrate
```

---

## 🎓 For FYP Defense

### Demo Strategy

**Option 1: Live Demo** (Recommended if confident)
1. Open student portal
2. Click copilot
3. Ask 2-3 questions live
4. Show streaming response
5. Show conversation history
6. Show source citations

**Option 2: Pre-Recorded** (Safer)
1. Record screen before defense
2. Show video during presentation
3. Explain architecture while video plays
4. Have backup if live demo fails

**Option 3: Screenshots + Explanation**
1. Take screenshots of conversations
2. Include in slides
3. Walk through architecture diagram
4. Explain RAG approach

### What to Say

> "I implemented an AI-powered copilot using OpenAI's GPT-4o-mini model with Retrieval-Augmented Generation. The system retrieves relevant policy documents, curriculum information, and advising guidelines from a curated knowledge base, then passes them to the language model along with the user's question. This ensures responses are grounded in official AIU sources rather than general web information. 
>
> For privacy, messages are not stored by OpenAI—they're only saved in our PostgreSQL database. Students control whether their academic context is shared, and advisors only see aggregate roster statistics, not individual student details. The last 30 conversation exchanges are kept for context, and older messages are automatically deleted."

### Expected Questions

**Q: Why use OpenAI instead of building your own model?**
> "Training a language model from scratch requires millions of records, expensive GPU infrastructure, and months of work—well beyond FYP scope. OpenAI provides a production-ready model through an API, letting me focus on the retrieval system, context management, and integration. For AIU deployment, we could also consider open-source models like Llama or Mistral running on-premises if data sovereignty is required."

**Q: What if OpenAI has downtime?**
> "The copilot is a convenience feature, not a critical path. The portal's core functions—attendance tracking, result management, advising workflows—work independently. If OpenAI is unavailable, users see a 'Copilot temporarily unavailable' message and can continue using the main portal. For production, we'd implement retry logic, fallback responses, and health monitoring."

**Q: How do you prevent hallucinations?**
> "Three strategies: First, Retrieval-Augmented Generation provides official sources directly in the prompt, reducing reliance on the model's training data. Second, the system instructions tell the model to cite sources and say 'I don't know' when uncertain. Third, all sources are dated and versioned, so I can update them when policies change. Perfect accuracy requires human review—the copilot assists, it doesn't replace advisors."

**Q: What about data privacy?**
> "Student conversations are stored only in our PostgreSQL database, not on OpenAI's servers—I explicitly set the 'store: false' flag. The API key is kept server-side in environment variables, never exposed to browsers. Students opt in to sharing their academic context via a checkbox. Advisors see aggregate statistics only. For PDPA compliance, we'd add: data retention policies, right-to-delete endpoints, audit logs, and explicit consent workflows."

**Q: How much does it cost?**
> "For the demo, I used OpenAI's free $5 credit. In production with 500 students, estimating 10 questions per student per semester, that's 5,000 conversations at ~$0.008 each = $40/semester. For comparison, one hour of advisor time costs far more. We could reduce costs further by: using gpt-3.5-turbo for simple questions, caching common responses, or switching to open-source models like Llama running locally."

---

## 🚀 Advanced Configuration

### Change Model Mid-Project

Edit `.env`:
```dotenv
# Upgrade to best quality
OPENAI_STUDENT_CHAT_MODEL=gpt-4o

# Downgrade to save money
OPENAI_STUDENT_CHAT_MODEL=gpt-3.5-turbo
```

Restart server. No code changes needed!

### Add Custom Sources

Edit `shared/assistantSources.ts`:

```typescript
{
  id: "custom-policy",
  title: "My New Policy",
  url: "https://aiu.edu.my/new-policy",
  retrieved: "2024-01-15",
  edition: "Version 2.0",
  content: `
    Your policy text here...
  `,
  keywords: ["policy", "rules", "guidelines"],
}
```

### Adjust Conversation History Limit

Edit `server/assistantKnowledge.ts`:

```typescript
// Change from 5 to 10 recent exchanges
const recentHistory = conversationHistory.slice(-10);
```

### Customize System Instructions

Edit `server/assistantKnowledge.ts`:

```typescript
const systemMessage = {
  role: "system",
  content: `
    You are an academic advisor AI assistant for AIU.
    
    Custom rules:
    - Always be encouraging and supportive
    - Suggest meeting an advisor for complex issues
    - Cite sources using [Source: Title] format
    - Be concise but friendly
  `
};
```

---

## ✅ Completion Checklist

- [ ] OpenAI account created and verified
- [ ] Payment method added (card)
- [ ] API key created and saved securely
- [ ] Usage limits set ($10 hard limit recommended)
- [ ] `.env` file updated with:
  - [ ] `OPENAI_API_KEY=sk-proj-...`
  - [ ] `OPENAI_STUDENT_CHAT_MODEL=gpt-4o-mini`
- [ ] Server restarted (`pnpm dev`)
- [ ] Copilot icon appears in browser
- [ ] Test question as student works
- [ ] Test question as advisor works
- [ ] Conversation history saves correctly
- [ ] Source citations display
- [ ] Streaming works (word-by-word)
- [ ] Ready to demo for FYP defense

---

## 📚 Additional Resources

- **OpenAI Documentation**: https://platform.openai.com/docs
- **API Reference**: https://platform.openai.com/docs/api-reference
- **Rate Limits**: https://platform.openai.com/docs/guides/rate-limits
- **Best Practices**: https://platform.openai.com/docs/guides/production-best-practices
- **Pricing Calculator**: https://openai.com/pricing

---

## 🎉 You're Done!

Your AI copilot is now live! Features enabled:

✅ **Intelligent Q&A** for students and advisors
✅ **Streaming responses** (real-time feedback)
✅ **Source citations** (transparency)
✅ **Conversation history** (context-aware)
✅ **Privacy-first** (data stays in your database)
✅ **RAG architecture** (grounded in official sources)

**Demo this during FYP defense to showcase AI integration capabilities!**

---

## 💡 Bonus: If You Don't Want to Pay

If you prefer not to use OpenAI API:

### Alternative 1: Use the Pattern-Matching AI Assistant (Free!)

The **AI Chat Box** I just built uses NO API:
- Already integrated in Advisor.tsx
- Free, works offline
- Pattern-matching, not LLM
- Good for demo purposes

### Alternative 2: Explain the Architecture

Don't activate the copilot, but:
- Show the code during defense
- Explain RAG architecture
- Walk through `assistantKnowledge.ts`
- Say: "API key disabled for demo, but fully functional"

### Alternative 3: Use Fake Responses

Create mock responses:
- Edit `server/routes/assistant.ts`
- Return pre-written responses based on keywords
- No API call needed
- Show architecture without API costs

**Recommendation**: Use free $5 credit for defense, then disable API key after graduation!
