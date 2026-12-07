import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './style.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const friends = ['Abdullah', 'Shehryar', 'Rayyan'];
const emailFor = (name) => name.toLowerCase() + '@friendzone.local';
const initials = (name='?') => name.slice(0,1).toUpperCase();
const timeLabel = (date) => new Intl.DateTimeFormat([], {hour:'numeric',minute:'2-digit'}).format(new Date(date));

function Login({onLogin}) {
  const [name,setName] = useState('Abdullah');
  const [password,setPassword] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setError('');
    if (!supabase) { setError('The chat is not connected yet. Add your Supabase settings in Vercel.'); return; }
    setBusy(true);
    const {data,error} = await supabase.auth.signInWithPassword({email:emailFor(name),password});
    setBusy(false);
    if (error) setError('That name and password did not match. Try again.');
    else onLogin(data.user);
  }
  return <main className="login-wrap"><div className="login-card">
    <div className="brand-mark">✳</div><p className="eyebrow">A LITTLE SPACE FOR THE THREE OF US</p>
    <h1>Friend<span>Zone</span></h1><p className="sub">Good friends. One private place.</p>
    <form onSubmit={submit}>
      <label htmlFor="friend">Choose your name</label>
      <div className="select-wrap"><select id="friend" value={name} onChange={e=>setName(e.target.value)}>{friends.map(n=><option key={n}>{n}</option>)}</select><span>⌄</span></div>
      <label htmlFor="password">Your password</label>
      <input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" required />
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy}>{busy?'Opening your chat…':'Enter FriendZone'} <span>→</span></button>
    </form>
    <p className="tiny">PRIVATE • JUST ABDULLAH, SHEHRYAR & RAYYAN</p>
  </div></main>;
}

function Chat({user,onLogout}) {
  const name = friends.find(n=>emailFor(n)===user.email) || user.email.split('@')[0];
  const [messages,setMessages] = useState([]);
  const [draft,setDraft] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const bottom = useRef(null);
  useEffect(()=>{
    let alive=true;
    async function load(){
      const {data,error}=await supabase.from('messages').select('*').order('created_at',{ascending:true}).limit(300);
      if (!alive) return;
      if(error) setError('Could not load messages. Check the Supabase table setup.');
      else setMessages(data||[]);
    }
    load();
    const channel=supabase.channel('friendzone-messages').on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},payload=>{
      setMessages(current=>current.some(m=>m.id===payload.new.id)?current:[...current,payload.new]);
    }).subscribe();
    return ()=>{alive=false;supabase.removeChannel(channel);};
  },[]);
  useEffect(()=>bottom.current?.scrollIntoView({behavior:'smooth'}),[messages]);
  async function send(e){
    e.preventDefault(); const body=draft.trim(); if(!body||busy)return;
    setBusy(true);setError('');
    const {data,error}=await supabase.from('messages').insert({sender:name,body}).select().single();
    setBusy(false);
    if(error)setError('Message could not be sent. Please try again.');
    else {setMessages(current=>current.some(m=>m.id===data.id)?current:[...current,data]);setDraft('');}
  }
  return <main className="chat-shell">
    <aside className="sidebar"><div className="side-brand"><div className="mini-mark">✳</div><b>FriendZone</b></div>
      <div className="side-label">YOUR SPACE</div><div className="room active"><span className="hash">#</span><span>the three of us</span><i>●</i></div>
      <div className="side-label people-label">THE FRIENDS <span>3</span></div>
      {friends.map((n,i)=><div className="person" key={n}><div className={'avatar av'+i}>{initials(n)}</div><span>{n}</span><i className="online-dot"/></div>)}
      <div className="sidebar-bottom"><div className="avatar me">{initials(name)}</div><div className="me-info"><b>{name}</b><small>You're signed in</small></div><button className="logout" onClick={onLogout} title="Log out">↗</button></div>
    </aside>
    <section className="conversation"><header className="chat-header"><div><div className="channel-name"># the three of us</div><p>Our little corner of the internet ✨</p></div><div className="header-count"><span className="online-dot"/> 3 friends</div></header>
      <div className="messages">
        <div className="welcome"><div className="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div>
        {messages.map((m,i)=><article className={'message '+(m.sender===name?'mine':'')} key={m.id||i}><div className="avatar message-avatar">{initials(m.sender)}</div><div className="message-content"><div className="message-meta"><b>{m.sender}</b><time>{timeLabel(m.created_at)}</time></div><p>{m.body}</p></div></article>)}
        <div ref={bottom}/>
      </div>
      <div className="composer-area">{error&&<p className="error composer-error">{error}</p>}<form className="composer" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder={'Message the three of us…'} aria-label="Write a message"/><button disabled={!draft.trim()||busy} aria-label="Send message">↑</button></form><p className="composer-hint">A private chat, shared between the three of you.</p></div>
    </section>
  </main>;
}

function App(){
  const [session,setSession]=useState(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    if(!supabase){setReady(true);return;}
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setReady(true);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);
  async function logout(){await supabase.auth.signOut();setSession(null);}
  if(!ready)return <div className="loading">Opening your space…</div>;
  return session?.user?<Chat user={session.user} onLogout={logout}/>:<Login onLogin={()=>{}}/>;
}
createRoot(document.getElementById('root')).render(<App/>);