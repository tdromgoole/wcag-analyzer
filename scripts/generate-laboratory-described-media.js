const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
(async()=>{
  const directory=path.resolve(__dirname,'../laboratory/assets');
  const speech=[...fs.readFileSync(path.join(directory,'description.wav'))];
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
  try{
    const page=await browser.newPage();await page.setContent('<!doctype html><title>Synthetic described-media generator</title><canvas width="320" height="180"></canvas>');
    const result=await page.evaluate(async bytes=>{
      const audio=new AudioContext();await audio.resume();const destination=audio.createMediaStreamDestination();
      const description=await audio.decodeAudioData(new Uint8Array(bytes).buffer);
      const buffer=audio.createBufferSource();buffer.buffer=description;buffer.connect(destination);buffer.start(audio.currentTime+0.1);
      for(const offset of [description.duration+0.25,description.duration+0.85]){const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.frequency.value=440;gain.gain.value=0.06;oscillator.connect(gain);gain.connect(destination);oscillator.start(audio.currentTime+offset);oscillator.stop(audio.currentTime+offset+0.2);}
      const canvas=document.querySelector('canvas'),context=canvas.getContext('2d');
      const draw=()=>{context.fillStyle='#dbeafe';context.fillRect(0,0,320,180);context.fillStyle='#334155';context.beginPath();context.moveTo(10,180);context.lineTo(125,30);context.lineTo(240,180);context.fill();context.fillStyle='#b91c1c';context.fillRect(245,65,40,40);};draw();
      const stream=canvas.captureStream(10);destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus'}),chunks=[];recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      const stopped=new Promise(resolve=>recorder.onstop=resolve),timer=setInterval(draw,100);recorder.start();await new Promise(resolve=>setTimeout(resolve,(description.duration+1.6)*1000));recorder.stop();await stopped;
      clearInterval(timer);stream.getTracks().forEach(track=>track.stop());await audio.close();
      return {bytes:[...new Uint8Array(await new Blob(chunks).arrayBuffer())],descriptionSeconds:description.duration};
    },speech);
    const bytes=Buffer.from(result.bytes);fs.writeFileSync(path.join(directory,'trail-described.webm'),bytes);
    const stamp=seconds=>'00:00:'+seconds.toFixed(3).padStart(6,'0');
    fs.writeFileSync(path.join(directory,'described.vtt'),'WEBVTT\n\n00:00:00.000 --> '+stamp(result.descriptionSeconds+0.15)+'\nA dark triangular mountain and a red square appear against a pale blue background.\n\n'+stamp(result.descriptionSeconds+0.2)+' --> '+stamp(result.descriptionSeconds+1.5)+'\n[Two short alert tones]\n');
    fs.writeFileSync(path.join(directory,'described-media.json'),JSON.stringify({synthetic:true,voice:'Microsoft David Desktop',descriptionSeconds:result.descriptionSeconds,descriptionText:'A dark triangular mountain and a red square appear against a pale blue background.',sha256:crypto.createHash('sha256').update(bytes).digest('hex')},null,2)+'\n');
    console.log(JSON.stringify({bytes:bytes.length,descriptionSeconds:result.descriptionSeconds}));
  }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
