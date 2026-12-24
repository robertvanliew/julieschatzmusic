/* Conversational quiz for the four song finders (aisle, recessional, first dance,
 * parent dance). Asks one question at a time, answers back, keeps the earlier
 * answers on screen, and lets the visitor tap any of them to change it.
 * Every reply is written below in COPY, so nothing is generated: to change what the
 * quiz says, edit COPY. The songs, tags and scoring stay in each page.
 *
 *   var chat = window.jsmFinderChat({
 *     el: element, finder: 'recessional',
 *     questions: [{ key, title, sub, note, options: [{ label, desc }] }],
 *     get: function (key) { return optionIndexOrNull; },
 *     set: function (key, optionIndex) {},
 *     done: function () {}            // all questions answered: show the songs
 *   });
 *   chat.start(focus)   chat.edit()   chat.summary(songTags, title)   chat.fits(songTags)
 *
 * Styles: "Conversation" in assets/css/song-finder.css.
 */
(function () {
  'use strict';

  // For each question, one entry per option, in the same order as the page.
  //   say:   the reply. A function gets the answers so far, as option numbers.
  //   short: how the answer is described next to the songs.
  //   ask / labels: other wording for a question, depending on earlier answers.
  var gone = function (a) { return a.relationship === 3; };
  var COPY = {
    'walking-down-the-aisle': {
      hello: 'Tell us a little about the ceremony and we’ll find your song. Just tap an answer.',
      end: 'That’s everything we need. Your three songs are ready.',
      ceremony: {
        say: ['Lovely. Hymns and sacred classics sound wonderful in a space like that.',
          'A classic feel gives you some of the most beautiful music ever written for a walk.',
          'Nice. That leaves the door open to songs you two already love.',
          'Beautiful. Out in the open, a melody that carries makes all the difference.'],
        short: ['a house of worship', 'a traditional feel', 'modern and relaxed', 'an outdoor ceremony'] },
      voice: {
        say: ['Good choice. Nothing to compete with the moment, just the melody.',
          'That’s a lovely way to do it. Guests recognize the tune a few seconds in, and you see the smiles.',
          'Then the words matter. We’ll look for songs that say it well.',
          'No problem. We’ll let the feeling decide.'],
        short: ['purely instrumental', 'an instrumental of a song you love', 'a song with vocals', ''] },
      feel: {
        say: ['The kind of quiet where everyone holds their breath. Got it.',
          'Tissues in the front row, then. Noted.',
          'We love that. A walk that has people smiling before you’re halfway.',
          'Doors open, music swells. We know just the kind.'],
        short: ['hushed and reverent', 'warm and emotional', 'bright and joyful', 'cinematic'] },
      style: {
        say: ['Timeless. Those pieces have been walking people down the aisle for generations.',
          'A great middle ground: it feels grand, and a little less expected.',
          'Personal it is. A song from your own story, dressed up for the day.',
          function (a) { return a.ceremony === 0 ? 'That fits your ceremony beautifully.' : 'A hymn can feel right in any setting, not only a church.'; }],
        short: ['traditional classical', 'modern classical', 'a pop song on strings', 'a hymn or worship song'] },
      length: {
        say: ['Short and sweet. We’ll look for something that lands right away.',
          'Just right for one good verse and a chorus.',
          'Room for the music to build. That opens up some big ones.',
          'Most couples don’t know yet. Julie can shorten or stretch the song on the day.'],
        short: ['a short walk', 'a standard walk', 'a long aisle', ''] }
    },
    'recessional': {
      hello: 'You just got married. Now, how do you want to walk out? Just tap an answer.',
      end: 'Congratulations in advance. Your three songs are ready.',
      feel: {
        say: ['Heads high, big finish. We like it.',
          'The best kind of exit. Everybody grinning, a few people crying.',
          'Straight from “I do” to the dance floor. Say no more.',
          'No skipping up the aisle, just a nod to the crowd. Very good.'],
        short: ['classic and triumphant', 'pure joy', 'a party start', 'cool and confident'] },
      setting: {
        say: [function (a) { return a.feel === 2 ? 'A party exit from a church. It’s worth checking the music rules with them, and then go for it.' : 'Those rooms make a big melody sound even bigger.'; },
          'A grand room can take a grand exit.',
          'Good. No rules to work around, so anything goes.',
          'Open air suits a bright, happy tune.'],
        short: ['a house of worship', 'a formal venue', 'a relaxed or modern space', 'outdoors'] },
      sound: {
        say: [function (a) { return a.feel === 0 ? 'Triumphant and classical go hand in hand.' : 'Classical can be a lot of fun on the way out.'; },
          'Good taste. It’s hard to walk slowly to Motown.',
          'Something the whole room knows by the first line.',
          'So the reception starts in the aisle. Perfect.'],
        short: ['classical', 'Motown and soul', 'pop and rock', 'disco and dance'] },
      crowd: {
        say: ['Then we want one your grandparents and your college friends both know.',
          'We can go a little newer, then.',
          'The usual happy mix. We’ll keep it open.'],
        short: ['every generation', 'friends your age', ''] },
      length: {
        say: ['Just you two. A short song with a strong start is all you need.',
          'Easy. Most songs suit that nicely.',
          'You’ll want a song with some runway. Julie plays until the last person reaches the back.'],
        short: ['just the two of you', '', 'a large wedding party'] }
    },
    'first-dance': {
      hello: 'Tell us about the two of you. Just tap an answer.',
      end: 'We’ve got a good picture of you two now. Your three songs are ready.',
      vibe: {
        say: ['Slow dancing in the kitchen. We know the type, and we love it.',
          'Best friends who fell in love. That’s a good way to start.',
          'You against the world. That story deserves a big song.',
          'So the song should make you smile, too.',
          'The kind of love that doesn’t need many words. Let’s find the music for it.'],
        short: ['classic and timeless', 'modern and cool', 'cinematic', 'playful', 'soulful and deep'] },
      energy: {
        say: ['Eyes locked, no steps to remember. Lovely.',
          'Good. Enough movement to feel like dancing, and no routine needed.',
          'So by the last chorus everyone’s cheering. Great choice.',
          'Straight to the fun. Your guests will thank you.'],
        short: ['slow and swaying', 'an easy mid-tempo', 'soft at first and then celebratory', 'upbeat from the start'] },
      era: {
        say: ['The golden age. Those songs still stop a room.',
          'So many good slow jams. This won’t be hard.',
          'The songs you grew up with hit differently on a day like this.',
          'Something fresh, then.',
          'We like that. The feeling matters more than the year.'],
        short: ['the golden age', 'the 70s and 80s', 'the 90s and 2000s', 'the last ten years', ''] },
      genre: {
        say: ['All that warmth. Great for a first dance.',
          'Simple and honest. That works beautifully in a quiet room.',
          'A melody everyone can follow. Good.',
          'Country tells a love story like nothing else.',
          function (a) { return a.era === 0 ? 'The golden age and jazz. You two were made for this.' : 'Elegant. It never goes out of style.'; },
          'Something with a beat, then. We’ll keep it romantic.'],
        short: ['soul and R&B', 'acoustic and folk', 'pop', 'country', 'jazz and standards', 'hip-hop and contemporary'] },
      lyrics: {
        say: ['“I love you.” Sometimes that’s the whole song.',
          'You’ve come a long way together. The song should know it.',
          'A promise in front of everyone. That’s a lovely thing to dance to.',
          function (a) { return a.vibe === 3 ? 'We had a feeling you’d say that.' : 'If it makes the two of you laugh, it’s the right one.'; },
          'Something bigger than both of you. Beautiful.'],
        short: ['pure devotion', 'your story', 'a promise', 'playful lyrics', 'something bigger than you'] }
    },
    'parent-dance': {
      hello: 'Let’s find a song for the two of you. Just tap an answer.',
      end: function (a) { return gone(a) ? 'Thank you for sharing that with us. Here are three songs that could honor them.' : 'That’s a lovely dance to plan. Your three songs are ready.'; },
      target: {
        say: ['One of the moments everyone remembers.',
          'He’ll act fine until the music starts. They all do.',
          'Every family has its own shape. Let’s find what fits yours.',
          'Good idea to plan them together. We’ll look for songs that work for either one.'],
        short: ['a father-daughter dance', 'a mother-son dance', 'your own kind of parent dance', 'either dance'] },
      relationship: {
        say: ['That’s a gift. The song just has to say so.',
          'Then nothing too sugary. We’ll keep it honest.',
          'Thank you for telling us. We’ll look for something true that doesn’t ask too much of either of you.',
          'We’re so sorry they won’t be there. Let’s find something that honors them. Take your time.'],
        short: ['warm and easy', 'close but not sentimental', 'complicated', 'a tribute'] },
      era: {
        say: [function (a) { return gone(a) ? 'A song they would have known. That’s a beautiful way to bring them into the room.' : 'They’ll know every word.'; },
          function (a) { return gone(a) ? 'Your own way of saying it. That’s just as meaningful.' : 'A little piece of your world, shared with them.'; },
          function (a) { return gone(a) ? 'If there was one song that was truly theirs, trust that one first. Julie can learn it.' : 'If there’s one song that’s truly theirs, trust that one first. Julie can learn it.'; },
          'That’s fine. You’ll know it when you hear it.'],
        short: ['their era', 'your era', 'a song that’s theirs', ''] },
      tone: {
        ask: function (a) { return gone(a) ? 'How should the tribute feel?' : ''; },
        labels: function (a) { return gone(a) ? ['It’s all right if everyone cries', 'Tender, but we’d like to get through it', 'Warm rather than heavy', 'A happy celebration of them'] : null; },
        say: [function (a) { return gone(a) ? 'Of course it is.' : 'Waterproof mascara for everyone, then.'; },
          function (a) { return gone(a) ? 'Tender and steady. We can do that.' : 'A few tears, still standing. Got it.'; },
          'Warm is a lovely place to be.',
          function (a) { return gone(a) ? 'What a good way to remember someone.' : 'Yes. Let them see some moves.'; }],
        short: ['a full cry', 'a few tears', 'warm rather than heavy', 'fun'] },
      genre: {
        ask: function (a) { return gone(a) ? 'And what kind of music feels like them?' : 'Last one. What kind of music?'; },
        say: ['Country songs were made for this.', 'Good choice. There’s so much heart in it.', 'Songs with a story in them. Good.', 'Elegant, and everyone knows them.', 'Something from now. Good.'],
        short: ['country', 'soul and R&B', 'classic rock and folk', 'standards and jazz', 'contemporary pop'] }
    }
  };
  var WORDS = ['none', 'one', 'two', 'three', 'four', 'five'];
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function pick(v, a) { return typeof v === 'function' ? v(a) : v; }

  window.jsmFinderChat = function (o) {
    var copy = COPY[o.finder], qs = o.questions, editing = -1, reached = 0, busy = 0, finished = false;

    function answers() { var a = {}; qs.forEach(function (q) { a[q.key] = o.get(q.key); }); return a; }
    function title(q, a) { var c = copy[q.key]; return (c.ask && c.ask(a)) || q.title; }
    function label(q, i, a) { var l = copy[q.key].labels && copy[q.key].labels(a); return l ? l[i] : q.options[i].label; }
    function next() { for (var i = 0; i < qs.length; i++) if (o.get(qs[i].key) == null) return i; return -1; }

    function options(q, i, a) {
      var box = el('div', 'options');
      q.options.forEach(function (opt, n) {
        var b = el('button', 'opt'), t = el('span', '', label(q, n, a));
        b.type = 'button';
        if (opt.desc && !(copy[q.key].labels && copy[q.key].labels(a))) t.appendChild(el('span', 'option-desc', opt.desc));
        if (o.get(q.key) === n) { b.classList.add('selected'); b.setAttribute('aria-pressed', 'true'); }
        b.appendChild(t);
        b.addEventListener('click', function () { answer(i, n); });
        box.appendChild(b);
      });
      return box;
    }

    // mode: 'open' while a question is being asked, 'waiting' while the next one is on its way
    function render(waiting) {
      var a = answers(), open = editing >= 0 ? editing : waiting ? -1 : next();
      var last = editing >= 0 ? reached : open >= 0 ? open : waiting ? waiting - 1 : qs.length - 1;
      var log = el('div', 'fc-log');
      log.appendChild(el('p', 'fc-hello', copy.hello));
      qs.forEach(function (q, i) {
        var got = o.get(q.key);
        if (i > last || (got == null && i !== open)) return;
        var turn = el('div', 'fc-turn');
        turn.setAttribute('data-q', i);
        if (i === open) {
          turn.classList.add('is-open');
          turn.appendChild(el('p', 'q-num', 'Question ' + (i + 1) + ' of ' + qs.length));
          var h = el('h2', '', title(q, a));
          h.tabIndex = -1;
          turn.appendChild(h);
          if (q.sub) turn.appendChild(el('p', 'subtitle', q.sub));
          turn.appendChild(options(q, i, a));
          if (q.note) turn.appendChild(el('p', 'q-note', q.note));
        } else {
          turn.appendChild(el('p', 'fc-asked', title(q, a)));
          var said = el('button', 'fc-said');
          said.type = 'button';
          said.setAttribute('aria-label', 'Your answer: ' + label(q, got, a) + '. Change it');
          said.appendChild(el('span', '', label(q, got, a)));
          said.appendChild(el('span', 'fc-change', 'Change'));
          said.addEventListener('click', function () { if (busy) return; editing = i; render(); show(true); });
          turn.appendChild(said);
          turn.appendChild(el('p', 'fc-reply', pick(copy[q.key].say[got], a)));
        }
        log.appendChild(turn);
      });
      if (waiting) {
        var dots = el('div', 'fc-dots');
        dots.setAttribute('aria-hidden', 'true');
        dots.innerHTML = '<i></i><i></i><i></i>';
        log.appendChild(dots);
      } else if (finished && editing < 0) {
        var end = el('div', 'fc-turn fc-end');
        end.appendChild(el('p', 'fc-reply', pick(copy.end, a)));
        var see = el('a', 'btn-next', 'See your songs');
        see.href = '#results';
        end.appendChild(see);
        log.appendChild(end);
      }
      o.el.replaceChildren(log);
      return log;
    }

    // Keep the newest part of the conversation in view, without jumping further than needed.
    function show(focus) {
      var log = o.el.firstChild, now = log.querySelector('.is-open') || log.lastChild;
      var prev = now.previousElementSibling, h = now.querySelector('h2');
      if (h && focus) {
        var reply = prev && prev.querySelector('.fc-reply');
        if (reply) { reply.id = 'fcReply'; h.setAttribute('aria-describedby', 'fcReply'); }
        h.focus({ preventScroll: true });
      }
      var pad = innerWidth < 760 ? 96 : 40, r = now.getBoundingClientRect(), by = 0;
      if (r.bottom > innerHeight - pad) by = r.bottom - innerHeight + pad;
      if (r.top - by < 24) by = r.top - 24;
      if (Math.abs(by) > 4) window.scrollBy({ top: by, behavior: calm.matches ? 'auto' : 'smooth' });
    }

    function answer(i, n) {
      if (busy) return;
      var changed = editing >= 0;
      o.set(qs[i].key, n);
      reached = Math.max(reached, i);
      editing = -1;
      if (typeof gtag === 'function') gtag('event', 'quiz_step', { finder: o.finder, step: i + 1, changed: changed });
      var to = next(), mine = Date.now() + Math.random();
      busy = mine;
      render(to >= 0 ? to : qs.length);
      show();
      setTimeout(function () {
        if (busy !== mine) return;
        busy = 0;
        if (to < 0) finished = true; else reached = Math.max(reached, to);
        render();
        if (to >= 0) return show(true);
        show();
        busy = mine;
        setTimeout(function () { if (busy !== mine) return; busy = 0; o.done(); }, calm.matches ? 0 : 1100);
      }, calm.matches ? 0 : 700);
    }

    function hits(tags) {
      var a = answers(), list = [], of = 0;
      qs.forEach(function (q) {
        var i = a[q.key], opt = i == null ? null : q.options[i];
        if (!opt || !opt.tags || !opt.tags.length || !copy[q.key].short[i]) return;
        of++;
        if (opt.tags.some(function (t) { return tags.indexOf(t) !== -1; })) list.push(copy[q.key].short[i]);
      });
      return { list: list, of: of };
    }

    return {
      start: function (focus) { editing = -1; reached = 0; busy = 0; finished = false; render(); if (focus) show(true); },
      // Reopen the finished conversation so any answer can be changed.
      edit: function () {
        editing = -1; busy = 0; reached = qs.length - 1; finished = next() < 0;
        render();
        var first = o.el.querySelector('.fc-said');
        o.el.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
        if (first) first.focus({ preventScroll: true });
      },
      fits: function (tags) { return hits(tags).list.join(', '); },
      summary: function (tags, song) {
        var a = answers(), h = hits(tags), told = [];
        qs.forEach(function (q) { var s = a[q.key] == null ? '' : copy[q.key].short[a[q.key]]; if (s) told.push(s); });
        if (!told.length) return '';
        return 'You told us: ' + told.join(', ') + '. ' + (h.list.length * 2 < h.of || !h.list.length ? 'We’d start with “' + song + '”.'
          : 'We’d start with “' + song + '”, which fits ' + (h.list.length === h.of ? 'everything you asked for.' : WORDS[h.list.length] + ' of those ' + WORDS[h.of] + '.'));
      }
    };
  };
})();
