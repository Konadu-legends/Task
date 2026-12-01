// Vercel serverless API for CivicPulse.
// Persistent storage: Supabase Postgres. Core operations still use TicketList.
const crypto = require('crypto');
const { TicketList } = require('../linked-list');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TABLE = 'tickets';

function send(res, status, data) {
  res.status(status).setHeader('Cache-Control', 'no-store');
  return res.json(data);
}

function toTicket(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    location: row.location,
    description: row.description || '',
    priority: row.priority,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toRow(ticket) {
  return {
    id: ticket.id,
    title: ticket.title,
    category: ticket.category,
    location: ticket.location,
    description: ticket.description,
    priority: ticket.priority,
    status: ticket.status,
    created_at: ticket.createdAt,
    updated_at: ticket.updatedAt
  };
}

async function db(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = data && (data.message || data.error) || `Database request failed (${response.status})`;
    throw new Error(message);
  }
  return data;
}

async function loadList() {
  const rows = await db(`${TABLE}?select=*&order=created_at.asc`);
  const list = new TicketList();
  rows.forEach(row => list.append(toTicket(row)));
  return list;
}

function stats(list) {
  const all = list.toArray();
  return {
    total: all.length,
    open: all.filter(t => t.status === 'Open').length,
    progress: all.filter(t => t.status === 'In progress').length,
    resolved: all.filter(t => t.status === 'Resolved').length,
    urgent: all.filter(t => t.priority === 'Urgent' && t.status !== 'Resolved').length
  };
}

function validTicket(input) {
  const categories = ['Water', 'Electricity', 'Sanitation', 'Roads', 'Internet', 'Other'];
  const priorities = ['Low', 'Medium', 'High', 'Urgent'];
  return input && typeof input.title === 'string' && input.title.trim().length >= 4 &&
    typeof input.location === 'string' && input.location.trim().length >= 2 &&
    categories.includes(input.category) && priorities.includes(input.priority);
}

module.exports = async function handler(req, res) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return send(res, 500, { error: 'Server storage is not configured yet. Add the Supabase environment variables in Vercel.' });
  }

  try {
    const url = new URL(req.url, 'https://civicpulse.vercel.app');
    const parts = url.pathname.split('/').filter(Boolean);
    const id = parts.length > 2 ? decodeURIComponent(parts[2]) : null;
    const list = await loadList();

    if (req.method === 'GET' && parts.length === 2 && parts[1] === 'tickets') {
      const direction = url.searchParams.get('direction') === 'backward' ? 'backward' : 'forward';
      const query = (url.searchParams.get('q') || '').toLowerCase().trim();
      const status = url.searchParams.get('status') || 'All';
      let rows = list.toArray(direction);
      if (query) rows = rows.filter(t => [t.id, t.title, t.location, t.category, t.description].join(' ').toLowerCase().includes(query));
      if (status !== 'All') rows = rows.filter(t => t.status === status);
      return send(res, 200, { tickets: rows, stats: stats(list), listSize: list.size });
    }

    if (req.method === 'POST' && parts.length === 2 && parts[1] === 'tickets') {
      const body = req.body || {};
      if (!validTicket(body)) return send(res, 400, { error: 'Check the title, location, category and priority.' });
      const now = new Date().toISOString();
      const ticket = {
        id: 'CP-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        title: body.title.trim(), category: body.category, location: body.location.trim(),
        description: String(body.description || '').trim().slice(0, 1000), priority: body.priority,
        status: 'Open', createdAt: now, updatedAt: now
      };
      list.append(ticket);
      await db(TABLE, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(toRow(ticket)) });
      return send(res, 201, { ticket, stats: stats(list) });
    }

    if (id && parts.length === 3) {
      if (req.method === 'PATCH') {
        const body = req.body || {};
        if (!['Open', 'In progress', 'Resolved'].includes(body.status)) return send(res, 400, { error: 'Invalid status.' });
        const updated = list.update(id, { status: body.status, updatedAt: new Date().toISOString() });
        if (!updated) return send(res, 404, { error: 'Ticket not found.' });
        await db(`${TABLE}?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ status: updated.status, updated_at: updated.updatedAt })
        });
        return send(res, 200, { ticket: updated, stats: stats(list) });
      }
      if (req.method === 'DELETE') {
        const removed = list.remove(id);
        if (!removed) return send(res, 404, { error: 'Ticket not found.' });
        await db(`${TABLE}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        return send(res, 200, { removed, stats: stats(list) });
      }
    }

    return send(res, 404, { error: 'API route not found.' });
  } catch (error) {
    console.error('CivicPulse API error:', error);
    return send(res, 500, { error: 'Something went wrong while accessing CivicPulse storage. Please check the deployment settings.' });
  }
};
