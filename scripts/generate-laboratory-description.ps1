$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$labOutput = Join-Path $PSScriptRoot '../laboratory/assets/description.wav'
$labSpeaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $labSpeaker.SelectVoice('Microsoft David Desktop')
    $labSpeaker.Rate = 0
    # Write synthetic speech to a file, never to the desktop audio device.
    $labSpeaker.SetOutputToWaveFile($labOutput)
    $labSpeaker.Speak('A dark triangular mountain and a red square appear against a pale blue background.')
} finally {
    $labSpeaker.Dispose()
}
