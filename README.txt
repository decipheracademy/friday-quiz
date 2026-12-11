FRIDAY QUIZMAS TASKS
- Coding quiz: Chapters 1–3, "Foundations of Web Development & AI"
- Video Editing quiz: CapCut lessons, Week 1 (Monday, Wednesday, Friday)
- Graphic Design quiz: Graphic Design slides (what it is, space, lines, alignment, Canva)

HOW IT WORKS
1. Quizmas loader (5 seconds).
2. Students type their full name, pick their class and pick their skill (Coding, Video Editing and Graphic Design are all ready).
3. Each class group gets its own quiz:
   - Basic 4–6: 16 questions, 20 minutes
   - JSS 1–3:   10 questions, 15 minutes
   - SS 1–3:    15 questions, 10 minutes
   Questions and the A–D options are shuffled for each student, so neighbours can't copy.
4. Submit early → a pop-up asks "Submit your quiz?" (Yes / No, keep working).
   Timer runs out → answers are submitted automatically.
   Refreshing the page does NOT reset the timer.
5. Result screen: score, percentage, time spent, and "See answers & lesson".
   The lesson is a pop-up "Quizmas Coach" chat: each question, what the student picked,
   the right answer, why, and an example.
6. "Next student" clears the form for the next person on the same computer.

RESULTS IN THE GOOGLE SHEET
Results go to a new tab, "Friday Quizmas Tasks" (created automatically), with:
Date, Time, Name, Class, Class group, Skill, Quiz, Score, Out of, Percent,
Time spent, Time allowed, How it was submitted, Answers (✓/✗ per question), Device.
This needs Code.gs version 3.1 in Apps Script (Deploy → Manage deployments → Edit →
New version → Deploy). The web app link stays the same.
If the internet drops, results wait on the device and send when it's back.

EDITING
- Questions: js/questions.js (q = question, o = options, a = correct option 0–3,
  why = explanation, ex = example, code = optional code snippet).
- Timers: "minutes" for each group in js/questions.js.
- scene = optional plain box shown above a question (e.g. a list of keyframes).
