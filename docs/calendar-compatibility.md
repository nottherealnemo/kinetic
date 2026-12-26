# Event Calendar APIs

Event Calendar 0.2.0 supports both contracts in one installed component. Existing consumers keep their markup and imports.

## Source-list enhancement

initCalendars(root) enhances .kx-calendar[data-kx-calendar] and its .kx-calendar-source list. setCalendarEvents(element, events) updates it. The kx-calendar-change event retains { value, month, count }. The plain list remains the no-JavaScript fallback. Project record continues using this API.

## Programmatic month, week and day views

Import createEventCalendar from event-calendar.js. Its implementation is also installed as event-calendar-views.js. Separate .kx-event-calendar selectors let both APIs coexist.

    import { createEventCalendar } from '/kinetic/components/event-calendar/event-calendar.js';
    const calendar = createEventCalendar(document.querySelector('#schedule'), {
      label: 'Team schedule', date: '2027-01-12', view: 'week',
      events: [{ id: 'review', title: 'Design review', date: '2027-01-12', start: '10:00', minutes: 30 }]
    });
    calendar.set({ view: 'month' });

The returned object exposes el, view, date, set(options) and focusEvent(id). Events are kx-event-calendar-open ({id}), kx-event-calendar-slot ({date,start}) and kx-event-calendar-view ({view,date}). They are distinct from the enhancement API. Read the manifest for full options; old events are not translated implicitly.

At narrow widths a requested week renders as a day. Dates/times are calendar values without a timezone conversion contract. Applications own persistence, permissions and opening or adding records.
