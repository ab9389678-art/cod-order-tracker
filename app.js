const orderForm = document.getElementById('order-form');
const ordersBody = document.getElementById('orders-body');
const emptyState = document.getElementById('empty-state');
const totalOrdersEl = document.getElementById('total-orders');
const pendingOrdersEl = document.getElementById('pending-orders');
const totalRevenueEl = document.getElementById('total-revenue');
const netProfitEl = document.getElementById('net-profit');

const searchInput = document.getElementById('search-input');
const statusFilter = document.getElementById('status-filter');
const exportBtn = document.getElementById('export-btn');
const backupBtn = document.getElementById('backup-btn');
const restoreInput = document.getElementById('restore-input');
const savePresetBtn = document.getElementById('save-preset-btn');
const presetsBar = document.getElementById('presets-bar');

let orders = JSON.parse(localStorage.getItem('cod_orders')) || [];
let presets = JSON.parse(localStorage.getItem('cod_presets')) || [];

function saveAndRender() {
  localStorage.setItem('cod_orders', JSON.stringify(orders));
  renderOrders();
  updateSummary();
}

function savePresets() {
  localStorage.setItem('cod_presets', JSON.stringify(presets));
  renderPresets();
}

// Normalize phone number for accurate repeat/return matching
function normalizePhone(phone) {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

// Format for WhatsApp wa.me links
function formatWhatsAppNumber(phone) {
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('03')) {
    cleaned = '92' + cleaned.slice(1);
  }
  return cleaned;
}

// Analyze buyer history across all orders
function getBuyerStats() {
  const stats = {};
  orders.forEach(o => {
    const key = normalizePhone(o.phone);
    if (!key) return;
    if (!stats[key]) stats[key] = { total: 0, returned: 0 };
    stats[key].total += 1;
    if (o.status === 'Returned') stats[key].returned += 1;
  });
  return stats;
}

// Product Presets Logic
savePresetBtn.addEventListener('click', () => {
  const product = document.getElementById('product').value.trim();
  const sellPrice = parseFloat(document.getElementById('sell-price').value);
  const costPrice = parseFloat(document.getElementById('cost-price').value);
  const deliveryFee = parseFloat(document.getElementById('delivery-fee').value) || 0;

  if (!product || isNaN(sellPrice) || isNaN(costPrice)) {
    alert('Fill in Product Name, COD Selling Price, and Product Cost first to save a preset.');
    return;
  }

  presets.push({ id: Date.now(), product, sellPrice, costPrice, deliveryFee });
  savePresets();
});

function applyPreset(id) {
  const preset = presets.find(p => p.id === id);
  if (!preset) return;
  document.getElementById('product').value = preset.product;
  document.getElementById('sell-price').value = preset.sellPrice;
  document.getElementById('cost-price').value = preset.costPrice;
  document.getElementById('delivery-fee').value = preset.deliveryFee;
}

function removePreset(e, id) {
  e.stopPropagation();
  presets = presets.filter(p => p.id !== id);
  savePresets();
}

function renderPresets() {
  presetsBar.innerHTML = '';
  presets.forEach(p => {
    const chip = document.createElement('div');
    chip.className = 'preset-chip';
    chip.onclick = () => applyPreset(p.id);
    chip.innerHTML = `
      <span>${p.product} (Rs. ${p.sellPrice})</span>
      <span class="preset-remove" onclick="removePreset(event, ${p.id})" title="Remove preset">&times;</span>
    `;
    presetsBar.appendChild(chip);
  });
}

// Add new order
orderForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const sellPrice = parseFloat(document.getElementById('sell-price').value);
  const costPrice = parseFloat(document.getElementById('cost-price').value);
  const deliveryFee = parseFloat(document.getElementById('delivery-fee').value);

  const newOrder = {
    id: Date.now(),
    date: new Date().toLocaleDateString('en-PK'),
    customer: document.getElementById('customer-name').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    address: document.getElementById('address').value.trim(),
    product: document.getElementById('product').value.trim(),
    sellPrice,
    costPrice,
    deliveryFee,
    profit: sellPrice - costPrice - deliveryFee,
    status: 'Pending'
  };

  orders.unshift(newOrder);
  orderForm.reset();
  saveAndRender();
});

function getWhatsAppLink(order) {
  const waNumber = formatWhatsAppNumber(order.phone);
  const message = `Assalam-o-Alaikum ${order.customer}! Thank you for your order.\n\n*Order Details:*\n- Item: ${order.product}\n- COD Total: Rs. ${order.sellPrice}\n- Address: ${order.address}\n\nPlease reply *YES* to confirm dispatch.`;
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

function updateStatus(id, newStatus) {
  orders = orders.map(order => 
    order.id === id ? { ...order, status: newStatus } : order
  );
  saveAndRender();
}

function deleteOrder(id) {
  if (!confirm('Delete this order permanently?')) return;
  orders = orders.filter(order => order.id !== id);
  saveAndRender();
}

// Render filtered orders
function renderOrders() {
  const query = searchInput.value.toLowerCase().trim();
  const statusVal = statusFilter.value;
  const buyerStats = getBuyerStats();

  const filtered = orders.filter(order => {
    const matchesStatus = statusVal === 'All' || order.status === statusVal;
    const matchesQuery =
      order.customer.toLowerCase().includes(query) ||
      order.phone.toLowerCase().includes(query) ||
      order.product.toLowerCase().includes(query) ||
      (order.address || '').toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  ordersBody.innerHTML = '';
  emptyState.style.display = filtered.length === 0 ? 'block' : 'none';

  filtered.forEach(order => {
    const actualProfit = order.status === 'Returned' ? -order.deliveryFee : order.profit;
    const phoneKey = normalizePhone(order.phone);
    const history = buyerStats[phoneKey] || { total: 1, returned: 0 };

    let badgesHtml = '';
    if (history.returned > 0) {
      badgesHtml += `<span class="badge badge-risk">⚠ ${history.returned} Past Return(s)</span>`;
    }
    if (history.total > 1) {
      badgesHtml += `<span class="badge badge-repeat">★ Repeat (${history.total}x)</span>`;
    }

    const row = document.createElement('tr');
    row.innerHTML = `
      <td>
        <strong>${order.customer}</strong> <small>(${order.phone})</small><br>
        <small style="color: #6b7280;">${order.address || 'No address'}</small>
        ${badgesHtml ? `<div>${badgesHtml}</div>` : ''}
      </td>
      <td>
        ${order.product}<br>
        <small style="color: #9ca3af;">${order.date || ''}</small>
      </td>
      <td>Rs. ${order.sellPrice.toLocaleString()}</td>
      <td style="color: ${actualProfit >= 0 ? '#059669' : '#dc2626'}; font-weight: 600;">
        Rs. ${actualProfit.toLocaleString()}
      </td>
      <td>
        <select class="status-${order.status}" onchange="updateStatus(${order.id}, this.value)">
          <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
          <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
          <option value="Returned" ${order.status === 'Returned' ? 'selected' : ''}>Returned</option>
        </select>
      </td>
      <td>
        <div class="action-group">
          <a href="${getWhatsAppLink(order)}" target="_blank" class="wa-btn">WhatsApp</a>
          <button class="delete-btn" onclick="deleteOrder(${order.id})">Delete</button>
        </div>
      </td>
    `;
    ordersBody.appendChild(row);
  });
}

function updateSummary() {
  totalOrdersEl.textContent = orders.length;

  let pendingCount = 0;
  let revenue = 0;
  let profit = 0;

  orders.forEach(order => {
    if (order.status === 'Pending') {
      pendingCount += 1;
    } else if (order.status === 'Delivered') {
      revenue += order.sellPrice;
      profit += order.profit;
    } else if (order.status === 'Returned') {
      profit -= order.deliveryFee;
    }
  });

  pendingOrdersEl.textContent = pendingCount;
  totalRevenueEl.textContent = `Rs. ${revenue.toLocaleString()}`;
  netProfitEl.textContent = `Rs. ${profit.toLocaleString()}`;
}

// Search & Filter Listeners
searchInput.addEventListener('input', renderOrders);
statusFilter.addEventListener('change', renderOrders);

// Export CSV
exportBtn.addEventListener('click', () => {
  if (orders.length === 0) return alert('No orders to export!');

  const headers = ['Date', 'Customer', 'Phone', 'Address', 'Product', 'COD Price', 'Cost', 'Delivery Fee', 'Net Profit', 'Status'];
  const rows = orders.map(o => {
    const net = o.status === 'Returned' ? -o.deliveryFee : o.profit;
    return [
      o.date || '',
      `"${o.customer.replace(/"/g, '""')}"`,
      `"${o.phone}"`,
      `"${(o.address || '').replace(/"/g, '""')}"`,
      `"${o.product.replace(/"/g, '""')}"`,
      o.sellPrice,
      o.costPrice,
      o.deliveryFee,
      net,
      o.status
    ].join(',');
  });

  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `COD_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
});

// JSON Backup & Restore
backupBtn.addEventListener('click', () => {
  const backupData = JSON.stringify({ orders, presets }, null, 2);
  const blob = new Blob([backupData], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `COD_Tracker_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
});

restoreInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const parsed = JSON.parse(event.target.result);
      if (Array.isArray(parsed.orders)) {
        if (!confirm(`Restore ${parsed.orders.length} orders? This will replace your current list.`)) return;
        orders = parsed.orders;
        presets = Array.isArray(parsed.presets) ? parsed.presets : presets;
        savePresets();
        saveAndRender();
        alert('Backup restored successfully!');
      } else {
        alert('Invalid backup file format.');
      }
    } catch {
      alert('Could not read backup file.');
    }
    restoreInput.value = '';
  };
  reader.readAsText(file);
});

// Initialize
renderPresets();
renderOrders();
updateSummary();