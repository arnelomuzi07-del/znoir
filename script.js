import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { doc, setDoc, collection, addDoc, query, orderBy, onSnapshot, getDocs, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
const $ = id => document.getElementById(id);
const show = id => {
  ["loginScreen","saveScreen","signupScreen","termsScreen","privacyScreen","homePage"]
    .forEach(s => $(s).classList.toggle("hidden", s !== id));
};
$('logoutBtn')?.addEventListener('click', async () => {
  if(!confirm('Se déconnecter ?')) return;
  try{ await signOut(auth); }catch(e){}
  show('loginScreen');
});
// Bouton retour Android (PWA)
let backStack = [], byBack = false, ignorePop = false;
const mainIds = ["loginScreen","saveScreen","signupScreen","termsScreen","privacyScreen","homePage"];
const wasVisible = new WeakMap();
new MutationObserver(muts => {
  for (const m of muts) {
    const el = m.target;
    if (!el.id) continue;
    const visible = !el.classList.contains("hidden");
    if (wasVisible.get(el) === visible) continue;
    wasVisible.set(el, visible);
    if (mainIds.includes(el.id)) {
      if (visible && !byBack && el.id !== "homePage" && el.id !== "loginScreen") {
        history.pushState({ screen: el.id }, "");
      }
      continue;
    }
    const s = getComputedStyle(el);
    const big = el.offsetWidth > innerWidth * 0.8 && el.offsetHeight > innerHeight * 0.5;
    if (s.position !== "fixed" || !big) continue;
    if (/toast|loader|spinner|typing/i.test(el.id)) continue;
    if (visible && !byBack && !backStack.includes(el.id)) {
      backStack.push(el.id);
      history.pushState({ overlay: el.id }, "");
    }
    if (!visible) {
      backStack = backStack.filter(id => id !== el.id);
      if (!byBack && history.state && history.state.overlay === el.id) {
        ignorePop = true;
        history.back();
      }
    }
  }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
window.addEventListener("popstate", e => {
  if (ignorePop) { ignorePop = false; return; }
  byBack = true;
  const top = backStack.pop();
  if (top) { $(top).classList.add("hidden"); }
  else if (e.state && e.state.screen) { show(e.state.screen); }
  else { show("homePage"); }
  setTimeout(() => byBack = false, 50);
});
let firstCheck = true;
onAuthStateChanged(auth, function(user){
  if(!firstCheck) return;
  firstCheck = false;
  if(user){ show("homePage"); } else { show("loginScreen"); }
});
const goSave = (name, email) => {
  $("saveName").textContent = name;
  $("saveEmail").textContent = email;
  $("saveAvatar").textContent = name[0].toUpperCase();
  show("saveScreen");
};
$("loginBtn").onclick = async () => {
  const email = $("email").value.trim();
  const pass = $("password").value;
  if (!email.endsWith("@gmail.com")) return alert("Entre une adresse Gmail valide");
  if (!pass) return alert("Entre ton mot de passe");
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    goSave(email.split("@")[0], email);
  } catch(e) { alert("Compte introuvable ou mot de passe incorrect"); }
};
$("registerLink").onclick = e => { e.preventDefault(); show("signupScreen"); };
$("backLogin").onclick = e => { e.preventDefault(); show("loginScreen"); };
$("openTerms").onclick = e => { e.preventDefault(); show("termsScreen"); };
$("openPrivacy").onclick = e => { e.preventDefault(); show("privacyScreen"); };
document.querySelectorAll(".backLegal").forEach(b => b.onclick = () => show("signupScreen"));
$("signupBtn").onclick = async () => {
  const name = $("suName").value.trim();
  const email = $("suEmail").value.trim();
  if (!name) return alert("Entre ton nom");
  const birth = $("suBirth").value;
  if (!birth) return alert("Entre ta date de naissance");
  const age = (Date.now() - new Date(birth)) / 31557600000;
  if (age < 13) return alert("Tu dois avoir au moins 13 ans");
  if (!email.endsWith("@gmail.com")) return alert("Entre une adresse Gmail");
  const pwd = $("suPassword").value;
  if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pwd))
    return alert("Mot de passe : 8 caractères minimum, avec lettres, chiffres et un symbole");
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pwd);
    await setDoc(doc(db, "users", cred.user.uid), { name, email, birth, createdAt: serverTimestamp() });
    goSave(name, email);
  } catch(e) { alert("Erreur : " + e.message); }
};
$("saveBtn").onclick = () => { localStorage.setItem("znoirSaved","1"); show("homePage"); };
$("skipBtn").onclick = () => show("homePage");
document.querySelectorAll(".eye").forEach(e => e.onclick = () => {
  const input = $(e.dataset.target);
  if(!input) return;
  input.type = input.type === "password" ? "text" : "password";
  e.textContent = input.type === "password" ? "👁" : "🙈";
});
$("backBtn").onclick = () => { $("chatScreen").classList.add("hidden"); $("homePage").classList.remove("hidden"); };
async function sendMsg(){
  const inp = $("msgInput"), text = inp.value.trim();
  if(!text) return;
  inp.value = "";
  try{
    await addDoc(collection(db,"messages"),{
      text,
      email: auth.currentUser?.email || "inconnu",
      createdAt: serverTimestamp()
    });
  }catch(e){ alert("Erreur envoi : " + e.message); }
}
$("sendBtn").onclick = sendMsg;
$("msgInput").addEventListener("keydown", e => { if(e.key === "Enter") sendMsg(); });
onSnapshot(query(collection(db,"messages"), orderBy("createdAt")), snap=>{
  const box = $("messages"); box.innerHTML = "";
  snap.forEach(d=>{
    const m = d.data();
    const div = document.createElement("div");
    div.className = "bubble " + (m.email === auth.currentUser?.email ? "me" : "other");
    div.textContent = (m.email === auth.currentUser?.email ? "" : (m.email||"").split("@")[0] + " : ") + m.text;
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
});
// ===== CONTACTS : vrais comptes créés =====
let allUsers = [];
function renderUsers(filter){
  filter = filter || "";
  const box = $("friendsList"); box.innerHTML = "";
  const list = allUsers.filter(function(u){
    return u.name.toLowerCase().includes(filter.toLowerCase())
        || u.email.toLowerCase().includes(filter.toLowerCase());
  });
  if(!list.length){ box.innerHTML = "<p style='color:#999;padding:12px'>Aucun compte trouvé</p>"; return; }
  list.forEach(function(u){
    const row = document.createElement("div");
    row.className = "person";
    const av = u.photo ? '<img src="' + u.photo + '" style="width:100%;height:100%;border-radius:50%;object-fit:cover">' : u.name[0].toUpperCase();
    row.innerHTML = '<div class="mini-avatar">' + av + '</div><div class="person-info"><b></b><br><small></small></div><button class="btn-message">Message</button>';
    row.querySelector("b").textContent = u.name;
    row.querySelector("small").textContent = "@" + u.email.split("@")[0];
    row.querySelector("button").onclick = function(){
      const item = document.createElement("div");
      item.className = "chat";
      item.innerHTML = '<div class="avatar">' + u.name[0].toUpperCase() + '</div><div class="chat-info"><b></b><small>Dis bonjour</small></div>';
      item.querySelector("b").textContent = u.name;
      item.onclick = function(){ $("chatName").textContent = u.name; $("homePage").classList.add("hidden"); $("chatScreen").classList.remove("hidden"); };
      $("chatList").prepend(item);
      document.getElementById('navMessages').click();
    };
    box.appendChild(row);
  });
}
async function loadContacts(){
  $("friendsList").innerHTML = "<p style='color:#999;padding:12px'>Chargement des comptes...</p>";
  try{
    const snap = await getDocs(collection(db,"users"));
allUsers = snap.docs.map(function(d){ const u = d.data(); u.id = d.id; u.name = u.name || "Utilisateur"; u.email = u.email || ""; u.photo = u.photo || "https://ui-avatars.com/api/?name=" + encodeURIComponent(u.name); return u; }).filter(function(u){ return u.email !== (auth.currentUser && auth.currentUser.email); });
    allUsers.sort(function(a,b){ return ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0); });
    renderUsers($("friendSearch").value);
  }catch(e){
    $("friendsList").innerHTML = "<p style='color:#f66;padding:12px'>Erreur : " + e.message + "</p>";
  }
}
$("friendSearch").oninput = function(e){ renderUsers(e.target.value); };
// ===== Navigation =====
const homeParts = document.querySelectorAll('.big-actions, .stories, #chatList, .external-stories');
const profilePage = document.getElementById('profilePage');
const contactsPage = document.getElementById('contactsPage');
const navBtns = document.querySelectorAll('.bottom-nav button');
function showPage(btn, page) {
  homeParts.forEach(el => el.classList.toggle('hidden', page !== 'messages'));
  document.getElementById('mainHeader').classList.toggle('hidden', page !== 'messages');
  profilePage.classList.toggle('hidden', page !== 'profile');
  contactsPage.classList.toggle('hidden', page !== 'contacts');
  document.getElementById('journalPage').classList.toggle('hidden', page !== 'journal');
  navBtns.forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
document.getElementById('navMessages').onclick = e => showPage(e.currentTarget, 'messages');
document.getElementById('navContacts').onclick = e => { showPage(e.currentTarget, 'contacts'); loadContacts(); };
document.getElementById('navProfile').onclick = e => showPage(e.currentTarget, 'profile');
document.getElementById('navJournal').onclick = e => { showPage(e.currentTarget,'journal'); loadJournal(); };
function loadJournal(){
  const list = document.getElementById('journalList');
  list.innerHTML = '<p style="text-align:center;opacity:.6">Chargement...</p>';
  onSnapshot(collection(db,"flashes"), snap => {
    const items = [];
    snap.forEach(d => items.push(d.data()));
    items.sort((a,b) => (b.publishedAt||0) - (a.publishedAt||0));
    if(!items.length){ list.innerHTML = '<p style="text-align:center;opacity:.6">Aucune publication pour le moment</p>'; return; }
    list.innerHTML = items.map(f => {
      let media = f.url ? '<img src="' + f.url + '" style="width:100%;display:block">' : '';
      if(f.type === 'video' || (f.url||'').includes('.mp4')){
        media = '<video src="' + f.url + '" controls playsinline style="width:100%;max-height:70vh;background:#000"></video>';
      }
      let txt = f.text ? '<p style="padding:10px 12px;margin:0">' + f.text + '</p>' : '';
      let name = (f.email||'Utilisateur').split('@')[0];
      return '<article style="background:#111;border-radius:16px;overflow:hidden">'
        + '<div style="padding:10px 12px;font-weight:600">' + name + '</div>'
        + media + txt + '</article>';
    }).join('');
  });
}
// ===== Z FLASH =====
let pendingFlash = { type: null, file: null, song: null };
let myFlash = null;
const myStory = document.querySelector('.stories .story');
try {
  const saved = JSON.parse(localStorage.getItem('myFlash'));
  if (saved && saved.expiresAt > Date.now()) {
    myFlash = saved;
    myStory.classList.add('has-flash');
  } else {
    localStorage.removeItem('myFlash');
  }
} catch(e) {}
myStory.addEventListener('click', () => {
  if (myFlash) openFlashViewer();
  else document.getElementById('flashMenu').hidden = false;
});
function closeFlashMenu(){ document.getElementById('flashMenu').hidden = true; }
function closeFlashPreview(){ document.getElementById('flashPreview').hidden = true; }
function pickFlash(type){
  closeFlashMenu();
  pendingFlash = { type, file: null, song: null };
  if (type === 'photo' || type === 'song') document.getElementById('flashPhoto').click();
  else if (type === 'video') document.getElementById('flashVideo').click();
  else showFlashPreview();
}
document.getElementById('flashPhoto').onchange = e => {
  pendingFlash.file = e.target.files[0];
  if (pendingFlash.type === 'song') document.getElementById('flashSong').click();
  else showFlashPreview();
};
document.getElementById('flashVideo').onchange = e => {
  pendingFlash.file = e.target.files[0];
  showFlashPreview();
};
document.getElementById('flashSong').onchange = e => {
  pendingFlash.song = e.target.files[0];
  showFlashPreview();
};
function showFlashPreview(){
  const box = document.getElementById('flashPreviewMedia');
  box.innerHTML = '';
  if (pendingFlash.file) {
    const url = URL.createObjectURL(pendingFlash.file);
    box.innerHTML = pendingFlash.type === 'video'
      ? '<video src="' + url + '" controls></video>'
      : '<img src="' + url + '">';
  }
  document.getElementById('flashSongName').textContent =
    pendingFlash.song ? '🎵 ' + pendingFlash.song.name : '';
  document.getElementById('flashPreview').hidden = false;
}
const CLOUDINARY_CLOUD_NAME = "bvp7mu8z";
const CLOUDINARY_UPLOAD_PRESET = "nova_upload";
async function uploadToCloudinary(file){
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  const res = await fetch(
    "https://api.cloudinary.com/v1_1/" + CLOUDINARY_CLOUD_NAME + "/auto/upload",
    { method: "POST", body: formData }
  );
  const data = await res.json();
  if (!data.secure_url) throw new Error(data.error?.message || "Upload échoué");
  return data.secure_url;
}
function showToast(msg){
  let t = document.getElementById('toast');
  if(!t){
    t = document.createElement('div');
    t.id = 'toast';
    t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#000;color:#fff;padding:10px 18px;border-radius:20px;font-size:14px;z-index:9999;transition:opacity .3s;pointer-events:none';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  clearTimeout(t._h);
  t._h = setTimeout(()=>t.style.opacity='0',2500);
}
async function publishFlash(){
  try {
    let mediaUrl = null;
    if (pendingFlash.file) {
      showToast("⏳ Envoi du flash...");
      mediaUrl = await uploadToCloudinary(pendingFlash.file);
    }
    myFlash = {
      type: pendingFlash.type,
      url: mediaUrl,
      text: document.getElementById('flashText').value,
      publishedAt: Date.now(),
      expiresAt: Date.now() + 24 * 60 * 60 * 1000
    };
    await addDoc(collection(db,"flashes"),{
      ...myFlash,
      email: auth.currentUser?.email || "inconnu"
    });
    localStorage.setItem('myFlash', JSON.stringify(myFlash));
    myStory.classList.add('has-flash');
    closeFlashPreview();
    showToast('Envoi terminé ✓');
  } catch (err) {
    showToast("❌ Erreur d'envoi : " + err.message);
  }
}
function openFlashViewer(){
  const box = document.getElementById('flashViewerMedia');
  box.innerHTML = '';
  if (myFlash.url) {
    box.innerHTML = myFlash.type === 'video'
      ? '<video src="' + myFlash.url + '" controls autoplay></video>'
      : '<img src="' + myFlash.url + '">';
  }
  document.getElementById('flashViewerText').textContent = myFlash.text || '';
  document.getElementById('flashViewerSong').textContent = '';
  document.getElementById('flashViewer').hidden = false;
}
function closeFlashViewer(){
  document.getElementById('flashViewer').hidden = true;
  document.getElementById('flashViewerMedia').innerHTML = '';
}
document.getElementById('flashDownload').onclick = () => {
  if (!myFlash || !myFlash.url) return showToast('Rien à télécharger');
  const a = document.createElement('a');
  a.href = myFlash.url;
  a.download = 'z-flash';
  a.target = '_blank';
  a.click();
};
window.pickFlash = pickFlash;
window.closeFlashMenu = closeFlashMenu;
window.closeFlashPreview = closeFlashPreview;
window.publishFlash = publishFlash;
window.closeFlashViewer = closeFlashViewer;
