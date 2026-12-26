import { useState } from 'react';
import { deviceToday } from '../../offline/offline';
import { Dialog } from './Dialogs';
import { calendarFile, googleCalendarLink } from './reminder';

const KEY = 'vocab-reminder-time';

/** Puts a daily event into the learner's own calendar, which then does the reminding. */
export default function ReminderDialog({ onClose }) {
  const [time, setTime] = useState(() => localStorage.getItem(KEY) ?? '19:00');
  const choose = (value) => { setTime(value); if (value) localStorage.setItem(KEY, value); };
  const options = { date: deviceToday(), time: time || '19:00', link: `${window.location.origin}/english/vocabulary/planner` };
  const file = `data:text/calendar;charset=utf-8,${encodeURIComponent(calendarFile(options))}`;
  return (
    <Dialog title="Daily reminder" onClose={onClose}>
      <div className="vs-form">
        <label>Every day at<input type="time" className="vs-input" value={time} onChange={(e) => choose(e.target.value)} /></label>
        <div className="vs-row">
          <a className="vs-btn is-primary" href={googleCalendarLink(options)} target="_blank" rel="noreferrer">Google Calendar</a>
          <a className="vs-btn" href={file} download="english-words.ics">Calendar file</a>
        </div>
        <p className="vs-muted">Your calendar reminds you, even when this app is closed. The event has only a title and a link to today’s words. In Google Calendar, press Save, and choose there how early it notifies you. The file is for Apple and other calendars.</p>
        <p className="vs-muted">To change or stop the reminder, edit or delete the event in your calendar.</p>
      </div>
    </Dialog>
  );
}
