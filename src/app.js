const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { notFound, errorHandler } = require('./middleware/error');
const ai = require('./services/aiService');

const app = express();

// Third-party middleware: security headers, CORS, request logging
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Built-in middleware: JSON body parser (size-limited) and static frontend
app.use(express.json({ limit: '50kb' }));
app.use((req, res, next) => { req.body ??= {}; next(); }); // Express 5 leaves req.body undefined when no body is sent
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok', ai: ai.enabled ? 'claude' : 'rules-fallback', time: new Date().toISOString() }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/tickets', require('./routes/ticketRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));

app.use('/api', notFound);
app.use(errorHandler);

module.exports = app;
