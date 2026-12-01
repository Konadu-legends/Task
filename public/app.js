const $ = (id) => document.getElementById(id);
let direction = "backward";
let refreshTimer;

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString([], { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" });
}

function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}

function renderRows(rows) {
  if (!rows.length) {
    $("ticketRows").innerHTML = '<tr><td colspan="7" class="empty">No reports found. Create the first community report.</td></tr>';
    return;
  }
  $("ticketRows").innerHTML = rows.map(t => {
    const statusClass = "s-" + t.status.replace(" ", "-");
    return `<tr>
      <td><div class="ticket-title">${escapeHtml(t.title)}</div><div class="ticket-id">${escapeHtml(t.id)}</div></td>
      <td><span class="category">${escapeHtml(t.category)}</span></td>
      <td>${escapeHtml(t.location)}</td>
      <td><span class="priority p-${escapeHtml(t.priority)}">${escapeHtml(t.priority)}</span></td>
      <td><span class="status ${statusClass}">${escapeHtml(t.status)}</span></td>
      <td>${dateLabel(t.createdAt)}</td>
      <td><select class="action-select" aria-label="Update status" data-status="${escapeHtml(t.id)}">
        ${["Open","In progress","Resolved"].map(s => `<option ${t.status===s?"selected":""}>${s}</option>`).join("")}
      </select><button class="delete-btn" data-delete="${escapeHtml(t.id)}" title="Delete report">×</button></td>
    </tr>`;
  }).join("");
}

async function loadTickets() {
  const params = new URLSearchParams({
    direction,
    q: $("search").value,
    status: $("statusFilter").value
  });
  try {
    const data = await api("/api/tickets?" + params);
    renderRows(data.tickets);
    $("total").textContent = data.stats.total;
    $("open").textContent = data.stats.open;
    $("progress").textContent = data.stats.progress;
    $("resolved").textContent = data.stats.resolved;
    $("urgent").textContent = data.stats.urgent;
    $("listCount").textContent = `${data.tickets.length} shown · ${data.listSize} total nodes`;
  } catch (err) {
    $("ticketRows").innerHTML = `<tr><td colspan="7" class="empty">${escapeHtml(err.message)}</td></tr>`;
  }
}

function openModal() { $("modal").classList.add("show"); $("ticketForm").elements.title.focus(); }
function closeModal() { $("modal").classList.remove("show"); $("formError").textContent = ""; }

$("openForm").addEventListener("click", openModal);
$("closeForm").addEventListener("click", closeModal);
$("cancelForm").addEventListener("click", closeModal);
$("modal").addEventListener("click", e => { if (e.target === $("modal")) closeModal(); });

$("ticketForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  const payload = Object.fromEntries(form.entries());
  try {
    await api("/api/tickets", { method:"POST", body:JSON.stringify(payload) });
    e.currentTarget.reset();
    closeModal();
    await loadTickets();
    showToast("Report added to the linked list.");
  } catch (err) { $("formError").textContent = err.message; }
});

$("ticketRows").addEventListener("change", async e => {
  const id = e.target.dataset.status;
  if (!id) return;
  try {
    await api("/api/tickets/" + encodeURIComponent(id), {
      method:"PATCH", body:JSON.stringify({ status:e.target.value })
    });
    await loadTickets();
    showToast("Report status updated.");
  } catch (err) { showToast(err.message); }
});

$("ticketRows").addEventListener("click", async e => {
  const id = e.target.dataset.delete;
  if (!id) return;
  if (!confirm("Delete this report permanently?")) return;
  try {
    await api("/api/tickets/" + encodeURIComponent(id), { method:"DELETE" });
    await loadTickets();
    showToast("Report removed from the linked list.");
  } catch (err) { showToast(err.message); }
});

$("search").addEventListener("input", loadTickets);
$("statusFilter").addEventListener("change", loadTickets);
$("directionBtn").addEventListener("click", () => {
  direction = direction === "backward" ? "forward" : "backward";
  $("directionBtn").textContent = direction === "backward" ? "↓ Newest first" : "↑ Oldest first";
  loadTickets();
});

loadTickets();
