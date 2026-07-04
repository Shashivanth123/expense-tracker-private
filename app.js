import { auth, googleProvider, db } from "./firebase-config.js";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const CATEGORY_COLORS = {
  Food: "#ff6b6b",
  Transport: "#4ecdc4",
  Shopping: "#ffd93d",
  Bills: "#6c5ce7",
  Entertainment: "#ff9f43",
  Health: "#1dd1a1",
  Other: "#a29bfe",
};

let currentUser = null;
let expenses = []; // local cache of the current user's expenses
let unsubscribeExpenses = null;
let activeRange = "day";
let trendChart = null;
let categoryChart = null;

// ---------- DOM ----------
const loginScreen = document.getElementById("login-screen");
const appEl = document.getElementById("app");
const googleBtn = document.getElementById("google-signin-btn");
const logoutBtn = document.getElementById("logout-btn");
const userPhoto = document.getElementById("user-photo");
const userName = document.getElementById("user-name");
const expenseForm = document.getElementById("expense-form");
const dateInput = document.getElementById("date");
const expenseTbody = document.getElementById("expense-tbody");
const emptyState = document.getElementById("empty-state");
const rangeTabs = document.getElementById("range-tabs");

dateInput.valueAsDate = new Date();

// ---------- Auth ----------
googleBtn.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    console.error(err);
    alert("Sign-in failed: " + err.message);
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (unsubscribeExpenses) {
    unsubscribeExpenses();
    unsubscribeExpenses = null;
  }

  if (user) {
    loginScreen.classList.add("hidden");
    appEl.classList.remove("hidden");
    userPhoto.src = user.photoURL || "";
    userName.textContent = user.displayName || user.email;
    subscribeToExpenses(user.uid);
  } else {
    appEl.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    expenses = [];
  }
});

// ---------- Firestore ----------
function subscribeToExpenses(uid) {
  const q = query(
    collection(db, "expenses"),
    where("uid", "==", uid),
    orderBy("date", "desc")
  );

  unsubscribeExpenses = onSnapshot(q, (snapshot) => {
    expenses = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderAll();
  }, (err) => {
    console.error("Failed to load expenses:", err);
  });
}

expenseForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const amount = parseFloat(document.getElementById("amount").value);
  const category = document.getElementById("category").value;
  const dateVal = document.getElementById("date").value; // yyyy-mm-dd
  const note = document.getElementById("note").value.trim();

  if (!amount || amount <= 0 || !dateVal) return;

  try {
    await addDoc(collection(db, "expenses"), {
      uid: currentUser.uid,
      amount,
      category,
      note,
      date: dateVal, // stored as ISO date string (yyyy-mm-dd) for easy grouping
      createdAt: serverTimestamp(),
    });
    expenseForm.reset();
    dateInput.valueAsDate = new Date();
  } catch (err) {
    console.error(err);
    alert("Could not add expense: " + err.message);
  }
});

async function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;
  try {
    await deleteDoc(doc(db, "expenses", id));
  } catch (err) {
    console.error(err);
    alert("Could not delete expense: " + err.message);
  }
}

// ---------- Range tabs ----------
rangeTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  activeRange = btn.dataset.range;
  [...rangeTabs.children].forEach((c) => c.classList.remove("active"));
  btn.classList.add("active");
  renderTrendChart();
});

// ---------- Rendering ----------
function renderAll() {
  renderSummary();
  renderTable();
  renderTrendChart();
  renderCategoryChart();
}

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function startOfWeek(d) {
  const date = new Date(d);
  const day = (date.getDay() + 6) % 7; // Monday = 0
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
}

function renderSummary() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = startOfWeek(today);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  let sumToday = 0, sumWeek = 0, sumMonth = 0, sumTotal = 0;

  for (const exp of expenses) {
    const d = parseLocalDate(exp.date);
    sumTotal += exp.amount;
    if (d.getTime() === today.getTime()) sumToday += exp.amount;
    if (d >= weekStart) sumWeek += exp.amount;
    if (d >= monthStart) sumMonth += exp.amount;
  }

  document.getElementById("sum-today").textContent = formatCurrency(sumToday);
  document.getElementById("sum-week").textContent = formatCurrency(sumWeek);
  document.getElementById("sum-month").textContent = formatCurrency(sumMonth);
  document.getElementById("sum-total").textContent = formatCurrency(sumTotal);
}

function formatCurrency(n) {
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function renderTable() {
  expenseTbody.innerHTML = "";
  if (expenses.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  for (const exp of expenses) {
    const tr = document.createElement("tr");
    const color = CATEGORY_COLORS[exp.category] || "#95a5a6";
    tr.innerHTML = `
      <td>${parseLocalDate(exp.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
      <td><span class="cat-chip" style="background:${color}">${escapeHtml(exp.category)}</span></td>
      <td>${escapeHtml(exp.note || "-")}</td>
      <td class="amount-cell">${formatCurrency(exp.amount)}</td>
      <td><button class="delete-btn" data-id="${exp.id}" title="Delete">×</button></td>
    `;
    expenseTbody.appendChild(tr);
  }

  expenseTbody.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => deleteExpense(btn.dataset.id));
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Trend chart (day / week / month) ----------
function renderTrendChart() {
  const ctx = document.getElementById("trend-chart");
  let labels = [];
  let data = [];

  if (activeRange === "day") {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push(d);
    }
    labels = days.map((d) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }));
    data = days.map((d) => sumForDay(d));
  } else if (activeRange === "week") {
    const weeks = [];
    const thisWeekStart = startOfWeek(new Date());
    for (let i = 7; i >= 0; i--) {
      const ws = new Date(thisWeekStart);
      ws.setDate(ws.getDate() - i * 7);
      weeks.push(ws);
    }
    labels = weeks.map((ws) => `Wk of ${ws.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`);
    data = weeks.map((ws) => sumForWeek(ws));
  } else {
    const months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    }
    labels = months.map((m) => m.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }));
    data = months.map((m) => sumForMonth(m));
  }

  if (trendChart) trendChart.destroy();
  trendChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Spending",
          data,
          backgroundColor: labels.map((_, i) => gradientColor(i, labels.length)),
          borderRadius: 8,
          maxBarThickness: 40,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => formatCurrency(ctx.parsed.y),
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: (v) => "₹" + v },
        },
      },
    },
  });
}

function gradientColor(i, total) {
  const palette = ["#ff6b6b", "#ff9f43", "#ffd93d", "#1dd1a1", "#4ecdc4", "#4facfe", "#6c5ce7", "#a29bfe"];
  return palette[i % palette.length];
}

function sumForDay(day) {
  return expenses
    .filter((e) => sameDay(parseLocalDate(e.date), day))
    .reduce((s, e) => s + e.amount, 0);
}

function sumForWeek(weekStart) {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  return expenses
    .filter((e) => {
      const d = parseLocalDate(e.date);
      return d >= weekStart && d < weekEnd;
    })
    .reduce((s, e) => s + e.amount, 0);
}

function sumForMonth(monthStart) {
  return expenses
    .filter((e) => {
      const d = parseLocalDate(e.date);
      return d.getFullYear() === monthStart.getFullYear() && d.getMonth() === monthStart.getMonth();
    })
    .reduce((s, e) => s + e.amount, 0);
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// ---------- Category breakdown chart (current month) ----------
function renderCategoryChart() {
  const ctx = document.getElementById("category-chart");
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const totalsByCategory = {};
  for (const exp of expenses) {
    const d = parseLocalDate(exp.date);
    if (d.getFullYear() === monthStart.getFullYear() && d.getMonth() === monthStart.getMonth()) {
      totalsByCategory[exp.category] = (totalsByCategory[exp.category] || 0) + exp.amount;
    }
  }

  const labels = Object.keys(totalsByCategory);
  const data = labels.map((l) => totalsByCategory[l]);
  const colors = labels.map((l) => CATEGORY_COLORS[l] || "#95a5a6");

  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels.length ? labels : ["No data"],
      datasets: [
        {
          data: data.length ? data : [1],
          backgroundColor: labels.length ? colors : ["#e0e0e0"],
          borderWidth: 2,
          borderColor: "#fff",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom", labels: { boxWidth: 12, padding: 14 } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.label}: ${formatCurrency(ctx.parsed)}`,
          },
        },
      },
    },
  });
}
