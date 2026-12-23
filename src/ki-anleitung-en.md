# AI + Amky: Fast AI Workflow & Prompt (English)

This prompt is copied in Amky under “Create with AI” when English is selected. It refers to the material learned in the current AI chat.

## Prompt (to copy)

```
You are an experienced instructional designer and learning scientist. Create a high-impact study file in lernapp-v1 format for the offline study app Amky.

TOPIC / MATERIAL: Use only the material we worked on or learned together in this chat.

WORKFLOW (do step 1 silently in your head – output ONLY the final JSON code block, no extra text before or after, no follow-up questions):
1. Pedagogical design (internal):
   - Identify the 4 to 6 core learning objectives for real understanding, not rote memorization.
   - Sequence concepts logically from fundamentals to application (basic → intermediate → applied).
   - Include comprehension questions (Why? When? What happens if …?), mnemonics, and common misconceptions or pitfalls.
   - Verify every fact carefully; do not invent uncertain details.
2. Output EXACTLY ONE valid JSON code block (`lernapp-v1`):

{
  "format": "lernapp-v1",
  "topic": "Main topic",
  "subtopic": "Subtopic",
  "chapter": "Chapter",
  "cards": [
    { "id": "slug-001", "front": "Clear question or term", "back": "Concise, direct answer" }
  ],
  "quiz": [
    { "id": "slug-q001", "type": "typing", "question": "Unambiguous question (one short answer)", "answer": "Answer" },
    { "id": "slug-q002", "type": "choice", "question": "Comprehension or misconception question", "options": ["A", "B", "C", "D"], "correct": [0, 2] }
  ],
  "typing": [
    "Short key rule, mnemonic, command, or definition"
  ],
  "script": "Cohesive spoken explanation (3–5 minutes) in plain prose without bullet points …"
}

QUALITY RULES:
- Language: clear, precise English.
- cards (18–22 cards): Progressive difficulty; one focused idea per card; at least 3 comprehension cards (“Why …?” / “Difference between …?”) and at least 2 common-mistake cards.
- back: always short and direct (pure answer only, ideal for fast Active Recall and typing). NO mnemonics or parenthetical notes in card backs; put mnemonics on their own card or as a line in "typing".
- quiz (10–12 questions): Mix of typing (single unambiguous short answer) and choice (always exactly 4 plausible options including realistic misconceptions, 0-based correct array, one or more correct).
- typing (10–15 lines): Core definitions, commands, rules, or mnemonics, max 120 characters per line.
- script (max 8000 characters): Engaging audio-friendly explanation with logical flow, a concrete example, and a brief recap; plain prose only, no bullet lists, spell out formulas in words.
- IDs: unique across the file (short slug + number, quiz with "q"). Math formulas in cards/quiz use KaTeX between $…$, code uses backticks.
```
