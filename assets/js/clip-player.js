// Clip player: one round play button in the middle of each still clip.
// The browser's own bar (sound, seek, full screen) appears only while a clip plays.
// Without this script the clips keep their normal browser controls.
(function () {
  var clips = [];

  function build(video) {
    var frame = document.createElement('div');
    frame.className = 'clip-frame';
    if (video.style.margin) { frame.style.margin = video.style.margin; video.style.margin = '0'; }
    video.parentNode.insertBefore(frame, video);
    frame.appendChild(video);

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'clip-play';
    var name = video.getAttribute('aria-label') || video.getAttribute('title');
    button.setAttribute('aria-label', name ? 'Play video: ' + name : 'Play video');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    frame.appendChild(button);
    clips.push(video);

    function rest() {
      video.controls = false;
      frame.classList.remove('is-playing');
    }
    function start() {
      var p = video.play();
      if (p && p.catch) p.catch(rest);
    }

    button.addEventListener('click', function () {
      start();
      video.focus({ preventScroll: true });
    });
    // While the button shows, the whole picture is a play target.
    video.addEventListener('click', function () { if (!video.controls) start(); });

    video.addEventListener('play', function () {
      video.controls = true;
      frame.classList.add('is-playing');
      clips.forEach(function (other) { if (other !== video && !other.paused) other.pause(); });
    });
    video.addEventListener('pause', function () {
      // Dragging the seek bar pauses for a moment, and full screen needs the bar.
      setTimeout(function () {
        if (video.paused && !video.seeking && document.fullscreenElement !== video) rest();
      }, 250);
    });
    video.addEventListener('ended', function () {
      if (document.fullscreenElement === video && document.exitFullscreen) document.exitFullscreen();
      video.load(); // back to the poster
      rest();
    });
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement && video.paused) rest();
    });
    rest();
  }

  Array.prototype.forEach.call(document.querySelectorAll('main video[controls]'), build);
})();
