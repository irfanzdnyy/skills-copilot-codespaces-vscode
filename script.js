const STORAGE_KEY = "businessCashflowTransactions";

const formatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 2,
});

const form = document.getElementById("transaction-form");
const idInput = document.getElementById("transaction-id");
const dateInput = document.getElementById("date");
const descriptionInput = document.getElementById("description");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const amountInput = document.getElementById("amount");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit");

const searchInput = document.getElementById("search");
const monthFilterInput = document.getElementById("month-filter");
const typeFilterInput = document.getElementById("type-filter");
const exportBtn = document.getElementById("export-btn");
const resetBtn = document.getElementById("reset-btn");

const totalIncomeEl = document.getElementById("total-income");
const totalExpenseEl = document.getElementById("total-expense");
const netCashflowEl = document.getElementById("net-cashflow");
const transactionsBody = document.getElementById("transactions-body");
const categorySummaryEl = document.getElementById("category-summary");

let transactions = loadTransactions();

function generateId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatCurrency(amount) {
  return formatter.format(amount);
}

function getFilteredTransactions() {
  const search = searchInput.value.trim().toLowerCase();
  const month = monthFilterInput.value;
  const type = typeFilterInput.value;

  return transactions.filter((tx) => {
    const matchesSearch =
      !search ||
      tx.description.toLowerCase().includes(search) ||
      tx.category.toLowerCase().includes(search);
    const matchesMonth = !month || tx.date.startsWith(month);
    const matchesType = type === "all" || tx.type === type;
    return matchesSearch && matchesMonth && matchesType;
  });
}

function resetFormState() {
  form.reset();
  idInput.value = "";
  submitBtn.textContent = "Simpan Transaksi";
  cancelEditBtn.hidden = true;
  dateInput.valueAsDate = new Date();
}

function render() {
  const filtered = getFilteredTransactions();

  const totals = filtered.reduce(
    (acc, tx) => {
      if (tx.type === "income") {
        acc.income += tx.amount;
      } else {
        acc.expense += tx.amount;
      }
      const signedAmount = tx.type === "income" ? tx.amount : -tx.amount;
      acc.categoryMap.set(tx.category, (acc.categoryMap.get(tx.category) || 0) + signedAmount);
      return acc;
    },
    { income: 0, expense: 0, categoryMap: new Map() }
  );

  totalIncomeEl.textContent = formatCurrency(totals.income);
  totalExpenseEl.textContent = formatCurrency(totals.expense);

  const net = totals.income - totals.expense;
  netCashflowEl.textContent = formatCurrency(net);
  netCashflowEl.className = net >= 0 ? "income-text" : "expense-text";

  transactionsBody.innerHTML = filtered
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(
      (tx) => `
      <tr>
        <td>${tx.date}</td>
        <td>${tx.description}</td>
        <td>${tx.category}</td>
        <td><span class="badge ${tx.type}">${tx.type === "income" ? "Pemasukan" : "Pengeluaran"}</span></td>
        <td>${formatCurrency(tx.amount)}</td>
        <td>
          <button type="button" data-action="edit" data-id="${tx.id}" class="secondary">Ubah</button>
          <button type="button" data-action="delete" data-id="${tx.id}" class="danger">Hapus</button>
        </td>
      </tr>`
    )
    .join("");

  const categoryItems = [...totals.categoryMap.entries()]
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .map(
      ([category, amount]) =>
        `<li><strong>${category}</strong>: <span class="${amount >= 0 ? "income-text" : "expense-text"}">${formatCurrency(amount)}</span></li>`
    );

  categorySummaryEl.innerHTML = categoryItems.length ? categoryItems.join("") : "<li>Belum ada data transaksi.</li>";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const amount = Number(amountInput.value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return;
  }

  const payload = {
    id: idInput.value || generateId(),
    date: dateInput.value,
    description: descriptionInput.value.trim(),
    type: typeInput.value,
    category: categoryInput.value.trim(),
    amount,
  };

  if (!payload.date || !payload.description || !payload.category) {
    return;
  }

  const idx = transactions.findIndex((tx) => tx.id === payload.id);
  if (idx >= 0) {
    transactions[idx] = payload;
  } else {
    transactions.push(payload);
  }

  saveTransactions();
  resetFormState();
  render();
});

cancelEditBtn.addEventListener("click", () => {
  resetFormState();
});

transactionsBody.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLButtonElement)) {
    return;
  }

  const id = target.dataset.id;
  if (!id) {
    return;
  }

  if (target.dataset.action === "delete") {
    transactions = transactions.filter((tx) => tx.id !== id);
    saveTransactions();
    render();
  }

  if (target.dataset.action === "edit") {
    const tx = transactions.find((item) => item.id === id);
    if (!tx) {
      return;
    }

    idInput.value = tx.id;
    dateInput.value = tx.date;
    descriptionInput.value = tx.description;
    typeInput.value = tx.type;
    categoryInput.value = tx.category;
    amountInput.value = tx.amount;
    submitBtn.textContent = "Simpan Perubahan";
    cancelEditBtn.hidden = false;
  }
});

[searchInput, monthFilterInput, typeFilterInput].forEach((input) => {
  input.addEventListener("input", render);
  input.addEventListener("change", render);
});

exportBtn.addEventListener("click", () => {
  const rows = getFilteredTransactions();
  if (!rows.length) {
    return;
  }

  const csvLines = ["Tanggal,Deskripsi,Kategori,Tipe,Jumlah"];
  rows.forEach((tx) => {
    const escapedDescription = `"${tx.description.replaceAll('"', '""')}"`;
    const escapedCategory = `"${tx.category.replaceAll('"', '""')}"`;
    csvLines.push(
      [tx.date, escapedDescription, escapedCategory, tx.type === "income" ? "Pemasukan" : "Pengeluaran", tx.amount].join(",")
    );
  });

  const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "arus-kas-bisnis.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

resetBtn.addEventListener("click", () => {
  if (!window.confirm("Hapus semua data transaksi?")) {
    return;
  }

  transactions = [];
  saveTransactions();
  resetFormState();
  render();
});

resetFormState();
render();
