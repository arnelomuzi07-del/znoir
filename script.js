const $ = id => document.getElementById(id);
const show = id => {
  ["loginScreen","saveScreen","signupScreen","termsScreen","privacyScreen","homePage"]
    .forEach(s => $(s).classList.toggle("hidden", s !== id));
};

const goSave = (name, email) => {
  $("saveName").textContent = name;
  $("saveEmail").textContent = email;
  $("saveAvatar").textContent = name[0].toUpperCase();
  show("saveScreen");
};

$("loginBtn").onclick = () => {
  const email = $("email").value.trim();
  if (!email.endsWith("@gmail.com")) return alert("Entre une adresse Gmail valide");
  if (!$("password").value) return alert("Entre ton mot de passe");
  goSave(email.split("@")[0], email);
};

$("registerLink").onclick = e => { e.preventDefault(); show("signupScreen"); };
$("backLogin").onclick = e => { e.preventDefault(); show("loginScreen"); };
$("openTerms").onclick = e => { e.preventDefault(); show("termsScreen"); };
$("openPrivacy").onclick = e => { e.preventDefault(); show("privacyScreen"); };
document.querySelectorAll(".backLegal").forEach(b => b.onclick = () => show("signupScreen"));

$("signupBtn").onclick = () => {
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
    return alert("Mot de passe : 8 caractères minimum, avec lettres, chiffres et un symbole");  goSave(name, email);
};

$("saveBtn").onclick = () => { localStorage.setItem("znoirSaved","1"); show("homePage"); };
$("skipBtn").onclick = () => show("homePage");
document.querySelectorAll(".eye").forEach(e => e.onclick = () => {
  const input = $(e.dataset.target);
  input.type = input.type === "password" ? "text" : "password";
  e.textContent = input.type === "password" ? "👁" : "🙈";
});
document.querySelectorAll(".eye").forEach(e => e.onclick = () => {
  const input = $(e.dataset.target);
  input.type = input.type === "password" ? "text" : "password";
  e.textContent = input.type === "password" ? "👁" : "🙈";
});
document.querySelectorAll(".chat").forEach(c => {
  c.onclick = () => {
    const name = c.querySelector("b,strong,h3")?.textContent || "Amie";
    $("chatName").textContent = name;
    $("messages").innerHTML = "";
    $("chatScreen").classList.remove("hidden");
  };
});

$("backBtn").onclick = () => $("chatScreen").classList.add("hidden");

function sendMsg(){
  const text = $("msgInput").value.trim();
  if (!text) return;
  const div = document.createElement("div");
  div.className = "bubble me";
  div.textContent = text;
  $("messages").appendChild(div);
  $("msgInput").value = "";
  $("messages").scrollTop = $("messages").scrollHeight;
}
$("sendBtn").onclick = sendMsg;
$("msgInput").onkeydown = e => { if (e.key === "Enter") sendMsg(); };