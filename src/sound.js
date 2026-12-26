// ---------- Sound ----------
let AC=null;function audio(){if(!snd||AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}
function ping(f,g=.05){if(!AC||!snd)return;const t=AC.currentTime;[f*1.5,f].forEach((q,i)=>{const o=AC.createOscillator(),v=AC.createGain();o.frequency.value=q;v.gain.setValueAtTime(0,t+i*.22);v.gain.linearRampToValueAtTime(g,t+i*.22+.02);v.gain.exponentialRampToValueAtTime(.0001,t+i*.22+.7);o.connect(v).connect(AC.destination);o.start(t+i*.22);o.stop(t+i*.22+.8)})}
function roar(){if(!AC||!snd||spd>2)return;const n=AC.sampleRate*4,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=l*.96+(Math.random()*2-1)*.04;d[i]=l*4}const s=AC.createBufferSource(),v=AC.createGain(),t=AC.currentTime;s.buffer=b;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.12,t+1.3);v.gain.linearRampToValueAtTime(0,t+4);s.connect(v).connect(AC.destination);s.start()}

