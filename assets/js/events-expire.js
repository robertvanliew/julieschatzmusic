/* Upcoming Events: the admin build drops past dates only when Julie saves, so
   between saves this hides any card whose date has passed (New York time),
   moves "Next up" to the first remaining card, and shows the empty note when
   nothing is left. Cards carry data-date="YYYY-MM-DD" from lib/admin-build.js. */
(function () {
  function run() {
    var grid = document.querySelector('#events .events-grid');
    if (!grid) return;
    var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.event-card[data-date]'));
    if (!cards.length) return;
    cards.forEach(function (c) { if (c.getAttribute('data-date') < today) c.remove(); });
    var left = grid.querySelectorAll('.event-card');
    if (!left.length) {
      var p = document.createElement('p');
      p.className = 'events-empty';
      p.innerHTML = 'New dates are added here as they are confirmed. <a href="/#inquire">Ask about your date</a>.';
      grid.insertBefore(p, grid.firstChild);
      return;
    }
    var first = left[0];
    if (!first.classList.contains('is-next')) {
      first.classList.add('is-next');
      var d = first.querySelector('.event-date');
      if (d && !d.querySelector('.event-next-tag')) {
        var tag = document.createElement('span');
        tag.className = 'event-next-tag';
        tag.textContent = 'Next up';
        d.insertBefore(tag, d.firstChild);
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
