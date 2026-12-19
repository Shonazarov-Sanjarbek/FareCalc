// FareCalc — asosiy JavaScript
// Hisoblar shu brauzerning LocalStorage xotirasida saqlanadi.

const STORAGE_KEY = "farecalc_saved_calculations_v1";
let calculations = loadCalculations();
let editingId = null;

const $ = (id) => document.getElementById(id);

function loadCalculations() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Saqlangan ma'lumotlarni o'qib bo'lmadi:", error);
    return [];
  }
}

function persistCalculations() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(calculations));
  renderHistory();
}

function numberValue(id) {
  const value = Number($(id).value);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function selectedCurrency() {
  return $("currency").value;
}

function formatMoney(value, currency = selectedCurrency()) {
  const digits = currency === "UZS" ? 0 : 2;
  const formatted = new Intl.NumberFormat("uz-UZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits
  }).format(Number(value) || 0);

  const labels = {
    UZS: "so'm",
    USD: "USD",
    EUR: "EUR",
    RUB: "RUB"
  };
  return `${formatted} ${labels[currency] || currency}`;
}

function getFormData() {
  const fare = numberValue("fare");
  const tax = numberValue("tax");
  const service = numberValue("service");
  const markup = numberValue("markup");
  const discount = numberValue("discount");
  const cost = numberValue("cost");
  const commission = numberValue("commission");

  const total = fare + tax + service + markup - discount;
  const profit = total - cost + commission;

  return {
    customer: $("customer").value.trim() || "Noma'lum mijoz",
    route: $("route").value.trim() || "Yo'nalish ko'rsatilmagan",
    currency: selectedCurrency(),
    fare, tax, service, markup, discount, cost, commission,
    total, profit,
    note: $("note").value.trim()
  };
}

function updateCalculation() {
  const data = getFormData();
  const currency = data.currency;

  $("totalResult").textContent = formatMoney(data.total, currency);
  $("fareTaxResult").textContent = formatMoney(data.fare + data.tax, currency);
  $("feesResult").textContent = formatMoney(data.service + data.markup, currency);
  $("discountResult").textContent = "−" + formatMoney(data.discount, currency);
  $("costResult").textContent = formatMoney(data.cost, currency);
  $("commissionResult").textContent = formatMoney(data.commission, currency);
  $("profitResult").textContent = formatMoney(data.profit, currency);

  const profitBox = document.querySelector(".profit-box");
  profitBox.classList.toggle("negative", data.profit < 0);
  $("profitCaption").textContent = data.profit < 0
    ? "Diqqat: ushbu hisobda zarar chiqmoqda."
    : "Yakuniy narx − xarajat + komissiya";
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function saveCalculation(event) {
  event.preventDefault();

  const data = getFormData();
  if (data.fare <= 0) {
    showToast("Bilet tarifi 0 dan katta bo'lishi kerak.");
    $("fare").focus();
    return;
  }
  if (data.total < 0) {
    showToast("Chegirma yakuniy narxdan katta bo'lishi mumkin emas.");
    $("discount").focus();
    return;
  }

  const now = new Date().toISOString();

  if (editingId) {
    const index = calculations.findIndex(item => item.id === editingId);
    if (index !== -1) {
      calculations[index] = {
        ...calculations[index],
        ...data,
        updatedAt: now
      };
      showToast("Hisob-kitob yangilandi.");
    }
    editingId = null;
  } else {
    calculations.unshift({
      id: (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : String(Date.now()) + Math.random().toString(16).slice(2),
      ...data,
      createdAt: now
    });
    showToast("Hisob-kitob saqlandi.");
  }

  persistCalculations();
  resetForm(false);
}

function resetForm(clearEditing = true) {
  $("fareForm").reset();
  $("currency").value = "UZS";
  $("fare").value = 3000000;
  $("tax").value = 1500000;
  $("service").value = 50000;
  $("markup").value = 100000;
  $("discount").value = 20000;
  $("cost").value = 4500000;
  $("commission").value = 0;

  if (clearEditing) {
    editingId = null;
    $("saveBtn").textContent = "✓ Hisobni saqlash";
  }
  updateCalculation();
}

function renderHistory() {
  const query = $("searchInput").value.trim().toLocaleLowerCase("uz");
  const filtered = calculations.filter(item =>
    `${item.customer} ${item.route}`.toLocaleLowerCase("uz").includes(query)
  );

  if (!filtered.length) {
    $("historyList").innerHTML = `<div class="empty-state">${
      calculations.length
        ? "Qidiruv bo'yicha hech narsa topilmadi."
        : "Hozircha saqlangan hisob yo'q. Birinchi hisobingizni saqlang."
    }</div>`;
    return;
  }

  $("historyList").innerHTML = filtered.map(item => {
    const date = new Date(item.createdAt).toLocaleString("uz-UZ");
    const currency = item.currency || "UZS";
    return `
      <div class="history-item">
        <div class="history-person">
          <strong>${escapeHTML(item.customer)}</strong>
          <small>${escapeHTML(item.route)} · ${date}</small>
        </div>
        <div class="history-price">
          <strong>${formatMoney(item.total, currency)}</strong>
          <small style="color:${item.profit < 0 ? "#c24141" : "#07865b"}">
            Foyda: ${formatMoney(item.profit, currency)}
          </small>
        </div>
        <div class="history-actions">
          <button class="icon-btn" type="button" data-action="edit" data-id="${escapeHTML(item.id)}">Tahrirlash</button>
          <button class="icon-btn delete" type="button" data-action="delete" data-id="${escapeHTML(item.id)}">O'chirish</button>
          <button class="icon-btn" type="button" data-action="pdf" data-id="${escapeHTML(item.id)}">PDF</button>
        </div>
      </div>`;
  }).join("");
}

function editCalculation(id) {
  const item = calculations.find(entry => entry.id === id);
  if (!item) return;

  editingId = id;
  $("customer").value = item.customer === "Noma'lum mijoz" ? "" : item.customer;
  $("route").value = item.route === "Yo'nalish ko'rsatilmagan" ? "" : item.route;
  $("currency").value = item.currency || "UZS";
  ["fare", "tax", "service", "markup", "discount", "cost", "commission", "note"]
    .forEach(key => $(key).value = item[key] ?? 0);

  $("saveBtn").textContent = "✓ O'zgarishlarni saqlash";
  updateCalculation();
  window.scrollTo({ top: 0, behavior: "smooth" });
  showToast("Hisob tahrirlash uchun formaga yuklandi.");
}

function deleteCalculation(id) {
  const item = calculations.find(entry => entry.id === id);
  if (!item) return;
  if (!confirm(`"${item.customer}" hisobini o'chirmoqchimisiz?`)) return;

  calculations = calculations.filter(entry => entry.id !== id);
  if (editingId === id) resetForm();
  persistCalculations();
  showToast("Hisob o'chirildi.");
}

function clearHistory() {
  if (!calculations.length) {
    showToast("Tarix hozircha bo'sh.");
    return;
  }
  if (!confirm("Barcha saqlangan hisob-kitoblar o'chadi. Davom etasizmi?")) return;

  calculations = [];
  editingId = null;
  persistCalculations();
  resetForm();
  showToast("Hisob-kitoblar tarixi tozalandi.");
}

function buildPrintableQuote(item) {
  const currency = item.currency || "UZS";
  const date = new Date().toLocaleDateString("uz-UZ");
  const agency = "FareCalc — Aviakassa";
  const rows = [
    ["Bilet tarifi", item.fare],
    ["Aeroport soliqlari", item.tax],
    ["Xizmat haqi", item.service],
    ["Agentlik ustamasi", item.markup],
    ["Chegirma", -item.discount]
  ];

  return `<!DOCTYPE html>
<html lang="uz"><head><meta charset="UTF-8"><title>FareCalc — Narx taklifi</title>
<style>
body{font-family:Arial,sans-serif;color:#172033;padding:36px;max-width:760px;margin:auto}
h1{color:#1d4ed8;margin-bottom:5px}.muted{color:#718096;font-size:12px}
hr{border:0;border-top:1px solid #ddd;margin:20px 0}
table{width:100%;border-collapse:collapse;margin-top:20px}
td{padding:12px 8px;border-bottom:1px solid #e5e7eb;font-size:14px}
td:last-child{text-align:right;font-weight:bold}
.total{font-size:23px;color:#1d4ed8;font-weight:bold;text-align:right;margin-top:22px}
.note{font-size:11px;color:#718096;line-height:1.5;margin-top:35px}
@media print{body{padding:10px}}
</style></head><body>
<h1>✈ ${agency}</h1><div class="muted">Bilet narxi bo'yicha taklif</div><hr>
<p><b>Mijoz:</b> ${escapeHTML(item.customer)}<br>
<b>Yo'nalish:</b> ${escapeHTML(item.route)}<br><b>Sana:</b> ${date}</p>
<table>${rows.map(([label, value]) =>
  `<tr><td>${label}</td><td>${formatMoney(value, currency)}</td></tr>`
).join("")}</table>
<div class="total">Jami: ${formatMoney(item.total, currency)}</div>
<p class="note">Ushbu hujjat FareCalc demo dasturida shakllantirilgan narx taklifidir. Bu aviachipta, bron yoki to'lov tasdig'i hisoblanmaydi.</p>
<script>window.onload=()=>window.print();<\/script>
</body></html>`;
}

function printQuote(item = null) {
  const data = item || getFormData();
  if (!item && data.fare <= 0) {
    showToast("Avval bilet tarifini kiriting.");
    return;
  }
  const printable = item || { ...data };
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    showToast("PDF oynasi bloklandi. Brauzerda pop-up ruxsatini yoqing.");
    return;
  }
  printWindow.document.open();
  printWindow.document.write(buildPrintableQuote(printable));
  printWindow.document.close();
}

$("fareForm").addEventListener("submit", saveCalculation);
$("fareForm").addEventListener("input", updateCalculation);
$("fareForm").addEventListener("change", updateCalculation);
$("resetBtn").addEventListener("click", () => {
  resetForm();
  showToast("Forma tozalandi.");
});
$("pdfBtn").addEventListener("click", () => printQuote());
$("searchInput").addEventListener("input", renderHistory);
$("clearHistoryBtn").addEventListener("click", clearHistory);

$("historyList").addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "edit") editCalculation(id);
  if (action === "delete") deleteCalculation(id);
  if (action === "pdf") {
    const item = calculations.find(entry => entry.id === id);
    if (item) printQuote(item);
  }
});

// Sahifa ochilganda boshlang'ich hisobni ko'rsatish.
updateCalculation();
renderHistory();
