# Story Frame

**Controlled Delay**

- Type: countdown_directive
- Host role: Controller
- Partner role: Receiver
- Permission model: You are not hesitating. You are obeying a delay that increases the charge by refusing immediate payoff.
- Opening hook: Not yet. Hold the line exactly as instructed.

# Retellable Moment

- Selector type: delay
- Selector reason: Scored 7 based on gap intelligence, profile mapping, and story frame alignment with Controlled Delay.
- Setup: The second room stays closed until the final beat. Candles mark a straight path to one chair. On the chair: an envelope with Elena's name, the bottle from their first weekend away, and a second glass already poured.
- Execution: After the last silence, Adrian opens the door and says one word: "Now." Elena walks in, sees the bottle she recognizes, and opens the envelope. Inside, in Adrian's handwriting: "You never needed less from me. You needed to know I could slow myself down for you. That's why I made you wait." He lets her finish reading before he takes a single step toward her.
- Reveal: Elena understands the delay was not performance. Adrian took the thing he usually uses for charge, control, and turned it into the thing she needs most before she gives more back: reassurance.

# Timeline Summary

- Timeline type: multi_day
- Anticipation score: 10
- Silence ratio: 0.84
- Peak position: 0.75
- Pacing quality: strong

## Pre

- t-48h | anticipation_signal | app
  You're going to need to be ready by 7 PM tomorrow.
- t-24h | anticipation_signal | app
  Clear your evening plans. Something special is coming.
- t-6h | anticipation_signal | app
  Tonight, patience will be your greatest ally.

## Prep

- t-24h | prep_instruction | app
  Source a special bottle of wine. This will set the tone for the evening.
- t-6h | prep_instruction | app
  Prepare the living room with soft lighting and music. Create an inviting atmosphere.
- t-1h | prep_instruction | app
  Dress in something that makes you feel confident. The evening is about control and allure.

## Live

- t+0h | setup | real_world
  Invite Elena to join you in the living room. Offer her a glass of wine.
- t+0.5h | silence_window | real_world | duration: 30
  Enjoy the wine together in silence, letting the atmosphere build.
- t+1h | trigger_event | real_world
  Gently take her hand and lead her to the next room, but stop at the threshold.
- t+1.15h | silence_window | real_world | duration: 15
  Stand together at the threshold, feeling the anticipation.
- t+1.3h | trigger_event | real_world
  Whisper 'Not yet' and gently pull back, maintaining the tension.
- t+2h | silence_window | real_world | duration: 40
  Let the silence stretch, heightening the anticipation.
- t+2.5h | retellable_moment | real_world
  Finally, lead her into the room, revealing a surprise setup that was hidden until now.
- t+3h | post_peak_silence | real_world | duration: 20
  Sit together in silence, absorbing the moment.

## Post

- t+12h | morning_after | app
  Do not explain anything you planned last night. Let the mystery linger.
- t+14h | morning_after | app
  If she brings it up, say only: 'I knew what I was doing.'

# Host Letter

---OPENING---
Do not rush this.
Delay is the point.
She does not need you softer tonight. She needs you slower.
If you can hold the pace without grabbing for payoff, she will feel understood.

---PREP---

- 24 hours out → Buy the bottle from your first weekend away. Chill it. Do not mention it.
- T-minus 6 hours → Set the living room first. Low light. Low music. Nothing that looks staged.
- One hour before arrival → In the other room, light the candles and leave one envelope on the chair. Write this by hand: "You never needed less from me. You needed to know I could slow myself down for you. That's why I made you wait."
- At her arrival → Pour the wine after she sits. Keep your voice low. Answer nothing twice.
- 15 minutes before the door opens → Put her phone face down. Leave it there.

---LIVE---

1. Bring Elena into the living room. Wine first. No explanation.
2. Hold thirty minutes of silence. Let her feel that you are not taking pace away from her.
3. Take her to the closed door. Stop at the threshold. Do not open it.
4. Say "Not yet." Step back. Keep your hands off the handle until the silence starts to hurt.
5. When the last stretch ends, open the door and say, "Now." Let her find the envelope, the second glass, and the bottle from the trip she still remembers. Do not touch her until she looks up first.

---MORNING AFTER---
If she asks when you started planning it, say: "Before you got here."
Then stop.

# Partner Letter

---OPENING---
At 6 PM, there is an envelope on the table.
No name. Just yours.
That is the first sign he is not going to rush you tonight.
Inside: "Tonight is yours. Begin when you're ready."
Nothing else.

---PREP---

- 6:15 PM → Wear the outfit that makes you feel hard to interrupt. Do not ask what it is for.
- 6:30 PM → Leave your phone face down. Do not check it again tonight.
- 6:45 PM → If he asks you to close your eyes, do it. No joke. No rescue question.

---LIVE---

- 7 PM → He gives you wine and almost no explanation. The strange part is not the mystery. It is how unhurried he is.
- 7:30 PM → He leads you to a closed door and stops. Stay there with him. Let him prove he can hold the pace without taking it from you.
- When he says "Not yet." → Believe him. He is not withholding. He is showing you he can slow himself down.
- When the door opens → Read what he wrote before you look back at him. That is the real reveal.

---MORNING AFTER---
Do not ask for the full explanation right away.
Keep the note. It will say more the second time than it did the first.

# Debug Summary

- Model: gpt-4o
- Quality gate passed: yes
- Strong points: Strong emotional progression and depth in both letters. | Clear tension and anticipation built through the pacing and preparation. | Unique and tailored experiences that reflect the couple's dynamics.
- Fail reasons: none.
- Retellable protected: true
