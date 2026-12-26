/**
 * A daily reminder in the learner's own calendar. A website can't wake a phone
 * at a chosen time without a paid or always running server, a calendar can.
 */
const TITLE = 'Study today’s English words';
const MINUTES = 20;
const two = (n) => String(n).padStart(2, '0');
/** Without a time zone: 19:00 stays 19:00 when travelling. */
const local = (date, minutes) => `${date.replaceAll('-', '')}T${two(Math.floor(minutes / 60))}${two(minutes % 60)}00`;
const span = (date, time) => { const [h, m] = time.split(':').map(Number); const start = h * 60 + m; return [local(date, start), local(date, Math.min(start + MINUTES, 24 * 60 - 1))]; };

/** @param {{date: string, time: string, link: string}} options the first day, and a time like "19:30" */
export function calendarFile({ date, time, link }) {
  const [start, end] = span(date, time);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TaskFlow//Words//EN', 'BEGIN:VEVENT', 'UID:daily-words@taskflow', `DTSTAMP:${start}Z`, `DTSTART:${start}`, `DTEND:${end}`, 'RRULE:FREQ=DAILY',
    `SUMMARY:${TITLE}`, `DESCRIPTION:${link}`, `URL:${link}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITLE}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

export const googleCalendarLink = ({ date, time, link }) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: TITLE, details: link, dates: span(date, time).join('/'), recur: 'RRULE:FREQ=DAILY' })}`;
