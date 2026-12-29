import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

const CURRENCY = "₹";








const firebaseConfig = {
  apiKey: "AIzaSyAQVAHonXvV4Xyf5otzSK7uyitWh5AcfZY",
  authDomain: "split-expense-utility.firebaseapp.com",
  projectId: "split-expense-utility",
  storageBucket: "split-expense-utility.firebasestorage.app",
  messagingSenderId: "110658254832",
  appId: "1:110658254832:web:46cfd2f908b1c80c450f35"
};
const db = getFirestore(initializeApp(firebaseConfig));
const groupRef = doc(db, "groups", "demo");
let data = { members: [], expenses: [] };

document.querySelector("main").inert = true;

onSnapshot(groupRef, (snap) => {
  if (snap.metadata.fromCache && !snap.exists()) return;
  data = snap.data() || { members: [], expenses: [] };
  document.querySelector("main").inert = false;
  render();
}, (err) => alert("Database error: " + err.message));

const $ = (id) => document.getElementById(id);
const money = (n) => CURRENCY + (n / 100).toFixed(2);

function save() {
  setDoc(groupRef, data).catch((err) => alert("Not saved: " + err.message));
}

// Add one line of text to a list (textContent keeps user input safe)
function addItem(list, left, right = "", className = "") {
  const li = document.createElement("li");
  const a = document.createElement("span");
  const b = document.createElement("span");
  a.textContent = left;
  b.textContent = right;
  b.className = className;
  li.append(a, b);
  $(list).append(li);
  return li;
}

// Positive balance = should receive money, negative = owes money
function getBalances() {
  const bal = {};
  data.members.forEach((m) => (bal[m] = 0));
  data.expenses.forEach((e) => {
    bal[e.paidBy] += e.amount;
    const share = Math.floor(e.amount / e.split.length);
    let extra = e.amount - share * e.split.length; // leftover paise
    e.split.forEach((m) => {
      bal[m] -= share + (extra > 0 ? 1 : 0);
      extra--;
    });
  });
  return bal;
}

// Match people who owe with people who should receive
function getSettlements(bal) {
  const owe = [], get = [], result = [];
  for (const [name, v] of Object.entries(bal)) {
    if (v < 0) owe.push({ name, v: -v });
    if (v > 0) get.push({ name, v });
  }
  let i = 0, j = 0;
  while (i < owe.length && j < get.length) {
    const pay = Math.min(owe[i].v, get[j].v);
    result.push({ text: `${owe[i].name} pays ${get[j].name}`, amount: pay });
    owe[i].v -= pay;
    get[j].v -= pay;
    if (owe[i].v === 0) i++;
    if (get[j].v === 0) j++;
  }
  return result;
}

// Redraw the whole page from the data
function render() {
  ["members", "paidBy", "splitList", "expenses", "balances", "settlements"]
    .forEach((id) => ($(id).innerHTML = ""));

  data.members.forEach((m) => {
    addItem("members", m);
    $("paidBy").add(new Option(m, m));
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = m;
    box.checked = true;
    label.append(box, " " + m);
    $("splitList").append(label);
  });

  data.expenses.forEach((e, index) => {
    const li = addItem("expenses", `${e.title}, paid by ${e.paidBy}`, money(e.amount));
    const del = document.createElement("button");
    del.textContent = "Delete";
    del.onclick = () => { data.expenses.splice(index, 1); save(); };
    li.append(del);
  });
  if (!data.expenses.length) addItem("expenses", "No expenses yet. Add members first.");

  const bal = getBalances();
  for (const [name, v] of Object.entries(bal)) {
    addItem("balances", name, (v > 0 ? "+" : v < 0 ? "-" : "") + money(Math.abs(v)),
      v > 0 ? "positive" : v < 0 ? "negative" : "");
  }
  const moves = getSettlements(bal);
  moves.forEach((s) => addItem("settlements", s.text, money(s.amount)));
  if (!moves.length) addItem("settlements", "Everyone is settled.");
}

$("memberForm").onsubmit = (event) => {
  event.preventDefault();
  const name = $("memberName").value.trim();
  if (name && !data.members.includes(name)) {
    data.members.push(name);
    save();
  }
  $("memberName").value = "";
};

$("expenseForm").onsubmit = (event) => {
  event.preventDefault();
  const split = [...document.querySelectorAll("#splitList input:checked")].map((b) => b.value);
  const amount = Math.round(Number($("amount").value) * 100);
  if (!data.members.length) return ($("error").textContent = "Add a member first.");
  if (!split.length) return ($("error").textContent = "Choose at least one person.");
  data.expenses.push({ title: $("title").value.trim(), amount, paidBy: $("paidBy").value, split });
  $("error").textContent = "";
  event.target.reset();
  save();
};

// Two clicks needed, so data is not erased by mistake
let confirmReset = false;
$("reset").onclick = () => {
  confirmReset = !confirmReset;
  if (!confirmReset) { data = { members: [], expenses: [] }; save(); }
  $("reset").textContent = confirmReset ? "Click again to clear" : "Clear all data";
};

