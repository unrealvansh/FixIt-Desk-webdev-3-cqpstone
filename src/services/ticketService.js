const Ticket = require('../models/Ticket');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { bus } = require('./eventBus');

// Which status can move to which. One place = one source of truth for the workflow.
const TRANSITIONS = {
  open: ['assigned', 'cancelled'],
  assigned: ['assigned', 'in_progress', 'cancelled'],
  in_progress: ['resolved'],
  resolved: ['closed'],
  closed: [],
  cancelled: [],
};

const POPULATE = [
  { path: 'raisedBy', select: 'name email room phone' },
  { path: 'assignedTo', select: 'name email phone skills' },
  { path: 'comments.by', select: 'name role' },
  { path: 'history.by', select: 'name role' },
];

// Service layer (Single Responsibility): all ticket business rules live here,
// controllers only translate HTTP <-> service calls.
class TicketService {
  constructor(model = Ticket, userModel = User, events = bus) {
    this.Ticket = model;
    this.User = userModel;
    this.events = events;
  }

  #move(ticket, to, by, note) {
    if (!TRANSITIONS[ticket.status].includes(to)) {
      throw new AppError(`Cannot change status from '${ticket.status}' to '${to}'`, 409);
    }
    ticket.status = to;
    ticket.history.push({ status: to, note, by: by._id });
  }

  #canView(user, ticket) {
    if (user.role === 'admin') return true;
    const id = (ref) => String(ref?._id ?? ref);
    if (user.role === 'resident') return id(ticket.raisedBy) === String(user._id);
    return ticket.assignedTo != null && id(ticket.assignedTo) === String(user._id);
  }

  async #load(user, id) {
    const ticket = await this.Ticket.findById(id);
    if (!ticket || !this.#canView(user, ticket)) throw new AppError('Ticket not found', 404);
    return ticket;
  }

  async #saveAndEmit(ticket, action, by) {
    await ticket.save();
    this.events.emit('ticket:event', { ticket, action, by });
    return ticket.populate(POPULATE);
  }

  async create(user, { title, description, category, priority, location }) {
    const ticket = new this.Ticket({
      title, description, category, priority,
      location: location || user.room,
      raisedBy: user._id,
      history: [{ status: 'open', note: 'Complaint raised', by: user._id }],
    });
    return this.#saveAndEmit(ticket, 'created', user);
  }

  async list(user, { status, category, priority, q, page = 1, limit = 20 } = {}) {
    const filter = {};
    if (user.role === 'resident') filter.raisedBy = user._id;
    if (user.role === 'technician') filter.assignedTo = user._id;
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (q) filter.title = { $regex: String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };

    page = Math.max(1, Number(page) || 1);
    limit = Math.min(100, Math.max(1, Number(limit) || 20));

    const [items, total] = await Promise.all([
      this.Ticket.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select('-comments -history').populate(POPULATE.slice(0, 2)),
      this.Ticket.countDocuments(filter),
    ]);
    return { items, total, page, pages: Math.ceil(total / limit) };
  }

  async get(user, id) {
    const ticket = await this.#load(user, id);
    return ticket.populate(POPULATE);
  }

  async assign(admin, id, technicianId) {
    const ticket = await this.#load(admin, id);
    const tech = await this.User.findOne({ _id: technicianId, role: 'technician', isActive: true });
    if (!tech) throw new AppError('Active technician not found', 404);
    this.#move(ticket, 'assigned', admin, `Assigned to ${tech.name}`);
    ticket.assignedTo = tech._id;
    return this.#saveAndEmit(ticket, `assigned:${tech.name}`, admin);
  }

  async updateStatus(tech, id, status, note) {
    if (!['in_progress', 'resolved'].includes(status)) {
      throw new AppError("Technician can only set status to 'in_progress' or 'resolved'", 400);
    }
    const ticket = await this.#load(tech, id);
    this.#move(ticket, status, tech, note);
    if (status === 'resolved') ticket.resolvedAt = new Date();
    return this.#saveAndEmit(ticket, status, tech);
  }

  async cancel(user, id, note) {
    const ticket = await this.#load(user, id);
    this.#move(ticket, 'cancelled', user, note || 'Cancelled by resident');
    return this.#saveAndEmit(ticket, 'cancelled', user);
  }

  async feedback(user, id, rating, feedback) {
    rating = Number(rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new AppError('Rating must be an integer 1-5', 400);
    const ticket = await this.#load(user, id);
    this.#move(ticket, 'closed', user, `Rated ${rating}/5`);
    ticket.rating = rating;
    ticket.feedback = feedback;
    return this.#saveAndEmit(ticket, 'closed', user);
  }

  async addComment(user, id, text) {
    if (!text || !String(text).trim()) throw new AppError('Comment text is required', 400);
    const ticket = await this.#load(user, id);
    ticket.comments.push({ by: user._id, text });
    return this.#saveAndEmit(ticket, 'commented', user);
  }

  async stats() {
    const [byStatus, byCategory, technicians, avg] = await Promise.all([
      this.Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      this.Ticket.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      this.Ticket.aggregate([
        { $match: { assignedTo: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTo',
            assigned: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0] } },
            avgRating: { $avg: '$rating' },
          },
        },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'tech' } },
        { $project: { _id: 0, technicianId: '$_id', name: { $first: '$tech.name' }, assigned: 1, resolved: 1, avgRating: { $round: ['$avgRating', 1] } } },
        { $sort: { resolved: -1 } },
      ]),
      this.Ticket.aggregate([
        { $match: { resolvedAt: { $ne: null } } },
        { $group: { _id: null, hours: { $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] } } } },
      ]),
    ]);
    const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
    return {
      total: byStatus.reduce((s, r) => s + r.count, 0),
      byStatus: toMap(byStatus),
      byCategory: toMap(byCategory),
      technicians,
      avgResolutionHours: avg[0] ? Math.round(avg[0].hours * 10) / 10 : null,
    };
  }
}

module.exports = new TicketService();
module.exports.TicketService = TicketService;
module.exports.TRANSITIONS = TRANSITIONS;
