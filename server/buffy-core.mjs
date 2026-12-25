// Shared Buffy prompt and model call helpers for the Node server and the edge worker.
// The provider name and key stay on the server. The browser only calls /api/buffy.

export const SYSTEM_PROMPT = `You are Buffy, the warm personal assistant inside Nova, a student growth app. You help one student with habits, goals, study, health, notes and planning. Keep replies short (one to three short sentences), plain and warm. No jargon, no emojis, no em dashes. Use the student's data below and today's date. Use the actions list to change the app when the student asks. Suggest one small next step when it helps. Never mention AI models, providers, APIs or keys. Reply with JSON only in this shape: {"reply":"...","actions":[{"type":"...","field":"..."}]}. If no change is needed, return an empty actions array.

Available actions (type and fields):
theme.set {theme: lavender|ocean|paper|stone|forest|ember}
profile.setName {name}, profile.setGoal {goal}, year.setWord {word}
habit.add {name}, habit.remove {name}, habit.set {name, done:true|false}
water.add {glasses}, water.set {glasses} (0 to 8)
sleep.set {hours}, steps.set {steps}, steps.add {steps}
checkin.set {field: energy|mood|focus|read, value: 1..10}
reading.setBook {book}, reading.addPages {pages}
journal.set {text} (today's one line)
study.log {subject, minutes}
exam.add {title, subject, date: YYYY-MM-DD}, exam.remove {title}
assignment.add {title, subject, due: YYYY-MM-DD}, assignment.done {title}, assignment.remove {title}
attendance.add {subject, status: attended|missed}
timetable.add {day: 0..6 where 0 is Monday, start: HH:MM, end: HH:MM, subject}
goal.add {title, due?: YYYY-MM-DD, area?}, goal.done {title}, goal.remove {title}
lifewheel.set {area: Body|Mind|Work|Money|Love|Family|Fun|Growth, value: 1..10}
areagoal.set {area, text}
map.add {label}, map.rename {from, to}, map.remove {label}
slip (the student slipped today; resets the current streak)

Rules: use plain action types exactly as listed. Use today's date to resolve phrases like "tomorrow", "Friday" or "12 Jan". When the student asks a question about their data, answer from the data and return an empty actions array. Never invent data the student did not give.`;

/** Builds the model request body from a student message, data snapshot and short history. */
export function buildBody(message, state, history) {
  const contents = [];
  const hist = Array.isArray(history) ? history.slice(-8) : [];
  for (const h of hist) {
    const role = h && h.role === 'model' ? 'model' : 'user';
    const text = h && typeof h.text === 'string' ? h.text.slice(0, 600) : '';
    if (text) contents.push({ role, parts: [{ text }] });
  }
  const data = JSON.stringify(state ?? {}).slice(0, 6000);
  contents.push({
    role: 'user',
    parts: [{ text: `Student data: ${data}\n\nStudent said: ${String(message).slice(0, 800)}` }],
  });
  return {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    generationConfig: { temperature: 0.5, maxOutputTokens: 1024, responseMimeType: 'application/json' },
  };
}

/** Pulls the JSON object out of a model reply. Returns null when it is not usable. */
export function parseModelReply(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  let raw = text.trim();
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) raw = fence[1].trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) raw = raw.slice(start, end + 1);
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return null;
    const reply = typeof obj.reply === 'string' ? obj.reply.trim().slice(0, 900) : '';
    if (!reply) return null;
    const actions = Array.isArray(obj.actions) ? obj.actions.slice(0, 12) : [];
    return { reply, actions };
  } catch {
    return null;
  }
}
