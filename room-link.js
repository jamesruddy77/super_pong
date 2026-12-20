(function(root) {
  'use strict';
  const BROKER='wss://broker.emqx.io:8084/mqtt';
  const BASE='super-pong-arcade/v6/';
  const lobby=code=>BASE+'lobby/'+code;
  const channel=(room,side)=>BASE+'game/'+room+'/'+side;
  function randomId(){
    const bytes=new Uint8Array(16);
    if(root.crypto?.getRandomValues)root.crypto.getRandomValues(bytes);
    else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
    return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  }
  class RoomLink {
    constructor({status=()=>{},connected=()=>{},message=()=>{},disconnected=()=>{},
      clientFactory=(url,options)=>root.mqtt.connect(url,options),reserveDelay=800}={}) {
      Object.assign(this,{status,connected,message,disconnected,clientFactory,reserveDelay});
      this.client=null;this.role=null;this.code=null;this.open=false;
      this.generation=0;this.timers=new Set();this.heartbeat=null;
      this.rtt=0;this.rtc=null;this.dc=null;this.direct=false;
      this.pendingFrames=new Map();this.inbound=new Map();this.nextFrame=1;this.expectFrame=1;this.ackTimer=null;
      this.nextSample=1;this.lastSample=0;this.lastPing=0;
    }
    later(fn,ms){
      const t=setTimeout(()=>{this.timers.delete(t);fn();},ms);
      this.timers.add(t);return t;
    }
    cancel(t){if(t){clearTimeout(t);this.timers.delete(t);}}
    close(){
      this.generation++;
      for(const t of this.timers)clearTimeout(t);
      this.timers.clear();clearInterval(this.heartbeat);this.heartbeat=null;
      const c=this.client;
      if(c&&this.open)this.publish(channel(this.roomId,this.role==='host'?'guest':'host'),{t:'bye'});
      this.stopDirect(false);
      this.client=null;this.open=false;this.role=null;this.code=null;
      this.roomId=null;this.peerId=null;this.pending=null;this.reserving=false;
      this.reserveVersion=0;this.joinTimer=null;this.pendingTimer=null;
      this.rtt=0;
      this.pendingFrames.clear();this.inbound.clear();this.nextFrame=1;this.expectFrame=1;this.ackTimer=null;
      this.nextSample=1;this.lastSample=0;this.lastPing=0;
      if(c)c.end(false);
    }
    fail(text){
      const wasOpen=this.open;this.close();
      if(wasOpen)this.disconnected(text);else this.status(text,'error');
    }
    publish(topic,data){
      if(!this.client?.connected)return false;
      this.client.publish(topic,JSON.stringify({...data,from:this.id}),{qos:0,retain:false});
      return true;
    }
    subscribe(topic,done){
      const gen=this.generation;
      this.client.subscribe(topic,{qos:0},err=>{
        if(gen!==this.generation)return;
        if(err)this.fail('Could not subscribe to the room service. Try again.');
        else done();
      });
    }
    connectBroker(role,onReady){
      this.close();this.role=role;this.id=randomId();
      const gen=this.generation;
      this.status('Connecting to room service…','busy');
      let c;
      try{
        c=this.clientFactory(BROKER,{protocolVersion:4,clean:true,reconnectPeriod:0,timerVariant:'native',
          connectTimeout:12000,clientId:'sp'+this.id.slice(0,20)});
      }catch(_){this.fail('Room service could not start. Try again.');return;}
      this.client=c;
      const timeout=this.later(()=>this.fail('Room service unavailable. Try again later.'),15000);
      c.on('connect',()=>{
        if(gen!==this.generation)return;
        this.cancel(timeout);onReady();
      });
      c.on('message',(topic,bytes)=>{
        if(gen!==this.generation)return;
        let data;
        try{data=JSON.parse(bytes.toString());}catch(_){return;}
        this.receive(topic,data);
      });
      const lost=()=>{if(gen===this.generation)this.fail('Room service disconnected. Create or join a new room.');};
      c.on('error',lost);c.on('close',lost);
    }
    create(){this.connectBroker('host',()=>this.reserve(0));}
    reserve(attempt){
      if(attempt>=15){this.fail('Could not reserve a room. Try again.');return;}
      if(this.code)this.client.unsubscribe(lobby(this.code));
      this.code=String(Math.floor(Math.random()*10000)).padStart(4,'0');
      this.roomId=randomId();this.reserving=true;
      const version=++this.reserveVersion,topic=lobby(this.code);
      this.subscribe(topic,()=>{
        if(version!==this.reserveVersion)return;
        this.publish(topic,{t:'probe'});
        this.later(()=>{
          if(version!==this.reserveVersion)return;
          this.reserving=false;
          this.status('Room '+this.code+' · Waiting for a player','waiting');
        },this.reserveDelay);
      });
    }
    join(code){
      if(!/^\d{4}$/.test(code)){this.status('Enter a four-digit room code.','error');return;}
      this.connectBroker('guest',()=>{
        this.code=code;
        this.status('Looking for room '+code+'…','busy');
        this.subscribe(lobby(code),()=>{
          this.publish(lobby(code),{t:'join'});
          this.joinTimer=this.later(()=>this.fail('Room not found. Ask your friend to create a new room and keep it open.'),12000);
        });
      });
    }
    establish(){
      this.open=true;this.lastSeen=Date.now();this.cancel(this.joinTimer);this.cancel(this.pendingTimer);
      const ping=()=>{this.lastPing=Date.now();this.wire({t:'ping',at:this.lastPing});};
      this.heartbeat=setInterval(()=>{
        const now=Date.now();
        if(now-this.lastSeen>30000){this.fail('The other player stopped responding. Create or join a new room.');return;}
        for(const item of this.pendingFrames.values())if(now-item.at>Math.max(200,Math.min(2000,this.rtt*2))){
          this.wire(item.frame);item.at=now;
        }
        if(now-this.lastPing>=2000)ping();
      },100);
      ping();
      this.status('Connected to room '+this.code,'connected');
      this.connected(this.role);
      this.startDirect();
    }
    peerChannel(){return channel(this.roomId,this.role==='host'?'guest':'host');}
    relay(packet){return this.publish(this.peerChannel(),packet);}
    wire(packet){
      if(this.direct&&this.dc?.open){
        try{this.dc.send(JSON.stringify({...packet,from:this.id}));return true;}catch(_){this.stopDirect();}
      }
      return this.relay(packet);
    }
    stopDirect(resend=true){
      const pc=this.rtc,dc=this.dc;this.rtc=null;this.dc=null;this.direct=false;
      this.cancel(this.directTimer);this.directTimer=null;
      this.rtcLocalId=null;this.rtcRemoteId=null;
      if(dc)try{dc.close();}catch(_){}
      if(pc)try{pc.destroy();}catch(_){}
      if(resend&&this.open)for(const item of this.pendingFrames.values()){
        this.relay(item.frame);item.at=Date.now();
      }
    }
    bindDirect(dc){
      this.dc=dc;
      dc.on('open',()=>{
        if(this.dc!==dc)return;
        this.cancel(this.directTimer);this.direct=true;this.wire({t:'ping',at:Date.now()});
      });
      dc.on('data',data=>{
        if(this.dc!==dc||typeof data!=='string')return;
        let m;try{m=JSON.parse(data);}catch(_){return;}
        this.receive(channel(this.roomId,this.role),m);
      });
      const lost=()=>{if(this.dc===dc)this.stopDirect();};
      dc.on('close',lost);dc.on('error',lost);
    }
    startDirect(){
      if(typeof root.Peer!=='function')return;
      try{
        const pc=new root.Peer();this.rtc=pc;
        this.directTimer=this.later(()=>{if(this.rtc===pc&&!this.direct)this.stopDirect();},12000);
        pc.on('open',id=>{
          if(this.rtc!==pc)return;
          this.rtcLocalId=id;this.relay({t:'peerId',id});this.tryDirect();
        });
        pc.on('connection',dc=>{
          if(this.rtc!==pc||this.role!=='guest'||this.dc){dc.close();return;}
          this.bindDirect(dc);
        });
        const lost=()=>{if(this.rtc===pc&&!this.direct)this.stopDirect();};
        pc.on('error',lost);pc.on('disconnected',lost);
      }catch(_){this.stopDirect();}
    }
    tryDirect(){
      if(this.role!=='host'||!this.rtc||!this.rtcLocalId||!this.rtcRemoteId||this.dc)return;
      try{
        this.bindDirect(this.rtc.connect(this.rtcRemoteId,{reliable:false,serialization:'json'}));
      }catch(_){this.stopDirect();}
    }
    acceptFrame(m){
      if(!Number.isSafeInteger(m.n)||m.n<1||!m.data||typeof m.data!=='object')return;
      if(m.n>=this.expectFrame&&m.n<this.expectFrame+1024)this.inbound.set(m.n,m.data);
      while(this.inbound.has(this.expectFrame)){
        const data=this.inbound.get(this.expectFrame);this.inbound.delete(this.expectFrame++);
        this.message(data);
      }
      if(!this.ackTimer)this.ackTimer=this.later(()=>{
        this.ackTimer=null;this.wire({t:'ack',n:this.expectFrame-1});
      },12);
    }
    receive(topic,m){
      if(!m||typeof m!=='object'||typeof m.from!=='string'||m.from===this.id)return;
      if(topic===lobby(this.code)){
        if(this.role==='host'){
          if(m.t==='probe'&&(!this.reserving||this.id<m.from))this.publish(topic,{t:'occupied',to:m.from});
          if(m.t==='occupied'&&m.to===this.id&&this.reserving){this.reserve(this.reserveVersion);return;}
          if(m.t==='join'&&!this.reserving){
            if(this.open||(this.pending&&this.pending!==m.from)){
              this.publish(topic,{t:'busy',to:m.from});return;
            }
            this.pending=m.from;
            const peer=m.from,room=this.roomId;
            this.subscribe(channel(room,'host'),()=>{
              if(this.pending!==peer||this.open)return;
              this.publish(topic,{t:'offer',to:peer,room});
              this.cancel(this.pendingTimer);
              this.pendingTimer=this.later(()=>{if(!this.open)this.pending=null;},12000);
            });
          }
        }else if(m.to===this.id&&!this.open){
          if(m.t==='busy'){this.fail('That room is busy. Ask your friend for a new code.');return;}
          if(m.t==='offer'&&typeof m.room==='string'&&/^[a-f0-9]{32}$/.test(m.room)){
            this.roomId=m.room;this.peerId=m.from;
            this.subscribe(channel(this.roomId,'guest'),()=>this.publish(channel(this.roomId,'host'),{t:'ready'}));
          }
        }
        return;
      }
      if(!this.roomId||topic!==channel(this.roomId,this.role))return;
      if(this.role==='host'&&!this.open&&m.t==='ready'&&m.from===this.pending){
        this.peerId=m.from;
        this.publish(channel(this.roomId,'guest'),{t:'readyAck'});
        this.establish();return;
      }
      if(this.role==='guest'&&!this.open&&m.t==='readyAck'&&m.from===this.peerId){
        this.client.unsubscribe(lobby(this.code));this.establish();return;
      }
      if(!this.open||m.from!==this.peerId)return;
      this.lastSeen=Date.now();
      if(m.t==='bye'){this.fail('The other player left the room.');return;}
      if(m.t==='peerId'&&typeof m.id==='string'){
        this.rtcRemoteId=m.id;this.tryDirect();return;
      }
      if(m.t==='sample'){
        if(Number.isSafeInteger(m.n)&&m.n>this.lastSample&&m.data&&typeof m.data==='object'){
          this.lastSample=m.n;this.message(m.data);
        }
        return;
      }
      if(m.t==='frame'){this.acceptFrame(m);return;}
      if(m.t==='ack'&&Number.isSafeInteger(m.n)){
        for(const n of this.pendingFrames.keys())if(n<=m.n)this.pendingFrames.delete(n);
        return;
      }
      if(m.t==='ping'&&Number.isFinite(m.at)){
        this.wire({t:'pong',at:m.at});return;
      }
      if(m.t==='pong'&&Number.isFinite(m.at)){
        const sample=Date.now()-m.at;
        if(sample>0&&sample<30000)this.rtt=this.rtt?this.rtt*.75+sample*.25:sample;
        return;
      }
      if(m.t==='data'&&m.data&&typeof m.data==='object')this.message(m.data);
    }
    send(data,{volatile=false}={}){
      if(!this.open)return false;
      if(volatile){
        const buffered=this.direct?(this.dc?.dataChannel?.bufferedAmount||0):(this.client?.stream?.socket?.bufferedAmount||0);
        if(buffered>2048)return false;
        return this.wire({t:'sample',n:this.nextSample++,data});
      }
      const frame={t:'frame',n:this.nextFrame++,data};
      this.pendingFrames.set(frame.n,{frame,at:Date.now()});
      return this.wire(frame);
    }
  }
  const api={RoomLink,BROKER};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PongRoomLink=api;
})(globalThis);
