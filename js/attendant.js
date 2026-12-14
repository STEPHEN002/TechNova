const $ = id => document.getElementById(id);
let cart = [];
const user = 'Attendant';
const now = () => new Date().toTimeString().slice(0, 5);
function catalogue() {
  const queued = DB.get('queue');
  // Stock shown = Sheet quantity, adjusted by records not yet synced
  const change = id => sum(queued.filter(q => q.table === 'stockPurchases' && q.record.productId === id), q => q.record.qty)
    - sum(queued.filter(q => q.table === 'saleItems' && q.record.itemId === id), q => q.record.qty);
  return [
    ...DB.get('products').filter(p => p.name).map(p => ({ type: 'product', id: p.id, name: p.name, price: Number(p.sellPrice), stock: Number(p.quantity) + change(p.id) })),
    ...DB.get('services').filter(s => s.name && Number(s.price)).map(s => ({ type: 'service', id: s.id, name: s.name, price: Number(s.price) }))
  ];
}
function fill(select, rows, label) {
  const old = select.value;
  select.replaceChildren(new Option('Choose…', ''), ...rows.map(r => new Option(label(r), r.id)));
  select.value = old;
}
const totals = () => Math.max(0, sum(cart, c => c.price * c.qty) - Number($('discount').value));
function render() {
  const all = catalogue();
  fill($('item'), all, r => `${r.name} (${ugx(r.price)}${r.type === 'product' ? ', ' + r.stock + ' left' : ''})`);
  fill($('product'), all.filter(r => r.type === 'product'), r => r.name);
  $('cart').replaceChildren(...cart.map((c, i) => {
    const tr = document.createElement('tr');
    [c.name, c.qty + ' × ' + ugx(c.price), ugx(c.qty * c.price)].forEach(t => tr.insertCell().textContent = t);
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Remove' });
    b.onclick = () => { cart.splice(i, 1); render(); };
    tr.insertCell().append(b);
    return tr;
  }));
  $('total').textContent = 'Total: ' + ugx(totals());
}
$('addForm').onsubmit = e => {
  e.preventDefault();
  const r = catalogue().find(x => x.id === $('item').value), qty = Number($('qty').value);
  const inCart = sum(cart.filter(c => c.id === r.id), c => c.qty);
  if (r.type === 'product' && qty + inCart > r.stock) return alert('Not enough stock.');
  cart.push({ ...r, qty }); render();
};
$('discount').oninput = render;
$('saleForm').onsubmit = e => {
  e.preventDefault();
  if (!cart.length) return alert('Add at least one item.');
  const total = totals(), tendered = Number($('paid').value), paid = Math.min(tendered, total);
  const sale = DB.save('sales', { date: day(), time: now(), receiptNo: 'R' + Date.now().toString(36).toUpperCase(), customer: $('customer').value,
    total, discount: Number($('discount').value), paid, balance: total - paid, method: $('method').value, user });
  cart.forEach(c => DB.save('saleItems', { saleId: sale.id, date: sale.date, type: c.type, itemId: c.id, name: c.name, qty: c.qty, price: c.price }));
  $('receipt').textContent = ['TECHNOVA COMPUTER CENTRE', 'Bweyale, Uganda', `Receipt ${sale.receiptNo}`, `${sale.date} ${sale.time}`, '',
    ...cart.map(c => `${c.name}  ${c.qty} x ${ugx(c.price)} = ${ugx(c.qty * c.price)}`), '',
    `Discount: ${ugx(sale.discount)}`, `Total: ${ugx(total)}`, `Paid: ${ugx(paid)}`, `Change: ${ugx(tendered - paid)}`,
    `Balance: ${ugx(sale.balance)}`, `Method: ${sale.method}`, '', 'Thank you for your business!'].join('\n');
  cart = []; e.target.reset(); render(); window.print(); sync();
};
$('expForm').onsubmit = e => {
  e.preventDefault();
  DB.save('expenses', { date: day(), description: $('desc').value, category: $('cat').value, amount: Number($('amount').value), method: 'Cash', user });
  e.target.reset(); alert('Expense saved.'); sync();
};
$('stockForm').onsubmit = e => {
  e.preventDefault();
  DB.save('stockPurchases', { date: day(), productId: $('product').value, qty: Number($('received').value) });
  e.target.reset(); alert('Stock saved.'); sync();
};
$('admin').onclick = () => { $('code').value = ''; $('codeMsg').textContent = ''; $('codeDlg').returnValue = ''; $('codeDlg').showModal(); };
$('codeDlg').onclose = async () => {
  if ($('codeDlg').returnValue !== 'ok' || !$('code').value) return;
  sessionStorage.setItem('tn_admin', $('code').value);
  try { await call({ action: 'verify' }); location.href = 'dashboard.html'; }
  catch (err) {
    sessionStorage.removeItem('tn_admin');
    $('codeDlg').showModal();
    $('codeMsg').textContent = navigator.onLine ? 'Could not open: ' + err.message : 'Connect to the internet to open admin.';
  }
};
window.addEventListener('tn-change', render);
sessionStorage.removeItem('tn_admin');
render(); sync();
// The welcome page's Admin button opens the code prompt straight away
if (location.hash === '#admin') { history.replaceState(null, '', location.pathname); $('admin').click(); }
