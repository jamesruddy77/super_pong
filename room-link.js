(function(root) {
  'use strict';
  const PREFIX='superpong-james-room-';
  const idFor=code=>PREFIX+code;
  class RoomLink {
    constructor({status=()=>{},connected=()=>{},message=()=>{},disconnected=()=>{}}={}) {
      this.status=status;this.connected=connected;this.message=message;this.disconnected=disconnected;
      this.peer=null;this.conn=null;this.role=null;this.code=null;this.timer=null;this.generation=0;
    }
    close() {
      this.generation++;clearTimeout(this.timer);this.timer=null;
      const c=this.conn,p=this.peer;this.conn=null;this.peer=null;this.role=null;this.code=null;
      if(c)c.close();if(p)p.destroy();
    }
    fail(text) {this.close();this.status(text,'error');}
    create() {
      this.close();this.role='host';this.status('Creating room…','busy');this.makeHost(0,this.generation);
    }
    makeHost(attempt,gen) {
      if(gen!==this.generation)return;
      if(attempt>=12){this.fail('Could not reserve a room. Try again.');return;}
      const code=String(Math.floor(Math.random()*10000)).padStart(4,'0');
      let p;
      try{p=new Peer(idFor(code));}catch(_){this.fail('Online connection could not start.');return;}
      this.peer=p;
      this.timer=setTimeout(()=>{if(this.peer===p)this.fail('Room service timed out. Try again.');},18000);
      p.on('open',()=>{
        if(this.peer!==p)return;
        clearTimeout(this.timer);this.code=code;this.status('Room '+code+' · Waiting for a player','waiting');
      });
      p.on('connection',c=>{
        if(this.peer!==p||this.conn){c.close();return;}
        this.bind(c,gen);
      });
      p.on('error',e=>{
        if(this.peer!==p)return;
        clearTimeout(this.timer);
        if(e.type==='unavailable-id'&&!this.code){this.peer=null;p.destroy();this.makeHost(attempt+1,gen);}
        else if(!this.conn?.open)this.fail('Room service unavailable. Try again.');
      });
    }
    join(code) {
      if(!/^\d{4}$/.test(code)){this.status('Enter a four-digit room code.','error');return;}
      this.close();this.role='guest';this.code=code;const gen=this.generation;
      this.status('Joining room '+code+'…','busy');
      let p;
      try{p=new Peer();}catch(_){this.fail('Online connection could not start.');return;}
      this.peer=p;this.timer=setTimeout(()=>{if(this.peer===p)this.fail('Room not found or connection timed out.');},18000);
      p.on('open',()=>{
        if(this.peer!==p)return;
        try{this.bind(p.connect(idFor(code),{reliable:true}),gen);}catch(_){this.fail('Could not join that room.');}
      });
      p.on('error',e=>{
        if(this.peer!==p)return;
        if(!this.conn?.open)this.fail(e.type==='peer-unavailable'?'Room not found. Check the code.':'Could not connect to the room.');
      });
    }
    bind(c,gen) {
      this.conn=c;
      c.on('open',()=>{
        if(gen!==this.generation||this.conn!==c)return;
        clearTimeout(this.timer);this.status('Connected to room '+this.code,'connected');this.connected(this.role);
      });
      c.on('data',data=>{if(gen===this.generation&&this.conn===c&&data&&typeof data==='object')this.message(data);});
      const lost=()=>{
        if(gen!==this.generation||this.conn!==c)return;
        const wasOpen=c.open;this.close();
        this.disconnected(wasOpen?'The other player left the room.':'The room connection failed.');
      };
      c.on('close',lost);c.on('error',lost);
    }
    send(data){if(this.conn?.open){try{this.conn.send(data);return true;}catch(_){}}return false;}
  }
  const api={RoomLink,idFor};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PongRoomLink=api;
})(globalThis);
