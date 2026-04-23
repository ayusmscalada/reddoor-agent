import express from 'express';
import cors from 'cors';
import { runExperience } from './vera/engine';
import { supabase } from './db';

const app = express();
app.use(cors());
app.use(express.json());

// --- CORE APIs (MVP Phase 3) ---

// 1. Onboarding
app.post('/api/onboarding', async (req, res) => {
  const { email, role, bandLevel, wishes } = req.body;
  // TODO: Insert into `users` and `wishes` tables
  res.json({ success: true, message: "User onboarded. Awaiting partner if host." });
});

// 2. Invite Partner
app.post('/api/invite-partner', async (req, res) => {
  const { hostId, partnerEmail } = req.body;
  // TODO: Create a couple pairing or generate invite link
  res.json({ success: true, inviteLink: `https://reddoor.app/invite?h=${hostId}` });
});

// 3. Start Experience
app.post('/api/start-experience', async (req, res) => {
  const { coupleId } = req.body;
  
  if (!coupleId) {
    return res.status(400).json({ error: "coupleId is required" });
  }

  try {
    const experience = await runExperience(coupleId);
    res.json({ success: true, data: experience });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Get Experience
app.get('/api/experience/:id', async (req, res) => {
  const experienceId = req.params.id;
  // TODO: Fetch existing experience by ID from DB
  res.json({ 
    success: true, 
    data: { 
      id: experienceId, 
      status: "mock_fetched",
      host_letter: "Mock Host Letter...",
      partner_letter: "Mock Partner Letter..."
    } 
  });
});

// 5. Morning After Feedback
app.post('/api/morning-after', async (req, res) => {
  const { experienceId, userId, momentRemembered, tooMuch, wishedMore } = req.body;
  // TODO: Insert into `morning_after` table
  res.json({ success: true, message: "Feedback recorded" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`REDDoor backend running on port ${PORT}`);
});
