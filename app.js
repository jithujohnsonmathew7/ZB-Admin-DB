(function () {
  var API = 'https://api.zerobin.in/api/v1';
  var TABS = [
    { id: 'dashboard', label: 'Dashboard', icon: 'home' },
    { id: 'orders', label: 'Orders', icon: 'list' },
    { id: 'map', label: 'Map', icon: 'pin' },
    { id: 'riders', label: 'Riders', icon: 'bike' },
    { id: 'users', label: 'Users', icon: 'user' },
    { id: 'notifications', label: 'Notifications', icon: 'bell' },
  ];
  var AREAS = [
    { name: 'Koramangala', lat: 12.9352, lng: 77.6245, color: '#f4b4b4' },
    { name: 'BTM Layout', lat: 12.9166, lng: 77.6101, color: '#f8d48b' },
    { name: 'HSR Layout', lat: 12.9121, lng: 77.6446, color: '#f3c989' },
    { name: 'Adugodi', lat: 12.944, lng: 77.608, color: '#cfe3c2' },
    { name: 'Ejipura', lat: 12.938, lng: 77.628, color: '#d7c7f3' },
    { name: 'Indiranagar', lat: 12.9784, lng: 77.6408, color: '#f3d3a1' },
    { name: 'Silk Board', lat: 12.917, lng: 77.623, color: '#c9e4c2' },
  ];
  var SLOTS = [
    { id: 'morning', label: '8:00 AM – 11:00 AM', start: 8, end: 11 },
    { id: 'late-morning', label: '11:00 AM – 2:00 PM', start: 11, end: 14 },
    { id: 'afternoon', label: '2:00 PM – 5:00 PM', start: 14, end: 17 },
    { id: 'evening', label: '5:00 PM – 8:00 PM', start: 17, end: 20 },
    { id: 'late-evening', label: '8:00 PM – 10:00 PM', start: 20, end: 22 },
  ];
  var META = ['COORDINATES::', 'BAG_SIZE::', 'PICKUP_ADDRESS::', 'TOTAL_WEIGHT::', 'NOTES::', 'SCHEDULE_START::', 'SCHEDULE_END::', 'SCHEDULE_LABEL::', 'PREFERRED_TIME::', 'PICKUP_FEE::', 'PLATFORM_FEE::', 'PAID::', 'PICKUP_TYPE::'];

  var state = {
    user: readUser(),
    tab: 'dashboard',
    q: '',
    error: '',
    phone: '',
    otp: '',
    sent: false,
    busy: false,
    riders: [],
    users: [],
    orders: [],
    available: [],
    drawer: null,
    modal: null,
    page: { orders: 1, riders: 1, users: 1 },
    pageSize: 10,
    orderMode: 'all',
    selectedDate: todayISO(),
    scheduleDay: 0,
    scheduleSlot: '',
    notice: { title: '', body: '', category: 'promotions', audience: 'users', result: '' },
    banner: { imageUrl: '', linkUrl: '', updatedAt: '', preview: '', pending: '', warning: '', result: '', fileName: '' },
    ordering: { instantOrdersEnabled: true, scheduledOrdersEnabled: true },
    filters: {
      orders: { status: '', area: '', waste: '', size: '', date: '', pickup: 'normal' },
      riders: { status: '', area: '', vehicle: '' },
      users: { status: '', area: '' },
      map: { view: 'orders', area: '', status: '', layers: { clusters: true, riders: true, zones: true, users: false, bounds: true } },
    },
    sort: {
      orders: { key: 'createdAt', dir: 'desc' },
      riders: { key: 'name', dir: 'asc' },
      users: { key: 'name', dir: 'asc' },
    },
  };
  var map = null;
  var miniMap = null;
  var charts = {};

  function token() { return sessionStorage.getItem('zb_admin_token') || ''; }
  function readUser() {
    try { return JSON.parse(sessionStorage.getItem('zb_admin_user') || 'null'); } catch (e) { return null; }
  }
  function setSession(result) {
    if (result.accessToken) sessionStorage.setItem('zb_admin_token', result.accessToken);
    if (result.refreshToken) sessionStorage.setItem('zb_admin_refresh', result.refreshToken);
    if (result.user) sessionStorage.setItem('zb_admin_user', JSON.stringify(result.user));
    state.user = result.user;
  }
  function clearSession() {
    sessionStorage.removeItem('zb_admin_token');
    sessionStorage.removeItem('zb_admin_refresh');
    sessionStorage.removeItem('zb_admin_user');
    state.user = null;
  }
  function loggedIn() { return Boolean(token() && state.user); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayISO() {
    var d = istDate(new Date());
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function istDate(d) { return new Date(new Date(d).getTime() + (5 * 60 + 30) * 60000); }
  function fmtTime(v) {
    if (!v) return '—';
    var d = istDate(v);
    var h = d.getUTCHours();
    var m = pad(d.getUTCMinutes());
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return pad(d.getUTCDate()) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()] + ', ' + h + ':' + m + ' ' + ap;
  }
  function fmtDay(v) {
    var d = istDate(v);
    return pad(d.getUTCDate()) + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(2);
  }
  function dayKey(v) {
    var d = istDate(v);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function initials(name) {
    return String(name || 'ZB').split(' ').map(function (p) { return p[0]; }).join('').slice(0, 2).toUpperCase();
  }
  function displayId(o) { return o.displayId || String(o.id || '').slice(-8).toUpperCase(); }
  function meta(order, prefix) {
    var item = (order.items || []).find(function (i) { return String(i.productId || '').indexOf(prefix) === 0; });
    return item ? String(item.productId).slice(prefix.length) : '';
  }
  function coords(order) {
    var raw = meta(order, 'COORDINATES::');
    if (!raw) return null;
    var p = raw.split(',');
    var lat = Number(p[0]); var lng = Number(p[1]);
    return lat && lng ? [lat, lng] : null;
  }
  function bagSize(order) {
    var raw = (meta(order, 'BAG_SIZE::') || 'small').toLowerCase();
    if (raw === 'medium' || raw === '<5') return 'Medium';
    if (raw === 'large' || raw === '<10') return 'Large';
    return 'Small';
  }
  function weightKg(order) {
    if (Number(order.actualWeight) > 0) return Number(order.actualWeight);
    var w = Number(meta(order, 'TOTAL_WEIGHT::'));
    return Number.isFinite(w) ? w : 0;
  }
  function wastes(order) {
    return (order.items || []).filter(function (i) {
      var p = String(i.productId || '');
      return p && META.every(function (m) { return p.indexOf(m) !== 0; }) && p.indexOf('::') < 0;
    }).map(function (i) { return i.productId; });
  }
  function wasteLabel(order) {
    var list = wastes(order);
    if (!list.length) return 'Mixed';
    return list.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(', ');
  }
  function slotLabel(order) {
    return order.scheduledLabel || meta(order, 'SCHEDULE_LABEL::') || meta(order, 'PREFERRED_TIME::') || (order.pickupType === 'SCHEDULED' ? 'Scheduled' : 'ASAP');
  }
  function areaOf(address, point) {
    var text = String(address || '').toLowerCase();
    for (var i = 0; i < AREAS.length; i++) {
      if (text.indexOf(AREAS[i].name.toLowerCase()) >= 0) return AREAS[i].name;
    }
    if (point) {
      var best = AREAS[0]; var bestD = 1e9;
      AREAS.forEach(function (a) {
        var d = Math.hypot(point[0] - a.lat, point[1] - a.lng);
        if (d < bestD) { bestD = d; best = a; }
      });
      if (bestD < 0.08) return best.name;
    }
    return 'Other';
  }
  function userById(id) {
    return state.users.filter(function (u) { return u.id === id || u.userId === id; })[0] || null;
  }
  function riderById(id) {
    return state.riders.filter(function (r) { return r.riderId === id; })[0] || null;
  }
  function riderAvatar(r, size) {
    var px = size || 36;
    var initial = esc((r.name || 'R').charAt(0).toUpperCase());
    var inner = r.profilePhotoUrl
      ? '<img src="' + esc(r.profilePhotoUrl) + '" alt="">'
      : '<span>' + initial + '</span>';
    return '<span class="rider-avatar" style="width:' + px + 'px;height:' + px + 'px;font-size:' + Math.round(px * 0.42) + 'px">' + inner + '</span>';
  }
  function fileToJpeg(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 800;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.7).split(',')[1]);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read that image'));
      };
      img.src = url;
    });
  }
  var BANNER_W = 948;
  var BANNER_H = 209;
  function fileToBanner(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        var match = img.width === BANNER_W && img.height === BANNER_H;
        var dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve({
          base64: dataUrl.split(',')[1],
          preview: dataUrl,
          fileName: file.name,
          source: img.width + ' × ' + img.height,
          warning: match
            ? ''
            : 'This image is ' + img.width + ' × ' + img.height + ' px. The home card is ' + BANNER_W + ' × ' + BANNER_H + ' px. You can still publish it.',
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read that image'));
      };
      img.src = url;
    });
  }
  function enrich(order) {
    var c = coords(order);
    var user = userById(order.userId);
    var rider = riderById(order.riderId);
    var pickupType = order.pickupType || meta(order, 'PICKUP_TYPE::');
    var scheduledStart = order.scheduledStartAt || meta(order, 'SCHEDULE_START::');
    order.displayId = displayId(order);
    order.customerName = user ? user.name : order.userId;
    order.customerPhone = user ? user.phone : '';
    order.riderName = rider ? rider.name : (order.riderId || '');
    order.area = areaOf(order.pickupAddress, c);
    order.bag = bagSize(order);
    order.waste = wasteLabel(order);
    order.weight = weightKg(order);
    order.pickupType = pickupType === 'SCHEDULED' ? 'SCHEDULED' : 'ASAP';
    order.scheduledStartAt = scheduledStart || order.scheduledStartAt || '';
    order.scheduledLabel = order.scheduledLabel || meta(order, 'SCHEDULE_LABEL::');
    order.scheduledSlotId = order.scheduledSlotId || meta(order, 'SCHEDULE_SLOT::');
    order.slot = slotLabel(order);
    order.coords = c;
    order.isInstant = order.pickupType !== 'SCHEDULED';
    order.day = dayKey(order.isInstant ? order.createdAt : (order.scheduledStartAt || order.createdAt));
    return order;
  }
  function onDashboardDate(order) {
    if (!order.isInstant) return order.day === state.selectedDate;
    return isOnDate(order.createdAt) || isOnDate(order.updatedAt);
  }
  var ORDER_STATUSES = ['AWAITING_PAYMENT', 'NOT_ASSIGNED', 'ASSIGNED', 'RIDER_ENROUTE', 'WAITING_PICKUP', 'PENDING_PAYMENT', 'PAYMENT_SUCCESSFUL', 'PAYMENT_FAILED', 'CANCELLED'];
  function orderStatusOptions(current) {
    return ORDER_STATUSES.map(function (s) {
      return '<option value="' + esc(s) + '"' + (s === current ? ' selected' : '') + '>' + esc(statusLabel(s)) + '</option>';
    }).join('');
  }
  function statusLabel(s) {
    return ({
      NOT_ASSIGNED: 'Not Assigned',
      ASSIGNED: 'Assigned',
      RIDER_ENROUTE: 'On Route',
      WAITING_PICKUP: 'Picked Up',
      PAYMENT_SUCCESSFUL: 'Completed',
      AWAITING_PAYMENT: 'Awaiting Pay',
      CANCELLED: 'Cancelled',
      PAYMENT_FAILED: 'Failed',
      PENDING_PAYMENT: 'Pending Payment',
      online: 'Online',
      offline: 'Offline',
      busy: 'On Route',
      banned: 'Banned',
      blocked: 'Blocked',
      active: 'Active',
    })[s] || s;
  }
  function pillFor(s) {
    if (['PAYMENT_SUCCESSFUL', 'online', 'Completed'].indexOf(s) >= 0) return 'pill';
    if (['ASSIGNED', 'WAITING_PICKUP', 'AWAITING_PAYMENT'].indexOf(s) >= 0) return 'pill warn';
    if (['RIDER_ENROUTE', 'busy'].indexOf(s) >= 0) return 'pill blue';
    if (['NOT_ASSIGNED', 'CANCELLED', 'PAYMENT_FAILED', 'offline', 'banned', 'blocked'].indexOf(s) >= 0) return 'pill bad';
    return 'pill purple';
  }
  function isToday(v) { return dayKey(v) === todayISO(); }
  function isOnDate(v) { return dayKey(v) === state.selectedDate; }
  function selectedDateLabel() {
    var p = (state.selectedDate || todayISO()).split('-');
    var d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
    return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()] + ', ' + pad(d.getUTCDate()) + ' ' +
      ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function isActiveStatus(s) { return ['ASSIGNED', 'RIDER_ENROUTE', 'WAITING_PICKUP'].indexOf(s) >= 0; }
  function upcomingDays() {
    var out = [];
    var parts = (state.selectedDate || todayISO()).split('-');
    var start = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    for (var i = 0; i < 5; i++) {
      var d = new Date(start + i * 86400000);
      out.push({
        key: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()),
        dow: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()],
        num: d.getUTCDate(),
        mon: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()],
      });
    }
    return out;
  }

  var pendingLoads = 0;
  function setLoader(on) {
    var el = document.getElementById('loader');
    if (el) el.hidden = !on;
  }
  function beginLoad() {
    pendingLoads += 1;
    setLoader(true);
  }
  function endLoad() {
    pendingLoads = Math.max(0, pendingLoads - 1);
    if (!pendingLoads) setLoader(false);
  }
  function toast(message, kind) {
    var host = document.getElementById('toasts');
    if (!host || !message) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind === 'err' ? 'toast-err' : 'toast-ok');
    el.textContent = message;
    host.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  async function request(path, options) {
    options = options || {};
    var method = String(options.method || 'GET').toUpperCase();
    var headers = { 'Content-Type': 'application/json' };
    if (options.auth !== false) {
      var t = token();
      if (!t) throw new Error('Please log in again');
      headers.Authorization = 'Bearer ' + t;
    }
    beginLoad();
    try {
      var res = await fetch(API + path, {
        method: method,
        headers: headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      var text = await res.text();
      var data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = { message: text }; }
      if (!res.ok) {
        var message = Array.isArray(data && data.message) ? data.message[0] : data && data.message;
        var err = new Error(message || 'Request failed (' + res.status + ')');
        err.status = res.status;
        throw err;
      }
      if (method !== 'GET') toast(options.success || 'Saved', 'ok');
      return data;
    } catch (err) {
      if (method !== 'GET') toast(err.message || 'Request failed', 'err');
      throw err;
    } finally {
      endLoad();
    }
  }
  var api = {
    requestOtp: function (phone) { return request('/auth/otp/request', { method: 'POST', auth: false, success: 'Code sent', body: { phone: phone, role: 'admin' } }); },
    verifyOtp: function (phone, otp) { return request('/auth/otp/verify', { method: 'POST', auth: false, success: 'Signed in', body: { phone: phone, otp: otp, role: 'admin' } }); },
    riders: function () { return request('/admin/riders'); },
    users: function () { return request('/admin/users'); },
    orders: function () { return request('/admin/orders'); },
    available: function () { return request('/admin/orders/available'); },
    order: function (id) { return request('/admin/orders/' + id); },
    assign: function (id, riderId) { return request('/admin/orders/' + id + '/assign', { method: 'POST', success: 'Rider assigned', body: { riderId: riderId } }); },
    setStatus: function (id, status) { return request('/admin/orders/' + id + '/status', { method: 'POST', success: 'Order updated', body: { status: status } }); },
    cancel: function (id, reason) { return request('/admin/orders/' + id + '/cancel', { method: 'POST', success: 'Order cancelled', body: { reason: reason } }); },
    updateRider: function (id, body) { return request('/admin/riders/' + id, { method: 'PUT', success: 'Rider updated', body: body }); },
    uploadRiderPhoto: function (id, imageBase64) {
      return request('/admin/riders/' + id + '/profile-photo', {
        method: 'POST',
        success: 'Photo updated',
        body: { imageBase64: imageBase64, mimeType: 'image/jpeg' },
      });
    },
    updateUser: function (id, body) { return request('/admin/users/' + id, { method: 'PUT', success: 'Customer updated', body: body }); },
    createRider: function (body) { return request('/riders', { method: 'POST', success: 'Rider created', body: body }); },
    createUser: function (body) { return request('/users', { method: 'POST', success: 'Customer created', body: body }); },
    broadcast: function (title, message, category, audience) { return request('/admin/notifications/push', { method: 'POST', success: 'Notification sent', body: { title: title, message: message, category: category, audience: audience } }); },
    homeBanner: function () { return request('/admin/home-banner'); },
    publishBanner: function (imageBase64, linkUrl) {
      return request('/admin/home-banner', {
        method: 'POST',
        success: 'Banner published',
        body: { imageBase64: imageBase64, mimeType: 'image/jpeg', linkUrl: linkUrl || '' },
      });
    },
    removeBanner: function () { return request('/admin/home-banner', { method: 'DELETE', success: 'Banner removed' }); },
    orderAvailability: function () { return request('/admin/order-availability'); },
    setOrderAvailability: function (body) {
      var instant = Object.prototype.hasOwnProperty.call(body, 'instantOrdersEnabled');
      var on = instant ? body.instantOrdersEnabled : body.scheduledOrdersEnabled;
      var label = instant ? 'Instant orders' : 'Scheduled orders';
      return request('/admin/order-availability', {
        method: 'PUT',
        success: on ? label + ' enabled' : label + ' disabled. Customers will see Surge Hour.',
        body: body,
      });
    },
  };

  function icon(name) {
    var p = 'stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    if (name === 'home') return '<svg width="16" height="16" viewBox="0 0 24 24" ' + p + '><path d="M4 10 12 3l8 7v10H4z"/></svg>';
    if (name === 'list') return '<svg width="16" height="16" viewBox="0 0 24 24" ' + p + '><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>';
    if (name === 'pin') return '<svg width="16" height="16" viewBox="0 0 24 24" ' + p + '><path d="M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="9" r="2.2"/></svg>';
    if (name === 'bike') return '<svg width="16" height="16" viewBox="0 0 24 24" ' + p + '><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17 10 8h4l4 9M10 8h2"/></svg>';
    if (name === 'bell') return '<svg width="16" height="16" viewBox="0 0 24 24" ' + p + '><path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
    return '<svg width="16" height="16" viewBox="0 0 24 24" ' + p + '><circle cx="12" cy="8" r="3.2"/><path d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19"/></svg>';
  }

  function matchesPickup(o) {
    if (state.filters.orders.pickup === 'normal') return !!o.isInstant;
    if (state.filters.orders.pickup === 'scheduled') return !o.isInstant;
    return true;
  }
  function orderMode() {
    if (state.filters.orders.pickup === 'scheduled') return 'scheduled';
    if (state.filters.orders.pickup === 'normal') return 'instant';
    return 'all';
  }
  function pickupSelect() {
    var v = state.filters.orders.pickup || '';
    return '<select class="select" data-pickup-filter>' +
      '<option value=""' + (v === '' ? ' selected' : '') + '>All pickups</option>' +
      '<option value="normal"' + (v === 'normal' ? ' selected' : '') + '>Normal</option>' +
      '<option value="scheduled"' + (v === 'scheduled' ? ' selected' : '') + '>Scheduled</option></select>';
  }
  function filteredOrders() {
    var f = state.filters.orders;
    var mode = orderMode();
    var list = state.orders.filter(function (o) {
      if (!matchesPickup(o)) return false;
      if (f.status && o.status !== f.status) return false;
      if (f.area && o.area !== f.area) return false;
      if (f.size && o.bag !== f.size) return false;
      if (f.waste && o.waste.toLowerCase().indexOf(f.waste.toLowerCase()) < 0) return false;
      if (!onDashboardDate(o)) return false;
      if (mode === 'scheduled') {
        if (o.day !== state.selectedDate) return false;
        if (state.scheduleSlot) {
          var slot = SLOTS.filter(function (s) { return s.id === state.scheduleSlot; })[0];
          if (slot) {
            if (o.scheduledSlotId) {
              if (o.scheduledSlotId !== slot.id) return false;
            } else {
              var start = istDate(o.scheduledStartAt || o.createdAt).getUTCHours();
              if (start < slot.start || start >= slot.end) return false;
            }
          }
        }
      }
      var q = state.q.trim().toLowerCase();
      if (q) {
        var blob = [o.displayId, o.customerName, o.customerPhone, o.pickupAddress, o.status, o.riderName].join(' ').toLowerCase();
        if (blob.indexOf(q) < 0) return false;
      }
      return true;
    });
    return sortList(list, 'orders');
  }
  function filteredRiders() {
    var f = state.filters.riders;
    var list = state.riders.filter(function (r) {
      var live = riderLiveStatus(r);
      if (f.status && live !== f.status) return false;
      if (f.vehicle && (r.vehicleType || '') !== f.vehicle) return false;
      if (f.area && riderArea(r) !== f.area) return false;
      var q = state.q.trim().toLowerCase();
      if (q && [r.name, r.phone, r.riderId].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return sortList(list, 'riders');
  }
  function filteredUsers() {
    var f = state.filters.users;
    var list = state.users.filter(function (u) {
      var blocked = !!u.isBlocked;
      if ((f.status === 'blocked' || f.status === 'banned') && !blocked) return false;
      if (f.status === 'active' && blocked) return false;
      if (f.area && userArea(u) !== f.area) return false;
      var q = state.q.trim().toLowerCase();
      if (q && [u.name, u.phone, u.id, u.userId].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return sortList(list, 'users');
  }
  function riderLiveStatus(r) {
    if (r.active === false) return 'banned';
    var active = state.orders.some(function (o) { return o.riderId === r.riderId && isActiveStatus(o.status); });
    if (active) return 'busy';
    return r.availabilityStatus || 'offline';
  }
  function riderArea(r) {
    return areaOf(r.assignedZone, r.currentLat ? [Number(r.currentLat), Number(r.currentLng)] : null);
  }
  function userArea(u) {
    var loc = (u.locations || [])[0];
    return areaOf(loc && (loc.addressLine1 || loc.label), loc ? [loc.lat, loc.lng] : null);
  }
  function riderStats(r) {
    var mine = state.orders.filter(function (o) { return o.riderId === r.riderId; });
    var today = mine.filter(function (o) { return isToday(o.createdAt) || (o.status === 'PAYMENT_SUCCESSFUL' && isToday(o.updatedAt)); });
    var kg = today.reduce(function (s, o) { return s + (o.weight || 0); }, 0);
    return { pickups: today.length, kg: Math.round(kg * 10) / 10, all: mine };
  }
  function isConfirmedOrder(order) {
    var status = String(order.status || '').toUpperCase();
    return status !== 'AWAITING_PAYMENT' && status !== 'PENDING_PAYMENT';
  }
  function userStats(u) {
    var mine = state.orders.filter(function (o) { return o.userId === u.id || o.userId === u.userId; });
    var spent = mine.reduce(function (s, o) { return s + Number(o.totalAmount || 0); }, 0);
    var kg = mine.reduce(function (s, o) { return s + (o.weight || 0); }, 0);
    return { orders: mine.filter(isConfirmedOrder).length, spent: spent, kg: kg, list: mine };
  }
  function sortList(items, tab) {
    var spec = state.sort[tab];
    return items.slice().sort(function (a, b) {
      var av = a[spec.key]; var bv = b[spec.key];
      if (spec.key === 'createdAt' || spec.key === 'joined') {
        av = Date.parse(a.createdAt || 0); bv = Date.parse(b.createdAt || 0);
      }
      if (typeof av === 'string') av = av.toLowerCase();
      if (typeof bv === 'string') bv = bv.toLowerCase();
      var c = av < bv ? -1 : av > bv ? 1 : 0;
      return spec.dir === 'desc' ? -c : c;
    });
  }
  function pageSlice(list, key) {
    var size = state.pageSize;
    var page = state.page[key] || 1;
    var max = Math.max(1, Math.ceil(list.length / size));
    if (page > max) page = max;
    var start = (page - 1) * size;
    return { rows: list.slice(start, start + size), page: page, max: max, start: start, total: list.length };
  }

  async function loadAll() {
    state.error = '';
    try {
      var packed = await Promise.all([api.riders(), api.users(), api.orders(), api.available(), api.homeBanner().catch(function () { return null; }), api.orderAvailability().catch(function () { return null; })]);
      state.riders = packed[0] || [];
      state.users = packed[1] || [];
      state.orders = (packed[2] || []).map(enrich);
      state.available = packed[3] || [];
      if (packed[4]) {
        state.banner.imageUrl = packed[4].imageUrl || '';
        state.banner.linkUrl = packed[4].linkUrl || state.banner.linkUrl || '';
        state.banner.updatedAt = packed[4].updatedAt || '';
      }
      if (packed[5]) {
        state.ordering.instantOrdersEnabled = packed[5].instantOrdersEnabled !== false;
        state.ordering.scheduledOrdersEnabled = packed[5].scheduledOrdersEnabled !== false;
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) clearSession();
      state.error = err.message;
    }
    render();
  }

  function kpi() {
    var scoped = state.orders.filter(matchesPickup);
    var today = scoped.filter(onDashboardDate);
    var instant = today.filter(function (o) { return o.isInstant; });
    var scheduled = today.filter(function (o) { return !o.isInstant; });
    var done = today.filter(function (o) { return o.status === 'PAYMENT_SUCCESSFUL'; });
    var pending = scoped.filter(function (o) { return o.status === 'NOT_ASSIGNED'; });
    var onRoute = scoped.filter(function (o) { return isActiveStatus(o.status); });
    var collected = state.orders.filter(function (o) { return o.status === 'PAYMENT_SUCCESSFUL'; });
    var kg = collected.filter(onDashboardDate).reduce(function (s, o) { return s + (o.weight || 0); }, 0);
    var totalKg = collected.reduce(function (s, o) { return s + (o.weight || 0); }, 0);
    var online = state.riders.filter(function (r) { return riderLiveStatus(r) === 'online'; }).length;
    var busy = state.riders.filter(function (r) { return riderLiveStatus(r) === 'busy'; }).length;
    var monthAgo = Date.now() - 30 * 86400000;
    var newUsers = state.users.filter(function (u) { return Date.parse(u.createdAt || 0) >= monthAgo; }).length;
    return {
      today: today.length, instant: instant.length, scheduled: scheduled.length, done: done.length, pending: pending.length,
      onRoute: onRoute.length, kg: kg, totalKg: totalKg, online: online, busy: busy,
      offline: Math.max(0, state.riders.length - online - busy), newUsers: newUsers,
      pickupsToday: done.length, users: state.users.length, riders: state.riders.length,
      orderTotal: state.orders.filter(isConfirmedOrder).length,
    };
  }

  function destroyMaps() {
    if (map) { map.remove(); map = null; }
    if (miniMap) { miniMap.remove(); miniMap = null; }
  }
  function destroyCharts() {
    Object.keys(charts).forEach(function (k) { charts[k].destroy(); delete charts[k]; });
  }

  function render() {
    destroyMaps();
    destroyCharts();
    document.getElementById('app').innerHTML = loggedIn() ? shellHtml() : loginHtml();
    bind();
    if (loggedIn() && state.tab === 'map') drawMap();
    if (loggedIn() && state.tab === 'dashboard') drawCharts();
    if (loggedIn() && state.drawer && (state.tab === 'riders' || state.tab === 'map')) drawMiniMap();
    restoreFocus();
  }

  function loginHtml() {
    return '<div class="login-wrap"><form class="login-card" id="login-form">' +
      '<img src="icon.png" alt="ZeroBin"><h1>ZeroBin Admin</h1>' +
      '<input id="phone" inputmode="numeric" placeholder="Phone number" value="' + esc(state.phone) + '"' + (state.sent ? ' disabled' : '') + '>' +
      (state.sent ? '<input id="otp" inputmode="numeric" placeholder="6-digit OTP" value="' + esc(state.otp) + '">' : '') +
      '<button class="btn btn-primary full" ' + (state.busy ? 'disabled' : '') + '>' + (state.busy ? 'Please wait…' : state.sent ? 'Verify OTP' : 'Send OTP') + '</button>' +
      (state.sent ? '<button type="button" class="link" id="change-number" style="margin-top:12px">Change number</button>' : '') +
      (state.error ? '<div class="error">' + esc(state.error) + '</div>' : '') +
      '</form></div>';
  }

  function ordersTillToday() {
    var today = todayISO();
    return state.orders.filter(function (order) {
      if (!isConfirmedOrder(order)) return false;
      var day = order.isInstant ? dayKey(order.createdAt) : (order.day || dayKey(order.scheduledStartAt || order.createdAt));
      return !!day && day <= today;
    }).length;
  }
  function shellHtml() {
    var name = state.user.firstName || 'Admin';
    var title = { dashboard: ['Good ' + greeting() + ', ' + name, "Here's what's happening with ZeroBin on " + selectedDateLabel() + '.'], orders: ['Orders', 'Manage instant pickups and scheduled bookings'], map: ['Map', 'Live tracking, order density and rider assignment across the city'], riders: ['Riders', 'Manage rider availability, assignments and performance'], users: ['Users', 'Manage customer accounts, addresses, orders and Green Points'], notifications: ['Notifications', 'Send alerts, and publish the home banner under Learn more about ZeroBin'] }[state.tab];
    var nav = TABS.map(function (t) {
      return '<button class="nav-btn' + (state.tab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' + icon(t.icon) + ' ' + t.label + '</button>';
    }).join('');
    return '<div class="shell"><aside class="sidebar">' +
      '<div class="brand"><img src="icon.png" alt=""><div><b>ZEROBIN</b><span>Admin</span></div></div>' +
      nav + '<div class="sidebar-foot">Cleaner Cities<br>Greener Tomorrows</div></aside>' +
      '<main class="main"><div class="head"><div><h2>' + esc(title[0]) + '</h2><p>' + esc(title[1]) + '</p></div>' +
      '<div class="head-right">' +
      (state.tab === 'orders'
        ? '<div class="head-stat"><em>Total orders till today</em><b>' + ordersTillToday() + '</b><span>Normal and scheduled</span></div>'
        : '') +
      '<div class="avatar"><i>' + esc(initials(name)) + '</i><div>' + esc(name) + '<div style="font-size:11px;color:#6b7f73;font-weight:600">Admin</div></div></div>' +
      '<button class="btn btn-soft" id="logout">Log out</button></div></div>' +
      (state.error ? '<div class="error" style="margin-bottom:12px">' + esc(state.error) + '</div>' : '') +
      pageHtml() + '</main></div>' + modalHtml();
  }
  function greeting() {
    var h = istDate(new Date()).getUTCHours();
    return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
  }

  function pageHtml() {
    if (state.tab === 'dashboard') return dashboardHtml();
    if (state.tab === 'orders') return ordersHtml();
    if (state.tab === 'riders') return ridersHtml();
    if (state.tab === 'users') return usersHtml();
    if (state.tab === 'notifications') return notificationsHtml();
    return mapHtml();
  }

  function noticeControls(audience, typeHidden) {
    return '<label class="field">Send to<select id="notice-audience" style="width:100%;margin-top:4px;border:1px solid #d7e3da;border-radius:12px;padding:10px;font:inherit;background:#fff">' +
      '<option value="users"' + (audience === 'users' ? ' selected' : '') + '>Customers</option>' +
      '<option value="riders"' + (audience === 'riders' ? ' selected' : '') + '>Riders</option>' +
      '<option value="all"' + (audience === 'all' ? ' selected' : '') + '>Customers and riders</option>' +
      '</select></label>' +
      (typeHidden ? '' : '<label class="field">Type<select id="notice-kind" style="width:100%;margin-top:4px;border:1px solid #d7e3da;border-radius:12px;padding:10px;font:inherit;background:#fff"><option value="promotions"' + (state.notice.category === 'promotions' ? ' selected' : '') + '>Promotions &amp; Offers</option><option value="newsletter"' + (state.notice.category === 'newsletter' ? ' selected' : '') + '>Newsletter</option></select></label>');
  }
  function notificationsHtml() {
    var audience = state.notice.audience || 'users';
    var typeHidden = audience === 'riders';
    var newsletter = !typeHidden && state.notice.category === 'newsletter';
    if (newsletter) {
      return '<div class="card" style="max-width:640px"><h3>Newsletter</h3>' +
        '<p style="color:#6b7f73;margin:6px 0 14px">Publishes the image under Learn more about ZeroBin. No title, message, or phone alert.</p>' +
        noticeControls(audience, false) +
        homeBannerHtml() +
        '</div>';
    }
    return '<div class="card" style="max-width:560px"><h3>Post a notification</h3>' +
      '<p style="color:#6b7f73;margin:6px 0 14px">Sends to phones that have the app installed, logged in, and notifications allowed. Use a real device, not a simulator.</p>' +
      noticeControls(audience, typeHidden) +
      '<label class="field">Title<input id="notice-title" maxlength="80" value="' + esc(state.notice.title) + '" placeholder="It\'s Diwali"></label>' +
      '<label class="field">Message<textarea id="notice-body" maxlength="240" rows="4" style="width:100%;margin-top:4px;border:1px solid #d7e3da;border-radius:12px;padding:10px;font:inherit" placeholder="Write the message">' + esc(state.notice.body) + '</textarea></label>' +
      '<button class="btn btn-primary" id="send-notice" style="margin-top:14px"' + (state.busy ? ' disabled' : '') + '>' + (audience === 'riders' ? 'Send to riders' : audience === 'all' ? 'Send to customers and riders' : 'Send to customers') + '</button>' +
      (state.notice.result ? '<p style="margin-top:12px;color:#16803c;font-weight:700">' + esc(state.notice.result) + '</p>' : '') +
      '</div>';
  }
  function homeBannerHtml() {
    var live = state.banner.preview || state.banner.imageUrl;
    return '<div class="banner-spec" style="margin-top:16px"><b>Home card</b><span>948 × 209 px</span><span>4.5:1</span><span>JPEG or PNG</span></div>' +
      '<ul class="banner-notes">' +
      '<li>The Learn more card is <b>948 × 209 px</b>. A file at that size fills it.</li>' +
      '<li>Any other size can still be published. The dashboard warns you, and the app fits the image into that card.</li>' +
      '</ul>' +
      (live ? '<img class="banner-preview" alt="Home banner preview" src="' + esc(live) + '">' : '<div class="banner-empty">No banner published</div>') +
      '<label class="field">Image<div class="file-picker"><span class="btn btn-ghost">Choose image<input id="banner-file" type="file" accept="image/jpeg,image/png,image/webp"></span><span class="file-name">' + esc(state.banner.fileName || 'No file chosen') + '</span></div></label>' +
      '<label class="field">Link when tapped (optional)<input id="banner-link" value="' + esc(state.banner.linkUrl || '') + '" placeholder="https://zerobin.in"></label>' +
      (state.banner.warning ? '<p class="banner-warn">' + esc(state.banner.warning) + '</p>' : '') +
      '<div class="row" style="justify-content:flex-start">' +
      '<button class="btn btn-primary" id="publish-banner"' + (state.busy || !state.banner.pending ? ' disabled' : '') + '>' + (state.banner.warning ? 'Publish anyway' : 'Publish banner') + '</button>' +
      '<button class="btn btn-danger" id="remove-banner"' + (state.busy || !state.banner.imageUrl ? ' disabled' : '') + '>Remove</button>' +
      '</div>' +
      (state.banner.result ? '<p style="margin-top:12px;color:#16803c;font-weight:700">' + esc(state.banner.result) + '</p>' : '');
  }

  function scheduledRows(list) {
    if (!list.length) return '<tr><td colspan="7">No scheduled pickups on this date.</td></tr>';
    return list.map(function (o) {
      return '<tr><td>ZB-' + esc(o.displayId) + '</td><td>' + esc(o.customerName) + '<div style="color:#6b7f73">' + esc(o.customerPhone) + '</div></td><td>' + esc(o.pickupAddress || o.area) + '</td><td>' + esc(fmtTime(o.scheduledStartAt)) + '</td><td>' + esc(o.slot) + '</td><td><span class="' + pillFor(o.status) + '">' + esc(statusLabel(o.status)) + '</span></td><td><button class="btn btn-ghost btn-sm" data-open="' + esc(o.id) + '">View</button></td></tr>';
    }).join('');
  }
  function scheduledListHtml() {
    if (state.filters.orders.pickup === 'normal') return '';
    var due = state.orders.filter(function (o) { return !o.isInstant && o.day === state.selectedDate; });
    var upcoming = state.orders.filter(function (o) { return !o.isInstant && o.day > state.selectedDate; })
      .sort(function (a, b) { return String(a.scheduledStartAt).localeCompare(String(b.scheduledStartAt)); })
      .slice(0, 8);
    var head = '<tr><th>Order</th><th>Customer</th><th>Address</th><th>Pickup</th><th>Slot</th><th>Status</th><th></th></tr>';
    return '<div class="card" style="margin-bottom:16px"><h3>Scheduled for ' + esc(selectedDateLabel()) + '</h3><table class="table"><thead>' + head + '</thead><tbody>' + scheduledRows(due) + '</tbody></table></div>' +
      (upcoming.length ? '<div class="card" style="margin-bottom:16px"><h3>Coming up</h3><table class="table"><thead>' + head + '</thead><tbody>' + scheduledRows(upcoming) + '</tbody></table></div>' : '');
  }
  function orderPauseHtml() {
    function row(id, title, sub, on) {
      return '<div class="pause-row"><div><b>' + title + '</b><span>' + sub + '</span></div>' +
        '<span class="pause-state ' + (on ? 'on' : 'off') + '">' + (on ? 'Enabled' : 'Disabled') + '</span>' +
        '<button class="btn ' + (on ? 'btn-danger' : 'btn-primary') + '" id="' + id + '"' + (state.busy ? ' disabled' : '') + '>' +
        (on ? 'Disable' : 'Enable') + '</button></div>';
    }
    return '<div class="card" style="margin-bottom:16px"><h3 style="margin:0 0 4px">Order placement</h3>' +
      '<p class="pause-note">Disable instant or scheduled orders when riders are busy. Customers see the Surge Hour screen.</p>' +
      row('toggle-instant', 'Instant orders', 'Book Now', state.ordering.instantOrdersEnabled !== false) +
      row('toggle-scheduled', 'Scheduled orders', 'Schedule Later', state.ordering.scheduledOrdersEnabled !== false) +
      '</div>';
  }
  function dashboardHtml() {
    var k = kpi();
    return orderPauseHtml() +
      '<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><label class="date-chip date-picker" id="date-picker" title="Choose date">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>' +
      '<input type="date" id="dash-date" value="' + esc(state.selectedDate) + '"></label></div>' +
      statRow([
      { cls: 'mint', label: 'Total Orders', value: k.today, sub: selectedDateLabel() },
      { cls: 'sand', label: 'Normal', value: k.instant, sub: 'Booked for this date' },
      { cls: 'lilac', label: 'Scheduled', value: k.scheduled, sub: 'Pickup on this date' },
      { cls: 'cream', label: 'Completed Pickups', value: k.done, sub: selectedDateLabel() },
    ], 4) +
      statRow([
      { cls: 'mint', label: 'Total waste collected', value: formatKg(k.totalKg), sub: 'All completed pickups' },
      { cls: 'sand', label: state.selectedDate === todayISO() ? 'Waste collected today' : 'Waste collected', value: formatKg(k.kg), sub: selectedDateLabel() },
    ], 2) + scheduledListHtml() +
      '<div class="charts"><div class="card"><em>Orders Trend</em><div class="chart-box"><canvas id="c-trend"></canvas></div></div>' +
      '<div class="card"><em>Orders by Area</em><div class="chart-box"><canvas id="c-area"></canvas></div></div>' +
      '<div class="card"><em>Orders by Time Slot</em><div class="chart-box"><canvas id="c-slot"></canvas></div></div></div>' +
      '<div class="charts-2"><div class="card"><em>Waste Collected</em><div class="chart-box"><canvas id="c-waste"></canvas></div></div>' +
      '<div class="card"><em>Waste by Category</em><div class="chart-box"><canvas id="c-cat"></canvas></div></div>' +
      '<div class="card"><em>Order Type</em><div class="chart-box"><canvas id="c-type"></canvas></div></div>' +
      '<div class="card"><em>Peak Demand</em><div style="padding-top:28px"><b style="font-size:22px">Highest between</b><div style="font-size:28px;color:var(--primary);font-weight:800;margin-top:8px">' + peakSlot() + '</div></div></div></div>';
  }
  function formatKg(n) {
    var v = Number(n) || 0;
    var text = Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);
    return text + ' kg';
  }
  function statRow(items, n) {
    return '<div class="stats s' + n + '">' + items.map(function (s) {
      return '<div class="stat ' + (s.cls || '') + '"><em>' + esc(s.label) + '</em><b>' + esc(s.value) + '</b><span>' + esc(s.sub || '') + '</span></div>';
    }).join('') + '</div>';
  }
  function peakSlot() {
    var counts = { '10am-1pm': 0, '1pm-4pm': 0, '4pm-7pm': 0, '7pm-10pm': 0 };
    state.orders.filter(function (o) { return matchesPickup(o) && (o.isInstant ? isOnDate(o.createdAt) : o.day === state.selectedDate); }).forEach(function (o) {
      var h = istDate(o.isInstant ? o.createdAt : (o.scheduledStartAt || o.createdAt)).getUTCHours();
      if (h < 13) counts['10am-1pm']++; else if (h < 16) counts['1pm-4pm']++; else if (h < 19) counts['4pm-7pm']++; else counts['7pm-10pm']++;
    });
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
  }

  function ordersHtml() {
    var days = upcomingDays();
    var list = filteredOrders();
    var pg = pageSlice(list, 'orders');
    var confirmed = state.orders.filter(isConfirmedOrder);
    var scheduledOrders = confirmed.filter(function (o) { return !o.isInstant; });
    var normalOrders = confirmed.filter(function (o) { return o.isInstant; });
    var viewingToday = state.selectedDate === todayISO();
    var scheduledOnDate = scheduledOrders.filter(function (o) { return o.day === state.selectedDate; }).length;
    var normalOnDate = normalOrders.filter(onDashboardDate).length;
    var mode = orderMode();
    var scheduledCards = statRow([
      { cls: 'lilac', label: 'Total scheduled orders', value: scheduledOrders.length, sub: 'All pickup dates' },
      { cls: 'sand', label: viewingToday ? 'Scheduled today' : 'Scheduled', value: scheduledOnDate, sub: selectedDateLabel() },
    ], 2);
    var normalCards = statRow([
      { cls: 'mint', label: 'Total normal orders', value: normalOrders.length, sub: 'All bookings' },
      { cls: 'sand', label: viewingToday ? 'Normal today' : 'Normal', value: normalOnDate, sub: selectedDateLabel() },
      { label: 'New orders', value: normalOrders.filter(function (o) { return o.status === 'NOT_ASSIGNED'; }).length, sub: 'Awaiting rider assignment' },
      { cls: 'cream', label: 'Completed', value: normalOrders.filter(function (o) { return o.status === 'PAYMENT_SUCCESSFUL' && onDashboardDate(o); }).length, sub: selectedDateLabel() },
    ], 4);
    var schedulePicker = '<div class="day-row">' + days.map(function (d, i) {
      var n = scheduledOrders.filter(function (o) { return o.day === d.key; }).length;
      return '<button class="day' + (d.key === state.selectedDate ? ' active' : '') + '" data-day="' + i + '"><span>' + d.dow + '</span><b>' + d.num + ' ' + d.mon + '</b><span>' + n + ' orders</span></button>';
    }).join('') + '</div>' +
      '<div class="slot-row">' + SLOTS.map(function (s) {
        return '<button class="slot' + (state.scheduleSlot === s.id ? ' active' : '') + '" data-slot="' + s.id + '">' + s.label + '</button>';
      }).join('') + '</div>';
    var top = mode === 'scheduled'
      ? scheduledCards + schedulePicker
      : mode === 'instant'
        ? normalCards
        : normalCards + scheduledCards;
    var rows = pg.rows.map(function (o) {
      var action = o.status === 'NOT_ASSIGNED'
        ? '<button class="btn btn-primary btn-sm" data-open="' + esc(o.id) + '">Assign Rider</button>'
        : '<button class="btn btn-ghost btn-sm" data-open="' + esc(o.id) + '">View</button>';
      var typeCell = o.isInstant ? 'Normal' : 'Scheduled';
      return '<tr><td>ZB-' + esc(o.displayId) + '</td><td><span class="' + pillFor(o.status) + '">' + esc(statusLabel(o.status)) + '</span></td><td>' + typeCell + '</td><td>' + esc(o.customerName) + '<div style="color:#6b7f73">' + esc(o.customerPhone) + '</div></td><td>' + esc(o.pickupAddress || o.area) + '</td><td>' + esc(o.waste) + '</td><td>' + esc(o.bag) + '</td><td>' + esc(fmtTime(o.createdAt)) + '</td><td>' + esc(o.isInstant ? '—' : o.slot) + '</td><td>' + esc(o.riderName || '—') + '</td><td>' + action + '</td></tr>';
    }).join('');
    return '<div class="tabs-lg">' +
      '<button class="tab-lg' + (orderMode() === 'instant' ? ' active' : '') + '" data-mode="instant">Normal</button>' +
      '<button class="tab-lg' + (orderMode() === 'scheduled' ? ' active' : '') + '" data-mode="scheduled">Scheduled</button>' +
      '<span class="count"></span><button class="btn btn-ghost" id="refresh">Refresh</button>' +
      '<button class="btn btn-primary" data-export="orders">Export</button></div>' + top +
      filtersBar('orders') +
      '<div class="card"><table class="table"><thead><tr>' +
      th('orders', 'displayId', 'Order ID') + th('orders', 'status', 'Status') + '<th>Pickup Type</th>' + th('orders', 'customerName', 'Customer') +
      th('orders', 'area', 'Address / Area') + th('orders', 'waste', 'Waste Type') + th('orders', 'bag', 'Size') +
      th('orders', 'createdAt', 'Booked At') + '<th>Pickup Slot</th>' + th('orders', 'riderName', 'Rider') + '<th>Action</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="11">No orders on ' + esc(selectedDateLabel()) + '.</td></tr>') + '</tbody></table>' + pager(pg, 'orders') + '</div>';
  }

  function ridersHtml() {
    var k = kpi();
    var list = filteredRiders();
    var pg = pageSlice(list, 'riders');
    var rows = pg.rows.map(function (r) {
      var st = riderStats(r);
      var live = riderLiveStatus(r);
      return '<tr><td><span class="rider-name">' + riderAvatar(r, 36) + esc(r.name) + '</span></td><td>' + esc(r.phone) + '</td><td>' + esc(r.vehicleType || 'bike') + '</td><td>' + esc(riderArea(r)) + '</td><td>' + st.pickups + '</td><td>' + st.kg + ' kg</td><td><span class="' + pillFor(live) + '">' + esc(statusLabel(live)) + '</span></td><td><button class="link" data-drawer="rider:' + esc(r.riderId) + '">View</button></td></tr>';
    }).join('');
    var body = '<div class="card">' + filtersBar('riders') + '<table class="table"><thead><tr>' +
      th('riders', 'name', 'Name') + '<th>Phone</th><th>Vehicle</th>' + th('riders', 'assignedZone', 'Area / Zone') +
      '<th>Today\'s Pickups</th><th>Collected</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="8">No riders match these filters.</td></tr>') + '</tbody></table>' + pager(pg, 'riders') + '</div>';
    return statRow([
      { label: 'Total Riders', value: k.riders, sub: 'in the fleet' },
      { cls: 'mint', label: 'Online', value: k.online, sub: 'available now' },
      { cls: 'sand', label: 'On Route', value: k.busy, sub: 'with active pickups' },
      { cls: 'lilac', label: 'Offline', value: k.offline, sub: '' },
      { cls: 'cream', label: 'Pickups Today', value: k.pickupsToday, sub: 'across all riders' },
    ], 5) + '<div style="display:flex;justify-content:flex-end;margin:-8px 0 12px"><button class="btn btn-primary" data-modal="rider">+ Add Rider</button> <button class="btn btn-ghost" data-export="riders" style="margin-left:8px">Export</button></div>' +
      (state.drawer && state.drawer.type === 'rider' ? '<div class="split">' + body + riderDrawer() + '</div>' : body);
  }

  function usersHtml() {
    var k = kpi();
    var list = filteredUsers();
    var pg = pageSlice(list, 'users');
    var rows = pg.rows.map(function (u) {
      var st = userStats(u);
      var status = u.isBlocked ? 'blocked' : 'active';
      return '<tr><td>' + esc(String(u.id || '').slice(-6).toUpperCase()) + '</td><td>' + esc(u.name) + '</td><td>' + esc(u.phone) + '</td><td>' + esc(userArea(u)) + '</td><td>' + st.orders + '</td><td>₹' + Math.round(st.spent) + '</td><td>' + esc(u.greenPointsTotal || 0) + '</td><td><span class="' + (u.isBlocked ? 'pill bad' : 'pill') + '">' + (u.isBlocked ? 'Banned' : 'Active') + '</span></td><td>' + esc(fmtDay(u.createdAt || u.lastUpdated)) + '</td><td><button class="link" data-drawer="user:' + esc(u.id) + '">View</button></td></tr>';
    }).join('');
    var body = '<div class="card">' + filtersBar('users') + '<table class="table"><thead><tr>' +
      '<th>User ID</th>' + th('users', 'name', 'Name') + th('users', 'phone', 'Phone') + '<th>Area / Zone</th><th>Total Orders</th><th>Total Spent</th>' +
      th('users', 'greenPointsTotal', 'Green Points') + '<th>Status</th>' + th('users', 'createdAt', 'Joined On') + '<th>Action</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="10">No users match these filters.</td></tr>') + '</tbody></table>' + pager(pg, 'users') + '</div>';
    return statRow([
      { label: 'Total Users', value: k.users, sub: '' },
      { cls: 'mint', label: 'New Users (30 days)', value: k.newUsers, sub: '' },
      { cls: 'sand', label: 'Total Orders', value: k.orderTotal, sub: 'Confirmed bookings' },
      { cls: 'cream', label: 'Total Waste Collected', value: formatKg(k.totalKg), sub: 'All completed pickups' },
    ], 4) + '<div style="display:flex;justify-content:flex-end;margin:-8px 0 12px"><button class="btn btn-primary" data-modal="user">+ Add User</button> <button class="btn btn-ghost" data-export="users" style="margin-left:8px">Export</button></div>' +
      (state.drawer && state.drawer.type === 'user' ? '<div class="split">' + body + userDrawer() + '</div>' : body);
  }

  function mapHtml() {
    var k = kpi();
    var layers = state.filters.map.layers;
    return statRow([
      { label: 'Total Users', value: k.users, sub: '' },
      { label: 'Total Riders', value: k.riders, sub: k.online + ' online' },
      { cls: 'sand', label: 'Pending Orders', value: k.pending, sub: 'unassigned' },
      { cls: 'lilac', label: 'On Route Orders', value: k.onRoute, sub: 'in progress' },
      { cls: 'mint', label: 'Completed Orders', value: k.done, sub: selectedDateLabel() },
    ], 5) +
      '<div class="chip-row">' +
      ['orders', 'riders', 'users'].map(function (v) {
        return '<button class="chip' + (state.filters.map.view === v ? ' active' : '') + '" data-map-view="' + v + '">' + v.charAt(0).toUpperCase() + v.slice(1) + '</button>';
      }).join('') +
      select('map-area', 'All Areas', AREAS.map(function (a) { return a.name; }).concat(['Other']), state.filters.map.area) +
      '</div>' +
      '<div class="split"><div class="card map-wrap"><div class="layers"><b>Map Layers</b>' +
      layerCheck('clusters', 'Order Clusters', layers.clusters) +
      layerCheck('riders', 'Rider Locations', layers.riders) +
      layerCheck('zones', 'Service Zones', layers.zones) +
      layerCheck('users', 'User Locations', layers.users) +
      layerCheck('bounds', 'Zone Boundaries', layers.bounds) +
      '</div><div class="map" id="map"></div></div>' + mapRail() + '</div>';
  }
  function layerCheck(id, label, on) {
    return '<label><input type="checkbox" data-layer="' + id + '"' + (on ? ' checked' : '') + '> ' + label + '</label>';
  }
  function mapRail() {
    var view = state.filters.map.view;
    var items = view === 'riders' ? filteredRiders() : view === 'users' ? filteredUsers() : filteredOrders().slice(0, 40);
    var list = items.slice(0, 24).map(function (item) {
      if (view === 'riders') {
        return '<button class="rail-item" data-drawer="rider:' + esc(item.riderId) + '"><span class="rider-name">' + riderAvatar(item, 32) + '<span><b>' + esc(item.name) + '</b><div>' + esc(statusLabel(riderLiveStatus(item))) + ' · ' + esc(item.phone) + '</div></span></span></button>';
      }
      if (view === 'users') {
        return '<button class="rail-item" data-drawer="user:' + esc(item.id) + '"><b>' + esc(item.name) + '</b><div>' + esc(item.phone) + ' · ' + esc(userArea(item)) + '</div></button>';
      }
      return '<button class="rail-item" data-open="' + esc(item.id) + '"><b>ZB-' + esc(item.displayId) + '</b> <span class="' + pillFor(item.status) + '">' + esc(statusLabel(item.status)) + '</span><div>' + esc(item.customerName) + ' · ' + esc(item.area) + '</div></button>';
    }).join('');
    return '<div class="rail"><div class="card"><b>' + (view.charAt(0).toUpperCase() + view.slice(1)) + ' (' + items.length + ')</b><div class="rail-list">' + list + '</div></div>' +
      (state.drawer && state.drawer.type === 'rider' ? riderDrawer() : state.drawer && state.drawer.type === 'order' ? orderDrawer() : state.drawer && state.drawer.type === 'user' ? userDrawer() : '') +
      '</div>';
  }

  function riderDrawer() {
    var r = riderById(state.drawer.id);
    if (!r) return '';
    var st = riderStats(r);
    var live = riderLiveStatus(r);
    var recent = st.all.slice(0, 6).map(function (o) {
      return '<div class="kv">' + esc(fmtTime(o.createdAt)) + ' · ZB-' + esc(o.displayId) + ' · ' + esc(statusLabel(o.status)) + '</div>';
    }).join('');
    var banned = r.active === false;
    return '<div class="card detail"><div class="rider-photo-row">' + riderAvatar(r, 84) +
      '<div><h3>' + esc(r.name) + '</h3><div class="kv">' + esc(r.phone) + ' · ' + esc(r.vehicleType || 'bike') + '</div>' +
      '<label class="btn btn-ghost btn-sm photo-btn">' + (state.uploadingPhoto === r.riderId ? 'Saving photo…' : 'Change photo') +
      '<input type="file" accept="image/jpeg,image/png,image/webp" data-photo-rider="' + esc(r.riderId) + '"' + (state.uploadingPhoto ? ' disabled' : '') + '></label></div></div>' +
      '<span class="' + pillFor(live) + '">' + esc(statusLabel(live)) + '</span>' +
      (banned ? '<div class="kv">This rider cannot go online or accept pickups.</div>' : '') +
      '<div class="mini-map" id="mini-map"></div>' +
      '<div class="kv">Today: <b>' + st.pickups + '</b> pickups · <b>' + st.kg + ' kg</b></div>' +
      '<div style="margin-top:10px"><b>Recent activity</b>' + (recent || '<div class="kv">No pickups yet</div>') + '</div>' +
      '<div class="row"><button class="btn btn-ghost" data-edit-rider="' + esc(r.riderId) + '">Edit</button>' +
      '<button class="' + (banned ? 'btn btn-primary' : 'btn btn-danger') + '" data-ban-rider="' + esc(r.riderId) + '">' + (banned ? 'Unban' : 'Ban') + '</button>' +
      '<button class="btn btn-soft" id="close-drawer">Close</button></div></div>';
  }
  function userDrawer() {
    var u = state.users.filter(function (x) { return x.id === state.drawer.id; })[0];
    if (!u) return '';
    var st = userStats(u);
    var recent = st.list.slice(0, 6).map(function (o) {
      return '<div class="kv">ZB-' + esc(o.displayId) + ' · ' + esc(statusLabel(o.status)) + ' · ₹' + Math.round(o.totalAmount || 0) + '</div>';
    }).join('');
    var addresses = (u.locations || []).map(function (l) {
      return '<div class="kv"><b>' + esc(l.label || 'Address') + '</b><br>' + esc([l.addressLine1, l.addressLine2, l.landmark].filter(Boolean).join(', ')) + '</div>';
    }).join('');
    var blocked = !!u.isBlocked;
    return '<div class="card detail"><h3>' + esc(u.name) + '</h3><div class="kv">' + esc(u.phone) + '</div>' +
      '<div class="kv">' + (blocked ? 'Banned' : 'Active') + ' · ' + esc(u.greenPointsTotal || 0) + ' Green Points</div>' +
      (blocked ? '<div class="kv">This user cannot log in or book pickups.</div>' : '') +
      '<div style="margin-top:10px"><b>Recent orders</b>' + (recent || '<div class="kv">No orders</div>') + '</div>' +
      '<div style="margin-top:10px"><b>Saved addresses</b>' + (addresses || '<div class="kv">None</div>') + '</div>' +
      '<div class="row"><button class="btn btn-ghost" data-edit-user="' + esc(u.id) + '">Edit</button>' +
      '<button class="' + (blocked ? 'btn btn-primary' : 'btn btn-danger') + '" data-ban-user="' + esc(u.id) + '">' + (blocked ? 'Unban' : 'Ban') + '</button>' +
      '<button class="btn btn-soft" id="close-drawer">Close</button></div></div>';
  }
  function orderDrawer() {
    var o = state.orders.filter(function (x) { return x.id === state.drawer.id; })[0];
    if (!o) return '';
    var opts = state.riders.filter(function (r) { return r.active !== false; }).map(function (r) { return '<option value="' + esc(r.riderId) + '">' + esc(r.name) + '</option>'; }).join('');
    var completed = o.status === 'PAYMENT_SUCCESSFUL';
    return '<div class="card detail"><h3>ZB-' + esc(o.displayId) + '</h3>' +
      '<span class="' + pillFor(o.status) + '">' + esc(statusLabel(o.status)) + '</span>' +
      '<div class="kv">' + esc(o.customerName) + ' · ' + esc(o.customerPhone) + '</div>' +
      '<div class="kv">' + esc(o.pickupAddress) + '</div>' +
      '<div class="kv">' + (o.isInstant ? 'Normal pickup' : 'Scheduled pickup') + (o.isInstant ? '' : ' · ' + esc(o.slot)) + '</div>' +
      '<div class="kv">' + esc(o.waste) + ' · ' + esc(o.bag) + (o.isInstant ? '' : ' · ' + esc(fmtTime(o.scheduledStartAt))) + '</div>' +
      (o.otpPlain ? '<div class="kv"><b>Pickup OTP</b> ' + esc(o.otpPlain) + '</div>' : '') +
      (o.status === 'NOT_ASSIGNED' ? '<div class="field">Assign rider<select id="assign-rider"><option value="">Choose rider</option>' + opts + '</select></div>' : '<div class="kv">Rider: ' + esc(o.riderName || '—') + '</div>') +
      '<div class="field">Change status<select id="order-status"' + (completed ? ' disabled' : '') + '>' + orderStatusOptions(o.status) + '</select></div>' +
      '<div class="kv">' + (completed ? 'Completed orders cannot be changed.' : 'If payment later succeeded, set this to Not Assigned so a rider can take it.') + '</div>' +
      '<div class="row"><button class="btn btn-primary" id="save-order-status"' + (completed ? ' disabled' : '') + '>Update status</button>' +
      (o.status !== 'NOT_ASSIGNED' && o.status !== 'PAYMENT_SUCCESSFUL' ? '<button class="btn btn-danger" id="cancel-order">Cancel</button>' : '') +
      '<button class="btn btn-soft" id="close-drawer">Close</button></div></div>';
  }

  function filtersBar(tab) {
    var f = state.filters[tab];
    var search = '<input class="search" id="search" placeholder="Search" value="' + esc(state.q) + '">';
    if (tab === 'orders') {
      return '<div class="filters">' + search + pickupSelect() +
        select('status', 'All Status', unique(state.orders, 'status'), f.status) +
        select('area', 'All Areas', unique(state.orders, 'area'), f.area) +
        select('waste', 'All Waste Types', unique(state.orders, 'waste'), f.waste) +
        select('size', 'All Sizes', ['Small', 'Medium', 'Large'], f.size) +
        '<input class="select" type="date" id="filter-date" value="' + esc(state.selectedDate) + '">' +
        '<button class="btn btn-ghost" id="clear-filters">Clear Filters</button></div>';
    }
    if (tab === 'riders') {
      return '<div class="filters">' + search +
        select('status', 'All Status', ['online', 'busy', 'offline', 'banned'], f.status) +
        select('area', 'All Areas', AREAS.map(function (a) { return a.name; }), f.area) +
        select('vehicle', 'All Vehicles', unique(state.riders, 'vehicleType'), f.vehicle) +
        '<button class="btn btn-ghost" id="clear-filters">Reset</button></div>';
    }
    return '<div class="filters">' + search +
      select('area', 'All Areas', AREAS.map(function (a) { return a.name; }), f.area) +
      select('status', 'All Status', ['active', 'banned'], f.status) +
      '<button class="btn btn-ghost" id="clear-filters">Clear Filters</button></div>';
  }
  function unique(items, key) {
    var s = {};
    items.forEach(function (i) { if (i[key]) s[i[key]] = true; });
    return Object.keys(s).sort();
  }
  function select(name, label, options, value) {
    return '<select class="select" data-filter-name="' + name + '"><option value="">' + esc(label) + '</option>' +
      options.filter(Boolean).map(function (o) {
        return '<option value="' + esc(o) + '"' + (value === o ? ' selected' : '') + '>' + esc(statusLabel(o) === o ? o : statusLabel(o)) + '</option>';
      }).join('') + '</select>';
  }
  function th(tab, key, label) {
    var spec = state.sort[tab];
    return '<th data-sort-tab="' + tab + '" data-sort-key="' + key + '">' + esc(label) + (spec.key === key ? (spec.dir === 'asc' ? ' ↑' : ' ↓') : '') + '</th>';
  }
  function pager(pg, key) {
    var from = pg.total ? pg.start + 1 : 0;
    var to = Math.min(pg.start + state.pageSize, pg.total);
    return '<div class="pager"><span>Showing ' + from + '-' + to + ' of ' + pg.total + '</span><div>' +
      '<button class="btn btn-soft btn-sm" data-page="' + key + ':prev">Prev</button> ' + pg.page + ' / ' + pg.max +
      ' <button class="btn btn-soft btn-sm" data-page="' + key + ':next">Next</button></div></div>';
  }

  function modalHtml() {
    if (state.modal === 'rider' || (state.modal && state.modal.kind === 'rider-edit')) {
      var r = state.modal.kind === 'rider-edit' ? riderById(state.modal.id) : { name: '', phone: '', vehicleType: 'bike', active: true, availabilityStatus: 'offline', assignedZone: '' };
      return '<div class="modal-bg" id="modal-bg"><form class="modal" id="save-form"><h3>' + (r.riderId ? 'Edit rider' : 'Add rider') + '</h3>' +
        field('name', 'Name', r.name) + field('phone', 'Phone', r.phone) + field('vehicleType', 'Vehicle', r.vehicleType || 'bike') +
        field('assignedZone', 'Area / Zone', r.assignedZone || '') +
        '<div class="field">Status<select name="availabilityStatus">' + ['online', 'offline', 'busy'].map(function (s) { return '<option' + (r.availabilityStatus === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
        '<div class="row"><button type="button" class="btn btn-ghost" id="close-modal">Close</button><button class="btn btn-primary">Save</button></div></form></div>';
    }
    if (state.modal === 'user' || (state.modal && state.modal.kind === 'user-edit')) {
      var u = state.modal.kind === 'user-edit' ? state.users.filter(function (x) { return x.id === state.modal.id; })[0] : { name: '', phone: '', email: '', greenPointsTotal: 0, isBlocked: false };
      return '<div class="modal-bg" id="modal-bg"><form class="modal" id="save-form"><h3>' + (u.id ? 'Edit user' : 'Add user') + '</h3>' +
        field('name', 'Name', u.name) + field('phone', 'Phone', u.phone) + field('email', 'Email', u.email || '') +
        field('greenPointsTotal', 'Green points', u.greenPointsTotal || 0, 'number') +
        '<label class="field"><input type="checkbox" name="isBlocked"' + (u.isBlocked ? ' checked' : '') + '> Blocked</label>' +
        '<div class="row"><button type="button" class="btn btn-ghost" id="close-modal">Close</button><button class="btn btn-primary">Save</button></div></form></div>';
    }
    if (state.drawer && state.drawer.type === 'order' && state.tab === 'orders') {
      return '<div class="modal-bg" id="modal-bg"><div class="modal">' + orderDrawer().replace('class="card detail"', '') + '</div></div>';
    }
    return '';
  }
  function field(name, label, value, type) {
    return '<div class="field">' + esc(label) + '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value) + '"></div>';
  }

  function addBaseTiles(target) {
    L.tileLayer('https://{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      attribution: '&copy; Google',
    }).addTo(target);
  }
  function drawMap() {
    var el = document.getElementById('map');
    if (!el || typeof L === 'undefined') return;
    map = L.map(el).setView([12.94, 77.63], 13);
    addBaseTiles(map);
    var layers = state.filters.map.layers;
    if (layers.zones || layers.bounds) {
      AREAS.forEach(function (a) {
        var rect = L.rectangle([[a.lat - 0.012, a.lng - 0.012], [a.lat + 0.012, a.lng + 0.012]], {
          color: layers.bounds ? '#16803c' : a.color, weight: layers.bounds ? 1 : 0, fillColor: a.color, fillOpacity: layers.zones ? 0.25 : 0,
        }).addTo(map);
        rect.bindPopup(a.name);
      });
    }
    if (layers.clusters) {
      AREAS.concat([{ name: 'Other', lat: 12.96, lng: 77.62, color: '#bbb' }]).forEach(function (a) {
        var n = state.orders.filter(function (o) { return matchesPickup(o) && o.area === a.name && o.status === 'NOT_ASSIGNED'; }).length;
        if (!n) return;
        L.marker([a.lat, a.lng], {
          icon: L.divIcon({ className: '', html: '<div style="background:#16803c;color:#fff;border-radius:50%;width:32px;height:32px;display:grid;place-items:center;font-weight:800">' + n + '</div>', iconSize: [32, 32] }),
        }).addTo(map).bindPopup(a.name + ': ' + n + ' pending');
      });
    }
    if (layers.riders) {
      state.riders.forEach(function (r) {
        if (!Number(r.currentLat) || !Number(r.currentLng)) return;
        L.circleMarker([Number(r.currentLat), Number(r.currentLng)], { radius: 7, color: '#0f5c2c', fillColor: '#16803c', fillOpacity: 1 })
          .addTo(map).bindPopup(r.name + ' · ' + statusLabel(riderLiveStatus(r)));
      });
    }
    if (layers.users) {
      state.users.forEach(function (u) {
        (u.locations || []).forEach(function (l) {
          if (!l.lat || !l.lng) return;
          L.circleMarker([l.lat, l.lng], { radius: 4, color: '#2563eb', fillOpacity: 0.8 }).addTo(map).bindPopup(u.name);
        });
      });
    }
    state.orders.filter(function (o) { return matchesPickup(o) && o.coords && ['NOT_ASSIGNED', 'ASSIGNED', 'RIDER_ENROUTE', 'WAITING_PICKUP'].indexOf(o.status) >= 0; }).forEach(function (o) {
      L.circleMarker(o.coords, { radius: 6, color: '#d97706', fillColor: '#f6c445', fillOpacity: 1 }).addTo(map)
        .bindPopup('ZB-' + o.displayId + ' · ' + statusLabel(o.status));
    });
    setTimeout(function () { if (map) map.invalidateSize(); }, 80);
  }
  function drawMiniMap() {
    var el = document.getElementById('mini-map');
    var r = state.drawer && state.drawer.type === 'rider' ? riderById(state.drawer.id) : null;
    if (!el || !r || !Number(r.currentLat) || typeof L === 'undefined') return;
    miniMap = L.map(el, { zoomControl: false }).setView([Number(r.currentLat), Number(r.currentLng)], 14);
    addBaseTiles(miniMap);
    L.circleMarker([Number(r.currentLat), Number(r.currentLng)], { radius: 8, color: '#16803c', fillOpacity: 1 }).addTo(miniMap);
  }
  function drawCharts() {
    if (!window.Chart) return;
    var days = [];
    var parts = (state.selectedDate || todayISO()).split('-');
    var end = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    for (var i = 6; i >= 0; i--) {
      var d = new Date(end - i * 86400000);
      days.push(d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()));
    }
    var orders = state.orders.filter(matchesPickup);
    function chartDay(o) { return o.isInstant ? dayKey(o.createdAt) : o.day; }
    var totals = days.map(function (day) { return orders.filter(function (o) { return chartDay(o) === day; }).length; });
    var inst = days.map(function (day) { return orders.filter(function (o) { return chartDay(o) === day && o.isInstant; }).length; });
    mkChart('c-trend', 'bar', { labels: days.map(function (d) { return d.slice(8); }), datasets: [{ label: 'Total', data: totals, backgroundColor: '#16803c' }, { label: 'Normal', data: inst, backgroundColor: '#86efac' }] });
    var areas = AREAS.map(function (a) { return a.name; }).concat(['Other']);
    mkChart('c-area', 'bar', { labels: areas, datasets: [{ data: areas.map(function (a) { return orders.filter(function (o) { return o.area === a && chartDay(o) === state.selectedDate; }).length; }), backgroundColor: '#86efac' }] }, true);
    mkChart('c-slot', 'bar', { labels: ['10-1', '1-4', '4-7', '7-10'], datasets: [{ data: [10, 13, 16, 19].map(function (h) {
      return orders.filter(function (o) {
        var when = o.isInstant ? o.createdAt : (o.scheduledStartAt || o.createdAt);
        var hr = istDate(when).getUTCHours();
        return chartDay(o) === state.selectedDate && hr >= h && hr < h + 3;
      }).length;
    }), backgroundColor: '#16803c' }] });
    mkChart('c-waste', 'bar', { labels: days.map(function (d) { return d.slice(8); }), datasets: [{ data: days.map(function (day) { return Math.round(orders.filter(function (o) { return chartDay(o) === day; }).reduce(function (s, o) { return s + (o.weight || 0); }, 0)); }), backgroundColor: '#16803c' }] });
    var cats = {};
    orders.filter(function (o) { return chartDay(o) === state.selectedDate; }).forEach(function (o) { wastes(o).forEach(function (w) { cats[w] = (cats[w] || 0) + (o.weight || 1); }); });
    var catKeys = Object.keys(cats).length ? Object.keys(cats) : ['mixed'];
    mkChart('c-cat', 'doughnut', { labels: catKeys, datasets: [{ data: catKeys.map(function (k) { return Math.round(cats[k] || 0); }), backgroundColor: ['#16803c', '#86efac', '#f6c445', '#93c5fd'] }] });
    mkChart('c-type', 'doughnut', { labels: ['Normal', 'Scheduled'], datasets: [{ data: [orders.filter(function (o) { return o.isInstant && chartDay(o) === state.selectedDate; }).length, orders.filter(function (o) { return !o.isInstant && chartDay(o) === state.selectedDate; }).length], backgroundColor: ['#16803c', '#86efac'] }] });
  }
  function mkChart(id, type, data, horiz) {
    var el = document.getElementById(id);
    if (!el) return;
    charts[id] = new Chart(el, {
      type: type,
      data: data,
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: type !== 'bar' } }, indexAxis: horiz ? 'y' : 'x' },
    });
  }

  function restoreFocus() {
    if (state.searchFocus) {
      var s = document.getElementById('search');
      if (s) { s.focus(); s.setSelectionRange(state.searchCursor || s.value.length, state.searchCursor || s.value.length); }
      state.searchFocus = false;
    }
  }

  function bind() {
    if (!loggedIn()) {
      document.getElementById('login-form').addEventListener('submit', onLogin);
      var ch = document.getElementById('change-number');
      if (ch) ch.addEventListener('click', function () { state.sent = false; state.error = ''; render(); });
      return;
    }
    function logout() { clearSession(); state.error = ''; render(); }
    var logoutBtn = document.getElementById('logout');
    if (logoutBtn) logoutBtn.onclick = logout;
    var toggleInstant = document.getElementById('toggle-instant');
    if (toggleInstant) toggleInstant.onclick = function () {
      api.setOrderAvailability({ instantOrdersEnabled: state.ordering.instantOrdersEnabled === false }).then(function (saved) {
        state.ordering.instantOrdersEnabled = saved.instantOrdersEnabled !== false;
        state.ordering.scheduledOrdersEnabled = saved.scheduledOrdersEnabled !== false;
        render();
      }).catch(function (err) { state.error = err.message; render(); });
    };
    var toggleScheduled = document.getElementById('toggle-scheduled');
    if (toggleScheduled) toggleScheduled.onclick = function () {
      api.setOrderAvailability({ scheduledOrdersEnabled: state.ordering.scheduledOrdersEnabled === false }).then(function (saved) {
        state.ordering.instantOrdersEnabled = saved.instantOrdersEnabled !== false;
        state.ordering.scheduledOrdersEnabled = saved.scheduledOrdersEnabled !== false;
        render();
      }).catch(function (err) { state.error = err.message; render(); });
    };
    var dashDate = document.getElementById('dash-date');
    var datePicker = document.getElementById('date-picker');
    if (dashDate) {
      dashDate.onchange = function () {
        if (!dashDate.value) return;
        state.selectedDate = dashDate.value;
        state.page.orders = 1;
        render();
      };
      function openDatePicker() {
        try {
          if (typeof dashDate.showPicker === 'function') dashDate.showPicker();
          else dashDate.focus();
        } catch (e) {
          dashDate.focus();
        }
      }
      dashDate.onclick = function (e) { e.stopPropagation(); openDatePicker(); };
      if (datePicker) datePicker.onclick = function (e) {
        if (e.target === dashDate) return;
        e.preventDefault();
        openDatePicker();
      };
    }
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { state.tab = b.getAttribute('data-tab'); state.drawer = null; render(); }; });
    var noticeAudience = document.getElementById('notice-audience');
    if (noticeAudience) noticeAudience.onchange = function () {
      var bannerLink = document.getElementById('banner-link');
      if (bannerLink) state.banner.linkUrl = bannerLink.value || '';
      state.notice.audience = noticeAudience.value || 'users';
      state.notice.title = (document.getElementById('notice-title') || {}).value || state.notice.title;
      state.notice.body = (document.getElementById('notice-body') || {}).value || state.notice.body;
      var kind = document.getElementById('notice-kind');
      if (kind) state.notice.category = kind.value || state.notice.category;
      render();
    };
    var noticeKind = document.getElementById('notice-kind');
    if (noticeKind) noticeKind.onchange = function () {
      var bannerLink = document.getElementById('banner-link');
      if (bannerLink) state.banner.linkUrl = bannerLink.value || '';
      state.notice.category = noticeKind.value || 'promotions';
      state.notice.title = (document.getElementById('notice-title') || {}).value || state.notice.title;
      state.notice.body = (document.getElementById('notice-body') || {}).value || state.notice.body;
      render();
    };
    var sendNotice = document.getElementById('send-notice');
    if (sendNotice) sendNotice.onclick = async function () {
      var bannerLink = document.getElementById('banner-link');
      if (bannerLink) state.banner.linkUrl = bannerLink.value || '';
      var title = (document.getElementById('notice-title').value || '').trim();
      var message = (document.getElementById('notice-body').value || '').trim();
      var audienceEl = document.getElementById('notice-audience');
      var audience = (audienceEl && audienceEl.value) || state.notice.audience || 'users';
      var kind = document.getElementById('notice-kind');
      var category = (kind && kind.value) || state.notice.category || 'promotions';
      state.notice.title = title;
      state.notice.body = message;
      state.notice.category = category;
      state.notice.audience = audience;
      state.notice.result = '';
      state.error = '';
      if (!title || !message) { state.error = 'Add a title and a message.'; render(); return; }
      state.busy = true;
      render();
      try {
        var result = await api.broadcast(title, message, category, audience);
        var sent = result && typeof result.sent === 'number' ? result.sent : 0;
        var userSent = result && result.users && typeof result.users.sent === 'number' ? result.users.sent : 0;
        var riderSent = result && result.riders && typeof result.riders.sent === 'number' ? result.riders.sent : 0;
        if (audience === 'riders') {
          state.notice.result = sent
            ? 'Phone alerts sent to ' + sent + ' rider device' + (sent === 1 ? '' : 's') + '.'
            : 'No rider devices are registered for push yet. Open the rider app once while logged in.';
        } else if (audience === 'all') {
          state.notice.result = 'Customers: ' + userSent + ' phone alert' + (userSent === 1 ? '' : 's') + '. Riders: ' + riderSent + ' phone alert' + (riderSent === 1 ? '' : 's') + '.';
        } else {
          var posted = result && typeof result.posted === 'number' ? result.posted : 0;
          state.notice.result = posted || sent
            ? 'Posted for ' + posted + ' customer' + (posted === 1 ? '' : 's') + '. Phone alerts sent: ' + sent + '.'
            : 'No customer devices are registered for push yet. Open the user app once while logged in.';
        }
        state.notice.title = '';
        state.notice.body = '';
      } catch (err) {
        state.error = err.message;
      } finally {
        state.busy = false;
        render();
      }
    };
    var bannerFile = document.getElementById('banner-file');
    if (bannerFile) bannerFile.onchange = async function () {
      var file = bannerFile.files && bannerFile.files[0];
      if (!file) return;
      state.error = '';
      state.banner.result = '';
      try {
        var prepared = await fileToBanner(file);
        state.banner.pending = prepared.base64;
        state.banner.preview = prepared.preview;
        state.banner.fileName = prepared.fileName;
        state.banner.warning = prepared.warning;
        var link = document.getElementById('banner-link');
        if (link) state.banner.linkUrl = link.value || '';
      } catch (err) {
        state.banner.pending = '';
        state.banner.preview = '';
        state.banner.fileName = '';
        state.error = err.message;
        toast(err.message, 'err');
      }
      render();
    };
    var publishBanner = document.getElementById('publish-banner');
    if (publishBanner) publishBanner.onclick = async function () {
      var link = ((document.getElementById('banner-link') || {}).value || '').trim();
      state.banner.linkUrl = link;
      state.banner.result = '';
      state.error = '';
      if (!state.banner.pending) { state.error = 'Choose an image first.'; toast('Choose an image first.', 'err'); render(); return; }
      if (link && !/^https:\/\/\S+$/i.test(link)) { state.error = 'The banner link must start with https://'; toast('The banner link must start with https://', 'err'); render(); return; }
      state.busy = true;
      render();
      try {
        var saved = await api.publishBanner(state.banner.pending, link);
        state.banner.imageUrl = (saved && saved.imageUrl) || '';
        state.banner.linkUrl = (saved && saved.linkUrl) || '';
        state.banner.updatedAt = (saved && saved.updatedAt) || '';
        state.banner.pending = '';
        state.banner.preview = '';
        state.banner.fileName = '';
        state.banner.warning = '';
        state.banner.result = 'Published. The customer app shows this under Learn more about ZeroBin.';
      } catch (err) {
        state.error = err.message;
      } finally {
        state.busy = false;
        render();
      }
    };
    var removeBanner = document.getElementById('remove-banner');
    if (removeBanner) removeBanner.onclick = async function () {
      state.banner.result = '';
      state.error = '';
      state.busy = true;
      render();
      try {
        await api.removeBanner();
        state.banner.imageUrl = '';
        state.banner.updatedAt = '';
        state.banner.pending = '';
        state.banner.preview = '';
        state.banner.fileName = '';
        state.banner.warning = '';
        state.banner.result = 'Removed. The home screen hides the banner until you publish another.';
      } catch (err) {
        state.error = err.message;
      } finally {
        state.busy = false;
        render();
      }
    };
    var refresh = document.getElementById('refresh');
    if (refresh) refresh.onclick = loadAll;
    var search = document.getElementById('search');
    if (search) search.oninput = function (e) { state.q = e.target.value; state.searchFocus = true; state.searchCursor = e.target.selectionStart; state.page.orders = state.page.riders = state.page.users = 1; render(); };
    document.querySelectorAll('[data-filter-name]').forEach(function (sel) {
      sel.onchange = function () {
        var name = sel.getAttribute('data-filter-name');
        if (state.tab === 'map') state.filters.map.area = sel.value;
        else state.filters[state.tab][name] = sel.value;
        state.page[state.tab] = 1;
        render();
      };
    });
    var fd = document.getElementById('filter-date');
    if (fd) fd.onchange = function () {
      if (!fd.value) return;
      state.selectedDate = fd.value;
      state.page.orders = 1;
      render();
    };
    var clear = document.getElementById('clear-filters');
    if (clear) clear.onclick = function () {
      state.q = '';
      state.filters[state.tab] = state.tab === 'orders' ? { status: '', area: '', waste: '', size: '', date: '', pickup: 'normal' } : state.tab === 'riders' ? { status: '', area: '', vehicle: '' } : { status: '', area: '' };
      if (state.tab === 'orders') state.scheduleSlot = '';
      render();
    };
    document.querySelectorAll('[data-sort-tab]').forEach(function (thEl) {
      thEl.onclick = function () {
        var tab = thEl.getAttribute('data-sort-tab'); var key = thEl.getAttribute('data-sort-key');
        var spec = state.sort[tab];
        spec.dir = spec.key === key && spec.dir === 'asc' ? 'desc' : 'asc';
        spec.key = key;
        render();
      };
    });
    document.querySelectorAll('[data-pickup-filter]').forEach(function (sel) {
      sel.onchange = function () { state.filters.orders.pickup = sel.value; state.page.orders = 1; render(); };
    });
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () {
      var mode = b.getAttribute('data-mode');
      state.filters.orders.pickup = mode === 'scheduled' ? 'scheduled' : mode === 'instant' ? 'normal' : '';
      state.page.orders = 1;
      render();
    }; });
    document.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () {
      var days = upcomingDays();
      var day = days[Number(b.getAttribute('data-day'))];
      if (!day) return;
      state.selectedDate = day.key;
      state.page.orders = 1;
      render();
    }; });
    document.querySelectorAll('[data-slot]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-slot'); state.scheduleSlot = state.scheduleSlot === id ? '' : id; render(); }; });
    document.querySelectorAll('[data-page]').forEach(function (b) {
      b.onclick = function () {
        var parts = b.getAttribute('data-page').split(':');
        state.page[parts[0]] += parts[1] === 'next' ? 1 : -1;
        if (state.page[parts[0]] < 1) state.page[parts[0]] = 1;
        render();
      };
    });
    document.querySelectorAll('[data-open]').forEach(function (b) {
      b.onclick = async function () {
        var id = b.getAttribute('data-open');
        try {
          var o = enrich(await api.order(id));
          var idx = state.orders.findIndex(function (x) { return x.id === id; });
          if (idx >= 0) state.orders[idx] = Object.assign(state.orders[idx], o);
          state.drawer = { type: 'order', id: id };
          if (state.tab === 'dashboard') state.tab = 'orders';
          render();
        } catch (err) { state.error = err.message; render(); }
      };
    });
    document.querySelectorAll('[data-drawer]').forEach(function (b) {
      b.onclick = function () {
        var p = b.getAttribute('data-drawer').split(':');
        state.drawer = { type: p[0], id: p[1] };
        render();
      };
    });
    document.querySelectorAll('[data-map-view]').forEach(function (b) { b.onclick = function () { state.filters.map.view = b.getAttribute('data-map-view'); render(); }; });
    document.querySelectorAll('[data-layer]').forEach(function (b) {
      b.onchange = function () { state.filters.map.layers[b.getAttribute('data-layer')] = b.checked; render(); };
    });
    document.querySelectorAll('[data-modal]').forEach(function (b) { b.onclick = function () { state.modal = b.getAttribute('data-modal'); render(); }; });
    document.querySelectorAll('[data-edit-rider]').forEach(function (b) { b.onclick = function () { state.modal = { kind: 'rider-edit', id: b.getAttribute('data-edit-rider') }; render(); }; });
    document.querySelectorAll('[data-photo-rider]').forEach(function (input) {
      input.onchange = async function () {
        var id = input.getAttribute('data-photo-rider');
        var file = input.files && input.files[0];
        if (!file) return;
        state.uploadingPhoto = id;
        state.error = '';
        render();
        try {
          var imageBase64 = await fileToJpeg(file);
          var updated = await api.uploadRiderPhoto(id, imageBase64);
          var url = updated && updated.data ? updated.data.profilePhotoUrl : updated && updated.profilePhotoUrl;
          var rider = riderById(id);
          if (rider && url) rider.profilePhotoUrl = url;
        } catch (err) {
          state.error = err.message;
        } finally {
          state.uploadingPhoto = '';
          render();
        }
      };
    });
    document.querySelectorAll('[data-edit-user]').forEach(function (b) { b.onclick = function () { state.modal = { kind: 'user-edit', id: b.getAttribute('data-edit-user') }; render(); }; });
    document.querySelectorAll('[data-ban-rider]').forEach(function (b) {
      b.onclick = async function () {
        var id = b.getAttribute('data-ban-rider');
        var r = riderById(id);
        var banned = r && r.active === false;
        if (!confirm(banned ? 'Unban this rider? They can go online again.' : 'Ban this rider? They cannot log in, go online, or accept pickups.')) return;
        try {
          await api.updateRider(id, { active: banned, availabilityStatus: 'offline' });
          await loadAll();
        } catch (err) { state.error = err.message; render(); }
      };
    });
    document.querySelectorAll('[data-ban-user]').forEach(function (b) {
      b.onclick = async function () {
        var id = b.getAttribute('data-ban-user');
        var u = state.users.filter(function (x) { return x.id === id; })[0];
        var blocked = !!(u && u.isBlocked);
        if (!confirm(blocked ? 'Unban this user? They can log in and book again.' : 'Ban this user? They cannot log in or book pickups.')) return;
        try {
          await api.updateUser(id, { isBlocked: !blocked });
          await loadAll();
        } catch (err) { state.error = err.message; render(); }
      };
    });
    document.querySelectorAll('[data-export]').forEach(function (b) { b.onclick = function () { exportCsv(b.getAttribute('data-export')); }; });
    var closeD = document.getElementById('close-drawer');
    if (closeD) closeD.onclick = function () { state.drawer = null; render(); };
    var closeM = document.getElementById('close-modal');
    if (closeM) closeM.onclick = function () { state.modal = null; if (state.tab === 'orders') state.drawer = null; render(); };
    var bg = document.getElementById('modal-bg');
    if (bg) bg.onclick = function (e) { if (e.target === bg) { state.modal = null; if (state.tab === 'orders') state.drawer = null; render(); } };
    var assign = document.getElementById('assign-rider');
    if (assign) assign.onchange = async function () {
      if (!assign.value) return;
      try { await api.assign(state.drawer.id, assign.value); state.drawer = null; state.modal = null; await loadAll(); } catch (err) { state.error = err.message; render(); }
    };
    var cancel = document.getElementById('cancel-order');
    if (cancel) cancel.onclick = async function () {
      try { await api.cancel(state.drawer.id, prompt('Cancel reason?') || 'Cancelled by admin'); state.drawer = null; await loadAll(); } catch (err) { state.error = err.message; render(); }
    };
    var saveStatus = document.getElementById('save-order-status');
    if (saveStatus) saveStatus.onclick = async function () {
      var select = document.getElementById('order-status');
      var next = select ? select.value : '';
      var current = state.orders.filter(function (x) { return x.id === state.drawer.id; })[0];
      if (!current || current.status === 'PAYMENT_SUCCESSFUL' || !next || next === current.status) return;
      if (!confirm('Change ZB-' + current.displayId + ' from ' + statusLabel(current.status) + ' to ' + statusLabel(next) + '?')) return;
      try {
        await api.setStatus(state.drawer.id, next);
        await loadAll();
      } catch (err) { state.error = err.message; render(); }
    };
    var form = document.getElementById('save-form');
    if (form) form.onsubmit = onSave;
  }

  async function onSave(e) {
    e.preventDefault();
    var body = {};
    Array.prototype.forEach.call(e.target.elements, function (el) {
      if (!el.name) return;
      body[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    try {
      if (state.modal === 'rider') await api.createRider({ name: body.name, phone: String(body.phone).replace(/\D/g, ''), vehicleType: body.vehicleType || 'bike', active: true, availabilityStatus: body.availabilityStatus || 'offline', assignedZone: body.assignedZone });
      else if (state.modal && state.modal.kind === 'rider-edit') await api.updateRider(state.modal.id, body);
      else if (state.modal === 'user') await api.createUser({ name: body.name, phone: String(body.phone).replace(/\D/g, ''), userId: String(body.phone).replace(/\D/g, '') });
      else if (state.modal && state.modal.kind === 'user-edit') await api.updateUser(state.modal.id, Object.assign(body, { greenPointsTotal: Number(body.greenPointsTotal) }));
      state.modal = null;
      await loadAll();
    } catch (err) { state.error = err.message; render(); }
  }

  function exportCsv(kind) {
    var rows = kind === 'riders' ? filteredRiders() : kind === 'users' ? filteredUsers() : filteredOrders();
    if (!rows.length) return;
    var keys = Object.keys(rows[0]).filter(function (k) { return typeof rows[0][k] !== 'object'; });
    var csv = [keys.join(',')].concat(rows.map(function (r) { return keys.map(function (k) { return '"' + String(r[k] == null ? '' : r[k]).replace(/"/g, '""') + '"'; }).join(','); })).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'zerobin-' + kind + '.csv';
    a.click();
  }

  function indianMobile(raw) {
    var digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.slice(0, 2) === '91') digits = digits.slice(2);
    if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1);
    return /^[6-9]\d{9}$/.test(digits) ? digits : '';
  }

  async function onLogin(e) {
    e.preventDefault();
    if (state.busy) return;
    var otpEl = document.getElementById('otp');
    if (otpEl) state.otp = otpEl.value || '';
    if (!state.sent) {
      var mobile = indianMobile(document.getElementById('phone').value);
      state.phone = mobile || String(document.getElementById('phone').value || '').replace(/\D/g, '');
      if (!mobile) {
        state.error = 'Enter a valid 10-digit mobile number.';
        render();
        return;
      }
    }
    state.busy = true; state.error = ''; render();
    try {
      if (!state.sent) { await api.requestOtp(state.phone); state.sent = true; }
      else {
        if (String(state.otp).replace(/\D/g, '').length !== 6) throw new Error('Enter the 6-digit OTP from SMS');
        setSession(await api.verifyOtp(state.phone, state.otp));
        state.busy = false;
        await loadAll();
        return;
      }
    } catch (err) { state.error = err.message; }
    state.busy = false; render();
  }

  render();
  if (loggedIn()) loadAll();
})();
