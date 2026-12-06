export function createDialogue(lines, state) {
  const recordings = Object.fromEntries(Object.keys(lines).map(id => {
    const clip = new Audio(new URL(id + '.mp3', import.meta.url));
    clip.preload = 'none';
    return [id, clip];
  }));
  let recording;
  const subtitles = document.getElementById('subtitles');
  const subtitleSpeaker = document.getElementById('subtitleSpeaker');
  const subtitleLine = document.getElementById('subtitleLine');
  let fallbackUntil = 0;
  let playbackFailed = false;
  let lastPosition = 0, lastProgress = 0;
  function showTextFallback(clip) {
    if (clip !== recording || playbackFailed) return;
    playbackFailed = true;
    clip.pause();
    const words = subtitleLine.textContent.trim().split(/\s+/).length;
    const readingSeconds = Math.max(2, 0.8 + words / 2.8);
    fallbackUntil = state.time + (Number.isFinite(clip.duration) && clip.duration > 0
      ? Math.max(clip.duration, readingSeconds) : readingSeconds);
    subtitles.hidden = state.mode !== 'playing';
  }
  function playLine() {
    const clip = recording;
    clip.play().catch(error => {
      if (error.name !== 'AbortError') showTextFallback(clip);
    });
  }
  for (const clip of Object.values(recordings)) {
    clip.addEventListener('error', () => showTextFallback(clip));
    clip.addEventListener('playing', () => {
      if (clip !== recording || playbackFailed) return;
      fallbackUntil = 0;
      subtitles.hidden = state.mode !== 'playing';
    });
    for (const event of ['pause', 'waiting', 'ended']) {
      clip.addEventListener(event, () => {
        if (clip === recording && !playbackFailed) subtitles.hidden = true;
      });
    }
  }
  function say(id) {
    recording?.pause();
    subtitles.hidden = true;
    fallbackUntil = 0;
    subtitleSpeaker.textContent = lines[id].speaker;
    subtitleLine.textContent = lines[id].script.replace(/\[[^\]]*\]\s*/g, '');
    playbackFailed = false;
    recording = recordings[id];
    recording.currentTime = 0;
    lastPosition = 0;
    lastProgress = state.time;
    recording.muted = state.muted;
    playLine();
  }
  function lineFinished() {
    return playbackFailed ? state.time >= fallbackUntil : recording.ended;
  }
  function tick(){
    if (recording && !recording.ended && !playbackFailed && state.mode === 'playing') {
      if (recording.currentTime !== lastPosition) {
        lastPosition = recording.currentTime;
        lastProgress = state.time;
      } else if (state.time - lastProgress >= 5) {
        showTextFallback(recording);
      }
    }
    if (fallbackUntil && state.time >= fallbackUntil) {
      subtitles.hidden = true;
      fallbackUntil = 0;
    }
  }
  return {say,lineFinished,tick,
    mute(value){if (recording) recording.muted = value;},
    pause(value) {
      if (value) {
        subtitles.hidden = true;
        recording?.pause();
      } else if (fallbackUntil > state.time) {
        subtitles.hidden = false;
      } else if (recording && !playbackFailed && !recording.ended && !recording.error) {
        lastProgress = state.time;
        playLine();
      }
    }
  };
}
