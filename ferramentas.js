// Botão flutuante com o bloco de notas e a calculadora.
// As notas são as mesmas do Meu Financeiro: se você já entrou no Financeiro neste aparelho,
// o Jarvis usa a mesma conta e sincroniza com a nuvem; senão, ficam salvas só neste aparelho.
import { iniciarFlutuantes, sincronizarNotas } from "./flutuante.js";

const firebaseConfig = {
  apiKey: "AIzaSyBmFTUgIvcMGA9A4B5Py6Rw3SIO7F9E2w0",
  authDomain: "financas-gabriel-carvalho.firebaseapp.com",
  projectId: "financas-gabriel-carvalho",
  storageBucket: "financas-gabriel-carvalho.firebasestorage.app",
  messagingSenderId: "986463923028",
  appId: "1:986463923028:web:741ca828cfba9bba4bf6c1"
};
const FB = "https://www.gstatic.com/firebasejs/10.14.1/";

// ---------- Botão flutuante ----------
const caixa = document.createElement("div");
caixa.className = "ferr";
caixa.innerHTML = `
  <button type="button" class="ferr-bt" aria-expanded="false" aria-label="Ferramentas" title="Lançar, notas e calculadora">+</button>
  <button type="button" class="ferr-op ferr-lz" aria-label="Lançar rápido" title="Lançar rápido">💸</button>
  <button type="button" class="ferr-op" data-w="calc" aria-label="Calculadora" title="Calculadora">🧮</button>
  <button type="button" class="ferr-op" data-w="notas" aria-label="Bloco de notas" title="Bloco de notas">📝</button>`;
document.body.append(caixa);
const bt = caixa.querySelector(".ferr-bt");
// Lançamento rápido: o pop-up só é carregado no primeiro toque
caixa.querySelector(".ferr-lz").addEventListener("click", async () => {
  caixa.classList.remove("aberto"); bt.setAttribute("aria-expanded", false);
  (await import("./lancar.js")).abrirLancar();
});
// Card de últimos lançamentos rápidos na aba Painéis
import("./lancar.js").then(m => m.iniciarHistorico()).catch(() => {});
bt.addEventListener("click", () => {
  const aberto = caixa.classList.toggle("aberto");
  bt.setAttribute("aria-expanded", aberto);
});

// ---------- Notas na nuvem (conta do Meu Financeiro) ----------
async function conectar() {
  try {
    const [app, A, F] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]);
    const a = app.initializeApp(firebaseConfig);
    const auth = A.getAuth(a), db = F.getFirestore(a);
    let parar = null, primeira = true;
    // Conta usada pelo Jarvis (a mesma do Meu Financeiro): a aba Configuração mostra e permite entrar com Google
    window.jarvisConta = {
      user: null, pronto: false,
      async entrarGoogle() {
        const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
        try { await A.signInWithPopup(auth, p); }
        catch (e) {
          if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
          if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") return A.signInWithRedirect(auth, p);
          throw e;
        }
      },
      entrarEmail: (email, senha) => A.signInWithEmailAndPassword(auth, email, senha),
      recuperarSenha: email => A.sendPasswordResetEmail(auth, email),
      sair: () => A.signOut(auth)
    };
    A.onAuthStateChanged(auth, u => {
      const antes = window.jarvisConta.user?.uid;
      window.jarvisConta.user = u ? { uid: u.uid, email: u.email, nome: u.displayName, foto: u.photoURL, google: u.providerData.some(p => p.providerId === "google.com") } : null;
      window.jarvisConta.pronto = true;
      dispatchEvent(new Event("jarvis:conta"));
      // Entrou ou saiu agora: recarrega para os painéis e cards usarem a conta nova
      if (!primeira && antes !== u?.uid) setTimeout(() => location.reload(), 400);
      primeira = false;
      if (parar) { parar(); parar = null; }
      if (!u) { iniciarFlutuantes({}); return; }
      const ref = F.doc(db, "users", u.uid, "config", "notas");
      iniciarFlutuantes({ gravar: o => F.setDoc(ref, o) });
      parar = F.onSnapshot(ref, s => sincronizarNotas(s.exists() ? s.data() : null, true), () => {});
    });
  } catch (e) { /* sem internet: segue só com as notas deste aparelho */ }
}

// Mostra as ferramentas na hora (modo local) e liga a nuvem em seguida
iniciarFlutuantes({});
conectar();
