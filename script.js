import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, serverTimestamp, doc, setDoc, getDoc, updateDoc, getDocs, query, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail, verifyPasswordResetCode, confirmPasswordReset } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging.js";

const firebaseConfig = {
  apiKey: "AIzaSyAHCCMBRVmjTVn1rQzVVPxyiG7pAAj9Ia8",
  authDomain: "znoir-app.firebaseapp.com",
  projectId: "znoir-app",
  storageBucket: "znoir-app.firebasestorage.app",
  messagingSenderId: "424206176134",
  appId: "1:424206176134:web:331fd73127e82ce3b2e607"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let currentUser = null;
let myProfile = { name: "Utilisateur", photo: "" };
let currentFriend = "", currentFriendId = "", currentFriendPhoto = "";
let unsubscribeMessages = null, unsubscribeChats = null;
let registering = false;
let mediaRecorder = null, audioChunks = [], recordTimer = null;
let lastNotifiedTs = 0;

const $ = id => document.getElementById(id);
const homePage = $("homePage"), profilePage = $("profilePage"), chatPage = $("chatPage");
const messagesEl = $("messages"), searchEl = $("search");

function isGmail(v) { return /^[a-z0-9._%+-]+@gmail\.com$/.test(v.trim().toLowerCase()); }
function strongPass(p) { return /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(p); }
function showAuth(id) {
  document.querySelectorAll(".authScreen").forEach(s => s.style.display = "none");
  homePage.style.display = "none";
  $(id).style.display = "flex";
}
function showHome() {
  document.querySelectorAll(".authScreen").forEach(s => s.style.display = "none");
  profilePage.classList.add("hidden");
  chatPage.classList.add("hidden");
  homePage.style.display = "block";
  loadUsers();
}
window.togglePass = (id, btn) => {
  const i = $(id);
  i.type = i.type === "password" ? "text" : "password";
  btn.textContent = i.type === "password" ? "👁" : "🙈";
};

// ---------- PROFIL ----------
function applyProfile() {
  const name = myProfile.name || "Utilisateur";
  $("homeName").textContent = name;
  $("profileName").textContent = name;
  [$("homeAvatar"), $("bigAvatar")].forEach(el => {
    if (myProfile.photo) {
      el.textContent = "";
      el.style.backgroundImage = "url(" + myProfile.photo + ")";
      el.style.backgroundSize = "cover";
      el.style.backgroundPosition = "center";
    } else {
      el.style.backgroundImage = "";
      el.textContent = name.charAt(0).toUpperCase();
    }
  });
}
async function loadMyProfile() {
  const snap = await getDoc(doc(db, "users", currentUser.uid));
  myProfile = snap.exists() ? snap.data() : { name: "Utilisateur", photo: "" };
  applyProfile();
}

function renderShortcut() {
  document.getElementById("shortcutBox")?.remove();
  const s = JSON.parse(localStorage.getItem("znoirShortcut") || "null");
  if (!s) return;
  const box = document.createElement("div");
  box.id = "shortcutBox";
  box.style.cssText = "display:flex;align-items:center;gap:12px;background:#1c1c24;border-radius:16px;padding:14px;margin:16px;cursor:pointer;color:#fff";
  box.innerHTML = (s.photo
    ? '<img src="' + s.photo + '" style="width:52px;height:52px;border-radius:50%;object-fit:cover">'
    : '<div style="width:52px;height:52px;border-radius:50%;background:#333;display:flex;align-items:center;justify-content:center;font-size:22px">' + (s.name || "?").charAt(0).toUpperCase() + '</div>')
    + '<div style="flex:1;text-align:left"><b></b><div style="color:#888;font-size:13px">Appuie pour te connecter</div></div>'
    + '<button id="shortcutRemove" style="background:none;border:none;color:#888;font-size:20px">×</button>';
  box.querySelector("b").textContent = s.name || "Mon compte";
  box.onclick = async () => {
    localStorage.removeItem("znoirLocked");
    if (currentUser) { try { await loadMyProfile(); } catch(e) {} showHome(); listenIncomingCalls(); }
  };
  box.querySelector("#shortcutRemove").onclick = async (e) => {
    e.stopPropagation();
    if (!confirm("Supprimer le raccourci de ce compte ?")) return;
    localStorage.removeItem("znoirShortcut");
    localStorage.removeItem("znoirLocked");
    box.remove();
    await signOut(auth);
  };
  $("loginScreen").prepend(box);
}
// ---------- CONNEXION ----------
onAuthStateChanged(auth, async user => {
  if (registering) return;
  if (user) {
    currentUser = user;
    try { await loadMyProfile(); } catch(e) { applyProfile(); }
    if (localStorage.getItem("znoirLocked") === "1") { showAuth("loginScreen"); renderShortcut(); return; }
    showHome();
    listenIncomingCalls();
    activerNotifications();
  } else {
    currentUser = null;
    showAuth("loginScreen");
    renderShortcut();
  }
});
window.logout = async () => {
  const save = confirm("Voulez-vous enregistrer votre compte en raccourci ?\n\nOK = Oui, garder le raccourci\nAnnuler = Non, se déconnecter complètement");
  if (unsubscribeChats) unsubscribeChats();
  if (unsubscribeMessages) unsubscribeMessages();
  if (save) {
    localStorage.setItem("znoirShortcut", JSON.stringify({
      uid: currentUser ? currentUser.uid : "",
      name: myProfile.name || "Utilisateur",
      photo: myProfile.photo || ""
    }));
    localStorage.setItem("znoirLocked", "1");
    showAuth("loginScreen");
    renderShortcut();
    return;
  }
  localStorage.removeItem("znoirShortcut");
  localStorage.removeItem("znoirLocked");
  ["znoir_user","znoir_name","profileName","profilePhoto","profileBio"].forEach(k => localStorage.removeItem(k));
  myProfile = { name: "Utilisateur", photo: "" };
  await signOut(auth);
  location.reload();
};
window.login = async () => {
  const email = $("loginId").value.trim().toLowerCase();
  const pass = $("loginPass").value;
  if (!isGmail(email))
    return $("loginError").textContent = "Entre une adresse Gmail valide.";
  if (!pass)
    return $("loginError").textContent = "Entre ton mot de passe.";
  $("loginError").textContent = "Connexion...";
  localStorage.removeItem("znoirLocked");
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    $("loginError").textContent = "";
  } catch(e) {
    $("loginError").textContent =
      e.code === "auth/invalid-credential" || e.code === "auth/wrong-password" || e.code === "auth/user-not-found"
      ? "Gmail ou mot de passe incorrect."
      : e.code === "auth/too-many-requests"
      ? "Trop de tentatives. Attends quelques minutes."
      : "Erreur : " + e.code;
  }
};

// ---------- INSCRIPTION ----------
$("goRegister").onclick = e => { e.preventDefault(); showAuth("registerScreen"); };
document.querySelectorAll(".backLogin").forEach(a =>
  a.onclick = e => { e.preventDefault(); showAuth("loginScreen"); });
$("btnCreate").onclick = async () => {
  const name = $("regName").value.trim();
  const contact = $("regContact").value.trim().toLowerCase();
  const pass = $("regPass").value;
  const gender = document.querySelector('input[name="gender"]:checked');
  if (!name || !$("regBirth").value || !gender || !contact)
    return $("regError").textContent = "Remplis tous les champs.";
  if (!isGmail(contact))
    return $("regError").textContent = "Utilise une adresse Gmail, ex : nom@gmail.com";
  if (!strongPass(pass))
    return $("regError").textContent = "Mot de passe faible : 8 caractères, lettre, chiffre et symbole.";
  $("regError").textContent = "Création du compte...";
  registering = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, contact, pass);
    currentUser = cred.user;
    myProfile = { name, photo: "" };
    await setDoc(doc(db, "users", currentUser.uid), {
      name, nameLower: name.toLowerCase(), email: contact,
      birth: $("regBirth").value, gender: gender.value,
      photo: "", createdAt: serverTimestamp()
    });
    $("regError").textContent = "";
    showAuth("profileScreen");
  } catch(e) {
    registering = false;
    $("regError").textContent = e.code === "auth/email-already-in-use"
      ? "Ce Gmail a déjà un compte. Connecte-toi." : "Erreur : " + e.message;
  }
};
function compressPhoto(file, size) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = size; c.height = size;
      c.getContext("2d").drawImage(img, 0, 0, size, size);
      resolve(c.toDataURL("image/jpeg", 0.7));
    };
    img.src = URL.createObjectURL(file);
  });
}
$("profilePhoto").onchange = () => {
  if ($("profilePhoto").files[0])
    $("profilePreview").src = URL.createObjectURL($("profilePhoto").files[0]);
};
$("btnProfileNext").onclick = async () => {
  const file = $("profilePhoto").files[0];
  if (file && currentUser) {
    const photo = await compressPhoto(file, 200);
    await updateDoc(doc(db, "users", currentUser.uid), { photo });
    myProfile.photo = photo;
  }
  showAuth("termsScreen");
};
$("btnTermsNext").onclick = () => {
  if (!$("acceptTerms").checked)
    return $("termsError").textContent = "Coche la case pour continuer.";
  $("termsError").textContent = "";
  showAuth("policyScreen");
};
$("btnPolicyNext").onclick = () => {
  if (!$("acceptPolicy").checked)
    return $("policyError").textContent = "Coche la case pour continuer.";
  $("policyError").textContent = "";
  registering = false;
  applyProfile();
  showHome();
  listenIncomingCalls();
};

// ---------- MOT DE PASSE OUBLIÉ ----------
window.forgotPassword = () => {
  const v = $("loginId").value.trim();
  $("findEmail").value = isGmail(v) ? v : "";
  showAuth("findScreen");
};
$("findCancel").onclick = e => { e.preventDefault(); showAuth("loginScreen"); };
$("btnFind").onclick = () => {
  const email = $("findEmail").value.trim().toLowerCase();
  if (!isGmail(email)) return $("findError").textContent = "Entre une adresse Gmail valide.";
  $("findError").textContent = "";
  $("confirmEmail").textContent = email;
  $("confirmAvatar").textContent = email[0].toUpperCase();
  showAuth("confirmScreen");
};
$("confirmNo").onclick = e => { e.preventDefault(); showAuth("findScreen"); };
$("btnConfirmYes").onclick = () => {
  $("methodEmail").textContent = $("findEmail").value.trim().toLowerCase();
  showAuth("methodScreen");
};
$("methodBack").onclick = e => { e.preventDefault(); showAuth("confirmScreen"); };
$("btnSendReset").onclick = async () => {
  const email = $("findEmail").value.trim().toLowerCase();
  try {
    await sendPasswordResetEmail(auth, email);
    $("sentEmail").textContent = email;
    showAuth("sentScreen");
  } catch(e) { $("methodError").textContent = "Erreur : " + e.code; }
};
$("btnSentDone").onclick = () => showAuth("loginScreen");
$("resendLink").onclick = e => { e.preventDefault(); $("btnSendReset").click(); };
const urlParams = new URLSearchParams(location.search);
const resetCode = urlParams.get("oobCode");
if (urlParams.get("mode") === "resetPassword" && resetCode) {
  verifyPasswordResetCode(auth, resetCode).then(email => {
    $("newPassEmail").textContent = email;
    showAuth("newPassScreen");
  }).catch(() => { alert("Ce lien a expiré."); showAuth("findScreen"); });
}
$("btnNewPass").onclick = async () => {
  const pass = $("newPass").value, email = $("newPassEmail").textContent;
  if (!strongPass(pass))
    return $("newPassError").textContent = "8 caractères minimum, lettres + chiffres + symboles.";
  try {
    await confirmPasswordReset(auth, resetCode, pass);
    history.replaceState({}, "", location.pathname);
    await signInWithEmailAndPassword(auth, email, pass);
  } catch(e) { $("newPassError").textContent = "Erreur : " + e.code; }
};

// ---------- BLOCAGE / SOURDINE ----------
function getBlocked() { try { return JSON.parse(localStorage.getItem("blockedUsers") || "[]"); } catch(e) { return []; } }
function setBlocked(list) { localStorage.setItem("blockedUsers", JSON.stringify(list)); }
function isBlocked(id) { return getBlocked().some(u => u.id === id); }
function getMuted() { try { return JSON.parse(localStorage.getItem("mutedChats") || "[]"); } catch(e) { return []; } }
window.blockCurrent = () => {
  if (!currentFriendId) return;
  if (!confirm("Bloquer " + currentFriend + " ? Tu ne verras plus ses messages.")) return;
  const list = getBlocked();
  if (!isBlocked(currentFriendId)) list.push({ id: currentFriendId, name: currentFriend });
  setBlocked(list);
  $("chatMenu").classList.add("hidden");
  alert(currentFriend + " est bloqué. Débloque-le dans Confidentialité.");
  window.closeChat();
};
window.toggleMuteChat = () => {
  let muted = getMuted();
  if (muted.includes(currentFriendId)) {
    muted = muted.filter(id => id !== currentFriendId);
    alert("Notifications activées pour " + currentFriend);
  } else {
    muted.push(currentFriendId);
    alert("Notifications coupées pour " + currentFriend);
  }
  localStorage.setItem("mutedChats", JSON.stringify(muted));
  $("chatMenu").classList.add("hidden");
};
window.chatInfo = () => {
  $("chatMenu").classList.add("hidden");
  alert("Nom : " + currentFriend +
    "\nNotifications : " + (getMuted().includes(currentFriendId) ? "coupées" : "activées") +
    "\nBloqué : " + (isBlocked(currentFriendId) ? "oui" : "non"));
};

// ---------- SON DE NOTIFICATION ----------
function playTone() {
  if (localStorage.getItem("notifSounds") === "off") return;
  const tone = localStorage.getItem("msgTone") || "Défaut";
  if (tone === "Aucun") return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = tone === "Ding" ? 1200 : tone === "Pop" ? 500 : 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    o.start(); o.stop(ctx.currentTime + 0.4);
  } catch(e) {}
  if (localStorage.getItem("notifVibrate") !== "off" && navigator.vibrate) navigator.vibrate(150);
}

// ---------- LISTE DES DISCUSSIONS ----------
function loadUsers() {
  if (!currentUser) return;
  if (unsubscribeChats) unsubscribeChats();
  const q = query(collection(db, "chats"),
    where("participants", "array-contains", currentUser.uid));
  unsubscribeChats = onSnapshot(q, snap => {
    messagesEl.innerHTML = "";
    const chats = [];
    snap.forEach(d => chats.push(d.data()));
    const visible = chats.filter(c => {
    const other = c.participants.find(id => id !== currentUser.uid);
      return !isBlocked(other);
    });
    if (!visible.length) {
      messagesEl.innerHTML = '<p style="text-align:center;padding:20px;opacity:.6">Aucune discussion.<br>Appuie sur + Ajouter pour chercher quelqu\'un.</p>';
      return;
    }
    visible.sort((a,b) => (b.updatedAtMs||0) - (a.updatedAtMs||0));
    const seen = new Set();
    const deduped = visible.filter(d => { const o = d.participants.find(id => id !== currentUser.uid); if (seen.has(o)) return false; seen.add(o); return true; });
    deduped.forEach(async data => {
      const otherId = data.participants.find(id => id !== currentUser.uid);
      let name = (data.names && data.names[otherId]) || "Utilisateur";
      
      let photo = (data.photos && data.photos[otherId]) || "";
      try { const s = await getDoc(doc(db, "users", otherId)); console.log("PROFILE", otherId,s.exists(), s.data()); if (s.exists()) { name = s.data().name || name; photo = s.data().photo || photo; } } catch(e) {console.log("ERREUR PROFIL", otherId, e)};
      const div = document.createElement("div");
      div.className = "message";
      div.innerHTML = (photo
        ? '<img src="' + photo + '">'
        : '<div class="profile-avatar">' + name.charAt(0).toUpperCase() + '</div>')
        + '<div><b></b><p></p></div>';
      div.querySelector("b").textContent = name;
      div.querySelector("p").textContent = data.lastMessage || "";
      div.onclick = () => openChat(name, otherId, photo);
      messagesEl.appendChild(div);
      div.firstElementChild.setAttribute("data-zflash-uid", otherId);
if (typeof zflashMap !== "undefined" && zflashMap[otherId]) { div.firstElementChild.style.border = "3px solid transparent"; div.firstElementChild.style.background = "linear-gradient(#000,#000) padding-box, linear-gradient(45deg,#ffffff,#000000,#ffffff) border-box"; }    });
 div.firstElementChild.onclick = (e) => { if (typeof zflashMap !== "undefined" && zflashMap[otherId]) { e.stopPropagation(); openZFlashViewer(otherId); } };
  });
}
searchEl.addEventListener("input", () => {
  const v = searchEl.value.toLowerCase();
  document.querySelectorAll(".message").forEach(item => {
    const b = item.querySelector("b");
    item.style.display = (!b || b.textContent.toLowerCase().includes(v)) ? "flex" : "none";
  });
});

// ---------- AJOUTER UN AMI ----------
window.addMessage = () => {
  document.getElementById("addPage")?.remove();
  const page = document.createElement("div");
  page.id = "addPage";
  page.style.cssText = "position:fixed;inset:0;background:#0b0b0f;color:#fff;z-index:9999;padding:20px;overflow-y:auto;font-family:sans-serif";
  page.innerHTML = `
    <div style="display:flex;align-items:center;gap:15px;margin-bottom:20px">
      <button id="addBack" style="background:none;border:none;color:#fff;font-size:24px">←</button>
      <h2 style="margin:0">Ajoute</h2>
    </div>
    <input id="addSearch" placeholder="Rechercher un utilisateur..." style="width:100%;box-sizing:border-box;padding:14px;border-radius:25px;border:none;background:#1c1c24;color:#fff;font-size:16px;outline:none">
    <div id="addResults" style="margin-top:20px"></div>`;
  document.body.appendChild(page);
  page.querySelector("#addBack").onclick = () => page.remove();
  const input = page.querySelector("#addSearch");
  const results = page.querySelector("#addResults");
  input.focus();
  let timer;
  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const clean = input.value.trim().toLowerCase();
      results.innerHTML = "";
      if (!clean) return;
      const q = query(collection(db, "users"),
        where("nameLower", ">=", clean),
        where("nameLower", "<=", clean + "\uf8ff"));
      const snap = await getDocs(q);
      const found = [];
      snap.forEach(d => { if (d.id !== currentUser.uid && !isBlocked(d.id)) found.push({ id: d.id, ...d.data() }); });
      if (!found.length) { results.innerHTML = "<p style='color:#888'>Aucun utilisateur trouvé.</p>"; return; }
      found.forEach(u => {
        const div = document.createElement("div");
        div.className = "message";
        div.innerHTML = (u.photo
          ? '<img src="' + u.photo + '">'
          : '<div class="profile-avatar">' + (u.name || "?").charAt(0).toUpperCase() + '</div>')
          + '<div><b></b><p>Appuie pour discuter</p></div>';
        div.querySelector("b").textContent = u.name || "Utilisateur";
        div.onclick = () => { page.remove(); openChat(u.name || "Utilisateur", u.id, u.photo || ""); };
        results.appendChild(div);
      });
    }, 300);
  };
};

// ---------- CHAT ----------
function getChatId() { return [currentUser.uid, currentFriendId].sort().join("_"); }
function openChat(name, id, photo) {
  currentFriend = name; currentFriendId = id; currentFriendPhoto = photo || "";
  $("chatName").textContent = name;
  const av = $("chatAvatar");
  if (photo) {
    av.textContent = "";
    av.style.backgroundImage = "url(" + photo + ")";
    av.style.backgroundSize = "cover";
  } else {
    av.style.backgroundImage = "";
    av.textContent = name.charAt(0).toUpperCase();
  }
  homePage.style.display = "none";
  profilePage.classList.add("hidden");
  chatPage.classList.remove("hidden");
  $("chatMenu").classList.add("hidden");
  $("emojiPanel").classList.add("hidden");
  applyAppearance();
  const box = $("chatMessages");
  box.innerHTML = "";
  if (unsubscribeMessages) unsubscribeMessages();
  const q = query(collection(db, "chats", getChatId(), "messages"));
  unsubscribeMessages = onSnapshot(q, snap => {
    const list = [];
    snap.forEach(d => list.push(d.data()));
    list.sort((a,b) => (a.ts||0) - (b.ts||0));
    box.innerHTML = "";
    list.forEach(m => addBubble(m, m.senderId === currentUser.uid ? "sent" : "received"));
    box.scrollTop = box.scrollHeight;
    const last = list[list.length - 1];
    if (last && last.senderId !== currentUser.uid &&
        last.ts > lastNotifiedTs && Date.now() - last.ts < 8000 &&
        !getMuted().includes(currentFriendId)) {
      lastNotifiedTs = last.ts;
      playTone();
    }
  });
}
window.openChat = openChat;
window.closeChat = () => {
  if (unsubscribeMessages) unsubscribeMessages();
  chatPage.classList.add("hidden");
  homePage.style.display = "block";
  loadUsers();
};
function addBubble(m, type) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + type;
  if (m.image) {
    const img = document.createElement("img");
    img.src = m.image;
    img.style.cssText = "max-width:200px;border-radius:10px;display:block";
    bubble.appendChild(img);
  }
if (m.audio) {
  const wrap = document.createElement("div");
  wrap.className = "voice-player";
  wrap.innerHTML = '<button class="voice-play">▶</button><div class="voice-bars">' + '<span></span>'.repeat(24) + '</div><audio src="' + m.audio + '"></audio>';  bubble.appendChild(wrap);
  bubble.appendChild(wrap);
}
  if (m.text) bubble.appendChild(document.createTextNode(m.text));
  const time = document.createElement("small");
  time.textContent = new Date(m.ts || Date.now()).toLocaleTimeString("fr-FR",
    { hour: "2-digit", minute: "2-digit" }) + (type === "sent" ? " ✓✓" : "");
  bubble.appendChild(time);
  $("chatMessages").appendChild(bubble);
}
async function sendToFirestore(data, preview) {
  const chatId = getChatId();
  await addDoc(collection(db, "chats", chatId, "messages"), {
    ...data, senderId: currentUser.uid, ts: Date.now(),
    createdAt: serverTimestamp()
  });
  await setDoc(doc(db, "chats", chatId), {
    participants: [currentUser.uid, currentFriendId],
    names: { [currentUser.uid]: myProfile.name || "Utilisateur",
             [currentFriendId]: currentFriend },
    photos: { [currentUser.uid]: myProfile.photo || "",
              [currentFriendId]: currentFriendPhoto },
    lastMessage: preview, updatedAtMs: Date.now()
  }, { merge: true });
}
window.sendMessage = async () => {
  const input = $("messageInput");
  const text = input.value.trim();
  if (!text || !currentFriendId) return;
  input.value = "";
  try { await sendToFirestore({ text }, text); }
  catch(e) { alert("Message non envoyé : " + e.message); }
};
$("messageInput").addEventListener("keydown", e => {
  if (e.key === "Enter") window.sendMessage();
});
window.toggleChatMenu = () => $("chatMenu").classList.toggle("hidden");
window.toggleEmoji = () => $("emojiPanel").classList.toggle("hidden");
window.insertEmoji = emoji => { $("messageInput").value += emoji; $("messageInput").focus(); };
window.chooseFile = () => $("fileInput").click();
$("fileInput").addEventListener("change", async function() {
  const file = this.files[0];
  this.value = "";
  if (!file || !currentFriendId) return;
  const image = await compressPhoto(file, 600);
  try { await sendToFirestore({ image }, "📷 Photo"); }
  catch(e) { alert("Photo non envoyée : " + e.message); }
});
window.sendLocation = () => {
  if (!navigator.geolocation) return alert("Géolocalisation non disponible.");
  navigator.geolocation.getCurrentPosition(async pos => {
    const link = "📍 https://www.google.com/maps?q=" +
      pos.coords.latitude + "," + pos.coords.longitude;
    try { await sendToFirestore({ text: link }, "📍 Localisation"); }
    catch(e) { alert("Erreur : " + e.message); }
  }, () => alert("Autorise la localisation."));
};

// ---------- MESSAGE VOCAL ----------
window.recordVoice = async () => {
  const btn = $("voiceButton");
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined")
    return alert("Enregistrement vocal non disponible sur cet appareil.");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = e => { if (e.data.size) audioChunks.push(e.data); };
    mediaRecorder.onstop = async () => {
      clearTimeout(recordTimer);
      btn.textContent = "🎙";
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || "audio/webm" });
      if (blob.size > 700000) return alert("Vocal trop long, maximum environ 1 minute.");
      const reader = new FileReader();
      reader.onload = async () => {
        try { await sendToFirestore({ audio: reader.result }, "🎙 Message vocal"); }
        catch(e) { alert("Vocal non envoyé : " + e.message); }
      };
      reader.readAsDataURL(blob);
    };
    mediaRecorder.start();
    btn.textContent = "⏹";
    recordTimer = setTimeout(() => {
      if (mediaRecorder && mediaRecorder.state === "recording") mediaRecorder.stop();
    }, 60000);
  } catch(e) { alert("Autorise le microphone pour enregistrer un vocal."); }
};

// ---------- APPELS AUDIO / VIDÉO ----------
const rtcConfig = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
let pc = null, localStream = null, callRef = null;
let unsubCallDoc = null, unsubCandidates = null, unsubIncoming = null;
let pendingCall = null;

const callOverlay = document.createElement("div");
callOverlay.style.cssText = "position:fixed;inset:0;background:#0b141a;z-index:10000;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:sans-serif;color:#fff;padding:20px;box-sizing:border-box";
callOverlay.innerHTML =
  '<div id="callStatus" style="font-size:20px;text-align:center"></div>' +
  '<video id="remoteVideo" autoplay playsinline style="width:100%;max-width:400px;border-radius:16px;background:#000;display:none"></video>' +
  '<video id="localVideo" autoplay playsinline muted style="width:120px;border-radius:12px;background:#000;display:none"></video>' +
  '<div style="display:flex;gap:14px">' +
  '<button id="callAccept" style="display:none;padding:14px 26px;border:none;border-radius:28px;background:#00a884;color:#fff;font-size:16px;cursor:pointer">✅ Accepter</button>' +
  '<button id="callRefuse" style="display:none;padding:14px 26px;border:none;border-radius:28px;background:#d32f2f;color:#fff;font-size:16px;cursor:pointer">❌ Refuser</button>' +
  '<button id="callHangup" style="display:none;padding:14px 26px;border:none;border-radius:28px;background:#d32f2f;color:#fff;font-size:16px;cursor:pointer">📞 Raccrocher</button>' +
  '</div>';
document.body.appendChild(callOverlay);

function showCallUI(status, mode) {
  callOverlay.style.display = "flex";
  $("callStatus").textContent = status;
  $("callAccept").style.display = mode === "incoming" ? "block" : "none";
  $("callRefuse").style.display = mode === "incoming" ? "block" : "none";
  $("callHangup").style.display = mode === "active" ? "block" : "none";
}
function cleanupCall() {
  if (unsubCallDoc) unsubCallDoc();
  if (unsubCandidates) unsubCandidates();
  unsubCallDoc = unsubCandidates = null;
  if (pc) { pc.close(); pc = null; }
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  $("remoteVideo").srcObject = null;
  $("localVideo").srcObject = null;
  $("remoteVideo").style.display = "none";
  $("localVideo").style.display = "none";
  callOverlay.style.display = "none";
  callRef = null; pendingCall = null;
}
async function setupPeer(type, candidatesCollection) {
  localStream = await navigator.mediaDevices.getUserMedia(
    { audio: true, video: type === "vidéo" });
  if (type === "vidéo") {
    $("localVideo").srcObject = localStream;
    $("localVideo").style.display = "block";
    $("remoteVideo").style.display = "block";
  }
  pc = new RTCPeerConnection(rtcConfig);
  localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
  pc.ontrack = e => { $("remoteVideo").srcObject = e.streams[0]; };
  pc.onicecandidate = e => {
    if (e.candidate && callRef)
      addDoc(collection(db, "calls", callRef.id, candidatesCollection),
        e.candidate.toJSON()).catch(()=>{});
  };
}
function listenCandidates(collectionName) {
  unsubCandidates = onSnapshot(
    collection(db, "calls", callRef.id, collectionName), snap => {
      snap.docChanges().forEach(change => {
        if (change.type === "added" && pc)
          pc.addIceCandidate(new RTCIceCandidate(change.doc.data())).catch(()=>{});
      });
    });
}
window.startCall = async type => {
  if (!currentFriendId) return;
  if (isBlocked(currentFriendId)) return alert("Tu as bloqué cette personne.");
  try {
    const callId = getChatId() + "_" + Date.now();
    callRef = doc(db, "calls", callId);
    showCallUI("Appel " + type + " vers " + currentFriend + "...", "active");
    await setupPeer(type, "callerCandidates");
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await setDoc(callRef, {
      caller: currentUser.uid, callerName: myProfile.name || "Utilisateur",
      callee: currentFriendId, type,
      offer: { type: offer.type, sdp: offer.sdp },
      status: "ringing", ts: Date.now()
    });
    listenCandidates("calleeCandidates");
    unsubCallDoc = onSnapshot(callRef, async snap => {
      const data = snap.data();
      if (!data) return;
      if (data.answer && pc && !pc.currentRemoteDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
        showCallUI("En appel avec " + currentFriend, "active");
      }
      if (data.status === "refused") { alert(currentFriend + " a refusé l'appel."); cleanupCall(); }
      if (data.status === "ended") cleanupCall();
    });
  } catch(e) {
    cleanupCall();
    alert("Appel impossible : autorise le micro" + (type === "vidéo" ? " et la caméra." : "."));
  }
};
function listenIncomingCalls() {
  if (!currentUser || unsubIncoming) return;
  const q = query(collection(db, "calls"), where("callee", "==", currentUser.uid));
  unsubIncoming = onSnapshot(q, snap => {
    snap.docChanges().forEach(change => {
      const data = change.doc.data();
      if (change.type === "added" && data.status === "ringing" &&
          Date.now() - data.ts < 60000 && !pc && !isBlocked(data.caller)) {
        pendingCall = { id: change.doc.id, ...data };
        showCallUI("📞 " + data.callerName + " t'appelle (" + data.type + ")", "incoming");
        if (localStorage.getItem("silentCalls") !== "on") playTone();
      }
      if (pendingCall && change.doc.id === pendingCall.id && data.status === "ended")
        cleanupCall();
    });
  });
}
$("callAccept").onclick = async () => {
  if (!pendingCall) return;
  try {
    callRef = doc(db, "calls", pendingCall.id);
    const type = pendingCall.type;
    showCallUI("En appel avec " + pendingCall.callerName, "active");
    await setupPeer(type, "calleeCandidates");
    await pc.setRemoteDescription(new RTCSessionDescription(pendingCall.offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await updateDoc(callRef, {
      answer: { type: answer.type, sdp: answer.sdp }, status: "answered"
    });
    listenCandidates("callerCandidates");
    unsubCallDoc = onSnapshot(callRef, snap => {
      const data = snap.data();
      if (data && data.status === "ended") cleanupCall();
    });
    pendingCall = null;
  } catch(e) {
    cleanupCall();
    alert("Impossible de répondre : autorise le micro et la caméra.");
  }
};
$("callRefuse").onclick = async () => {
  if (pendingCall)
    await updateDoc(doc(db, "calls", pendingCall.id), { status: "refused" }).catch(()=>{});
  cleanupCall();
};
$("callHangup").onclick = async () => {
  if (callRef) await updateDoc(callRef, { status: "ended" }).catch(()=>{});
  cleanupCall();
};

// ---------- PROFIL ----------
window.openProfile = () => {
  homePage.style.display = "none";
  profilePage.classList.remove("hidden");
  window.scrollTo(0,0);
};
window.closeProfile = () => {
  profilePage.classList.add("hidden");
  homePage.style.display = "block";
};
window.editProfile = () => {
  $("editName").value = myProfile.name || "";
  if (myProfile.photo) $("editPreview").src = myProfile.photo;
  $("editOverlay").classList.add("show");
};
window.closeEdit = () => $("editOverlay").classList.remove("show");
$("editFile").addEventListener("change", function() {
  if (this.files[0]) $("editPreview").src = URL.createObjectURL(this.files[0]);
});
window.saveProfile = async () => {
  const name = $("editName").value.trim();
  if (!name) return alert("Entre un nom.");
  const updates = { name, nameLower: name.toLowerCase() };
  const file = $("editFile").files[0];
  if (file) updates.photo = await compressPhoto(file, 200);
  try {
    await updateDoc(doc(db, "users", currentUser.uid), updates);
    myProfile = { ...myProfile, ...updates };
    applyProfile();
    window.closeEdit();
    alert("Profil enregistré.");
  } catch(e) { alert("Erreur : " + e.message); }
};
$("settingsSearch").addEventListener("input", function() {
  const v = this.value.toLowerCase();
  let found = 0;
  document.querySelectorAll(".setting-item").forEach(item => {
    const match = item.textContent.toLowerCase().includes(v);
    item.style.display = match ? "flex" : "none";
    if (match) found++;
  });
  $("noSetting").classList.toggle("hidden", found !== 0);
});

// ---------- PAGES DE PARAMÈTRES ----------
const settingsPage = document.createElement("div");
settingsPage.style.cssText = "position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(430px,100vw);background:#0b141a;z-index:9999;display:none;flex-direction:column;font-family:sans-serif;box-shadow:0 0 0 100vmax #000";
document.body.appendChild(settingsPage);

function settingsHeader(icon, title) {
  return '<div style="background:#1f2c34;color:#e9edef;padding:16px;display:flex;align-items:center;gap:18px;font-size:20px">' +
    '<span id="settingsBack" style="cursor:pointer;font-size:24px">←</span>' +
    '<span>' + icon + '</span><b style="font-weight:500">' + title + '</b></div>';
}
function openSettingsPage(icon, title, bodyHtml, bind) {
  settingsPage.innerHTML = settingsHeader(icon, title) +
    '<div style="overflow-y:auto">' + bodyHtml + '</div>';
  settingsPage.style.display = "flex";
  $("settingsBack").onclick = () => settingsPage.style.display = "none";
  if (bind) bind();
}
function toggleRow(icon, title, key, defaultOn) {
  const stored = localStorage.getItem(key);
  const on = stored === null ? defaultOn : stored === "on";
  return '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">' + icon + '&nbsp;&nbsp;' + title + '</div>' +
    '<div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">' + (on ? "Activé" : "Désactivé") + '</div>' +
    '<div style="display:flex;gap:12px;margin-left:38px">' +
    '<button data-set-on="' + key + '" style="flex:1;padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer">Activer</button>' +
    '<button data-set-off="' + key + '" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Désactiver</button>' +
    '</div></div>';
}
function bindToggles(reopen) {
  settingsPage.querySelectorAll("[data-set-on]").forEach(btn => {
    btn.onclick = () => {
      localStorage.setItem(btn.dataset.setOn, "on");
      if (btn.dataset.setOn === "notifVibrate" && navigator.vibrate) navigator.vibrate(200);
      applyAppearance(); applyAccessibility(); reopen();
    };
  });
  settingsPage.querySelectorAll("[data-set-off]").forEach(btn => {
    btn.onclick = () => {
      localStorage.setItem(btn.dataset.setOff, "off");
      applyAppearance(); applyAccessibility(); reopen();
    };
  });
}
function showPrivacy() {
  const blocked = getBlocked();
  let list = blocked.length === 0
    ? '<p style="color:#8696a0;text-align:center;padding:20px">Aucun contact bloqué</p>'
    : blocked.map((u, i) =>
        '<div style="display:flex;align-items:center;gap:14px;padding:14px 18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
        '<div style="width:46px;height:46px;border-radius:50%;background:#00a884;display:flex;align-items:center;justify-content:center;font-size:20px">' +
        (u.name || "?").charAt(0).toUpperCase() + '</div>' +
        '<span style="flex:1;font-size:17px">' + u.name + '</span>' +
        '<button data-unblock="' + i + '" style="background:none;border:1px solid #00a884;color:#00a884;padding:8px 14px;border-radius:20px;cursor:pointer">Débloquer</button></div>'
      ).join("");
  openSettingsPage("🔒", "Confidentialité",
    '<div style="padding:18px 18px 6px;color:#e9edef;font-size:17px">🚫&nbsp;&nbsp;Contacts bloqués</div>' +
    list +
    toggleRow("🔕", "Mode silencieux des appels", "silentCalls", false),
    () => {
      bindToggles(showPrivacy);
      settingsPage.querySelectorAll("[data-unblock]").forEach(btn => {
        btn.onclick = () => {
          const l = getBlocked();
          l.splice(Number(btn.dataset.unblock), 1);
          setBlocked(l);
          showPrivacy();
          loadUsers();
        };
      });
    });
}
function applyAppearance() {
  const theme = localStorage.getItem("theme") || "sombre";
  document.body.style.filter = theme === "clair" ? "invert(1) hue-rotate(180deg)" : "";
  const bg = localStorage.getItem("chatBgColor");
  if (bg) $("chatMessages").style.backgroundColor = bg;
  const size = localStorage.getItem("fontSize") || "Moyen";
  document.body.style.fontSize = size === "Petit" ? "14px" : size === "Grand" ? "19px" : "16px";
}
function showAppearance() {
  const theme = localStorage.getItem("theme") || "sombre";
  const size = localStorage.getItem("fontSize") || "Moyen";
  const bgName = localStorage.getItem("chatBg") || "Défaut";
  const colors = [["#0b141a","Défaut"],["#075e54","Vert"],["#1b2a4a","Bleu"],["#4a1b2a","Rouge"],["#ece5dd","Beige"]];
  openSettingsPage("🎨", "Apparence",
    '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">🌙&nbsp;&nbsp;Thème : ' + (theme === "clair" ? "Clair" : "Sombre") + '</div>' +
    '<div style="display:flex;gap:12px;margin:12px 0 0 38px">' +
    '<button id="themeDark" style="flex:1;padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer">Sombre</button>' +
    '<button id="themeLight" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:#fff;color:#111;cursor:pointer">Clair</button>' +
    '</div></div>' +
    '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">🖼️&nbsp;&nbsp;Fond du chat : ' + bgName + '</div>' +
    '<div style="display:flex;gap:14px;margin:12px 0 0 38px">' +
    colors.map(c => '<span data-bg="' + c[0] + '" data-name="' + c[1] + '" style="width:42px;height:42px;border-radius:50%;background:' + c[0] + ';border:2px solid #8696a0;cursor:pointer"></span>').join("") +
    '</div></div>' +
    '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">🔤&nbsp;&nbsp;Taille du texte : ' + size + '</div>' +
    '<div style="display:flex;gap:12px;margin:12px 0 0 38px">' +
    ["Petit","Moyen","Grand"].map(s => '<button data-size="' + s + '" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">' + s + '</button>').join("") +
    '</div></div>',
    () => {
      $("themeDark").onclick = () => { localStorage.setItem("theme","sombre"); applyAppearance(); showAppearance(); };
      $("themeLight").onclick = () => { localStorage.setItem("theme","clair"); applyAppearance(); showAppearance(); };
      settingsPage.querySelectorAll("[data-bg]").forEach(el => {
        el.onclick = () => {
          localStorage.setItem("chatBg", el.dataset.name);
          localStorage.setItem("chatBgColor", el.dataset.bg);
          applyAppearance(); showAppearance();
        };
      });
      settingsPage.querySelectorAll("[data-size]").forEach(el => {
        el.onclick = () => {
          localStorage.setItem("fontSize", el.dataset.size);
          applyAppearance(); showAppearance();
        };
      });
    });
}
function toneRow(icon, title, key) {
  const tone = localStorage.getItem(key) || "Défaut";
  return '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">' + icon + '&nbsp;&nbsp;' + title + ' : ' + tone + '</div>' +
    '<div style="display:flex;gap:10px;margin:12px 0 0 38px">' +
    ["Défaut","Ding","Pop","Aucun"].map(t =>
      '<button data-tone="' + key + '" data-value="' + t + '" style="flex:1;padding:11px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">' + t + '</button>').join("") +
    '</div></div>';
}
function showNotifications() {
  openSettingsPage("🔔", "Notifications",
    toggleRow("🔊", "Sons de conversation", "notifSounds", true) +
    toneRow("🎵", "Tonalité des messages", "msgTone") +
    toggleRow("📳", "Vibreur", "notifVibrate", true) +
    '<div style="padding:18px"><button id="testTone" style="width:100%;padding:13px;border:none;border-radius:24px;background:#00a884;color:#fff;font-size:15px;cursor:pointer">Tester le son</button></div>',
    () => {
      bindToggles(showNotifications);
      settingsPage.querySelectorAll("[data-tone]").forEach(btn => {
        btn.onclick = () => {
          localStorage.setItem(btn.dataset.tone, btn.dataset.value);
          playTone();
          showNotifications();
        };
      });
      $("testTone").onclick = playTone;
    });
}
function applyAccessibility() {
  document.body.style.fontWeight =
    localStorage.getItem("accessBold") === "on" ? "bold" : "";
  let style = $("accessStyle");
  if (!style) {
    style = document.createElement("style");
    style.id = "accessStyle";
    document.head.appendChild(style);
  }
  style.textContent =
    (localStorage.getItem("accessContrast") === "on" ? "body{filter:contrast(1.4)}" : "") +
    (localStorage.getItem("accessMotion") === "on" ? "*{animation:none !important;transition:none !important}" : "");
}
function showAccessibility() {
  openSettingsPage("♿", "Accessibilité",
    toggleRow("🅱️", "Texte en gras", "accessBold", false) +
    toggleRow("◐", "Contraste élevé", "accessContrast", false) +
    toggleRow("🐢", "Réduire les animations", "accessMotion", false),
    () => bindToggles(showAccessibility));
}
function showUpdates(status) {
  const last = localStorage.getItem("lastCheck") || "Jamais";
  openSettingsPage("🔄", "Mises à jour",
    '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">ℹ️&nbsp;&nbsp;Version actuelle : 1.0.0</div></div>' +
    '<div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">' +
    '<div style="font-size:17px">🔍&nbsp;&nbsp;' + (status || "Rechercher des mises à jour") + '</div>' +
    '<button id="checkUpdate" style="margin:12px 0 0 38px;width:calc(100% - 38px);padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer;font-size:15px">Vérifier et recharger</button></div>' +
    toggleRow("⬇️", "Mises à jour automatiques", "autoUpdate", true) +
    '<div style="padding:18px;color:#e9edef"><div style="font-size:17px">🕐&nbsp;&nbsp;Dernière vérification : ' + last + '</div></div>',
    () => {
      bindToggles(() => showUpdates(status));
      $("checkUpdate").onclick = () => {
        localStorage.setItem("lastCheck", new Date().toLocaleString());
        showUpdates("Recherche en cours...");
        setTimeout(() => location.reload(true), 1200);
      };
    });
}
window.openSetting = name => {
  if (name === "Confidentialité") showPrivacy();
  else if (name === "Apparence") showAppearance();
  else if (name === "Notifications") showNotifications();
  else if (name === "Accessibilité") showAccessibility();
  else if (name === "Mises à jour") showUpdates();
};

// ---------- RÉSEAU ----------
const netBanner = document.createElement("div");
netBanner.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:9999;text-align:center;padding:10px;font-weight:bold;color:#fff;display:none;font-family:sans-serif;";
document.body.appendChild(netBanner);
function showNet(text, color, hide) {
  netBanner.textContent = text;
  netBanner.style.background = color;
  netBanner.style.display = "block";
  if (hide) setTimeout(() => netBanner.style.display = "none", 2500);
}
window.addEventListener("offline", () => showNet("Connexion n'est pas bonne", "#d32f2f", false));
window.addEventListener("online", () => showNet("Connexion rétablie", "#2e7d32", true));

applyAppearance();
applyAccessibility();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
// ---------- ZFLASH ----------
let zflashMap = {};
function zflashAvatar(el, photo, name) {
if (photo) { el.innerHTML = ""; el.style.backgroundImage = "url(" + photo + ")"; el.style.backgroundSize = "cover"; el.style.backgroundPosition = "center"; }  else el.textContent = (name || "?")[0].toUpperCase();
}
window.openZFlash = () => {
  homePage.style.display = "none";
  $("zflashPage").classList.remove("hidden");
  if (myProfile) zflashAvatar($("zflashMyAvatar"), myProfile.photo, myProfile.name);
  window.scrollTo(0,0);
};
window.closeZFlash = () => {
  $("zflashPage").classList.add("hidden");
  homePage.style.display = "block";
};
let zflashCurrent = null;
function setupZFlashBar(z) {
  zflashCurrent = z;
  let bar = $("zflashBar");
  if (!bar) {
    bar = document.createElement("div"); bar.id = "zflashBar";
    bar.style.cssText = "position:absolute;left:0;right:0;bottom:0;display:flex;gap:8px;padding:12px;align-items:center;z-index:5";
    bar.innerHTML = '<input id="zflashReply" placeholder="Répondre..." style="flex:1;padding:12px;border-radius:24px;border:1px solid #fff;background:transparent;color:#fff;outline:none"><button id="zflashSend" style="background:none;border:none;color:#fff;font-size:22px">➤</button><button id="zflashLike" style="background:none;border:none;font-size:28px">🤍</button>';
    $("zflashViewer").appendChild(bar);
    $("zflashLike").onclick = async () => {
      const zz = zflashCurrent; if (!zz || zz.uid === currentUser.uid) return;
      $("zflashLike").textContent = "❤️";
      if (zz.id) { const u = {}; u["likes." + currentUser.uid] = true; updateDoc(doc(db, "zflash", zz.id), u).catch(() => {}); }
      currentFriendId = zz.uid; currentFriend = zz.name; currentFriendPhoto = zz.photo || "";      sendToFirestore({ text: "❤️ a aimé ton Z Flash" }, "❤️ Z Flash");
    };
    $("zflashSend").onclick = () => {
      const zz = zflashCurrent; const t = $("zflashReply").value.trim(); if (!zz || !t) return;
      $("zflashReply").value = "";
      currentFriendId = zz.uid; currentFriend = zz.name; currentFriendPhoto = zz.photo || "";      alert("Réponse envoyée ✅");
    };
  }
  bar.style.display = (z.uid === currentUser.uid) ? "none" : "flex";
  $("zflashLike").textContent = (z.likes && z.likes[currentUser.uid]) ? "❤️" : "🤍";
}
window.openZFlashViewer = (uid) => {
  const z = zflashMap[uid]; if (!z) return false;
  $("zflashViewerName").textContent = z.name || "";
  $("zflashViewerImg").src = z.image;
  zflashAvatar($("zflashViewerAvatar"), z.photo, z.name);
  $("zflashViewer").classList.remove("hidden");setupZFlashBar(z);
  return true;
};
window.closeZFlashViewer = () => $("zflashViewer").classList.add("hidden");
$("zflashInput").addEventListener("change", function() {
  const file = this.files[0]; if (!file || !currentUser) return;
  const img = new Image();
  img.onload = async () => {
    const scale = Math.min(1, 720 / img.width);
    const c = document.createElement("canvas");
    c.width = img.width * scale; c.height = img.height * scale;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    await addDoc(collection(db, "zflash"), {
      uid: currentUser.uid, name: myProfile.name || "", photo: myProfile.photo || "",
      image: c.toDataURL("image/jpeg", 0.7),
      createdAt: Date.now(), expiresAt: Date.now() + 86400000
    });
    alert("ZFlash publié ⚡");
  };
  img.src = URL.createObjectURL(file);
  this.value = "";
});
onSnapshot(query(collection(db, "zflash"), where("expiresAt", ">", Date.now())), (snap) => {
  zflashMap = {};
snap.forEach(d => { const z = d.data(); z.id = d.id; if (!zflashMap[z.uid] || z.createdAt > zflashMap[z.uid].createdAt) zflashMap[z.uid] = z; });  const list = Object.values(zflashMap).filter(z => !currentUser || z.uid !== currentUser.uid).sort((a,b) => b.createdAt - a.createdAt);
  $("zflashList").innerHTML = list.length ? "" : '<p style="padding:16px;opacity:.6">Aucun ZFlash pour le moment</p>';
  list.forEach(z => {
    const row = document.createElement("div"); row.className = "profile";
row.innerHTML = '<div class="profile-avatar" style="border:3px solid #fff;box-shadow:0 0 0 2px #000">?</div><div class="profile-info"><h3></h3><p>' + new Date(z.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) + '</p></div>';    row.querySelector("h3").textContent = z.name || "Utilisateur";
    zflashAvatar(row.querySelector(".profile-avatar"), z.photo, z.name);
    row.onclick = () => openZFlashViewer(z.uid);
    $("zflashList").appendChild(row);
  });
  document.querySelectorAll("[data-zflash-uid]").forEach(el => {
    const has = !!zflashMap[el.dataset.zflashUid];
    el.style.border = has ? "3px solid transparent" : "";
    el.style.background = has ? "linear-gradient(#000,#000) padding-box,conic-gradient(#000,#fff,#000,#fff,#000) border-box" : "";
  });
});
// ---------- ZVID ----------
const storage = getStorage(app);
let zvidMuted = true, zvidUnsubComments = null;
const zvidPage = document.createElement("div");
zvidPage.style.cssText = "position:fixed;inset:0;background:#000;z-index:10001;display:none;font-family:sans-serif;color:#fff";
zvidPage.innerHTML =
  '<div style="position:absolute;top:0;left:0;right:0;z-index:5;display:flex;align-items:center;padding:14px;background:linear-gradient(#000a,transparent)">' +
  '<button id="zvidBack" style="background:none;border:none;color:#fff;font-size:26px;cursor:pointer">‹</button>' +
  '<b style="font-size:20px;margin-left:8px">ZVID</b></div>' +
  '<div id="zvidFeed" style="height:100%;overflow-y:auto;scroll-snap-type:y mandatory"></div>' +
  '<button id="zvidPublishBtn" style="position:absolute;bottom:22px;left:50%;transform:translateX(-50%);z-index:5;padding:14px 30px;border:2px solid #fff;border-radius:28px;background:#000c;color:#fff;font-size:16px;font-weight:bold;cursor:pointer">＋ Publier</button>' +
  '<div id="zvidComments" style="position:absolute;left:0;right:0;bottom:0;height:55%;background:#111;z-index:6;display:none;flex-direction:column;border-radius:18px 18px 0 0;padding:16px;box-sizing:border-box">' +
  '<div style="display:flex;align-items:center"><b>Commentaires</b><button id="zvidCommentsClose" style="margin-left:auto;background:none;border:none;color:#fff;font-size:22px;cursor:pointer">✕</button></div>' +
  '<div id="zvidCommentsList" style="flex:1;overflow-y:auto;margin:12px 0"></div>' +
  '<div style="display:flex;gap:8px"><input id="zvidCommentInput" placeholder="Ajouter un commentaire..." style="flex:1;padding:12px;border-radius:24px;border:1px solid #444;background:#000;color:#fff;outline:none">' +
  '<button id="zvidCommentSend" style="background:none;border:none;color:#fff;font-size:22px;cursor:pointer">➤</button></div></div>';
document.body.appendChild(zvidPage);

const zvidPub = document.createElement("div");
zvidPub.style.cssText = "position:fixed;inset:0;background:#0b0b0f;z-index:10002;display:none;flex-direction:column;padding:20px;box-sizing:border-box;font-family:sans-serif;color:#fff";
zvidPub.innerHTML =
  '<div style="display:flex;align-items:center;gap:14px"><button id="zvidPubBack" style="background:none;border:none;color:#fff;font-size:26px;cursor:pointer">‹</button><h2 style="margin:0">Publier sur ZVID</h2></div>' +
  '<button id="zvidChoose" style="margin-top:36px;padding:44px 20px;border:2px dashed #666;border-radius:18px;background:#1c1c24;color:#fff;font-size:18px;cursor:pointer">🎬 Choisir une vidéo</button>' +
  '<input type="file" id="zvidFile" accept="video/*" hidden>' +
  '<video id="zvidPreview" controls playsinline style="display:none;width:100%;max-height:300px;margin-top:20px;border-radius:14px;background:#000"></video>' +
  '<textarea id="zvidDesc" placeholder="Description..." rows="3" style="margin-top:20px;padding:14px;border-radius:14px;border:1px solid #444;background:#1c1c24;color:#fff;font-size:16px;outline:none;resize:none"></textarea>' +
  '<p id="zvidPubStatus" style="color:#aaa;min-height:20px"></p>' +
  '<button id="zvidSend" style="margin-top:auto;padding:16px;border:none;border-radius:28px;background:#fff;color:#000;font-size:17px;font-weight:bold;cursor:pointer">PUBLIER</button>';
document.body.appendChild(zvidPub);

function openZVid() { zvidPage.style.display = "block"; }
window.openZVid = openZVid;
$("zvidBack").onclick = () => {
  zvidPage.style.display = "none";
  zvidPage.querySelectorAll("video").forEach(v => v.pause());
};
$("zvidPublishBtn").onclick = () => zvidPub.style.display = "flex";
$("zvidPubBack").onclick = () => zvidPub.style.display = "none";
$("zvidChoose").onclick = () => $("zvidFile").click();
$("zvidFile").onchange = function() {
  const f = this.files[0]; if (!f) return;
  $("zvidPreview").src = URL.createObjectURL(f);
  $("zvidPreview").style.display = "block";
  $("zvidChoose").textContent = "🎬 " + f.name;
};
$("zvidSend").onclick = async () => {
  const f = $("zvidFile").files[0];
  if (!f) return $("zvidPubStatus").textContent = "Choisis d'abord une vidéo.";
  if (f.size > 50 * 1024 * 1024) return $("zvidPubStatus").textContent = "Vidéo trop lourde, 50 Mo maximum.";
  $("zvidSend").disabled = true;
  $("zvidPubStatus").textContent = "Envoi en cours... ne ferme pas.";
  try {
    const path = "zvid/" + currentUser.uid + "" + Date.now() + "" + f.name.replace(/[^\w.]/g, "_");
    const snap = await uploadBytes(ref(storage, path), f);
    const url = await getDownloadURL(snap.ref);
    await addDoc(collection(db, "zvid"), {
      uid: currentUser.uid, name: myProfile.name || "Utilisateur",
      photo: myProfile.photo || "", url,
      desc: $("zvidDesc").value.trim(),
      likes: {}, createdAt: Date.now()
    });
    $("zvidPubStatus").textContent = "";
    $("zvidDesc").value = ""; $("zvidFile").value = "";
    $("zvidPreview").style.display = "none";
    $("zvidChoose").textContent = "🎬 Choisir une vidéo";
    zvidPub.style.display = "none";
    alert("Vidéo publiée sur ZVID 🎬");
  } catch(e) {
    $("zvidPubStatus").textContent = "Erreur : " + e.code;
  }
  $("zvidSend").disabled = false;
};

function zvidLikeCount(z) { return Object.values(z.likes || {}).filter(Boolean).length; }
let zvidRenderedIds = "";
onSnapshot(collection(db, "zvid"), snap => {
  const list = [];
  snap.forEach(d => list.push({ id: d.id, ...d.data() }));
  list.sort((a, b) => b.createdAt - a.createdAt);
  const ids = list.map(z => z.id).join(",");
  if (ids === zvidRenderedIds) {
    list.forEach(z => {
      const el = document.querySelector('[data-zvid-like="' + z.id + '"]');
      if (el) el.textContent = (z.likes && currentUser && z.likes[currentUser.uid] ? "❤️" : "🤍") + " " + zvidLikeCount(z);
    });
    return;
  }
  zvidRenderedIds = ids;
  const feed = $("zvidFeed");
  feed.innerHTML = list.length ? "" :
    '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#888;text-align:center;padding:30px">Aucune vidéo pour le moment.<br>Appuie sur ＋ Publier, sois le premier 🎬</div>';
  list.forEach(z => {
    const item = document.createElement("div");
    item.style.cssText = "position:relative;height:100%;scroll-snap-align:start;background:#000";
    item.innerHTML =
      '<video loop playsinline preload="metadata" style="width:100%;height:100%;object-fit:contain"></video>' +
      '<div style="position:absolute;right:12px;bottom:110px;display:flex;flex-direction:column;align-items:center;gap:20px;z-index:4">' +
      '<div class="zv-avatar" style="width:50px;height:50px;border-radius:50%;border:2px solid #fff;background:#333;display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden"></div>' +
      '<button class="zv-like" style="background:none;border:none;color:#fff;font-size:17px;cursor:pointer;text-shadow:0 1px 4px #000"></button>' +
      '<button class="zv-comment" style="background:none;border:none;color:#fff;font-size:26px;cursor:pointer;text-shadow:0 1px 4px #000">💬</button>' +
      '<button class="zv-sound" style="background:none;border:none;color:#fff;font-size:24px;cursor:pointer;text-shadow:0 1px 4px #000">🔇</button></div>' +
      '<div style="position:absolute;left:14px;right:80px;bottom:86px;z-index:4;text-shadow:0 1px 4px #000">' +
      '<b class="zv-name" style="font-size:17px"></b><div class="zv-desc" style="margin-top:5px"></div></div>';
    const video = item.querySelector("video");
    video.src = z.url; video.muted = zvidMuted;
    video.onclick = () => video.paused ? video.play() : video.pause();
    const av = item.querySelector(".zv-avatar");
    if (z.photo) { av.style.backgroundImage = "url(" + z.photo + ")"; av.style.backgroundSize = "cover"; }
    else av.textContent = (z.name || "?").charAt(0).toUpperCase();
    item.querySelector(".zv-name").textContent = "@" + (z.name || "Utilisateur");
    item.querySelector(".zv-desc").textContent = z.desc || "";
    const likeBtn = item.querySelector(".zv-like");
    likeBtn.dataset.zvidLike = z.id;
    likeBtn.textContent = (z.likes && currentUser && z.likes[currentUser.uid] ? "❤️" : "🤍") + " " + zvidLikeCount(z);
    likeBtn.onclick = () => {
      const u = {};
      u["likes." + currentUser.uid] = !(z.likes && z.likes[currentUser.uid]);
      z.likes = z.likes || {}; z.likes[currentUser.uid] = u["likes." + currentUser.uid];
      updateDoc(doc(db, "zvid", z.id), u).catch(() => {});
    };
    item.querySelector(".zv-comment").onclick = () => openZVidComments(z.id);
    const soundBtn = item.querySelector(".zv-sound");
    soundBtn.textContent = zvidMuted ? "🔇" : "🔊";
    soundBtn.onclick = () => {
      zvidMuted = !zvidMuted;
      zvidPage.querySelectorAll("video").forEach(v => v.muted = zvidMuted);
      zvidPage.querySelectorAll(".zv-sound").forEach(b => b.textContent = zvidMuted ? "🔇" : "🔊");
    };
    feed.appendChild(item);
    new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting && zvidPage.style.display !== "none") video.play().catch(() => {});
        else video.pause();
      });
    }, { root: feed, threshold: 0.6 }).observe(item);
  });
});

let zvidCommentId = null;
function openZVidComments(id) {
  zvidCommentId = id;
  $("zvidComments").style.display = "flex";
  if (zvidUnsubComments) zvidUnsubComments();
  zvidUnsubComments = onSnapshot(collection(db, "zvid", id, "comments"), snap => {
    const list = [];
    snap.forEach(d => list.push(d.data()));
    list.sort((a, b) => a.createdAt - b.createdAt);
    const box = $("zvidCommentsList");
    box.innerHTML = list.length ? "" : '<p style="color:#888">Aucun commentaire. Sois le premier.</p>';
    list.forEach(c => {
      const div = document.createElement("div");
      div.style.cssText = "margin-bottom:12px";
      div.innerHTML = '<b></b> <span style="color:#ddd"></span>';
      div.querySelector("b").textContent = c.name || "Utilisateur";
      div.querySelector("span").textContent = c.text || "";
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  });
}
$("zvidCommentsClose").onclick = () => $("zvidComments").style.display = "none";
$("zvidCommentSend").onclick = async () => {
  const text = $("zvidCommentInput").value.trim();
  if (!text || !zvidCommentId) return;
  $("zvidCommentInput").value = "";
  await addDoc(collection(db, "zvid", zvidCommentId, "comments"), {
    uid: currentUser.uid, name: myProfile.name || "Utilisateur",
    text, createdAt: Date.now()
  }).catch(e => alert("Erreur : " + e.code));
};
// ---------- BOUTON RETOUR TÉLÉPHONE ----------
let navStack = [];
history.replaceState({ znoir: 0 }, "");
function navOpen(id, closeFn) {
  if (navStack.length && navStack[navStack.length - 1].id === id) return;
  navStack.push({ id, closeFn });
  history.pushState({ znoir: navStack.length }, "");
}
window.addEventListener("popstate", () => {
  const top = navStack.pop();
  if (top) top.closeFn();
});
function navManualClose(id, fallback) {
  if (navStack.length && navStack[navStack.length - 1].id === id) history.back();
  else fallback();
}
document.addEventListener("click", e => {
  const map = {
    zvidBack: "zvid",
    settingsBack: "settings",
    addBack: "add",
    zvidPubBack: "zvidPub",
    zvidCommentsClose: "zvidComments"
  };
  const id = map[e.target.id];
  if (id && navStack.length && navStack[navStack.length - 1].id === id)
    history.back();
}, true);

const _openProfile = window.openProfile, _closeProfile = window.closeProfile;
window.openProfile = () => { _openProfile(); navOpen("profile", _closeProfile); };
window.closeProfile = () => navManualClose("profile", _closeProfile);

const _openChat = openChat, _closeChat = window.closeChat;
openChat = (name, id, photo) => {
  const wasHidden = chatPage.classList.contains("hidden");
  _openChat(name, id, photo);
  if (wasHidden) navOpen("chat", _closeChat);
};
window.openChat = openChat;
window.closeChat = () => navManualClose("chat", _closeChat);

const _openZFlash = window.openZFlash, _closeZFlash = window.closeZFlash;
window.openZFlash = () => { _openZFlash(); navOpen("zflash", _closeZFlash); };
window.closeZFlash = () => navManualClose("zflash", _closeZFlash);

const _openZFlashViewer = window.openZFlashViewer, _closeZFlashViewer = window.closeZFlashViewer;
window.openZFlashViewer = uid => {
  const ok = _openZFlashViewer(uid);
  if (ok) navOpen("zflashViewer", _closeZFlashViewer);
  return ok;
};
window.closeZFlashViewer = () => navManualClose("zflashViewer", _closeZFlashViewer);

const _openZVid = openZVid;
openZVid = () => {
  const wasHidden = zvidPage.style.display === "none";
  _openZVid();
  if (wasHidden) navOpen("zvid", () => $("zvidBack").click());
};

const _openSetting = window.openSetting;
window.openSetting = name => {
  _openSetting(name);
  navOpen("settings", () => settingsPage.style.display = "none");
};

const _addMessage = window.addMessage;
window.addMessage = () => {
  _addMessage();
  navOpen("add", () => document.getElementById("addPage")?.remove());
};

$("zvidPublishBtn").addEventListener("click", () => {
  navOpen("zvidPub", () => zvidPub.style.display = "none");
});

const _openZVidComments = openZVidComments;
openZVidComments = id => {
  _openZVidComments(id);
  navOpen("zvidComments", () => $("zvidComments").style.display = "none");
};
// ---------- DATE DE NAISSANCE MANUELLE ----------
$("regBirth").addEventListener("input", e => {
  let v = e.target.value.replace(/\D/g, "").slice(0, 8);
  if (v.length > 4) v = v.slice(0,2) + "/" + v.slice(2,4) + "/" + v.slice(4);
  else if (v.length > 2) v = v.slice(0,2) + "/" + v.slice(2);
  e.target.value = v;
});
const _btnCreate = $("btnCreate").onclick;
$("btnCreate").onclick = () => {
  const v = $("regBirth").value;
  if (v) {
    const bp = v.split("/").map(Number);
    const bd = new Date(bp[2], bp[1] - 1, bp[0]);
    if (v.length !== 10 || bp.length !== 3 || bd.getDate() !== bp[0] ||
        bd.getMonth() !== bp[1] - 1 || bp[2] < 1900 || bd > new Date())
      return $("regError").textContent = "Date invalide, ex : 15/08/2005";
  }
  _btnCreate();
};
async function activerNotifications() {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: "BJLSXAQ8odeRTsMUfn0eg2DdoTzqP3eqNTGDiDso2pDF72azR_wZvDr2KPcLtyrsM-Q2TJkSKb_IIVtRGyfSads" });
    if (token && currentUser) {
      await setDoc(doc(db, "users", currentUser.uid), { fcmToken: token }, { merge: true });
      console.log("Token notifications OK");
    }
    onMessage(messaging, function(payload) {
      new Notification(payload.notification.title, { body: payload.notification.body, icon: "icon-512.png" });
    });
  } catch (e) { console.log("Notifications:", e); }
}
const vb = $("voiceButton");
if (vb) {
  vb.removeAttribute("onclick");
  vb.addEventListener("pointerdown", function(e) {
    e.preventDefault();
    if (!mediaRecorder || mediaRecorder.state !== "recording") recordVoice();
  });
  vb.addEventListener("pointerup", function(e) {
    e.preventDefault();
    if (mediaRecorder && mediaRecorder.state === "recording") recordVoice();
  });
  vb.addEventListener("pointercancel", function() {
    if (mediaRecorder && mediaRecorder.state === "recording") recordVoice();
  });
  vb.addEventListener("contextmenu", function(e) { e.preventDefault(); });
}
let selectedBubble = null;
let pressTimer = null;

function closeMsgOptions(){
  document.querySelector('.msgOptions')?.remove();
  selectedBubble?.classList.remove('selected');
  selectedBubble = null;
}

function openMsgOptions(bubble){
  closeMsgOptions();
  selectedBubble = bubble;
  bubble.classList.add('selected');

  const box = document.createElement('div');
  box.className = 'msgOptions';
  box.innerHTML = `
    <button id="optReply">↩</button>
    <button id="optForward">↪</button>
    <button id="optCopy">📋</button>
    <button id="optDelete">🗑</button>
  `;
  document.body.appendChild(box);

  document.getElementById('optCopy').onclick = () => {
    navigator.clipboard.writeText(bubble.innerText);
    closeMsgOptions();
  };
}

chatMessages.addEventListener('pointerdown', e => {
  const bubble = e.target.closest('.bubble');
  if(!bubble) return;
  pressTimer = setTimeout(() => openMsgOptions(bubble), 500);
});
chatMessages.addEventListener('pointerup', () => clearTimeout(pressTimer));
chatMessages.addEventListener('pointercancel', () => clearTimeout(pressTimer));
document.addEventListener('click', e => {
  if(!e.target.closest('.msgOptions') && !e.target.closest('.bubble')) closeMsgOptions();
});
chatMessages.addEventListener('contextmenu', e => e.preventDefault());
// --- Présence en ligne : ligne de cœur ---
function setMyPresence(){
  if(!currentUser) return;
  updateDoc(doc(db,"users",currentUser.uid),{
    online:true,
    lastSeen:Date.now()
  }).catch(()=>{});
}
setInterval(setMyPresence,20000);
setTimeout(setMyPresence,2000);
window.addEventListener('beforeunload',()=>{
  if(currentUser) updateDoc(doc(db,"users",currentUser.uid),{online:false,lastSeen:Date.now()});
});

let watchedFriendId = null;
let unsubPresence = null;

setInterval(()=>{
  if(!currentFriendId || currentFriendId === watchedFriendId) return;
  watchedFriendId = currentFriendId;
  if(unsubPresence) unsubPresence();

  unsubPresence = onSnapshot(doc(db,"users",currentFriendId), snap=>{
    const u = snap.data() || {};
    const isOnline = u.online && (Date.now() - (u.lastSeen||0) < 45000);
    const el = document.getElementById('chatStatus');
    if(!el) return;

    if(isOnline){
      el.classList.add('online');
      el.innerHTML = `Actif maintenant
        <svg class="heartLine" viewBox="0 0 52 16">
          <path d="M0 8 H14 L19 1 L25 15 L30 8 H52"/>
        </svg>`;
    }else{
      el.classList.remove('online');
      if(u.lastSeen){
        const min = Math.floor((Date.now()-u.lastSeen)/60000);
        el.textContent = min < 1 ? "Vu à l'instant" : "Vu il y a " + min + " min";
      }else{
        el.textContent = "Conversation privée";
      }
    }
  });
},1000);