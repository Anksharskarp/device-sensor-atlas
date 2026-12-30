export const posts = [
  {
    slug: 'a-gap-in-the-table',
    title: 'What happens when you remove a reading?',
    description: 'A 60 W load, one bad sample and two different answers for the energy.',
    date: '2026-12-30',
  },
  {
    slug: 'a-missing-frame',
    title: 'Did the probe cross one volt?',
    description: 'A broken message between two good readings used to start a recording.',
    date: '2026-12-29',
  },
  {
    slug: 'one-sample-later',
    title: 'One sample later',
    image: 'flywheel.webp',
    description: 'Following a gyroscope reading from a moving instrument to a row in the recording.',
    date: '2026-12-28',
  },
  {
    slug: 'offline-in-the-field',
    title: 'Will the graph open without a signal?',
    description: 'Reopening a saved pendulum run after the browser loses its network and its HTTP cache.',
    date: '2026-12-27',
  },
  {
    slug: 'between-packets',
    title: 'When a reading arrives in two pieces',
    description: 'A USB cable and a Bluetooth probe can deliver the same voltage ramp in different chunks.',
    date: '2026-12-26',
  },
  {
    slug: 'aligning-two-runs',
    title: 'Comparing a release at two different times',
    description: 'Two markers put a pair of traces on one graph while preserving both source clocks.',
    date: '2026-12-26',
  },
  {
    slug: 'timing-a-pass',
    title: 'How long did the gate stay open?',
    description: 'Four unevenly spaced samples give two crossing times and a test for interrupted runs.',
    date: '2026-12-20',
  },
  {
    slug: 'a-minute-at-sixty-watts',
    title: 'A minute at sixty watts',
    description: 'A load cycle with a known energy budget tests the recorder outside a motion experiment.',
    date: '2026-11-22',
  },
  {
    slug: 'before-the-trigger',
    title: 'What happened before the trigger?',
    description: 'Keeping the release in a gyroscope recording, down to the sample that crosses the threshold.',
    date: '2026-11-21',
  },
  {
    slug: 'ten-swings',
    title: 'Ten swings, one measurement',
    description: 'A pendulum gives the first instrument a question with an answer you can check by hand.',
    date: '2026-11-21',
  },
  {
    slug: 'between-two-samples',
    title: 'What lives between two samples?',
    description: 'Three readings show why sample count and time coverage belong beside an average.',
    date: '2026-11-21',
  },
  {
    slug: 'a-clock-for-each-source',
    title: 'A clock for each source',
    description: 'Two probes can report the same timestamp for events that happened minutes apart.',
    date: '2026-11-21',
  },
];

export function postDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}

export function journal() {
  const [lead, ...rest] = posts;
  return `<section class="section journal-index">
    <h1>Development journal</h1>
    <a class="feature-story" href="${lead.slug}/">
      <div><time datetime="${lead.date}">${postDate(lead.date)}</time>
      <h2>${lead.title}</h2><p>${lead.description}</p>
      <span>Read entry <span aria-hidden="true">↗</span></span></div>
      ${lead.image ? `<img src="../docs/images/${lead.image}" alt="">` : ''}
    </a>
    ${postList('./', rest)}
  </section>`;
}

export function postList(prefix, entries) {
  return '<ul class="post-list">' + entries.map(post => `<li><a href="${prefix}${post.slug}/">
<time datetime="${post.date}">${postDate(post.date)}</time><div><h3>${post.title}</h3><p>${post.description}</p></div></a></li>`).join('') + '</ul>';
}
