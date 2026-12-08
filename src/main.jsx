import { createClient } from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const root = document.getElementById('root');
const supabase = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
const friends = ['Abdullah', 'Shehryar', 'Rayyan'];
let currentUser = null;
let channel = null;
let renderedUserId = null;

// Unlock audio from the login click (before the chat screen is rendered), so
// this tab can still play incoming-message sounds while it is in the background.
let notificationAudioContext = null;
const unlockNotificationAudio = () => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!notificationAudioContext) notificationAudioContext = new AudioContextClass();
  if (notificationAudioContext.state === 'suspended') notificationAudioContext.resume().catch(() => {});
};
document.addEventListener('pointerdown', unlockNotificationAudio);
document.addEventListener('keydown', unlockNotificationAudio);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) unlockNotificationAudio();
});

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
        <div class="sidebar-bottom"><div class="avatar me" id="my-avatar">${initials(name)}</div><div class="me-info"><b>${escapeHtml(name)}</b><small>You're signed in</small></div><button class="logout" id="logout" title="Log out">↗</button></div>
      </aside>
      <section class="conversation"><header class="chat-header"><div><div class="channel-name"># the three of us</div><p>Our little corner of the internet ✨</p></div><div class="header-actions"><div class="header-count"><span class="online-dot"></span> 3 friends</div><button type="button" class="settings-button" id="open-settings" aria-label="Settings" title="Settings">⚙</button></div></header>
        <div class="messages" id="messages"><div class="welcome"><div class="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div><p class="tiny">Loading messages…</p></div>
        <div class="composer-area"><p class="error composer-error" id="chat-error"></p><form class="composer" id="composer"><input id="draft" placeholder="Message the three of us…" aria-label="Write a message"/><input id="photo-file" type="file" accept="image/*" hidden/><input id="video-file" type="file" accept="video/*" hidden/><input id="document-file" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" hidden/><button type="button" class="attach" id="attach" aria-label="Share files">＋</button><button id="send" disabled aria-label="Send message">↑</button></form><p class="typing-indicator" id="typing-indicator" aria-live="polite"></p><p class="composer-hint">A private chat, shared between the three of you.</p></div>
      </section>
      <div class="settings-backdrop" id="settings-backdrop" hidden></div>
      <section class="settings-panel" id="settings-panel" aria-label="Settings" aria-hidden="true">
        <div class="settings-heading"><div><h2>Settings</h2><p>Make your profile yours</p></div><button type="button" id="close-settings" aria-label="Close settings">×</button></div>
        <div class="profile-setting"><div class="avatar profile-preview" id="profile-preview">${initials(name)}</div><div><b>${escapeHtml(name)}</b><p>Profile picture</p></div></div>
        <label class="profile-upload" for="profile-file">Choose profile picture</label>
        <input id="profile-file" type="file" accept="image/*" hidden />
        <button type="button" class="remove-profile-button" id="remove-profile-picture">Remove profile picture</button>
        <p class="settings-note" id="settings-note">Choose an image to update your profile picture for all friends.</p>
        ${name === 'Shehryar' ? `<div class="admin-tools"><p class="admin-label">ADMIN TOOLS</p><button type="button" class="clear-chat-button" id="clear-chat">Clear all chat</button><p class="admin-warning">Permanently deletes every message from the chat history for everyone.</p><p class="settings-note" id="clear-chat-status" aria-live="polite"></p></div>` : ''}
      </section>
      <div class="attachment-backdrop" id="attachment-backdrop" hidden></div>
      <section class="attachment-sheet" id="attachment-sheet" aria-label="Share an attachment" aria-hidden="true">
        <div class="sheet-handle"></div>
        <div class="attachment-grid">
          <button type="button" class="attachment-option" data-file="photo-file"><span class="attachment-icon pictures-icon">▧</span><span>Pictures</span></button>
          <button type="button" class="attachment-option" data-file="video-file"><span class="attachment-icon videos-icon">▶</span><span>Videos</span></button>
          <button type="button" class="attachment-option" data-file="document-file"><span class="attachment-icon documents-icon">▤</span><span>Documents</span></button>
        </div>
      </section>
    </main>`;

  if (name === 'Shehryar') {
    document.getElementById('clear-chat')?.addEventListener('click', async () => {
      const status = document.getElementById('clear-chat-status');
      if (!window.confirm('Clear the entire FriendZone chat? This permanently deletes all messages for everyone and cannot be undone.')) return;
      const button = document.getElementById('clear-chat');
      button.disabled = true;
      button.textContent = 'Clearing chat…';
      status.textContent = '';
      const { error } = await supabase.from('messages').delete().gte('id', 0);
      if (error) {
        status.textContent = 'Could not clear chat: ' + error.message;
        button.disabled = false;
        button.textContent = 'Clear all chat';
        return;
      }
      list.innerHTML = '<div class="welcome"><div class="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div><div id="message-bottom"></div>';
      if (channel) channel.send({ type: 'broadcast', event: 'chat-cleared', payload: { by: 'Shehryar' } });
      status.textContent = 'Chat history cleared for everyone.';
      button.disabled = false;
      button.textContent = 'Clear all chat';
    });
  }

  document.getElementById('logout').addEventListener('click', async () => {
    await supabase.auth.signOut();
    currentUser = null;
    renderLogin();
  });
  const profileCache = {};
  const profileIdByName = {};
  let profilesLoaded = false;
  let profilesLoading = null;
  const profileFile = document.getElementById('profile-file');
  const settingsPanel = document.getElementById('settings-panel');
  const settingsBackdrop = document.getElementById('settings-backdrop');
  const closeSettings = () => {
    settingsPanel.classList.remove('open');
    settingsPanel.setAttribute('aria-hidden', 'true');
    settingsBackdrop.hidden = true;
  };
  document.getElementById('open-settings').addEventListener('click', () => {
    settingsBackdrop.hidden = false;
    settingsPanel.classList.add('open');
    settingsPanel.setAttribute('aria-hidden', 'false');
  });
  document.getElementById('close-settings').addEventListener('click', closeSettings);
  settingsBackdrop.addEventListener('click', closeSettings);
  const setAvatar = (element, nameForAvatar, urlForAvatar) => {
    if (!element) return;
    const nextUrl = urlForAvatar || '';
    if (element.dataset.avatarUrl === nextUrl) return;
    element.dataset.avatarUrl = nextUrl;
    if (nextUrl) {
      element.textContent = '';
      element.style.backgroundImage = 'url("' + nextUrl.replace(/"/g, '%22') + '")';
      element.classList.add('has-photo');
    } else {
      element.style.backgroundImage = '';
      element.classList.remove('has-photo');
      element.textContent = initials(nameForAvatar);
    }
  };
  const applyProfileAvatars = () => {
    setAvatar(document.getElementById('my-avatar'), name, profileCache[currentUser.id] || '');
    setAvatar(document.getElementById('profile-preview'), name, profileCache[currentUser.id] || '');
    document.querySelectorAll('.person').forEach((person, index) => {
      const friendName = friends[index];
      const userId = profileIdByName[friendName];
      if (userId) setAvatar(person.querySelector('.avatar'), friendName, profileCache[userId] || '');
    });
    document.querySelectorAll('.message').forEach(message => {
      const senderName = message.querySelector('.message-meta b')?.textContent;
      const userId = profileIdByName[senderName];
      if (userId) setAvatar(message.querySelector('.message-avatar'), senderName, profileCache[userId] || '');
    });
  };
  const loadProfiles = async (force = false) => {
    if (profilesLoaded && !force) { applyProfileAvatars(); return; }
    if (profilesLoading && !force) { await profilesLoading; applyProfileAvatars(); return; }
    profilesLoading = (async () => {
      const { data, error } = await supabase.from('profiles').select('user_id, display_name, avatar_path');
      if (error) return;
      for (const profile of data || []) {
        profileIdByName[profile.display_name] = profile.user_id;
        if (profile.avatar_path && (force || !profileCache[profile.user_id])) {
          const { data: signed } = await supabase.storage.from('friendzone-photos').createSignedUrl(profile.avatar_path, 3600);
          profileCache[profile.user_id] = signed?.signedUrl || '';
        } else if (!profile.avatar_path) {
          profileCache[profile.user_id] = '';
        }
      }
      profilesLoaded = true;
    })();
    await profilesLoading;
    profilesLoading = null;
    applyProfileAvatars();
  };
  loadProfiles();
  document.getElementById('remove-profile-picture').addEventListener('click', async () => {
    const button = document.getElementById('remove-profile-picture');
    const note = document.getElementById('settings-note');
    button.disabled = true;
    note.textContent = 'Removing profile picture…';
    const { error } = await supabase.from('profiles').upsert({
      user_id: currentUser.id,
      display_name: name,
      avatar_path: null
    });
    if (error) {
      note.textContent = 'Could not remove profile picture: ' + error.message;
      button.disabled = false;
      return;
    }
    profileCache[currentUser.id] = '';
    setAvatar(document.getElementById('my-avatar'), name, '');
    setAvatar(document.getElementById('profile-preview'), name, '');
    note.textContent = 'Profile picture removed.';
    button.disabled = false;
    if (channel) channel.send({ type: 'broadcast', event: 'profile-updated', payload: { userId: currentUser.id } });
  });
  profileFile.addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const note = document.getElementById('settings-note');
    if (!file.type.startsWith('image/')) { note.textContent = 'Please choose an image file.'; return; }
    if (file.size > 5 * 1024 * 1024) { note.textContent = 'Please choose an image smaller than 5 MB.'; return; }
    note.textContent = 'Uploading profile picture…';
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = currentUser.id + '/avatar-' + Date.now() + '.' + ext;
    const { error: uploadError } = await supabase.storage.from('friendzone-photos').upload(path, file, { contentType: file.type, upsert: true });
    if (uploadError) { note.textContent = 'Upload failed: ' + uploadError.message; return; }
    const { error: saveError } = await supabase.from('profiles').upsert({ user_id: currentUser.id, display_name: name, avatar_path: path });
    if (saveError) { note.textContent = 'Could not save profile: ' + saveError.message; return; }
    const { data: signed } = await supabase.storage.from('friendzone-photos').createSignedUrl(path, 3600);
    profileCache[currentUser.id] = signed?.signedUrl || '';
    setAvatar(document.getElementById('my-avatar'), name, profileCache[currentUser.id]);
    setAvatar(document.getElementById('profile-preview'), name, profileCache[currentUser.id]);
    note.textContent = 'Profile picture updated!';
    event.target.value = '';
    if (channel) channel.send({ type: 'broadcast', event: 'profile-updated', payload: { userId: currentUser.id } });
  });
  const draft = document.getElementById('draft');
  const send = document.getElementById('send');
  let typingStopTimer = null;
  let typingVisibleTimer = null;
  const typingIndicator = document.getElementById('typing-indicator');
  const showTyping = (typingName, isTyping) => {
    if (typingName === name) return;
    if (isTyping) {
      typingIndicator.innerHTML = '<span class="avatar typing-avatar">' + initials(typingName) + '</span><span class="typing-name">' + escapeHtml(typingName) + ' is typing</span><span class="typing-dots"><i></i><i></i><i></i></span>';
      const typingUserId = profileIdByName[typingName];
      if (typingUserId) setAvatar(typingIndicator.querySelector('.typing-avatar'), typingName, profileCache[typingUserId] || '');
      clearTimeout(typingVisibleTimer);
      typingVisibleTimer = setTimeout(() => { typingIndicator.innerHTML = ''; }, 2200);
    } else if (typingIndicator.querySelector('.typing-name')?.textContent.startsWith(typingName + ' is typing')) {
      clearTimeout(typingVisibleTimer);
      typingIndicator.innerHTML = '';
    }
  };
  draft.addEventListener('input', () => {
    send.disabled = !draft.value.trim();
    if (channel) {
      channel.send({ type: 'broadcast', event: 'typing', payload: { userId: currentUser.id, name, isTyping: true } });
      clearTimeout(typingStopTimer);
      typingStopTimer = setTimeout(() => channel?.send({ type: 'broadcast', event: 'typing', payload: { userId: currentUser.id, name, isTyping: false } }), 1400);
    }
  });
  const attachmentSheet = document.getElementById('attachment-sheet');
  const attachmentBackdrop = document.getElementById('attachment-backdrop');
  const closeAttachmentSheet = () => {
    attachmentSheet.classList.remove('open');
    attachmentSheet.setAttribute('aria-hidden', 'true');
    attachmentBackdrop.hidden = true;
  };
  document.getElementById('attach').addEventListener('click', () => {
    attachmentBackdrop.hidden = false;
    attachmentSheet.classList.add('open');
    attachmentSheet.setAttribute('aria-hidden', 'false');
  });
  attachmentBackdrop.addEventListener('click', closeAttachmentSheet);
  document.querySelectorAll('.attachment-option').forEach(option => {
    option.addEventListener('click', () => {
      const input = document.getElementById(option.dataset.file);
      closeAttachmentSheet();
      input.click();
    });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAttachmentSheet();
  });
  ['photo-file', 'video-file', 'document-file'].forEach(inputId => {
  document.getElementById(inputId).addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const errorBox = document.getElementById('chat-error');
    errorBox.textContent = '';
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    const allowedExtensions = ['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','csv'];
    const extGuess = (file.name.split('.').pop() || '').toLowerCase();
    const isDocument = allowedExtensions.includes(extGuess);
    if (!isImage && !isVideo && !isDocument) { errorBox.textContent = 'That file type is not supported.'; event.target.value = ''; return; }
    if (file.size > 50 * 1024 * 1024) { errorBox.textContent = 'Please choose a file smaller than 50 MB.'; event.target.value = ''; return; }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = currentUser.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + ext;
    const attachButton = document.getElementById('attach');
    attachButton.disabled = true; attachButton.textContent = '…';
    const { error: uploadError } = await supabase.storage.from('friendzone-photos').upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) errorBox.textContent = 'Photo upload failed: ' + uploadError.message;
    else {
      const caption = draft.value.trim();
      const { error: insertError } = await supabase.from('messages').insert({ sender: name, body: caption, attachment_path: path, attachment_name: file.name, attachment_type: file.type || 'application/octet-stream' });
      if (insertError) errorBox.textContent = 'Photo send failed: ' + insertError.message; else { draft.value = ''; scrollMessagesToBottom(); setTimeout(scrollMessagesToBottom, 250); }
    }
    attachButton.disabled = false; attachButton.textContent = '＋'; event.target.value = '';
    send.disabled = !draft.value.trim();
  });
  });
  document.getElementById('composer').addEventListener('submit', async event => {
    event.preventDefault();
    const body = draft.value.trim();
    if (!body || send.disabled) return;
    send.disabled = true;
    document.getElementById('chat-error').textContent = '';
    const { error } = await supabase.from('messages').insert({ sender: name, body });
    if (error) document.getElementById('chat-error').textContent = error.message;
    else { draft.value = ''; scrollMessagesToBottom(); setTimeout(scrollMessagesToBottom, 250); }
    send.disabled = !draft.value.trim();
  });

  const playMessageSound = () => {
    if (!notificationAudioContext || notificationAudioContext.state !== 'running') return;
    const ctx = notificationAudioContext;
    const now = ctx.currentTime;
    [660, 880].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + index * 0.12;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.24);
    });
  };
  const list = document.getElementById('messages');
  const scrollMessagesToBottom = () => {
    const scrollNow = () => {
      list.scrollTop = list.scrollHeight;
      list.scrollTo({ top: list.scrollHeight, behavior: 'auto' });
    };
    requestAnimationFrame(() => {
      scrollNow();
      requestAnimationFrame(scrollNow);
      setTimeout(scrollNow, 120);
      setTimeout(scrollNow, 350);
    });
  };
  // Keep the newest message at the bottom when media finishes loading.
  list.addEventListener('load', event => {
    if (event.target && (event.target.tagName === 'IMG' || event.target.tagName === 'VIDEO')) {
      scrollMessagesToBottom();
    }
  }, true);
  const messageHtml = async m => {
    let attachment = '';
    if (m.attachment_path) {
      const { data } = await supabase.storage.from('friendzone-photos').createSignedUrl(m.attachment_path, 3600);
      if (data?.signedUrl) {
        const fileUrl = escapeHtml(data.signedUrl);
        const fileName = escapeHtml(m.attachment_name || m.attachment_path.split('/').pop() || 'Shared file');
        const type = m.attachment_type || '';
        if (type.startsWith('image/')) attachment = '<a class="photo-link" href="' + fileUrl + '" target="_blank" rel="noopener"><img class="chat-photo" src="' + fileUrl + '" alt="Photo shared by ' + escapeHtml(m.sender) + '" loading="lazy"/></a>';
        else if (type.startsWith('video/')) attachment = '<video class="chat-video" controls preload="metadata"><source src="' + fileUrl + '" type="' + escapeHtml(type) + '">Your browser cannot play this video. <a href="' + fileUrl + '" target="_blank" rel="noopener">Open video</a></video>';
        else attachment = '<a class="file-attachment" href="' + fileUrl + '" target="_blank" rel="noopener" download="' + fileName + '">📄 ' + fileName + ' <span>Download</span></a>';
      } else attachment = '<p class="error">Attachment unavailable</p>';
    }
    return '<article class="message ' + (m.sender === name ? 'mine' : '') + '" data-message-id="' + escapeHtml(m.id) + '"><div class="avatar message-avatar">' + initials(m.sender) + '</div><div class="message-content"><div class="message-meta"><b>' + escapeHtml(m.sender) + '</b><time>' + escapeHtml(timeLabel(m.created_at)) + '</time></div>' + (m.body ? '<p>' + escapeHtml(m.body) + '</p>' : '') + attachment + '</div></article>';
  };
  const showMessages = async rows => {
    const rendered = await Promise.all(rows.map(messageHtml));
    if (renderedUserId !== currentUser?.id) return;
    list.innerHTML = '<div class="welcome"><div class="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div>' + rendered.join('') + '<div id="message-bottom"></div>';
    scrollMessagesToBottom();
    loadProfiles();
  };
  supabase.from('messages').select('*').order('created_at', { ascending: true }).limit(300)
    .then(({ data, error }) => {
      if (renderedUserId !== currentUser?.id) return;
      if (error) document.getElementById('chat-error').textContent = 'Could not load messages: ' + error.message;
      else showMessages(data || []);
    });
  channel = supabase.channel('friendzone-messages')
    .on('broadcast', { event: 'chat-cleared' }, () => {
      if (renderedUserId !== currentUser?.id) return;
      list.innerHTML = '<div class="welcome"><div class="welcome-icon">✳</div><h2>Welcome to your space.</h2><p>This is the beginning of your story together. Say hello!</p></div><div id="message-bottom"></div>';
    })
    .on('broadcast', { event: 'typing' }, ({ payload }) => showTyping(payload?.name || 'A friend', !!payload?.isTyping))
    .on('broadcast', { event: 'profile-updated' }, () => loadProfiles(true))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      if (renderedUserId !== currentUser?.id) return;
      const existing = [...list.querySelectorAll('.message')].some(el => el.dataset.messageId === String(payload.new.id));
      if (existing) return;
      const m = payload.new;
      if ([...list.querySelectorAll('.message')].some(el => el.dataset.messageId === String(m.id))) return;
      if (m.sender !== name) playMessageSound();
      messageHtml(m).then(async html => {
        if (renderedUserId !== currentUser?.id) return;
        const wrapper = document.createElement('div'); wrapper.innerHTML = html;
        if (wrapper.firstElementChild) {
          list.appendChild(wrapper.firstElementChild);
          await loadProfiles();
          const senderAvatar = wrapper.firstElementChild.querySelector('.message-avatar');
          setAvatar(senderAvatar, m.sender, profileCache[profileIdByName[m.sender]] || '');
          scrollMessagesToBottom();
        }
      });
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
