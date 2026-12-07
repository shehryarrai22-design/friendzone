import { createClient } from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const root = document.getElementById('root');
const supabase = url && key ? createClient(url, key) : null;
const friends = ['Abdullah', 'Shehryar', 'Rayyan'];
let currentUser = null;
let channel = null;
let renderedUserId = null;

const emailFor = name => name.toLowerCase() + '@friendzone.local';
const initials = name => (name || '?').slice(0, 1).toUpperCase();
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const timeLabel = date => new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }).format(new Date(date));

function renderLogin(message = '') {
  if (channel) { supabase.removeChannel(channel); channel = null; }
  renderedUserId = null;
  root.innerHTML = `
    <main class="login-wrap"><div class="login-card">
      <div class="brand-mark">✳</div><p class="eyebrow">A LITTLE SPACE FOR THE THREE OF US</p>
      <h1>Friend<span>Zone</span></h1><p class="sub">Good friends. One private place.</p>
      <form id="login-form">
        <label for="friend">Choose your name</label>
        <div class="select-wrap"><select id="friend">${friends.map(n => `<option>${n}</option>`).join('')}</select><span>⌄</span></div>
        <label for="password">Your password</label>
        <input id="password" type="password" placeholder="Enter your password" autocomplete="current-password" required />
        <p id="login-error" class="error">${escapeHtml(message)}</p>
        <button class="primary" id="login-button">Enter FriendZone <span>→</span></button>
      </form>
      <p class="tiny">PRIVATE • JUST ABDULLAH, SHEHRYAR & RAYYAN</p>
    </div></main>`;
  document.getElementById('login-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = document.getElementById('login-button');
    const errorBox = document.getElementById('login-error');
    button.disabled = true;
    button.textContent = 'Opening your chat…';
    const name = document.getElementById('friend').value;
    const password = document.getElementById('password').value;
    const { data, error } = await supabase.auth.signInWithPassword({ email: emailFor(name), password });
    if (error) {
      errorBox.textContent = error.message;
      button.disabled = false;
      button.textContent = 'Enter FriendZone →';
      return;
    }
    currentUser = data.user;
    renderChat();
  });
}

function renderChat() {
  if (!currentUser) return renderLogin();
  if (channel) { supabase.removeChannel(channel); channel = null; }
  const name = friends.find(n => emailFor(n) === currentUser.email) || currentUser.email.split('@')[0];
  renderedUserId = currentUser.id;
  root.innerHTML = `
    <main class="chat-shell">
      <aside class="sidebar"><div class="side-brand"><div class="mini-mark">✳</div><b>FriendZone</b></div>
        <div class="side-label">YOUR SPACE</div><div class="room active"><span class="hash">#</span><span>the three of us</span><i>●</i></div>
        <div class="side-label people-label">THE FRIENDS <span>3</span></div>
        ${friends.map((n,i) => `<div class="person"><div class="avatar av${i}">${initials(n)}</div><span>${n}</span><i class="online-dot"></i></div>`).join('')}
        <div class="sidebar-bottom"><div class="avatar me">${initials(name)}</div><div class="me-info"><b>${escapeHtml(name)}</b><small>You're signed in</small></div><button class="logout" id="logout" title="Log out">↗</button></div>
      </aside>
      <section class="conversation"><header class="chat-header"><div><div class="channel-name"># the three of us</div><p>Our little corner of the internet ✨</p></div><div class="header-count"><span class="online-dot"></span> 3 friends</div></header>
        <div class="messages" id="messages"><div class="welcome"><div class="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div><p class="tiny">Loading messages…</p></div>
        <div class="composer-area"><p class="error composer-error" id="chat-error"></p><form class="composer" id="composer"><input id="draft" placeholder="Message the three of us…" aria-label="Write a message"/><button id="send" disabled aria-label="Send message">↑</button></form><p class="composer-hint">A private chat, shared between the three of you.</p></div>
      </section>
    </main>`;

  document.getElementById('logout').addEventListener('click', async () => {
    await supabase.auth.signOut();
    currentUser = null;
    renderLogin();
  });
  const draft = document.getElementById('draft');
  const send = document.getElementById('send');
  draft.addEventListener('input', () => { send.disabled = !draft.value.trim(); });
  document.getElementById('composer').addEventListener('submit', async event => {
    event.preventDefault();
    const body = draft.value.trim();
    if (!body || send.disabled) return;
    send.disabled = true;
    document.getElementById('chat-error').textContent = '';
    const { error } = await supabase.from('messages').insert({ sender: name, body });
    if (error) document.getElementById('chat-error').textContent = error.message;
    else draft.value = '';
    send.disabled = !draft.value.trim();
  });

  const list = document.getElementById('messages');
  const showMessages = rows => {
    list.innerHTML = `<div class="welcome"><div class="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div>` +
      rows.map(m => `<article class="message ${m.sender === name ? 'mine' : ''}"><div class="avatar message-avatar">${initials(m.sender)}</div><div class="message-content"><div class="message-meta"><b>${escapeHtml(m.sender)}</b><time>${escapeHtml(timeLabel(m.created_at))}</time></div><p>${escapeHtml(m.body)}</p></div></article>`).join('') +
      '<div id="message-bottom"></div>';
    document.getElementById('message-bottom')?.scrollIntoView({ behavior: 'smooth' });
  };
  supabase.from('messages').select('*').order('created_at', { ascending: true }).limit(300)
    .then(({ data, error }) => {
      if (renderedUserId !== currentUser?.id) return;
      if (error) document.getElementById('chat-error').textContent = 'Could not load messages: ' + error.message;
      else showMessages(data || []);
    });
  channel = supabase.channel('friendzone-messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      if (renderedUserId !== currentUser?.id) return;
      const existing = [...list.querySelectorAll('.message')].some(el => el.dataset.messageId === String(payload.new.id));
      if (existing) return;
      const m = payload.new;
      const article = document.createElement('article');
      article.className = 'message ' + (m.sender === name ? 'mine' : '');
      article.dataset.messageId = String(m.id);
      article.innerHTML = `<div class="avatar message-avatar">${initials(m.sender)}</div><div class="message-content"><div class="message-meta"><b>${escapeHtml(m.sender)}</b><time>${escapeHtml(timeLabel(m.created_at))}</time></div><p>${escapeHtml(m.body)}</p></div>`;
      list.appendChild(article);
    }).subscribe();
}

if (!supabase) {
  root.innerHTML = '<main class="login-wrap"><div class="login-card"><h1>FriendZone</h1><p class="error">Supabase settings are missing. Please check Vercel environment variables.</p></div></main>';
} else {
  renderLogin();
  supabase.auth.getSession().then(({ data, error }) => {
    if (error) return;
    if (data.session?.user) {
      currentUser = data.session.user;
      renderChat();
    }
  });
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      currentUser = null;
      renderLogin();
    }
  });
}
