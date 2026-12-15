import React from 'react';
import './ui.css';

/** The current Monday–Sunday week with today highlighted. */
export function WeekStrip() {
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));

  return (
    <ol className="ui-week" aria-label="This week">
      {days.map((d) => {
        const isToday = d.toDateString() === today.toDateString();
        return (
          <li
            key={d.toDateString()}
            className={`ui-week-day ${isToday ? 'ui-week-day--today' : ''}`}
            aria-current={isToday ? 'date' : undefined}
          >
            <span>{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
            <strong>{d.getDate()}</strong>
          </li>
        );
      })}
    </ol>
  );
}

export default WeekStrip;
