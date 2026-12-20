'use strict';
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {RoomLink}=require('./room-link.js');
const {RoomGame,viewSnapshot,applySnapshot}=require('./room-core.js');
const {Game,W,H}=require('./core.js');
const {pack,unpack}=require('./netcode.js');
const live=process.argv.includes('--live');
class TestBroker {
  constructor(){this.clients=new Set();}
  connect(){
    const c=new EventEmitter(),topics=new Set();
    c.connected=false;
    c.subscribe=(t,o,cb)=>{topics.add(t);queueMicrotask(()=>cb());};
    c.unsubscribe=t=>topics.delete(t);
    c.publish=(t,s)=>{
      for(const other of this.clients)if(other.topics.has(t))
        queueMicrotask(()=>other.emit('message',t,Buffer.from(s)));
    };
    c.end=()=>{c.connected=false;this.clients.delete(c);queueMicrotask(()=>c.emit('close'));};
    c.topics=topics;this.clients.add(c);
    queueMicrotask(()=>{c.connected=true;c.emit('connect');});return c;
  }
}
class FakeChannel extends EventEmitter {
  constructor(){super();this.open=false;this.dataChannel={bufferedAmount:0};}
  send(data){
    if(!this.open)throw Error('closed');
    queueMicrotask(()=>{if(this.other.open)this.other.emit('data',data);});
  }
  start(){this.open=true;this.emit('open');}
  close(){
    if(!this.open)return;
    this.open=false;this.emit('close');
    if(this.other?.open){
      this.other.open=false;this.other.emit('close');
    }
  }
}
class FakePeer extends EventEmitter {
  static peers=new Map();
  constructor(){
    super();this.id='peer'+(FakePeer.peers.size+1);FakePeer.peers.set(this.id,this);
    queueMicrotask(()=>this.emit('open',this.id));
  }
  connect(id){
    const peer=FakePeer.peers.get(id),a=new FakeChannel(),b=new FakeChannel();
    a.other=b;b.other=a;
    queueMicrotask(()=>{peer.emit('connection',b);a.start();b.start();});
    return a;
  }
  destroy(){}
}
async function waitFor(test,label,timeout=20000){
  const end=Date.now()+timeout;
  while(!test()){
    if(Date.now()>end)throw Error('Timed out: '+label);
    await new Promise(r=>setTimeout(r,20));
  }
}
async function main(){
  let factory;
  if(live){
    const fs=require('node:fs'),vm=require('node:vm');
    const browser={WebSocket,URL,Blob,ArrayBuffer,Uint8Array,DataView,TextEncoder,TextDecoder,AbortController,AbortSignal,navigator,crypto,console,
      setTimeout,clearTimeout,setInterval,clearInterval,setImmediate,clearImmediate,
      document:{URL:'https://example.com/'},location:new URL('https://example.com/')};
    browser.window=browser;browser.self=browser;
    const mqtt=vm.runInNewContext(fs.readFileSync(__dirname+'/mqtt.min.js','utf8')+';mqtt',browser);
    factory=(url,options)=>mqtt.connect(url,options);
  }else{
    const broker=new TestBroker();factory=()=>broker.connect();
    globalThis.Peer=FakePeer;
  }
  let code,hostReady=false,guestReady=false,hostMessage,guestMessage,error,guestLeft=false;
  const make=callbacks=>new RoomLink({clientFactory:factory,reserveDelay:live?1200:20,...callbacks});
  const host=make({
    status:(s,state)=>{if(state==='waiting')code=s.match(/Room (\d{4})/)[1];if(state==='error')error=s;},
    connected:()=>hostReady=true,message:m=>hostMessage=m
  });
  const guest=make({
    status:(s,state)=>{if(state==='error')error=s;},
    connected:()=>guestReady=true,message:m=>guestMessage=m,disconnected:()=>guestLeft=true
  });
  try{
    host.create();await waitFor(()=>code||error,'create');if(error)throw Error(error);
    assert.match(code,/^\d{4}$/);
    guest.join(code);await waitFor(()=>hostReady&&guestReady||error,'join');if(error)throw Error(error);
    if(!live){
      await waitFor(()=>host.direct&&guest.direct,'direct connection');
      const wire=host.wire.bind(host),seen=[],receive=guest.message;
      guest.message=m=>{seen.push(m.type);receive(m);};
      let delayedControl,delayedSample;
      host.wire=packet=>{
        if(packet.t==='frame'&&packet.data.type==='delayed-control'){delayedControl=packet;return true;}
        if(packet.t==='sample'&&packet.data.type==='old-sample'){delayedSample=packet;return true;}
        return wire(packet);
      };
      host.send({type:'delayed-control'});
      host.send({type:'old-sample'},{volatile:true});
      const pending=host.pendingFrames.size;
      host.send({type:'fresh-sample'},{volatile:true});
      await waitFor(()=>guestMessage?.type==='fresh-sample','fresh sample bypasses delayed control');
      assert.equal(host.pendingFrames.size,pending,'samples do not require acknowledgements');
      host.wire=wire;wire(delayedSample);wire(delayedControl);
      await waitFor(()=>guestMessage?.type==='delayed-control','reliable control delivered');
      assert.ok(!seen.includes('old-sample'),'out-of-order samples are discarded');
      guest.message=receive;
      let dropped=false;
      host.wire=packet=>{
        if(packet.t==='frame'&&packet.data.type==='retry-test'&&!dropped){dropped=true;return true;}
        return wire(packet);
      };
      host.send({type:'retry-test'});
      await waitFor(()=>guestMessage?.type==='retry-test','lost control is retransmitted');
      host.wire=wire;
      guestMessage=null;
      guest.send({type:'direct'});await waitFor(()=>hostMessage?.type==='direct','direct message');
      hostMessage=null;
      host.send({type:'fallback'});host.stopDirect();
      await waitFor(()=>guestMessage?.type==='fallback','relay fallback');
      guestMessage=null;
    }
    host.send({type:'test',value:1});guest.send({type:'test',value:2});
    await waitFor(()=>hostMessage&&guestMessage,'messages');
    assert.equal(hostMessage.value,2);assert.equal(guestMessage.value,1);
    const game=new RoomGame(),view=new Game();
    game.serve=0;game.ball={x:W/2,y:H/2,vx:300,vy:0};game.playerScore=2;
    hostMessage=null;guestMessage=null;
    host.send({type:'snapshot',state:pack(game.snapshot()),ack:4});
    guest.send({type:'input',input:{x:1,y:0}});
    await waitFor(()=>hostMessage&&guestMessage,'game state');
    applySnapshot(view,viewSnapshot(unpack(guestMessage.state)));
    assert.equal(view.cpuScore,2);assert.equal(view.ball.vx,-300);
    assert.equal(hostMessage.input.x,1);
    host.close();await waitFor(()=>guestLeft,'leave');
    console.log(live?'Live relay room test passed':'Relay room tests passed');
  }finally{host.close();guest.close();if(!live)delete globalThis.Peer;}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
