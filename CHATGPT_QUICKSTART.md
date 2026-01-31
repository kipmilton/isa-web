# Quick Start: ChatGPT Integration

## ⚡ 3-Minute Setup

### Step 1: Get OpenAI API Key
1. Go to https://platform.openai.com/account/api-keys
2. Click "Create new secret key"
3. Copy the key (save it safely!)

### Step 2: Add to .env
Edit `.env` file and add:
```
VITE_OPENAI_API_KEY=sk-proj-YOUR-KEY-HERE
```

### Step 3: Done! 
Restart dev server if running

## 🎯 Features Overview

### 1. `/gift` - Gift Suggestions
- User provides recipient details
- ChatGPT suggests gift categories
- Shows products matching suggestions
- **Try it**: Provide age, hobbies, budget → Get smart suggestions

### 2. `/chat` - AI Shopping Assistant
- Ask questions about products
- ChatGPT provides helpful responses
- Chat history saved
- **Try it**: Ask "What's good for skincare?"

### 3. `/shop` - Smart Search
- Search with natural language
- ChatGPT refines query
- Automatically applies filters
- **Try it**: Search "black running shoes under 5000"

## 📋 Checklist

- [ ] Got OpenAI API key
- [ ] Added to `.env` file
- [ ] Restarted dev server
- [ ] Tested `/gift` section
- [ ] Tested `/chat` section
- [ ] Tested `/shop` search

## ❓ Frequently Asked Questions

**Q: Does this cost money?**
A: Yes, but only for actual API calls. Budget $5-20/month for typical usage.

**Q: What if API is down?**
A: Fallbacks work automatically. Gift uses rules, Chat uses Gemini.

**Q: Is my data secure?**
A: Yes. No sensitive data sent. OpenAI includes content moderation.

**Q: How fast are responses?**
A: 1-3 seconds typically. Users see "typing..." indicator.

## 🔗 Important Files

| File | Purpose | Change |
|------|---------|--------|
| `.env` | Config | ✏️ Add key here |
| `openaiService.ts` | Core Logic | ✨ New file |
| `Gift.tsx` | Gift Page | ✏️ Uses ChatGPT |
| `Chat.tsx` | Chat Page | ✏️ Uses ChatGPT |
| `ShopDashboard.tsx` | Shop Page | ✏️ Uses ChatGPT |

## 🚨 Common Issues

| Issue | Solution |
|-------|----------|
| "Failed to get suggestions" | Check API key in .env |
| No responses in chat | Verify API key valid & has credits |
| Search not enhanced | Ensure .env is loaded |

## 📞 Get Help

1. Read: `CHATGPT_INTEGRATION_GUIDE.md`
2. Check: OpenAI docs https://platform.openai.com/docs
3. Debug: Check browser console (F12)

---

**Need detailed info?** → Read `CHATGPT_INTEGRATION_GUIDE.md`
**Implementation done?** → You're good to go! 🚀
