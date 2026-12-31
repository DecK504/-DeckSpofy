/**
 * Parse LRC format ([mm:ss.xx] lyrics text) into sorted timed lines.
 */
export function parseLrc(lrcText) {
  if (!lrcText || !lrcText.trim()) return [];
  const lines = lrcText.split(/\r?\n/);
  const parsed = [];
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const tags = [];
    let match;
    timeTagRegex.lastIndex = 0;
    while ((match = timeTagRegex.exec(rawLine)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const msPart = match[3] ? match[3].padEnd(3, '0') : '000';
      const ms = parseInt(msPart.slice(0, 3), 10);
      tags.push(minutes * 60 + seconds + ms / 1000);
    }

    const cleanText = rawLine.replace(timeTagRegex, '').trim();
    if (tags.length > 0 && cleanText) {
      for (const time of tags) {
        parsed.push({ time, text: cleanText });
      }
    }
  }

  return parsed.sort((a, b) => a.time - b.time);
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}
