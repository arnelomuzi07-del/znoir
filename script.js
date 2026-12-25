// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
 apiKey: "AIzaSyA7I2DfGWUhkZ3vDz-khim8VStaXhGHFV0",
  authDomain: "znoir-da080.firebaseapp.com",
  projectId: "znoir-da080",
  storageBucket: "znoir-da080.firebasestorage.app",
  messagingSenderId: "964747144919",
  appId: "1:964747144919:web:b10169c1c304e6278d8a92",
  measurementId: "G-C91CR398CD"
};

  // Initialize Firebase
const app = initializeApp(firebaseConfig);

// A ajouter juste ici :
import {
    getFirestore,
    collection,
    addDoc,
    onSnapshot,
    serverTimestamp,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    getDocs,
    query,
    where,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getAuth, RecaptchaVerifier,linkWithPhoneNumber, confirmPasswordReset, verifyPasswordResetCode, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const db = getFirestore(app);
const auth = getAuth(app);
auth.settings.appVerificationDisabledForTesting = true; // TEST seulement, a enlever pour les vrais SMS
let confirmationResult = null;
document.getElementById('btnSendCode').onclick = async () => {
  const phone = document.getElementById('phoneNumber').value.trim().replace(/\s/g,'');
  const err = document.getElementById('phoneError');
  if (!phone.startsWith('+')) { err.textContent = 'Numéro avec +243 devant.'; return; }
  err.textContent = 'Envoi du SMS...';
  try {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha', { size: 'invisible' });
    }
    confirmationResult = await linkWithPhoneNumber(auth.currentUser, phone, window.recaptchaVerifier);
    err.textContent = 'Code envoyé par SMS.';
    document.getElementById('smsCode').style.display = 'block';
    document.getElementById('btnVerifyCode').style.display = 'block';
  } catch(e) { err.textContent = e.message; }
};
document.getElementById('btnVerifyCode').onclick = async () => {
  const code = document.getElementById('smsCode').value.trim();
  const err = document.getElementById('phoneError');
  try {
    await confirmationResult.confirm(code);
    await setDoc(doc(db,'users',auth.currentUser.uid), { phone: auth.currentUser.phoneNumber }, { merge: true });
    showAuth('termsScreen');  } catch(e) { err.textContent = 'Code incorrect.'; }
};
window.forgotPassword = () => {
  document.getElementById('findEmail').value = document.getElementById('loginId').value || '';
  showAuth('findScreen');
};
document.getElementById('findCancel').onclick = (e) => {
  e.preventDefault();
  showAuth('loginScreen');
};
document.getElementById('btnFind').onclick = () => {
  const email = document.getElementById('findEmail').value.trim();
  if (!email.includes('@')) {
    document.getElementById('findError').textContent = 'Entre un e-mail valide.';
    return;
  }
  document.getElementById('findError').textContent = '';
  document.getElementById('confirmEmail').textContent = email;
  document.getElementById('confirmAvatar').textContent = email[0].toUpperCase();
  showAuth('confirmScreen');
};
document.getElementById('confirmNo').onclick = (e) => {
  e.preventDefault();
  showAuth('findScreen');
};
document.getElementById('btnConfirmYes').onclick = () => {
  document.getElementById('methodEmail').textContent =
    document.getElementById('findEmail').value.trim();
  showAuth('methodScreen');
};
document.getElementById('methodBack').onclick = (e) => {
  e.preventDefault();
  showAuth('confirmScreen');
};
document.getElementById('btnSendReset').onclick = async () => {
  const email = document.getElementById('findEmail').value.trim();
  try {
    await sendPasswordResetEmail(auth, email);
    document.getElementById('sentEmail').textContent = email;
    showAuth('sentScreen');
  } catch (e) {
    document.getElementById('methodError').textContent = 'Erreur : ' + e.code;
  }
};
document.getElementById('btnSentDone').onclick = () => showAuth('loginScreen');
document.getElementById('resendLink').onclick = (e) => {
  e.preventDefault();
  document.getElementById('btnSendReset').click();
  alert('E-mail renvoyé');
};
const urlParams = new URLSearchParams(location.search);
const resetCode = urlParams.get('oobCode');
if (urlParams.get('mode') === 'resetPassword' && resetCode) {
  verifyPasswordResetCode(auth, resetCode).then(email => {
    document.getElementById('newPassEmail').textContent = email;
    showAuth('newPassScreen');
  }).catch(() => {
    alert('Ce lien a expiré. Demande un nouvel e-mail.');
    showAuth('findScreen');
  });
}
document.getElementById('btnNewPass').onclick = async () => {
  const pass = document.getElementById('newPass').value;
  const email = document.getElementById('newPassEmail').textContent;
  const err = document.getElementById('newPassError');
  if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(pass)) {
    err.textContent = '8 caractères minimum, lettres + chiffres + symboles.';
    return;
  }
  try {
    await confirmPasswordReset(auth, resetCode, pass);
    history.replaceState({}, '', location.pathname);
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (e) {
    err.textContent = 'Erreur : ' + e.code;
  }
};
window.closeForgot = () => {
  document.getElementById('forgotModal').style.display = 'none';
};
window.sendForgot = async () => {
  const email = document.getElementById('forgotEmail').value.trim();
  if (!email) { alert("Entre ton e-mail"); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    closeForgot();
    alert("E-mail envoyé ! Vérifie ta boîte mail.");
  } catch (e) {
    alert("Erreur : " + e.message);
  }
};

window.logout = async () => {
  await signOut(auth);
  localStorage.removeItem('zmolr_user');
  location.reload();
};onAuthStateChanged(auth, (user) => {
if (user) {
    currentUser = user;
    getDoc(doc(db, "users", user.uid)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.name) {
          userName = data.name;
          localStorage.setItem("profileName", data.name);
        }
        if (data.bio) localStorage.setItem("profileBio", data.bio);
        if (data.photo) localStorage.setItem("profilePhoto", data.photo);
      }
      applyProfile();
    }).catch(() => applyProfile());
    const onboarded = localStorage.getItem('znoir_onboarded_' + user.uid);
    if (!user.emailVerified) {
      document.getElementById('homePage').style.display = 'none';
      document.getElementById('codeTo').textContent = user.email;
      showAuth('codeScreen');
      if (!window._verifyTimer) {
        window._verifyTimer = setInterval(async () => {
          await auth.currentUser.reload();
          if (auth.currentUser.emailVerified) {
            clearInterval(window._verifyTimer);
            window._verifyTimer = null;
            showAuth('passwordScreen');
          }
        }, 3000);
      }
    } else if (!onboarded) {
      document.getElementById('homePage').style.display = 'none';
      showAuth('passwordScreen');
    } else {
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('homePage').style.display = 'block';
      loadUsers();
    }

  } else {
    document.getElementById('homePage').style.display = 'none';
    showAuth('loginScreen');
  }
});
document.getElementById('btnSetPassword').onclick = () => {
  const p1 = document.getElementById('newPassword').value;
  const p2 = document.getElementById('confirmNewPassword').value;
  const err = document.getElementById('passError');
  if (p1.length < 8) {
    err.textContent = "8 caracteres minimum.";
    return;
  }
  if (p1 !== p2) {
    err.textContent = "Les mots de passe ne correspondent pas.";
    return;
  }
  err.textContent = "";
  showAuth('phoneScreen');
};


document.getElementById('btnAcceptTerms').onclick = () => {
  const err = document.getElementById('termsError');
  if (!document.getElementById('acceptTerms').checked) {
    err.textContent = "Tu dois accepter les conditions.";
    return;
  }
  err.textContent = "";
  if (currentUser) localStorage.setItem('znoir_onboarded_' + currentUser.uid, '1');
  document.querySelectorAll('.authScreen').forEach(s => s.style.display = 'none');
  document.getElementById('homePage').style.display = 'block';
};
const messagesRef = collection(db, "messages");
const analytics = getAnalytics(app);
const search = document.getElementById("search");
const messages = document.getElementById("messages");

const homePage = document.getElementById("homePage");
const profilePage = document.getElementById("profilePage");
const chatPage = document.getElementById("chatPage");

let userName = "Utilisateur";
const netBanner = document.createElement("div");
netBanner.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:9999;text-align:center;padding:10px;font-weight:bold;color:#fff;display:none;font-family:sans-serif;";
document.body.appendChild(netBanner);
function showNetBanner(text, color, autoHide) {
  netBanner.textContent = text;
  netBanner.style.background = color;
  netBanner.style.display = "block";
  if (autoHide) setTimeout(() => { netBanner.style.display = "none"; }, 2500);
}
window.addEventListener("offline", () => showNetBanner("Connexion n'est pas bonne", "#d32f2f", false));
window.addEventListener("online", () => showNetBanner("Connexion rétablie", "#2e7d32", true));
if (!navigator.onLine) showNetBanner("Connexion n'est pas bonne", "#d32f2f", false);
let currentFriend = "";
let mediaRecorder = null;
let audioChunks = [];
let currentUser = null;
let currentFriendId = "";
let unsubscribeMessages = null;
let unsubscribeChats = null;
async function loadUsers() {
  if (!currentUser) return;
  if (unsubscribeChats) unsubscribeChats();
  const q = query(collection(db, "chats"), where("participants", "array-contains", currentUser.uid));
  unsubscribeChats = onSnapshot(q, (snap) => {
    messages.innerHTML = "";
    if (snap.empty) {
      messages.innerHTML = '<p style="text-align:center;padding:20px;opacity:.6">Aucune discussion.<br>Appuie sur + pour chercher quelqu\'un.</p>';
      return;
    }
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const otherId = data.participants.find(id => id !== currentUser.uid);
      const name = (data.names && data.names[otherId]) || "Utilisateur";
      const avatar = (data.photos && data.photos[otherId]) || "https://via.placeholder.com/50";
      const div = document.createElement("div");
      div.className = "message";
      div.innerHTML = '<img src="' + avatar + '"><div><b>' + name + '</b><p>' + (data.lastMessage || "") + '</p></div>';
      div.onclick = () => openChat(name, otherId);
      messages.appendChild(div);
    });
    search.dispatchEvent(new Event("input"));
  });
}
// RECHERCHE DES UTILISATEURS
search.addEventListener("input", function() {
    const value = search.value.toLowerCase();
    const items = document.querySelectorAll(".message");
    let found = 0;

    items.forEach(item => {
        const name = item.querySelector("h3").textContent.toLowerCase();

        if (name.includes(value)) {
            item.style.display = "flex";
            found++;
        } else {
            item.style.display = "none";
        }
    });

    let empty = document.getElementById("empty");

    if (!empty) {
        empty = document.createElement("div");
        empty.id = "empty";
        empty.className = "empty";
        messages.appendChild(empty);
    }

    empty.textContent = found === 0
        ? "Aucun utilisateur trouvé."
        : "";

    empty.style.display = found === 0 ? "block" : "none";
});

// OUVRIR LE PROFIL
function openProfile() {
    homePage.classList.add("hidden");
    profilePage.classList.remove("hidden");
    window.scrollTo(0, 0);
}
window.openProfile = openProfile;

function closeProfile() {
    profilePage.classList.add("hidden");
    homePage.classList.remove("hidden");
    window.scrollTo(0, 0);
}
window.closeProfile = closeProfile;

// MODIFIER LE PROFIL
function editProfile() {
    const newName = prompt("Entre ton nouveau nom :", userName);

    if (newName && newName.trim()) {
        userName = newName.trim();

        document.getElementById("profileName").textContent = userName;
        document.getElementById("homeName").textContent = userName;

        const initial = userName.charAt(0).toUpperCase();

        document.getElementById("bigAvatar").textContent = initial;
        document.getElementById("homeAvatar").textContent = initial;
    }
}

// RECHERCHE DES PARAMETRES
const settingsSearch = document.getElementById("settingsSearch");

settingsSearch.addEventListener("input", function() {
    const value = settingsSearch.value.toLowerCase();
    const items = document.querySelectorAll(".setting-item");
    let found = 0;

    items.forEach(item => {
        const match = item.textContent.toLowerCase().includes(value);
        item.style.display = match ? "flex" : "none";
        if (match) found++;
    });

    document.getElementById("noSetting")
        .classList.toggle("hidden", found !== 0);
});

function openSetting(name) {
  if (name === "Confidentialité") {
    showPrivacyMain();
    privacyPage.style.display = "flex";
  } else if (name === "Apparence") {
    showAppearance();
    appearancePage.style.display = "flex";
  } else if (name === "Notifications") {
    showNotifications();
    notifPage.style.display = "flex";
  } else if (name === "Accessibilité") {
    showAccessibility();
    accessPage.style.display = "flex";
  } else if (name === "Mises à jour") {
    showUpdates();
    updatePage.style.display = "flex";
  } else {
    alert(name + " : fonctionnalité à venir.");
  }
}

window.openSetting = openSetting;

// OUVRIR UNE CONVERSATION
function getChatId() {
  return [currentUser.uid, currentFriendId].sort().join("_");
}
function openChat(name, id) {
  currentFriend = name;
  currentFriendId = id;
  document.getElementById("chatName").textContent = name;
  document.getElementById("chatAvatar").textContent = name.charAt(0).toUpperCase();
  homePage.classList.add("hidden");
  profilePage.classList.add("hidden");
  chatPage.classList.remove("hidden");
  document.getElementById("chatMenu").classList.add("hidden");
  document.getElementById("emojiPanel").classList.add("hidden");
  const chatBox = document.getElementById("chatMessages");
  chatBox.innerHTML = "";
  if (unsubscribeMessages) unsubscribeMessages();
  const q = query(collection(db, "chats", getChatId(), "messages"));
  unsubscribeMessages = onSnapshot(q, (snap) => {
    chatBox.innerHTML = "";
    let list = [];
    snap.forEach((d) => list.push(d.data()));
    list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    list.forEach((m) => {
      addBubble(m.text || "", m.senderId === currentUser.uid ? "sent" : "received");
    });
    chatBox.scrollTop = chatBox.scrollHeight;
  });
  window.scrollTo(0, 0);
}


// RETOUR AUX MESSAGES
function closeChat() {
    chatPage.classList.add("hidden");
    homePage.classList.remove("hidden");
    window.scrollTo(0, 0);
}
window.closeChat = closeChat

// CREER UNE BULLE DE MESSAGE
function addBubble(content, type = "sent", isHtml = false) {
    const bubble = document.createElement("div");
    bubble.className = "bubble " + type;

    if (isHtml) {
        bubble.appendChild(content);
    } else {
        bubble.appendChild(document.createTextNode(content));
    }

    const time = document.createElement("small");
    time.textContent = new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit"
    }) + (type === "sent" ? " ✓✓" : "");

    bubble.appendChild(time);

    const chatMessages = document.getElementById("chatMessages");
    chatMessages.appendChild(bubble);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ENVOYER UN MESSAGE
function sendMessage() {
    const input = document.getElementById("messageInput");
    const text = input.value.trim();

    if (!text) return;

    addBubble(text);
    input.value = "";
    input.focus();
}

document.getElementById("messageInput")
    .addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            sendMessage();
        }
    });

// MENU DES TROIS POINTS
function toggleChatMenu() {
    document.getElementById("chatMenu")
        .classList.toggle("hidden");
}

// EMOJIS
function toggleEmoji() {
    document.getElementById("emojiPanel")
        .classList.toggle("hidden");
}

function insertEmoji(emoji) {
    const input = document.getElementById("messageInput");
    input.value += emoji;
    input.focus();
}

// FICHIERS DU TELEPHONE
function chooseFile() {
    document.getElementById("fileInput").click();
}

document.getElementById("fileInput")
    .addEventListener("change", function() {
        const file = this.files[0];

        if (!file) return;

        const container = document.createElement("div");

        if (file.type.startsWith("image/")) {
            const image = document.createElement("img");
            const url = URL.createObjectURL(file);

            image.src = url;
            image.style.maxWidth = "200px";
            image.style.maxHeight = "200px";
            image.style.borderRadius = "10px";

            container.appendChild(image);
        } else {
            const name = document.createElement("p");
            name.textContent = "📎 " + file.name;
            container.appendChild(name);
        }

        addBubble(container, "sent", true);
        this.value = "";
});

// PARTAGER LA LOCALISATION
function sendLocation() {
    if (!navigator.geolocation) {
        alert("La géolocalisation n'est pas disponible.");
        return;
    }

    if (!window.isSecureContext) {
        alert("La localisation nécessite HTTPS ou un environnement sécurisé.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function(position) {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            const link = document.createElement("a");
            link.href = `https://www.google.com/maps?q=${lat},${lon}`;
            link.textContent = "📍 Voir ma localisation sur la carte";
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.style.color = "white";

            addBubble(link, "sent", true);
        },
        function() {
            alert("Impossible d'obtenir ta localisation. Vérifie les autorisations.");
        }
    );
}

// MESSAGE VOCAL
async function recordVoice() {
    const button = document.getElementById("voiceButton");

    if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
        button.textContent = "🎙";
        return;
    }

    if (!navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined") {
        alert("L'enregistrement vocal n'est pas disponible dans ce navigateur.");
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: true
        });

        audioChunks = [];
        mediaRecorder = new MediaRecorder(stream);

        mediaRecorder.ondataavailable = function(event) {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = function() {
            const audioBlob = new Blob(audioChunks, {
                type: mediaRecorder.mimeType
            });

            const audioURL = URL.createObjectURL(audioBlob);
            const audio = document.createElement("audio");

            audio.controls = true;
            audio.src = audioURL;

            addBubble(audio, "sent", true);

            stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        button.textContent = "⏹";

    } catch (error) {
        alert("Autorise le microphone pour enregistrer un message vocal.");
    }
}

// APPELS
function startCall(type) {
    alert("Appel " + type + " avec " + currentFriend +
        " : le système d'appel sera ajouté prochainement.");
}

// AJOUTER UN UTILISATEUR
async function addMessage() {
  const name = prompt("Nom de la personne ?");
  if (!name) return;
  const clean = name.trim().toLowerCase();
  if (!clean) return;
  const snap = await getDocs(collection(db, "users"));
  let found = [];
  snap.forEach((d) => {
    if (d.id === currentUser.uid) return;
    const data = d.data();
    const n = (data.name || "").toLowerCase();
    if (n.includes(clean)) found.push({ id: d.id, ...data });
  });
  if (found.length === 0) {
    alert("Aucun utilisateur trouvé avec ce nom.");
    return;
  }
  messages.innerHTML = "";
  found.forEach((u) => {
    const display = u.name || u.email || "Utilisateur";
    const avatar = u.photo || "https://via.placeholder.com/50";
    const div = document.createElement("div");
    div.className = "message";
    div.innerHTML = '<img src="' + avatar + '"><div><b>' + display + '</b><p>Appuie pour discuter</p></div>';
    div.onclick = () => openChat(display, u.id);
    messages.appendChild(div);
  });
}

let authMode = "login";
async function login(){
  const id = document.getElementById("loginId").value.trim();
  const email = id.includes('@') ? id : id.replace(/[^0-9]/g,'') + '@znoir.app';
  const pass = document.getElementById("loginPass").value;
  if(!id || !pass){ alert("Remplis l'e-mail et le mot de passe"); return; }
  try{
    if(authMode === "register"){
      await createUserWithEmailAndPassword(auth, email, pass);
      alert("Compte créé avec succès !");
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
    localStorage.setItem("znoir_user", id);
    termsMode = "login";
    showAuth(authMode === "register" ? "phoneScreen" : "termsScreen");  }catch(e){
    alert("Erreur : " + e.message);
  }}async function forgotPass(){
  const email = prompt("Entre ton e-mail :");
  if(!email) return;
  try{
    await sendPasswordResetEmail(auth, email.trim());
    alert("Email envoyé ! Vérifie ta boîte mail.");
  }catch(e){
    alert("Erreur : " + e.message);
  }
}
function showRegister(){
  authMode = "register";
  alert("Mode inscription : écris ton e-mail et un mot de passe de 6 caractères minimum, puis clique sur le bouton Se connecter");
}
let termsMode = "register";
function changeLang(lang){ localStorage.setItem("znoir_lang", lang); }

// Si déjà connecté, on ne montre plus la page
if(localStorage.getItem("znoir_user")){
  document.getElementById("loginScreen").style.display = "none";
}

window.login = login;
window.forgotPass = forgotPass;
window.showRegister = showRegister;
window.changeLang = changeLang;
window.openChat = openChat;
function showAuth(id){
  document.querySelectorAll(".authScreen,#loginScreen").forEach(s=>s.style.display="none");
  document.getElementById(id).style.display="flex";
}
window.togglePass=(id,btn)=>{
  const i=document.getElementById(id);
  i.type=i.type==="password"?"text":"password";
  btn.textContent=i.type==="password"?"👁":"🙈";
};
document.getElementById("goRegister").onclick=e=>{e.preventDefault();showAuth("registerScreen");};
document.querySelectorAll(".backLogin").forEach(a=>a.onclick=e=>{e.preventDefault();showAuth("loginScreen");});

document.getElementById("btnCreate").onclick = async () => {
  const name = regName.value.trim(), contact = regContact.value.trim(), pass = regPass.value;
  const gender = document.querySelector('input[name="gender"]:checked');
  const strong = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pass);
  if(!name || !regBirth.value || !gender || !contact) return regError.textContent = "Remplis tous les champs";
  if(!strong) return regError.textContent = "Mot de passe faible : 8 caractères, lettre, chiffre et symbole";
  regError.textContent = "Création du compte...";
  try{
    const email = contact.includes('@') ? contact : contact.replace(/[^0-9]/g,'') + '@znoir.app';
    await createUserWithEmailAndPassword(auth, email, pass);
    await setDoc(doc(db, "users", auth.currentUser.uid), {
      name: name,
      nameLower: name.toLowerCase(),
      email: contact,
      birth: regBirth.value,
      gender: gender.value,
      createdAt: serverTimestamp()
    });
    localStorage.setItem("znoir_user", contact);
    localStorage.setItem("znoir_name", name);
    regError.textContent = "";
    showAuth("profileScreen");
  }catch(e){
    regError.textContent = "Erreur : " + e.message;
  }
};
document.getElementById("btnConfirmCode").onclick=()=>{
  if(!/^\d{6}$/.test(confirmCode.value)) return codeError.textContent="Entre un code de 6 chiffres.";
  codeError.textContent=""; showAuth("profileScreen");
};
profilePhoto.onchange=()=>{ if(profilePhoto.files[0]) profilePreview.src=URL.createObjectURL(profilePhoto.files[0]); };
document.getElementById("btnProfileNext").onclick=async()=>{
  const file=profilePhoto.files[0];
  if(file && auth.currentUser){
    const img=new Image();
    img.src=URL.createObjectURL(file);
    await img.decode();
    const canvas=document.createElement("canvas");
    canvas.width=200; canvas.height=200;
    canvas.getContext("2d").drawImage(img,0,0,200,200);
    const photo=canvas.toDataURL("image/jpeg",0.7);
    await updateDoc(doc(db,"users",auth.currentUser.uid),{photo:photo});
    localStorage.setItem("profilePhoto",photo);
  }
  showAuth("termsScreen");
};
document.getElementById("btnTermsNext").onclick=()=>{
  if(!acceptTerms.checked) return termsError.textContent="Coche la case pour continuer.";
  termsError.textContent="";
  showAuth("policyScreen");
};
document.getElementById("btnPolicyNext").onclick=()=>{
  if(!acceptPolicy.checked) return policyError.textContent="Coche la case pour continuer.";
  policyError.textContent="";
  if(termsMode==="login"){
    document.getElementById("policyScreen").style.display="none";
  }else{
    localStorage.removeItem("znoir_user"); showAuth("loginScreen");
    alert("Compte créé ! Connecte-toi maintenant.");
  }
};
let firstAuthCheck = true;
onAuthStateChanged(auth, user=>{
  if(!firstAuthCheck) return;
  firstAuthCheck = false;
  if(user){
    ['loginScreen','signupScreen','codeScreen','profileScreen','termsScreen','policyScreen'].forEach(id=>{
      const e = document.getElementById(id);
      if(e) e.style.display = 'none';
    });
  } else {
    showAuth('loginScreen');
  }
});function openEdit(){
  document.getElementById('editOverlay').classList.add('show');
  const savedName = localStorage.getItem('profileName');
  const savedPhoto = localStorage.getItem('profilePhoto');
  if(savedName) document.getElementById('editName').value = savedName;
  if(savedPhoto) document.getElementById('editPreview').src = savedPhoto;
}

function closeEdit(){
  document.getElementById('editOverlay').classList.remove('show');
}
applyProfile();

function saveProfile(){
  const name = document.getElementById('editName').value.trim();
  const photo = document.getElementById('editPreview').src;
  if(name) localStorage.setItem('profileName', name);
  localStorage.setItem('profilePhoto', photo);
  applyProfile();
  closeEdit();
}

function applyProfile(){
  const name = localStorage.getItem('profileName');
  const photo = localStorage.getItem('profilePhoto');
  document.querySelectorAll('.profile-name, .profile-info h2, .user-name').forEach(el=>{
    if(name) el.textContent = name;
  });
document.querySelectorAll('.profile-avatar, .profile-pic, .avatar img, #bigAvatar, #homeAvatar').forEach(el=>{
    if(photo){
      if(el.tagName === 'IMG'){ el.src = photo; }
      else {
        el.textContent = '';
        el.style.backgroundImage = "url(" + photo + ")";
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      }
    }
  });
}

document.getElementById('editFile').addEventListener('change', function(){
  const file = this.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = e => document.getElementById('editPreview').src = e.target.result;
  reader.readAsDataURL(file);
});

document.getElementById('editOverlay').addEventListener('click', function(e){
  if(e.target === this) closeEdit();
});

document.querySelectorAll('button').forEach(btn=>{
  if(btn.textContent.trim() === 'Modifier le profil'){
    btn.addEventListener('click', openEdit);
  }
});

applyProfile();
window.closeEdit = function(){
  document.getElementById('editOverlay').classList.remove('show');
};

window.saveProfile = function(){
  const name = document.getElementById('editName').value.trim();
  const photo = document.getElementById('editPreview').src;

  if(name) localStorage.setItem('profileName', name);
  if(photo) localStorage.setItem('profilePhoto', photo);

  applyProfile();
  closeEdit();
};

document.querySelector('.edit-cancel').addEventListener('click', closeEdit);
document.querySelector('.edit-save').addEventListener('click', saveProfile);
window.applyProfile = function(){
  const name = localStorage.getItem('profileName');
  const photo = localStorage.getItem('profilePhoto');

  if(name){
    document.getElementById('profileName').textContent = name;
    document.getElementById('bigAvatar').textContent = name.charAt(0).toUpperCase();
  }

  if(photo){
    const avatar = document.getElementById('bigAvatar');
    avatar.textContent = '';
    avatar.style.backgroundImage = 'url(' + photo + ')';
    avatar.style.backgroundSize = 'cover';
    avatar.style.backgroundPosition = 'center';
  }
};

window.openEdit = function(){
  document.getElementById('editOverlay').classList.add('show');
  document.getElementById('editName').value =
    localStorage.getItem('profileName') ||
    document.getElementById('profileName').textContent;

  const photo = localStorage.getItem('profilePhoto');
  if(photo) document.getElementById('editPreview').src = photo;
};

applyProfile();
window.applyProfile = function(){
  const name = localStorage.getItem('profileName');
  const photo = localStorage.getItem('profilePhoto');

  if(name){
    document.querySelectorAll('#profileName').forEach(function(el){
      el.textContent = name;
    });
    document.querySelectorAll('#bigAvatar').forEach(function(el){
      el.textContent = name.charAt(0).toUpperCase();
    });
  }

  if(photo){
    document.querySelectorAll('#bigAvatar').forEach(function(el){
      el.textContent = '';
      el.style.backgroundImage = 'url(' + photo + ')';
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
    });
  }
};

applyProfile();
window.editProfile = function(){
  openEdit();
};
document.querySelectorAll('.edit-save').forEach(function(btn){
  btn.addEventListener('click', function(){
    const name = document.getElementById('editName').value.trim();
    const photo = document.getElementById('editPreview').src;

    if(name){
      localStorage.setItem('profileName', name);
      document.querySelectorAll('#profileName').forEach(function(el){
        el.textContent = name;
      });
      document.querySelectorAll('#bigAvatar').forEach(function(el){
        el.textContent = name.charAt(0).toUpperCase();
      });
    }

    if(photo){
      localStorage.setItem('profilePhoto', photo);
    }

    document.getElementById('editOverlay').classList.remove('show');
  });
});
const privacyPage = document.createElement('div');
privacyPage.id = 'privacyPage';
privacyPage.style.cssText = 'position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(430px,100vw);background:#0b141a;z-index:9999;display:none;flex-direction:column;font-family:sans-serif;box-shadow:0 0 0 100vmax #000';
document.body.appendChild(privacyPage);

function privacyHeader(title, backAction){
  return `
    <div style="background:#1f2c34;color:#e9edef;padding:16px;display:flex;align-items:center;gap:18px;font-size:20px">
      <span id="privacyBack" style="cursor:pointer;font-size:24px">←</span>
      <span>🔒</span>
      <b style="font-weight:500">${title}</b>
    </div>`;
}

function showPrivacyMain(){
  privacyPage.innerHTML = privacyHeader('Confidentialité') + `
    <div id="openBlocked" style="padding:18px;color:#e9edef;cursor:pointer;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">🚫&nbsp;&nbsp;Contacts bloqués</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 0 38px">Les personnes que tu as bloquées</div>
    </div>
    <div id="openCalls" style="padding:18px;color:#e9edef;cursor:pointer;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">📞&nbsp;&nbsp;Appels</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 0 38px">Mode silencieux : ${localStorage.getItem('silentCalls') === 'on' ? 'Activé' : 'Désactivé'}</div>
    </div>`;

  document.getElementById('privacyBack').onclick = function(){
    privacyPage.style.display = 'none';
  };
  document.getElementById('openBlocked').onclick = showBlocked;
  document.getElementById('openCalls').onclick = showCalls;
}

function showBlocked(){
  let blocked = JSON.parse(localStorage.getItem('blockedContacts') || '[]');

  let list = blocked.length === 0
    ? '<p style="color:#8696a0;text-align:center;margin-top:60px">Aucun contact bloqué</p>'
    : blocked.map(function(name, i){
        return `
          <div style="display:flex;align-items:center;gap:14px;padding:14px 18px;color:#e9edef;border-bottom:1px solid #1f2c34">
            <div style="width:46px;height:46px;border-radius:50%;background:#00a884;display:flex;align-items:center;justify-content:center;font-size:20px">${name.charAt(0).toUpperCase()}</div>
            <span style="flex:1;font-size:17px">${name}</span>
            <button data-unblock="${i}" style="background:none;border:1px solid #00a884;color:#00a884;padding:8px 14px;border-radius:20px;cursor:pointer">Débloquer</button>
          </div>`;
      }).join('');

  privacyPage.innerHTML = privacyHeader('Contacts bloqués') + list;

  document.getElementById('privacyBack').onclick = showPrivacyMain;

  document.querySelectorAll('[data-unblock]').forEach(function(btn){
    btn.onclick = function(){
      blocked.splice(Number(btn.dataset.unblock), 1);
      localStorage.setItem('blockedContacts', JSON.stringify(blocked));
      showBlocked();
    };
  });
}

function showCalls(){
  const isOn = localStorage.getItem('silentCalls') === 'on';

  privacyPage.innerHTML = privacyHeader('Appels') + `
    <div id="silentRow" style="padding:18px;color:#e9edef;cursor:pointer;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">🔕&nbsp;&nbsp;Mode silencieux</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 0 38px">${isOn ? 'Activé' : 'Désactivé'}</div>
    </div>
    <div id="silentButtons" style="display:none;padding:18px;gap:12px">
      <button id="silentOn" style="flex:1;padding:13px;border:none;border-radius:24px;background:#00a884;color:#fff;font-size:16px;cursor:pointer">Activer</button>
      <button id="silentOff" style="flex:1;padding:13px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;font-size:16px;cursor:pointer">Désactiver</button>
    </div>`;

  document.getElementById('privacyBack').onclick = showPrivacyMain;

  document.getElementById('silentRow').onclick = function(){
    document.getElementById('silentButtons').style.display = 'flex';
  };
  document.getElementById('silentOn').onclick = function(){
    localStorage.setItem('silentCalls', 'on');
    showCalls();
  };
  document.getElementById('silentOff').onclick = function(){
    localStorage.setItem('silentCalls', 'off');
    showCalls();
  };
}

document.querySelectorAll('*').forEach(function(el){
  if(el.children.length === 0 && el.textContent.trim() === 'Confidentialité' && !privacyPage.contains(el)){
    el.style.cursor = 'pointer';
    el.addEventListener('click', function(){
      showPrivacyMain();
      privacyPage.style.display = 'flex';
    });
  }
});
const appearancePage = document.createElement('div');
appearancePage.style.cssText = 'position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(430px,100vw);background:#0b141a;z-index:9999;display:none;flex-direction:column;font-family:sans-serif;box-shadow:0 0 0 100vmax #000';
document.body.appendChild(appearancePage);

function showAppearance(){
  const theme = localStorage.getItem('theme') || 'sombre';
  const size = localStorage.getItem('fontSize') || 'Moyen';
  const bg = localStorage.getItem('chatBg') || 'Défaut';

  appearancePage.innerHTML = `
    <div style="background:#1f2c34;color:#e9edef;padding:16px;display:flex;align-items:center;gap:18px;font-size:20px">
      <span id="appearanceBack" style="cursor:pointer;font-size:24px">←</span>
      <span>🎨</span><b style="font-weight:500">Apparence</b>
    </div>

    <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">🌙&nbsp;&nbsp;Thème</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${theme === 'clair' ? 'Clair' : 'Sombre'}</div>
      <div style="display:flex;gap:12px;margin-left:38px">
        <button id="themeDark" style="flex:1;padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer">Sombre</button>
        <button id="themeLight" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:#fff;color:#111;cursor:pointer">Clair</button>
      </div>
    </div>

    <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">🖼️&nbsp;&nbsp;Fond d'écran</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${bg}</div>
      <div style="display:flex;gap:14px;margin-left:38px">
        <span data-bg="#0b141a" data-name="Défaut" style="width:42px;height:42px;border-radius:50%;background:#0b141a;border:2px solid #8696a0;cursor:pointer"></span>
        <span data-bg="#075e54" data-name="Vert" style="width:42px;height:42px;border-radius:50%;background:#075e54;cursor:pointer"></span>
        <span data-bg="#1b2a4a" data-name="Bleu" style="width:42px;height:42px;border-radius:50%;background:#1b2a4a;cursor:pointer"></span>
        <span data-bg="#4a1b2a" data-name="Rouge" style="width:42px;height:42px;border-radius:50%;background:#4a1b2a;cursor:pointer"></span>
        <span data-bg="#ece5dd" data-name="Beige" style="width:42px;height:42px;border-radius:50%;background:#ece5dd;cursor:pointer"></span>
      </div>
    </div>

    <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">🔤&nbsp;&nbsp;Taille du texte</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${size}</div>
      <div style="display:flex;gap:12px;margin-left:38px">
        <button data-size="Petit" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Petit</button>
        <button data-size="Moyen" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Moyen</button>
        <button data-size="Grand" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Grand</button>
      </div>
    </div>`;

  document.getElementById('appearanceBack').onclick = function(){
    appearancePage.style.display = 'none';
  };
  document.getElementById('themeDark').onclick = function(){
    localStorage.setItem('theme','sombre');
    document.body.style.filter = '';
    showAppearance();
  };
  document.getElementById('themeLight').onclick = function(){
    localStorage.setItem('theme','clair');
    document.body.style.filter = 'invert(1) hue-rotate(180deg)';
    showAppearance();
  };
  document.querySelectorAll('[data-bg]').forEach(function(el){
    el.onclick = function(){
      localStorage.setItem('chatBg', el.dataset.name);
      localStorage.setItem('chatBgColor', el.dataset.bg);
      document.body.style.background = el.dataset.bg;
      showAppearance();
    };
  });
  document.querySelectorAll('[data-size]').forEach(function(el){
    el.onclick = function(){
      localStorage.setItem('fontSize', el.dataset.size);
      document.body.style.fontSize = el.dataset.size === 'Petit' ? '14px' : el.dataset.size === 'Grand' ? '19px' : '16px';
      showAppearance();
    };
  });
}
const notifPage = document.createElement('div');
notifPage.style.cssText = 'position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(430px,100vw);background:#0b141a;z-index:9999;display:none;flex-direction:column;font-family:sans-serif;box-shadow:0 0 0 100vmax #000';
document.body.appendChild(notifPage);

function notifRow(icon, title, key){
  const on = localStorage.getItem(key) !== 'off';
  return `
    <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">${icon}&nbsp;&nbsp;${title}</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${on ? 'Activé' : 'Désactivé'}</div>
      <div style="display:flex;gap:12px;margin-left:38px">
        <button data-on="${key}" style="flex:1;padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer">Activer</button>
        <button data-off="${key}" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Désactiver</button>
      </div>
    </div>`;
}

function toneRow(icon, title, key){
  const tone = localStorage.getItem(key) || 'Défaut';
  return `
    <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">${icon}&nbsp;&nbsp;${title}</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${tone}</div>
      <div style="display:flex;gap:10px;margin-left:38px">
        <button data-tone="${key}" data-value="Défaut" style="flex:1;padding:11px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Défaut</button>
        <button data-tone="${key}" data-value="Ding" style="flex:1;padding:11px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Ding</button>
        <button data-tone="${key}" data-value="Pop" style="flex:1;padding:11px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Pop</button>
        <button data-tone="${key}" data-value="Aucun" style="flex:1;padding:11px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Aucun</button>
      </div>
    </div>`;
}

function showNotifications(){
  notifPage.innerHTML = `
    <div style="background:#1f2c34;color:#e9edef;padding:16px;display:flex;align-items:center;gap:18px;font-size:20px">
      <span id="notifBack" style="cursor:pointer;font-size:24px">←</span>
      <span>🔔</span><b style="font-weight:500">Notifications</b>
    </div>
    <div style="overflow-y:auto">
      ${notifRow('🔊','Sons de conversation','notifSounds')}
      ${toneRow('🎵','Tonalité des messages','msgTone')}
      ${notifRow('📳','Vibreur','notifVibrate')}
      ${toneRow('📞','Tonalité des appels','callTone')}
    </div>`;

  document.getElementById('notifBack').onclick = function(){
    notifPage.style.display = 'none';
  };
  document.querySelectorAll('[data-on]').forEach(function(btn){
    btn.onclick = function(){
      localStorage.setItem(btn.dataset.on, 'on');
      if(btn.dataset.on === 'notifVibrate' && navigator.vibrate) navigator.vibrate(200);
      showNotifications();
    };
  });
  document.querySelectorAll('[data-off]').forEach(function(btn){
    btn.onclick = function(){
      localStorage.setItem(btn.dataset.off, 'off');
      showNotifications();
    };
  });
  document.querySelectorAll('[data-tone]').forEach(function(btn){
    btn.onclick = function(){
      localStorage.setItem(btn.dataset.tone, btn.dataset.value);
      showNotifications();
    };
  });
}
const accessPage = document.createElement('div');
accessPage.style.cssText = 'position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(430px,100vw);background:#0b141a;z-index:9999;display:none;flex-direction:column;font-family:sans-serif;box-shadow:0 0 0 100vmax #000';
document.body.appendChild(accessPage);

function accessRow(icon, title, key){
  const on = localStorage.getItem(key) === 'on';
  return `
    <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
      <div style="font-size:17px">${icon}&nbsp;&nbsp;${title}</div>
      <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${on ? 'Activé' : 'Désactivé'}</div>
      <div style="display:flex;gap:12px;margin-left:38px">
        <button data-access-on="${key}" style="flex:1;padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer">Activer</button>
        <button data-access-off="${key}" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Désactiver</button>
      </div>
    </div>`;
}

function applyAccessibility(){
  document.body.style.fontWeight =
    localStorage.getItem('accessBold') === 'on' ? 'bold' : '';

  let style = document.getElementById('accessStyle');
  if(!style){
    style = document.createElement('style');
    style.id = 'accessStyle';
    document.head.appendChild(style);
  }
  style.textContent =
    (localStorage.getItem('accessContrast') === 'on'
      ? 'body{filter:contrast(1.4)}' : '') +
    (localStorage.getItem('accessMotion') === 'on'
      ? '*{animation:none !important;transition:none !important}' : '');
}

function showAccessibility(){
  accessPage.innerHTML = `
    <div style="background:#1f2c34;color:#e9edef;padding:16px;display:flex;align-items:center;gap:18px;font-size:20px">
      <span id="accessBack" style="cursor:pointer;font-size:24px">←</span>
      <span>♿</span><b style="font-weight:500">Accessibilité</b>
    </div>
    <div style="overflow-y:auto">
      ${accessRow('🅱️','Texte en gras','accessBold')}
      ${accessRow('◐','Contraste élevé','accessContrast')}
      ${accessRow('🐢','Réduire les animations','accessMotion')}
      ${accessRow('🎙️','Transcription des messages vocaux','accessTranscript')}
    </div>`;

  document.getElementById('accessBack').onclick = function(){
    accessPage.style.display = 'none';
  };
  document.querySelectorAll('[data-access-on]').forEach(function(btn){
    btn.onclick = function(){
      localStorage.setItem(btn.dataset.accessOn, 'on');
      applyAccessibility();
      showAccessibility();
    };
  });
  document.querySelectorAll('[data-access-off]').forEach(function(btn){
    btn.onclick = function(){
      localStorage.setItem(btn.dataset.accessOff, 'off');
      applyAccessibility();
      showAccessibility();
    };
  });
}

applyAccessibility();
const updatePage = document.createElement('div');
updatePage.style.cssText = 'position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(430px,100vw);background:#0b141a;z-index:9999;display:none;flex-direction:column;font-family:sans-serif;box-shadow:0 0 0 100vmax #000';
document.body.appendChild(updatePage);

function showUpdates(status){
  const auto = localStorage.getItem('autoUpdate') !== 'off';
  const last = localStorage.getItem('lastCheck') || 'Jamais';
  updatePage.innerHTML = `
    <div style="background:#1f2c34;color:#e9edef;padding:16px;display:flex;align-items:center;gap:18px;font-size:20px">
      <span id="updateBack" style="cursor:pointer;font-size:24px">←</span>
      <span>🔄</span><b style="font-weight:500">Mises à jour</b>
    </div>
    <div style="overflow-y:auto">
      <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
        <div style="font-size:17px">ℹ️&nbsp;&nbsp;Version actuelle</div>
        <div style="color:#8696a0;font-size:14px;margin:4px 0 0 38px">1.0.0</div>
      </div>
      <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
        <div style="font-size:17px">🔍&nbsp;&nbsp;Rechercher des mises à jour</div>
        <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${status || 'Appuie pour vérifier'}</div>
        <button id="checkUpdate" style="margin-left:38px;width:calc(100% - 38px);padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer;font-size:15px">Vérifier</button>
      </div>
      <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
        <div style="font-size:17px">⬇️&nbsp;&nbsp;Mises à jour automatiques</div>
        <div style="color:#8696a0;font-size:14px;margin:4px 0 12px 38px">${auto ? 'Activé' : 'Désactivé'}</div>
        <div style="display:flex;gap:12px;margin-left:38px">
          <button id="autoOn" style="flex:1;padding:12px;border:none;border-radius:24px;background:#00a884;color:#fff;cursor:pointer">Activer</button>
          <button id="autoOff" style="flex:1;padding:12px;border:1px solid #8696a0;border-radius:24px;background:none;color:#e9edef;cursor:pointer">Désactiver</button>
        </div>
      </div>
      <div style="padding:18px;color:#e9edef;border-bottom:1px solid #1f2c34">
        <div style="font-size:17px">🕐&nbsp;&nbsp;Dernière vérification</div>
        <div style="color:#8696a0;font-size:14px;margin:4px 0 0 38px">${last}</div>
      </div>
    </div>`;

  document.getElementById('updateBack').onclick = function(){
    updatePage.style.display = 'none';
  };
  document.getElementById('checkUpdate').onclick = function(){
    showUpdates('Recherche en cours...');
    setTimeout(function(){
      localStorage.setItem('lastCheck', new Date().toLocaleString());
      showUpdates('✅ Vous êtes à jour');
    }, 1500);
  };
  document.getElementById('autoOn').onclick = function(){
    localStorage.setItem('autoUpdate', 'on');
    showUpdates();
  };
  document.getElementById('autoOff').onclick = function(){
    localStorage.setItem('autoUpdate', 'off');
    showUpdates();
  };
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}
window.addMessage = function () {
  let ecran = document.getElementById("rechercheAmi");
  if (!ecran) {
    ecran = document.createElement("div");
    ecran.id = "rechercheAmi";
    ecran.style.cssText = "position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;box-sizing:border-boxbackground:#0b0b0f;color:#fff;z-index:9999;padding:16px;font-family:sans-serif";
    ecran.innerHTML = `
      <button id="fermerRecherche" style="background:none;border:none;color:#fff;font-size:22px">←</button>
      <h3>Nouvelle discussion</h3>
      <input id="champRecherche" placeholder="Rechercher un nom ZNoir..."
        style="width:100%;padding:12px;border-radius:12px;border:none;background:#1c1c22;color:#fff;box-sizing:border-box">
      <div id="resultatsRecherche" style="margin-top:16px"></div>`;
    document.body.appendChild(ecran);

    document.getElementById("fermerRecherche").onclick = () => ecran.style.display = "none";

    document.getElementById("champRecherche").addEventListener("input", async (e) => {
      const terme = e.target.value.trim().toLowerCase();
      const zone = document.getElementById("resultatsRecherche");
      if (terme.length < 2) { zone.innerHTML = ""; return; }

      const q = query(collection(db, "users"),
        where("username", ">=", terme),
        where("username", "<=", terme + "\uf8ff"));
      const snap = await getDocs(q);

      zone.innerHTML = snap.empty ? "<p>Aucun compte trouvé</p>" : "";
      snap.forEach((docu) => {
        const u = docu.data();
        const ligne = document.createElement("div");
        ligne.textContent = u.username;
        ligne.style.cssText = "padding:14px;margin:8px 0;border-radius:12px;background:#1c1c22;cursor:pointer";
        ligne.onclick = () => alert("Ouvrir la discussion avec " + u.username);
        zone.appendChild(ligne);
      });
    });
  }
  ecran.style.display = "block";
  document.getElementById("champRecherche").focus();
};
window.login = login;