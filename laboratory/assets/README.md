# Synthetic laboratory media

`trail-warning.webm` contains a canvas-rendered scene of mountain shapes and a warning sign, with two synthesized alert tones. `trail-silent.webm` contains the same visual scenario without an audio stream. Neither uses a camera, microphone, recorded speech, application content or third-party media.

Generate these assets with `node scripts/generate-laboratory-media.js`. The script uses headless Chrome, canvas, Web Audio and MediaRecorder. Encoded bytes can vary between generations; review regenerated fixtures and update the fixture version when behavior changes.

`captions.vtt` and `subtitles.vtt` are local synthetic test tracks. Their presence is an automated observation; human review of accuracy, timing and meaningful sound coverage remains unperformed. A subtitles label alone does not decide compliance. Silent-video non-applicability applies only to the relevant audio-caption requirement, not every multimedia criterion.


## Described scene and quiet tone (version 24)

`description.wav` is synthetic Microsoft David Desktop speech written directly to a WAV file by `scripts/generate-laboratory-description.ps1`; no microphone or desktop audio capture is used. Its exact sentence is: A dark triangular mountain and a red square appear against a pale blue background.

`node scripts/generate-laboratory-described-media.js` combines that speech, a static canvas scene and two synthesized tones through a MediaStream destination, never the speakers. It writes trail-described.webm, described.vtt and described-media.json (voice, description duration, sentence and SHA-256). Timing and meaning still require human review. The clip has no camera/user recording. Encoded bytes may change on regeneration; bump the fixture version and review changes.

`quiet-tone.wav` is a mono 16 kHz PCM 440 Hz synthetic tone lasting 4.2 seconds, with low amplitude and short edge fades. It is not recorded user data. It is played only by the isolated autoplay-policy specimens; automated browser output is muted.

Synthetic voice output provenance is recorded for local testing. Review the asset/tool licensing and publication requirements before distributing a public package containing these optional laboratory assets; the extension build excludes the laboratory.
